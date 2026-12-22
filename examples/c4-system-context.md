---
format: architecture-studio/1.0
title: C4 System Context
kind: c4
stage: AS-IS
---

# System Context Diagram

```mermaid
flowchart LR
    customer["Customer (Person)"] -->|places orders| platform["Order & Shipping Platform"]
    platform -->|charges cards| payment["Payment Gateway (External)"]
    platform -->|quotes freight| carrier["Carrier API (External)"]
```
