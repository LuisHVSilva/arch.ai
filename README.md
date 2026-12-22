# Architecture Studio v1.0

Local-first software architecture modeling, documentation, versioning, governance, and Obsidian export platform.

## Stack

- **Backend (`back/`)**: Node.js 22, Express 4, TypeScript (strict), Sequelize 6, SQLite 3 (PostgreSQL-ready), Tsyringe, Reflect Metadata, Zod, JSZip, Vitest, Supertest.
- **Frontend (`front/`)**: React 18, Vite 6, TypeScript (strict), SCSS (dark/light design tokens), React Flow (`@xyflow/react`), ELK.js, Zustand, React Router 7, Lucide React, Remark, Mermaid, JSZip, Vitest, Playwright.

## Quick Start

Requires Node.js 22+ and npm. From repository root:

```sh
npm install
npm run migrate
npm run seed       # optional: adds demo project
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://127.0.0.1:3001/api/v1/health`
- OpenAPI 3.1 Spec: `http://127.0.0.1:3001/api/v1/openapi.json`

## Environment Variables (Backend)

| Variable | Default | Description |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Loopback-only bind interface |
| `PORT` | `3001` | HTTP server port |
| `SQLITE_PATH` | `studio.sqlite` | SQLite database file path |
| `DATABASE_URL` | _unset_ | Optional PostgreSQL connection URL |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed CORS origins |
| `JSON_BODY_LIMIT` | `25mb` | Maximum JSON payload size |
| `SEED_DEMO` | `false` | Set `true` to seed demo project on boot |

## Commands

```sh
npm run typecheck   # Strict TypeScript checks across back & front
npm run build       # Production builds for back & front
npm test            # Unit, integration, and architecture tests
npm run migrate     # Apply pending database migrations
npm run seed        # Insert demo project idempotently
```

## Key Features

- **Workspace & Project Management**: Create, duplicate, delete, search, organize into folders, configure per-project settings, backup/restore JSON.
- **Semantic Modeling Engine**: Shared components and relationships independent of visual node placement across diagrams; updates propagate across active diagrams while historical snapshots stay immutable.
- **Visual Editor**: React Flow infinite canvas, snap-to-grid, minimap, ELK.js auto-layout (horizontal/vertical), undo/redo, search & layer filters, PNG/SVG export, Command Palette (`Ctrl+K`), autosave.
- **Specialized Diagrams**: Execution Flow, Dependency Graph, UML Class, ERD (with SQLite & PostgreSQL DDL export), Sequence, State Machine, Clean Architecture, Hexagonal, DDD Context Map, C4 Model, Free Diagram.
- **Interoperability**: Markdown/YAML frontmatter/Mermaid preview & import with warnings and conflict resolution; lossless `architecture-json` round-trip.
- **Versioning**: Immutable snapshots, AS-IS/TO-BE/Baseline/Draft, semantic vs visual diff, non-destructive restore.
- **Documentation**: Markdown pages with safe preview, ADRs, Ubiquitous Language glossary.
- **Obsidian Vault Export**: Complete ZIP archive with folder structure, YAML frontmatter, wikilinks, backlinks, Mermaid diagrams, SQL DDL, and link integrity validation.
- **Architecture Governance**: Configurable rules (cycles, Domain→Infra, Domain→frameworks, invalid FKs, unreachable states) with jump-to-highlight on the canvas.

## Real Limitations (v1.0)

- Local single-user application; no remote authentication, real-time collaboration, or cloud hosting.
- Governance validates the **modeled architecture only**; automated static analysis of source-code repositories is not implemented in v1.0.
- Bidirectional live sync with Obsidian is not implemented (one-way Vault ZIP export only).
- PostgreSQL compatibility is designed in configuration, migrations, and DDL export, but tested in CI against SQLite.
