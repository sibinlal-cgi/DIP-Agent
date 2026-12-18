from typing import Literal

from pydantic import BaseModel

JiraPushMode = Literal["separate", "single"]


class JiraPushRequest(BaseModel):
    mode: JiraPushMode


class JiraPushResponse(BaseModel):
    story_id: str
    issue_key: str
    issue_url: str
    already_existed: bool
