---
format: architecture-studio/1.0
title: E-Commerce DDD Context Map
kind: ddd
stage: AS-IS
---

# Bounded Context Relationships

```mermaid
flowchart LR
    identity["Identity Context"] -->|Open Host Service| orders["Orders Context"]
    orders -->|Customer/Supplier| payments["Payments Context"]
    orders -->|Event Publication| shipping["Shipping Context"]
    shipping -->|Anti-Corruption Layer| carrier["Carrier External System"]
```
