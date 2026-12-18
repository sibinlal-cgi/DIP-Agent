import pytest
from pathlib import Path
from app.routers.legacy_assistant import (
    analyze_legacy_codebase,
    AnalyzeFolderRequest,
    ScannedFileInput,
)
from app.config import Settings

@pytest.mark.asyncio
async def test_dynamic_scan_custom_folder(tmp_path: Path):
    cobol_file = tmp_path / "CUSTOM_PROC.cbl"
    cobol_file.write_text(
        """       IDENTIFICATION DIVISION.
       PROGRAM-ID. CUSTOM_PROC.
      * CUSTOM ROUTINE FOR FINANCIAL LEDGER AUDIT
      * VALIDATES MONTHLY TAX COMPLIANCE
       PROCEDURE DIVISION.
           CALL 'TAX_CALC' USING WS-AMOUNT.
           CALL 'AUDIT_LOG' USING WS-TX-ID.
           GOBACK.
""",
        encoding="utf-8"
    )

    sql_file = tmp_path / "TAX_LEDGER.sql"
    sql_file.write_text(
        """-- TAX LEDGER AUDIT TABLE DEFINITION
CREATE TABLE FINANCIAL_AUDIT_LOG (
    LOG_ID INT PRIMARY KEY,
    TAX_CODE VARCHAR(10)
);
""",
        encoding="utf-8"
    )

    settings = Settings(llm_provider="mock")
    request = AnalyzeFolderRequest(folder_path=str(tmp_path))

    result = await analyze_legacy_codebase(request, settings)

    assert result.files_count == 2
    module_names = [m.name for m in result.modules]
    assert "CUSTOM_PROC" in module_names

    custom_mod = next(m for m in result.modules if m.name == "CUSTOM_PROC")
    assert "FINANCIAL LEDGER AUDIT" in custom_mod.purpose
    assert "TAX_CALC" in custom_mod.technical_dependencies_chain
    assert "AUDIT_LOG" in custom_mod.technical_dependencies_chain

    table_names = [t.name for t in result.tables]
    assert "FINANCIAL_AUDIT_LOG" in table_names

@pytest.mark.asyncio
async def test_dynamic_scan_uploaded_files():
    settings = Settings(llm_provider="mock")
    files = [
        ScannedFileInput(
            name="BILLING_SRV.java",
            content="""package com.billing;
import com.billing.InvoiceDao;
import com.billing.TaxCalculator;
public class BillingService {
    public void generateInvoice() {}
    public void processPayment() {}
}
""",
            path="src/BillingService.java"
        ),
        ScannedFileInput(
            name="SCHEMA.sql",
            content="""CREATE TABLE INVOICES (
    ID BIGINT PRIMARY KEY,
    TOTAL DECIMAL
);
""",
            path="db/SCHEMA.sql"
        )
    ]
    request = AnalyzeFolderRequest(files=files)
    result = await analyze_legacy_codebase(request, settings)

    assert result.files_count == 2
    assert "Java" in result.tech_stack
    mod_names = [m.name for m in result.modules]
    assert "BillingService" in mod_names
    tbl_names = [t.name for t in result.tables]
    assert "INVOICES" in tbl_names
    assert len(result.technical_debt_items) > 0
    assert len(result.modernization_opportunities) > 0
    assert any(o.category == "Microservice Decoupling" for o in result.modernization_opportunities)

@pytest.mark.asyncio
async def test_dynamic_scan_raw_code_paste():
    settings = Settings(llm_provider="mock")
    raw = """       IDENTIFICATION DIVISION.
       PROGRAM-ID. LIVE_PROC.
      * LIVE STREAM TRANSACTION ANALYZER
       PROCEDURE DIVISION.
           CALL 'QUEUE_ROUTER' USING WS-DATA.
           GOBACK.
"""
    request = AnalyzeFolderRequest(raw_code=raw, language="COBOL")
    result = await analyze_legacy_codebase(request, settings)

    assert result.files_count == 1
    assert "COBOL" in result.tech_stack
    assert result.modules[0].name == "LIVE_PROC"
    assert "LIVE STREAM TRANSACTION ANALYZER" in result.modules[0].purpose
    assert "QUEUE_ROUTER" in result.modules[0].technical_dependencies_chain
    assert len(result.technical_debt_items) > 0
    assert len(result.modernization_opportunities) > 0

@pytest.mark.asyncio
async def test_static_extension_summary_and_file_loc():
    settings = Settings(llm_provider="mock")
    files = [
        ScannedFileInput(
            name="TEST1.COB",
            path="programs/TEST1.COB",
            content="""000100 IDENTIFICATION DIVISION.
000200 PROGRAM-ID. TEST1.
000300* SAMPLE COMMENT LINE
000400 PROCEDURE DIVISION.
000500     DISPLAY "HELLO".
000600     GOBACK.
"""
        ),
        ScannedFileInput(
            name="COPY1.CPY",
            path="copybooks/COPY1.CPY",
            content="""000100* COPYBOOK RECORD DEFINITION
000200 01 WS-RECORD.
000300    05 WS-ID PIC X(10).
"""
        ),
        ScannedFileInput(
            name="QUERY1.SQL",
            path="db/QUERY1.SQL",
            content="""-- SELECT QUERY
SELECT * FROM USERS;
"""
        )
    ]
    request = AnalyzeFolderRequest(files=files)
    result = await analyze_legacy_codebase(request, settings)

    assert result.files_count == 3
    assert len(result.extension_summary) == 3
    
    ext_map = {e.extension: e for e in result.extension_summary}
    assert ".COB" in ext_map
    assert ".CPY" in ext_map
    assert ".SQL" in ext_map

    assert ext_map[".COB"].files_count == 1
    assert ext_map[".COB"].total_loc == 6
    assert ext_map[".COB"].comment_lines == 1

    assert ext_map[".CPY"].files_count == 1
    assert ext_map[".CPY"].total_loc == 3
    assert ext_map[".CPY"].comment_lines == 1

    assert ext_map[".SQL"].files_count == 1
    assert ext_map[".SQL"].total_loc == 2
    assert ext_map[".SQL"].comment_lines == 1

    # Verify scanned files detail
    assert len(result.scanned_files) == 3
    file_map = {f.name: f for f in result.scanned_files}
    assert "TEST1.COB" in file_map
    assert file_map["TEST1.COB"].total_loc == 6
    assert file_map["TEST1.COB"].extension == ".COB"
    assert file_map["TEST1.COB"].path == "programs/TEST1.COB"

    assert "COPY1.CPY" in file_map
    assert file_map["COPY1.CPY"].total_loc == 3
    assert file_map["COPY1.CPY"].extension == ".CPY"

    # Verify directory summary
    assert len(result.directory_summary) >= 3
    dir_map = {d.directory: d for d in result.directory_summary}
    assert "programs" in dir_map
    assert dir_map["programs"].files_count == 1
    assert "copybooks" in dir_map
    assert dir_map["copybooks"].files_count == 1
    assert "db" in dir_map
    assert dir_map["db"].files_count == 1

@pytest.mark.asyncio
async def test_static_directory_subfolder_counts():
    settings = Settings(llm_provider="mock")
    files = [
        ScannedFileInput(name="A.CPY", path="Copybooks/A.CPY", content="01 A PIC X."),
        ScannedFileInput(name="B.CPY", path="Copybooks/B.CPY", content="01 B PIC X."),
        ScannedFileInput(name="MQ1.CPY", path="Copybooks\\MQ Copybooks/MQ1.CPY", content="01 MQ PIC X."),
        ScannedFileInput(name="STP1.COB", path="STPs/STP1.COB", content="PROCEDURE DIVISION."),
        ScannedFileInput(name="T1.SQL", path="Table definitions/T1.SQL", content="CREATE TABLE T1 (ID INT);"),
        ScannedFileInput(name="V1.SQL", path="Views/V1.SQL", content="CREATE VIEW V1 AS SELECT 1;")
    ]
    request = AnalyzeFolderRequest(files=files)
    result = await analyze_legacy_codebase(request, settings)

    assert result.files_count == 6
    dir_map = {d.directory: d.files_count for d in result.directory_summary}
    assert dir_map["Copybooks"] == 2
    assert dir_map["Copybooks\\MQ Copybooks"] == 1
    assert dir_map["STPs"] == 1
    assert dir_map["Table definitions"] == 1
    assert dir_map["Views"] == 1

