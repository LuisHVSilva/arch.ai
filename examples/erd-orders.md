---
format: architecture-studio/1.0
title: Orders Database ERD
kind: erd
stage: AS-IS
---

# Orders Schema

```mermaid
erDiagram
    orders ||--o{ order_items : "contains"
    customers ||--o{ orders : "places"
```
