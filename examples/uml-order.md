---
format: architecture-studio/1.0
title: Order UML Class Diagram
kind: uml
stage: AS-IS
---

# Order Domain Model

```mermaid
classDiagram
    class Order {
        +OrderId id
        -OrderStatus status
        +confirm() void
        +addItem() void
    }
    class Money {
        +number amount
        +string currency
    }
    class IOrderRepository {
        +save() void
    }
    Order --* Money : total
    Order --> IOrderRepository : persisted via
```
