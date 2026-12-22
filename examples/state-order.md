---
format: architecture-studio/1.0
title: Order Lifecycle State Machine
kind: state
stage: AS-IS
---

# Order States

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Confirmed : confirm()
    Confirmed --> Shipped : dispatch()
    Shipped --> Delivered : deliver()
    Delivered --> [*]
```
