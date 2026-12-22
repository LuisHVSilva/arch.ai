# Context Map

Architecture Studio v1.0 is implemented as a modular monolith with six bounded contexts:

```mermaid
flowchart LR
    ws["Workspace Context"] --> mod["Modeling Context"]
    mod --> ver["Versioning Context"]
    mod --> gov["Governance Context"]
    mod --> doc["Documentation Context"]
    ws --> interop["Interoperability Context"]
    mod --> interop
    ver --> interop
    doc --> interop
    gov --> interop
```

- **Shared Kernel (`back/src/shared/`)**: Domain error hierarchy, shared enums/constants, `IdentifierGuard`, `IUnitOfWork`, `IClock`, `IIdGenerator`, `ILogger`.
- **Workspace → Modeling**: Modeling aggregates are scoped by `projectId` (`ON DELETE CASCADE`).
- **Versioning → Modeling**: Captures immutable snapshots of live diagrams; restore creates a pre-restore backup snapshot before updating graph state.
- **Governance → Modeling**: Evaluates rules strictly against modeled semantic components, relationships, database tables, and state diagrams.
- **Interoperability**: Orchestrates Markdown/YAML/Mermaid codecs, Obsidian Vault generation, and versioned JSON backup/restore across all contexts.
