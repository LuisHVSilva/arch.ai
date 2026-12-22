# Backend Architecture

- **Runtime**: Node.js 22 + Express 4 + TypeScript (strict) + Tsyringe + Reflect Metadata.
- **Persistence**: Sequelize 6 + SQLite 3 (WAL mode, `PRAGMA foreign_keys = ON`) with PostgreSQL-ready connection factory (`DATABASE_URL`).
- **Migrations**: Versioned `MigrationRunner` with `schema_migrations` ledger; `001_initial_relational_schema` and `002_legacy_projects_migration`.
- **Transaction Management**: Re-entrant `SequelizeUnitOfWork` backed by `AsyncLocalStorage`, preventing nested SQLite transaction errors.
- **Composition Root**: `DependencyContainer.build()` registers infrastructure adapters via Tsyringe and returns typed use-case services to `AppServer`.
- **Security**: Loopback-only binding (`127.0.0.1`) by default, configurable CORS, JSON payload limit (`25mb`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, safe relative-path validation preventing traversal attacks.
