# Domain Model

## Core Aggregates & Entities
- **Workspace** (`Workspace`): Groups related projects under a single local workspace.
- **Project** (`Project`): Aggregate root with `name`, `description`, `tags`, `revision` (optimistic concurrency), `lastOpenedAt`, and per-project `ProjectSettings`.
- **Folder** (`Folder`): Hierarchical tree node inside a project (`parentId` self-reference prevented).
- **ArchitectureComponent** (`ArchitectureComponent`): Reusable semantic building block with `stableKey`, `componentType`, `layer`, `moduleName`, `stereotype`, `sourcePath`, `tags`, structured `attributes`, and `methods`.
- **ComponentRelationship**: Directed semantic edge connecting two components (`relationshipType`, `label`, `multiplicitySource`, `multiplicityTarget`).
- **Diagram** (`Diagram`): Visual view container (`kind`, `stage`, `folderId`, `notes`, `revision`). Owns visual `DiagramNode` and `DiagramEdge` placements referencing shared semantic components and relationships.
- **DatabaseTable**: Independent relational table model (`schemaName`, `tableName`, `columns`, `constraints`) exported to SQLite/PostgreSQL DDL.
- **DiagramVersion**: Immutable snapshot (`versionName`, `versionNumber`, `stage`, `scope`, `snapshotJson`).
- **DocumentationPage**, **ArchitectureDecision (ADR)**, **GlossaryTerm**: Architectural knowledge linked to components and diagrams.
- **ArchitectureRule**: Configurable governance rule (`NO_CIRCULAR_DEPENDENCY`, `DOMAIN_NO_INFRASTRUCTURE`, `DOMAIN_NO_FRAMEWORK`, `FORBIDDEN_LAYER_DEPENDENCY`, `VALID_FOREIGN_KEY`, `UNREACHABLE_STATE`, etc.).
