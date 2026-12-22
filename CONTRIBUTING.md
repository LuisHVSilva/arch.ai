# Contributing to Architecture Studio

## Standards
- Strict TypeScript enabled across both `back` and `front` (`noImplicitAny`, `strictNullChecks`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitOverride`, `useUnknownInCatchVariables`).
- No `any`, `@ts-ignore`, or `@ts-nocheck`.
- Backend follows modular monolith Clean Architecture / Hexagonal DDD (`domain`, `application`, `infrastructure`, `presentation`).
- Domain layer must not import Express, Sequelize, SQLite, Tsyringe, infrastructure, or presentation.
- Run `npm run typecheck`, `npm run build`, and `npm test` before submitting changes.
