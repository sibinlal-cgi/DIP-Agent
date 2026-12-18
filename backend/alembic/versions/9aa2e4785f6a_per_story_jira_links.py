"""per-story jira links

Revision ID: 9aa2e4785f6a
Revises: c4b51d48f18e
Create Date: 2026-07-20 23:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '9aa2e4785f6a'
down_revision: Union[str, Sequence[str], None] = 'c4b51d48f18e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Existing rows were keyed on artifact_id alone (one link per whole
    # bundle) and can't be mapped to an individual story under the new
    # model; safe to discard app-side bookkeeping only, the Jira tickets
    # themselves are untouched.
    op.execute("DELETE FROM jira_links")
    op.drop_index(op.f('ix_jira_links_artifact_id'), table_name='jira_links')
    op.add_column('jira_links', sa.Column('story_id', sa.String(), nullable=False))
    op.create_index(op.f('ix_jira_links_artifact_id'), 'jira_links', ['artifact_id'], unique=False)
    op.create_index('ix_jira_links_artifact_id_story_id', 'jira_links', ['artifact_id', 'story_id'], unique=True)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index('ix_jira_links_artifact_id_story_id', table_name='jira_links')
    op.drop_index(op.f('ix_jira_links_artifact_id'), table_name='jira_links')
    op.drop_column('jira_links', 'story_id')
    op.create_index(op.f('ix_jira_links_artifact_id'), 'jira_links', ['artifact_id'], unique=True)
