---
format: architecture-studio/1.0
title: Module Dependency Graph
kind: dependency
stage: AS-IS
---

# Structural Code Dependencies

```mermaid
flowchart LR
    presentation["presentation/AppServer.ts"] --> workspace["modules/workspace"]
    presentation --> modeling["modules/modeling"]
    modeling --> shared["shared/domain"]
    versioning["modules/versioning"] --> modeling
    governance["modules/governance"] --> modeling
    interop["modules/interoperability"] --> modeling
```
