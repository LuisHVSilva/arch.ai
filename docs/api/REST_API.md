# REST API v1 Reference

Base URL: `http://127.0.0.1:3001/api/v1` (machine-readable OpenAPI 3.1 spec at `GET /api/v1/openapi.json`).

| Method | Path | Description |
| --- | --- | --- |
| GET | `/health` | Service health and format version |
| GET | `/openapi.json` | OpenAPI 3.1 specification |
| GET/POST | `/workspaces` | List / create workspaces |
| PATCH/DELETE | `/workspaces/:id` | Update / delete workspace |
| GET | `/workspaces/:workspaceId/backup` | Download workspace JSON backup |
| GET/POST | `/projects` | List (paginated/filtered) / create projects |
| GET | `/projects/recent` | List recently opened projects |
| GET/PATCH/DELETE | `/projects/:projectId` | Get / update (with `expectedRevision`) / delete project |
| POST | `/projects/:projectId/duplicate` | Deep-clone project |
| PUT | `/projects/:projectId/settings` | Update project settings |
| GET/POST | `/projects/:projectId/folders` | List / create folders |
| PATCH/DELETE | `/folders/:folderId` | Update / delete folder |
| GET/POST | `/projects/:projectId/diagrams` | List / create diagrams |
| GET/PUT/DELETE | `/diagrams/:diagramId` | Get detail / save graph transactionally / delete |
| POST | `/diagrams/:diagramId/duplicate` | Duplicate diagram (e.g. TO-BE) |
| GET | `/diagrams/:diagramId/export?format=markdown\|mermaid` | Export diagram |
| GET/POST | `/projects/:projectId/components` | List / create shared components |
| PATCH/DELETE | `/components/:componentId` | Update (propagates across active diagrams) / delete |
| GET | `/components/:componentId/usage` | List diagrams referencing component |
| GET/POST | `/projects/:projectId/relationships` | List / create semantic relationships |
| PATCH/DELETE | `/relationships/:relationshipId` | Update / delete relationship |
| GET/POST | `/projects/:projectId/tables` | List / create ERD database tables |
| PATCH/DELETE | `/tables/:tableId` | Update / delete table |
| GET | `/projects/:projectId/ddl?dialect=sqlite\|postgresql` | Export SQL DDL |
| GET | `/projects/:projectId/versions` | List snapshots |
| POST | `/diagrams/:diagramId/versions` | Create immutable snapshot |
| GET | `/versions/:versionId/compare` | Semantic & visual diff |
| POST | `/versions/:versionId/restore` | Non-destructive restore |
| GET/POST | `/projects/:projectId/docs` | List / create docs |
| PATCH/DELETE | `/docs/:pageId` | Update / delete doc |
| GET/POST | `/projects/:projectId/adrs` | List / create ADRs |
| PATCH/DELETE | `/adrs/:adrId` | Update / delete ADR |
| GET/POST | `/projects/:projectId/glossary` | List / create Ubiquitous Language terms |
| PATCH/DELETE | `/glossary/:termId` | Update / delete term |
| GET/POST | `/projects/:projectId/rules` | List / create governance rules |
| PATCH/DELETE | `/rules/:ruleId` | Update / delete rule |
| POST | `/projects/:projectId/governance/evaluate` | Evaluate rules |
| POST | `/import/preview` | Preview Markdown/Mermaid import |
| POST | `/import/markdown` | Import Markdown/Mermaid |
| GET | `/projects/:projectId/backup` | Download project JSON backup |
| GET | `/backup/application` | Download full application backup |
| POST | `/backup/restore` | Transactional restore (project/workspace/application) |
| GET | `/projects/:projectId/export/obsidian` | Download Obsidian Vault ZIP |
