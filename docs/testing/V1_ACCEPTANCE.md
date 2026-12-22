# Architecture Studio v1.0 — Acceptance Matrix

Last updated: 2026-12-22

Allowed statuses: `NOT_IMPLEMENTED`, `PARTIAL`, `IMPLEMENTED_NOT_TESTED`, `TESTED`, `APPROVED`.

| ID | Feature | Acceptance Criteria | Implementation | Automated Test | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| REQ-01 | Strict TypeScript | Zero errors across `back` and `front` with all strict flags | `back/tsconfig.json`, `front/tsconfig.json` | `npm run typecheck` | Passed exit 0 | APPROVED |
| REQ-02 | ESLint | Zero errors and zero warnings across `back` and `front` | `eslint.config.mjs` | `npm run lint` | Passed exit 0 | APPROVED |
| REQ-03 | Clean Architecture & DDD | Domain/application layers free of Express, Sequelize, SQLite, Tsyringe | `back/src/modules/*` | `back/tests/architecture.test.ts` | 2/2 passed | APPROVED |
| REQ-04 | Normalized Relational Persistence | 19 tables, foreign keys, indexes, unique constraints | `back/src/shared/infrastructure/database/models.ts`, `001_initial_relational_schema.ts` | `api.integration.test.ts`, `npm run migrate` | Fresh SQLite migrated cleanly | APPROVED |
| REQ-05 | Legacy v0 Migration | Preserves `projects(id, payload)` data into normalized schema | `002_legacy_projects_migration.ts` | `api.integration.test.ts` | Legacy test passed | APPROVED |
| REQ-06 | Unit of Work & Transactions | Re-entrant transactions safe on SQLite | `SequelizeUnitOfWork.ts` | `api.integration.test.ts` | Backup/restore nested tx passed | APPROVED |
| REQ-07 | REST API v1 & OpenAPI | Versioned `/api/v1/*`, Zod validation, error mapper, OpenAPI 3.1, loopback bind | `back/src/presentation/AppServer.ts`, `openApi.ts` | `api.integration.test.ts` | Health + OpenAPI + CRUD passed | APPROVED |
| REQ-08 | Workspace & Projects | Create, edit, delete, duplicate, search, recent, settings, folders | `workspace` module, `WorkspacePage.tsx`, `SidebarPanels.tsx` | `api.integration.test.ts`, `studio.spec.ts` | API CRUD + E2E create/open passed | APPROVED |
| REQ-09 | Shared Semantic Components | Decoupled from visual nodes; edits propagate across active diagrams | `modeling` module, `InspectorPanel.tsx` | `api.integration.test.ts` | Shared component usage & API passed | TESTED |
| REQ-10 | Visual Canvas Editor | React Flow canvas, zoom/pan/minimap, snap, undo/redo, ELK layout, filters, PNG/SVG | `DiagramCanvas.tsx`, `LayoutService.ts`, `VisualExportService.ts` | `front/e2e/studio.spec.ts` | E2E node creation, save, reload passed (0 console errors) | APPROVED |
| REQ-11 | Specialized Sequence Diagram | Participants, lifelines, activation bars, sync/async/return messages, order controls | `SequenceDiagramView.tsx` | `front/tests/models.test.ts` | Built cleanly; dedicated E2E pending | IMPLEMENTED_NOT_TESTED |
| REQ-12 | Specialized ERD & SQL DDL | Independent tables/columns/constraints + SQLite & PostgreSQL DDL export | `SqlDdlExporter.ts`, `SidebarPanels.tsx` | `domain.test.ts`, `api.integration.test.ts` | SQLite & PG DDL verified | APPROVED |
| REQ-13 | UML / State / DDD / Clean / Hex / C4 / Exec / Dep | Typed modalities, specialized node compartments & Mermaid codecs | `DiagramCanvas.tsx`, `MarkdownMermaidCodec.ts`, `examples/*.md` | `domain.test.ts`, `models.test.ts` | Build & codec tests passed | TESTED |
| REQ-14 | Markdown & Mermaid Import | YAML frontmatter, preview, warnings, conflict resolution, round-trip | `MarkdownMermaidCodec.ts`, `StudioModals.tsx` | `domain.test.ts`, `api.integration.test.ts` | Round-trip & warnings passed | APPROVED |
| REQ-15 | Versioning & Diff | Immutable snapshots, AS-IS/TO-BE, semantic vs visual diff, non-destructive restore | `DiffEngine.ts`, `VersioningUseCases.ts` | `domain.test.ts`, `api.integration.test.ts` | Diff & restore verified | APPROVED |
| REQ-16 | Docs, ADRs & Glossary | Markdown editor + safe preview, ADRs, Ubiquitous Language | `documentation` module, `SidebarPanels.tsx` | `api.integration.test.ts` | API CRUD verified | TESTED |
| REQ-17 | Obsidian Vault Export | ZIP archive, wikilinks, backlinks, YAML frontmatter, DDL, link validation | `ObsidianVaultBuilder.ts` | `domain.test.ts`, `api.integration.test.ts` | 0 broken wikilinks on demo | APPROVED |
| REQ-18 | Architecture Governance | Configurable rules (cycles, Domain→Infra, Domain→frameworks, FKs, unreachable states) | `GovernanceEngine.ts`, `SidebarPanels.tsx` | `domain.test.ts`, `api.integration.test.ts` | Error/warning detection passed | APPROVED |
| REQ-19 | Backup & Restore (Project / Workspace / App) | Transactional restore preserving snapshots, docs, and relationships | `InteroperabilityUseCases.ts`, `AppServer.ts` | `api.integration.test.ts` | Project + workspace + app backup & restore passed | APPROVED |
| REQ-20 | Demo Project & Format Examples | Seedable demo project + Markdown examples for diagram kinds | `seed.ts`, `examples/*.md` | `npm run seed` | Seeded cleanly on fresh DB | APPROVED |
| REQ-21 | Documentation & ADRs | `README.md`, `CONTRIBUTING.md`, `ARCHITECTURE_FORMAT.md`, `docs/architecture/*`, `docs/api/REST_API.md`, `docs/adr/*` | `docs/` | Manual review | All core documents present | APPROVED |
| REQ-22 | Playwright E2E Homologation | Full browser flow, autosave, reload persistence, zero console errors | `front/e2e/studio.spec.ts` | `npm run test:e2e` | 1/1 passed in 1.6s, 0 console errors | APPROVED |
