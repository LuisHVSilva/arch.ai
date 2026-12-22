---
format: architecture-studio/1.0
title: Clean Architecture Layers
kind: clean
stage: AS-IS
---

# Clean Architecture Dependency Flow

```mermaid
flowchart LR
    route["HTTP Route (Presentation)"] --> controller["OrderController (Presentation)"]
    controller --> usecase["PlaceOrderUseCase (Application)"]
    usecase --> entity["Order Aggregate (Domain)"]
    usecase --> port["IOrderRepository (Application)"]
    adapter["SqlOrderRepository (Infrastructure)"] -.->|implements| port
```
