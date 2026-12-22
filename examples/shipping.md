# Shipping example (illustrative)

```mermaid
flowchart LR
    route["shipping.routes.ts"] --> controller["ShippingController"]
    controller --> usecase["CalculateShippingUseCase"]
    usecase --> packing["PackingService"]
    usecase --> port["ShippingPort"]
    port --> adapter["SuperFreteAdapter"]
```
