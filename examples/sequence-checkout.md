---
format: architecture-studio/1.0
title: Checkout Sequence Diagram
kind: sequence
stage: AS-IS
---

# Checkout Sequence

```mermaid
sequenceDiagram
    actor customer as Customer
    participant api as OrderAPI
    participant uc as PlaceOrderUseCase
    participant carrier as CarrierAPI
    customer->>api: POST /orders
    api->>uc: execute(command)
    uc->>carrier: quote(address)
    carrier-->>uc: shippingFee
    uc-->>api: OrderDto
    api-->>customer: 201 Created
```
