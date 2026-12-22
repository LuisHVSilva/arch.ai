---
format: architecture-studio/1.0
title: Hexagonal Shipping Architecture
kind: hexagonal
stage: AS-IS
---

# Hexagonal Ports & Adapters

```mermaid
flowchart LR
    rest["REST Controller (Driving Adapter)"] --> inport["ICalculateShipping (Inbound Port)"]
    inport --> core["Shipping Core (Domain)"]
    core --> outport["ICarrierPort (Outbound Port)"]
    carrier["CarrierHttpAdapter (Driven Adapter)"] -.->|implements| outport
    carrier --> ext["External Carrier API"]
```
