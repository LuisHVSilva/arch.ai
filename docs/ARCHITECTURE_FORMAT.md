# Architecture Studio Format Specification v1.0

This document defines the portable Markdown + YAML frontmatter + Mermaid format accepted and exported by Architecture Studio v1.0. Any AI assistant (Codex, Gemini, Claude, etc.) or engineer can generate compatible `.md` or `.mmd` files without direct API integration.

## 1. Document Structure

```markdown
---
format: architecture-studio/1.0
title: Order Execution Flow
kind: execution
stage: AS-IS
---

# Optional Documentation Section

Narrative documentation preserved as a linked Note page upon import.

```mermaid
flowchart LR
    route["POST /orders"] --> controller["OrderController"]
```
```

### Supported Frontmatter Keys
| Key | Values | Default |
| --- | --- | --- |
| `format` | `architecture-studio/1.0` | optional |
| `id` | Stable identifier | auto-generated |
| `title` | Diagram title | filename |
| `kind` | `execution`, `dependency`, `uml`, `erd`, `sequence`, `state`, `clean`, `hexagonal`, `ddd`, `c4`, `free` | inferred from Mermaid header |
| `stage` | `AS-IS`, `TO-BE`, `BASELINE`, `DRAFT` | `AS-IS` |

## 2. Supported Mermaid Grammars

1. **Flowchart / Execution / Dependency / Clean / Hexagonal / DDD / C4** (`flowchart LR` / `graph TD`)
   - Node: `id["Label"]` or `id`
   - Edge: `a --> b`, `a -->|label| b`, `a -.-> b`, `a ==> b`
2. **UML Class Diagram** (`classDiagram`)
   - Class block with visibility (`+`, `-`, `#`, `~`), attributes (`+string id`), methods (`+confirm() void`)
   - Relationships: `<|--` (Inheritance), `..|>` / `<|..` (Implementation), `--*` (Composition), `--o` (Aggregation), `-->` / `--` (Association)
3. **Database ERD** (`erDiagram`)
   - Entity relationships: `orders ||--o{ order_items : "contains"`
4. **Sequence Diagram** (`sequenceDiagram`)
   - Participants: `participant api as OrderAPI` / `actor user as Customer`
   - Messages: `user->>api: POST /orders`, `api-->>user: 201 Created`
5. **State Machine** (`stateDiagram-v2` / `stateDiagram`)
   - Transitions: `[*] --> Draft`, `Draft --> Confirmed : confirm()`

## 3. Lossless Round-Trip (`architecture-json`)

Native exports append a fenced ````architecture-json```` block containing the complete serialized semantic representation (`components`, `relationships`, `attributes`, `methods`, `multiplicity`). When present on import, this block takes precedence over Mermaid syntax for lossless round-tripping.

## 4. Safety & Unsupported Syntax
- Raw HTML and scripts are never executed during import or preview.
- Unsupported Mermaid statements are **preserved** in diagram metadata and reported as warnings with line numbers.
