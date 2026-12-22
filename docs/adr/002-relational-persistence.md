# ADR 002 — Relational Persistence & Re-entrant Unit of Work

Status: Accepted (supersedes provisional ADR 001).

## Context
The initial v0 prototype stored entire project aggregates as a single JSON blob inside `projects(id, payload)`. That prevented relational querying, referential integrity, shared components, and versioned migrations.

## Decision
Replace blob storage with 19 normalized relational tables managed by `MigrationRunner` (`001_initial_relational_schema`, `002_legacy_projects_migration`), preserving legacy rows as `legacy_projects_v0`. Introduce a re-entrant `SequelizeUnitOfWork` backed by `AsyncLocalStorage` so nested transactional operations join the active transaction safely on SQLite.

## Consequences
Full foreign-key enforcement (`PRAGMA foreign_keys = ON`), optimistic concurrency (`revision`), clean PostgreSQL migration path, and safe legacy upgrades.
