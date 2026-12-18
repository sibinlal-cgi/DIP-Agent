import hashlib
from pathlib import Path
import uuid
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.config import Settings
from app.core.exceptions import GenerationValidationError, NotFoundError
from app.integrations.confluence.base import ConfluenceClient
from app.integrations.llm.base import LLMProvider
from app.integrations.llm.model_tiers import generated_by_label
from app.models.business_workflow import BusinessWorkflow
from app.models.page import Page
from app.models.requirement_group import RequirementGroup, RequirementGroupPage
from app.models.system_entry import SystemEntry
from app.schemas.business_workflow import WorkflowSourcePage, validate_page_refs, validate_systems_fk
from app.services import confluence_service


def extract_text_from_pdf(pdf_path: Path) -> str:
    from pypdf import PdfReader
    reader = PdfReader(pdf_path)
    text = ""
    for page in reader.pages:
        t = page.extract_text()
        if t:
            text += t + "\n"
    return text


def read_local_folder_files(folder_path: str) -> list[tuple[str, str, str]]:
    """
    Reads all text-like and PDF files in a local folder.
    Returns list of tuples: (filename, file_path_url, file_content)
    """
    p = Path(folder_path)
    if not p.is_dir():
        raise GenerationValidationError(f"Folder path '{folder_path}' is not a valid directory or does not exist")
    
    results = []
    # List files sorted by name
    for entry in sorted(p.iterdir()):
        if entry.is_file():
            # Skip hidden files
            if entry.name.startswith('.'):
                continue
            
            ext = entry.suffix.lower()
            if ext == '.pdf':
                try:
                    content = extract_text_from_pdf(entry)
                    if content.strip():
                        results.append((entry.name, entry.as_uri(), content))
                except Exception:
                    continue
            else:
                try:
                    content = entry.read_text(encoding="utf-8", errors="ignore")
                    if "\x00" in content:
                        continue  # Skip binary file
                    if len(content.strip()) == 0:
                        continue
                    results.append((entry.name, entry.as_uri(), content))
                except Exception:
                    continue
                
    if not results:
        raise GenerationValidationError(f"No readable text or PDF documents found in folder '{folder_path}'")
    return results


async def create_requirement_group(
    db: Session,
    client: ConfluenceClient,
    name: str,
    confluence_page_ids: list[str],
    folder_paths: list[str] | None = None,
) -> RequirementGroup:
    if not confluence_page_ids and not folder_paths:
        raise GenerationValidationError("a requirement group needs at least one Confluence page or Confluence folder path")

    group = RequirementGroup(name=name)
    db.add(group)
    db.flush()  # assigns group.id without committing — pages below join against it

    position = 0
    if folder_paths:
        for folder_path in folder_paths:
            if not folder_path.strip():
                continue
            
            # Check if it is a Confluence URL
            if folder_path.startswith("http://") or folder_path.startswith("https://"):
                import re
                m = re.search(r'(?:pages|folder|pageId[=/])(\d+)', folder_path)
                parent_page_id = m.group(1) if m else None
                if not parent_page_id:
                    m = re.search(r'/(\d+)/?$', folder_path)
                    parent_page_id = m.group(1) if m else None
                    
                if not parent_page_id:
                    raise GenerationValidationError(f"Could not extract a Confluence Page ID from URL: '{folder_path}'")
                
                try:
                    child_page_ids = await client.get_child_page_ids(parent_page_id)
                except Exception as e:
                    raise GenerationValidationError(f"Failed to fetch child pages for Confluence parent page ID '{parent_page_id}': {e}")
                
                if not child_page_ids:
                    raise GenerationValidationError(f"No child pages found under Confluence parent page ID '{parent_page_id}'")
                
                for child_id in child_page_ids:
                    page = await confluence_service.fetch_and_persist_page(db, client, child_id)
                    db.add(RequirementGroupPage(group_id=group.id, page_id=page.id, position=position))
                    position += 1
            else:
                # Local filesystem folder path
                local_files = read_local_folder_files(folder_path)
                for filename, file_uri, file_content in local_files:
                    stable_id = f"local_{hashlib.md5(file_uri.encode('utf-8')).hexdigest()}"
                    page = db.query(Page).filter_by(confluence_page_id=stable_id).one_or_none()
                    if page is None:
                        page = Page(confluence_page_id=stable_id)
                        db.add(page)
                        
                    page.space_key = "LOCAL"
                    page.title = filename
                    page.url = file_uri
                    page.cleaned_text = file_content
                    page.last_fetched_at = datetime.now(timezone.utc)
                    
                    db.flush()  # assign page.id
                    db.add(RequirementGroupPage(group_id=group.id, page_id=page.id, position=position))
                    position += 1

    if confluence_page_ids:
        for confluence_page_id in confluence_page_ids:
            page = await confluence_service.fetch_and_persist_page(db, client, confluence_page_id)
            db.add(RequirementGroupPage(group_id=group.id, page_id=page.id, position=position))
            position += 1

    db.commit()
    db.refresh(group)
    return group


def get_group_pages(db: Session, group_id: uuid.UUID) -> list[Page]:
    return (
        db.query(Page)
        .join(RequirementGroupPage, RequirementGroupPage.page_id == Page.id)
        .filter(RequirementGroupPage.group_id == group_id)
        .order_by(RequirementGroupPage.position)
        .all()
    )


def list_systems(db: Session) -> list[SystemEntry]:
    return db.query(SystemEntry).order_by(SystemEntry.name).all()


def list_system_names(db: Session) -> list[str]:
    return [row.name for row in db.query(SystemEntry.name).order_by(SystemEntry.name).all()]


def _next_version(db: Session, group_id: uuid.UUID) -> int:
    latest = (
        db.query(BusinessWorkflow)
        .filter_by(group_id=group_id)
        .order_by(BusinessWorkflow.version.desc())
        .first()
    )
    return (latest.version + 1) if latest else 1


async def generate_business_workflow(
    db: Session, llm: LLMProvider, settings: Settings, group: RequirementGroup
) -> BusinessWorkflow:
    pages = get_group_pages(db, group.id)
    if not pages:
        raise NotFoundError(f"requirement group {group.id} has no pages")

    system_names = list_system_names(db)
    if not system_names:
        raise GenerationValidationError(
            "systems registry is empty — seed it (see scripts/seed_systems_registry.py) before generating"
        )

    source_pages = [
        WorkflowSourcePage(confluence_page_id=p.confluence_page_id, cleaned_text=p.cleaned_text) for p in pages
    ]
    result = await llm.generate_business_workflow(source_pages, system_names)
    try:
        validate_systems_fk(result, set(system_names))
        validate_page_refs(result, {p.confluence_page_id for p in pages})
    except ValueError as exc:
        raise GenerationValidationError(str(exc)) from exc

    row = BusinessWorkflow(
        group_id=group.id,
        generation_id=uuid.uuid4(),
        content=result.model_dump(mode="json"),
        version=_next_version(db, group.id),
        generated_by=generated_by_label(settings, "complex"),
        created_at=datetime.now(timezone.utc),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row
