# Architecture Overview

Architecture Studio is organized as two independent npm workspaces:

- `back/`: Modular monolith REST API applying Clean Architecture, Hexagonal Ports & Adapters, and tactical DDD.
- `front/`: React + TypeScript + Vite single-page editor using React Flow, ELK.js, Zustand, and SCSS design tokens.

## Bounded Contexts (Backend)
1. **Workspace** (`back/src/modules/workspace/`): Workspaces, Projects, Folders, Project Settings.
2. **Modeling** (`back/src/modules/modeling/`): Diagrams, Shared Semantic Components, Attributes, Methods, Relationships, Visual Nodes/Edges, Database Tables/Columns/Constraints, SQL DDL Exporter.
3. **Versioning** (`back/src/modules/versioning/`): Immutable Snapshots, Semantic vs Visual `DiffEngine`, Non-destructive Restore.
4. **Documentation** (`back/src/modules/documentation/`): Documentation Pages, ADRs, Ubiquitous Language Glossary.
5. **Governance** (`back/src/modules/governance/`): Configurable Architecture Rules and `GovernanceEngine`.
6. **Interoperability** (`back/src/modules/interoperability/`): Markdown/YAML/Mermaid codec, Obsidian Vault builder, Backup/Restore envelopes.
