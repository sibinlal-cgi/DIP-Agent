from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.logging_config import configure_logging
from app.routers import artifacts, dependency_graph, developers, features, health, jira, mock_jira, pages, workflows, legacy_assistant

configure_logging()

app = FastAPI(title="Domain Intelligence Platform — Phase 1", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4200", "http://localhost:4201"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(pages.router)
app.include_router(artifacts.router)
app.include_router(jira.router)
app.include_router(mock_jira.router)
app.include_router(workflows.router)
app.include_router(dependency_graph.router)
app.include_router(developers.router)
app.include_router(features.router)
app.include_router(legacy_assistant.router)
