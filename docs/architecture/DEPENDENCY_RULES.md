# Dependency Rules

Automated enforcement lives in `back/tests/architecture.test.ts`.

| Layer | Allowed Dependencies | Forbidden Dependencies |
| --- | --- | --- |
| `domain/` | Standard TS + shared domain types/errors | `express`, `sequelize`, `sqlite3`, `tsyringe`, `infrastructure/`, `presentation/` |
| `application/` | `domain/` + `shared/application/` ports | `express`, `sequelize`, `sqlite3`, `infrastructure/`, `presentation/` |
| `infrastructure/` | `domain/` + `application/` ports + Sequelize/OS adapters | `presentation/` |
| `presentation/` | All layers (composition root in `container.ts`) | Direct SQL queries |
