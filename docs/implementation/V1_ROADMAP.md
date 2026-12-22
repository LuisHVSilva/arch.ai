# Architecture Studio v1.0 — Implementation Roadmap

## 1. Initial Repository Audit

### Existing Prototype
- **Backend (`back/`)**: Express 4 + Sequelize 6 + SQLite 3 + Zod 3. Single table `projects(id, payload TEXT)` storing entire project aggregates as JSON. Four endpoints (`GET /api/health`, `GET /api/projects`, `PUT /api/projects/:id`, `DELETE /api/projects/:id`). Manual DI, no migrations table, no Unit of Work, no optimistic concurrency, 2 basic `node:test` tests.
- **Frontend (`front/`)**: React 18 + Vite 6 + `@xyflow/react` 12 + `elkjs` + `jszip` + `html-to-image` + SCSS. Single `main.tsx` monolith with browser `prompt()`/`confirm()`/`alert()` dialogs, basic Mermaid `flowchart` import/export, flat diagram list, no specialized node renderers, no routing, no state store, no dark/light theme toggle, no tests.
- **Docs & Examples**: Brief `README.md`, `AGENTS.md`, `docs/adr/001-persistence.md`, `docs/ARCHITECTURE_FORMAT.md` (v0), `examples/shipping.md`.

### Key Gaps vs v1.0 Requirements
1. Normalized relational persistence (19+ entities, migrations, FKs, indexes, unique constraints, concurrency control, Unit of Work).
2. Modular monolith with bounded contexts (`workspace`, `modeling`, `versioning`, `documentation`, `governance`, `interoperability`), strict Clean Architecture / Hexagonal layers, Tsyringe DI, zero ORM/HTTP imports in domain.
3. Full strict TypeScript compiler options in both `back` and `front`.
4. Complete versioned REST API (`/api/v1/...`), validation, centralized error handling, pagination/filter/sort/search, OpenAPI 3.1 spec, security hardening (loopback default, CORS, size limits, path traversal protection, safe import).
5. Semantic modeling engine decoupled from visual representation (reusable components across diagrams, attributes, methods, DB tables/columns/constraints, relationships).
6. Specialized diagrams: Execution Flow, Dependency Graph, UML Class, ERD (with SQLite/PostgreSQL DDL export), Sequence, State Machine, Clean Architecture, Hexagonal Architecture, DDD Context Map, C4 Model, Free Diagram.
7. Rich Markdown/YAML frontmatter/Mermaid importer with preview, warnings, unsupported syntax preservation, conflict resolution, and complete format specification.
8. Versioning with immutable snapshots, AS-IS/TO-BE/Baseline/Draft, restore creating new revision, semantic & visual diff.
9. Documentation module (Markdown editor/preview, ADRs, Ubiquitous Language glossary, backlinks, tags, search).
10. Obsidian Vault ZIP export with complete folder structure, YAML frontmatter, wikilinks, backlinks, Mermaid diagrams, and link integrity checks.
11. Configurable Architecture Governance engine with severity levels, exceptions, and diagram jump-to-issue.
12. Backup/restore (project, workspace, full app) with transactional validation and conflict handling.
13. Professional IDE-like UI (SCSS design tokens, dark/light themes, React Router, Zustand, Lucide icons, resizable panels, command palette, shortcuts, undo/redo, context menus, toasts, modals).
14. Automated tests: unit, integration (isolated SQLite), migration, architectural dependency rules, round-trip, API (Supertest), and E2E (Playwright).

## 2. Ordered Implementation Phases

| Phase | Scope | Dependencies |
| --- | --- | --- |
| 1 | Roadmap, progress tracking, strict `tsconfig.json`, dependency installation | None |
| 2 | Backend shared kernel, DI container, config, errors, logger, database factory, versioned migrations, relational models, Unit of Work | Phase 1 |
| 3 | Backend bounded contexts (`workspace`, `modeling`, `versioning`, `documentation`, `governance`, `interoperability`), REST API v1, OpenAPI | Phase 2 |
| 4 | Frontend design system, stores, API client, routing, React Flow canvas, specialized diagram editors, panels, modals, interoperability | Phase 3 |
| 5 | Complete documentation, `ARCHITECTURE_FORMAT.md`, ADRs, API docs, `examples/`, demo seed | Phase 3–4 |
| 6 | Automated test suites (unit, integration, arch rules, API, E2E), builds, homologation, acceptance checklist | Phase 2–5 |
