# Database Architecture & Migration Strategy

Architecture Studio v1.0 uses SQLite as its default local relational engine via Sequelize, with 19 normalized tables replacing the legacy single JSON blob table.

## Core Tables
- `schema_migrations` (versioned migration ledger)
- `workspaces`, `projects`, `project_settings`, `folders`
- `diagrams`, `architecture_components`, `component_attributes`, `component_methods`, `component_relationships`
- `diagram_nodes`, `diagram_edges`
- `database_tables`, `database_columns`, `database_constraints`
- `diagram_versions` (immutable JSON snapshots)
- `documentation_pages`, `architecture_decisions`, `glossary_terms`, `architecture_rules`

## Legacy Migration
Migration `002_legacy_projects_migration` detects the legacy v0 `projects(id, payload)` table, preserves it as `legacy_projects_v0`, and migrates rows idempotently into the normalized schema.

## SQLite Particularities & PostgreSQL Migration Path
- SQLite requires `PRAGMA foreign_keys = ON` per connection (enabled in `DatabaseConnection.open`).
- Nested transactions fail in SQLite; `SequelizeUnitOfWork` uses `AsyncLocalStorage` so nested calls safely join the active transaction.
- To target PostgreSQL: set `DATABASE_URL=postgres://user:pass@host:5432/archstudio`, install `pg`, and run `npm run migrate`.
