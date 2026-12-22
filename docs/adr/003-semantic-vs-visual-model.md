# ADR 003 — Separation of Semantic Model and Visual Representation

Status: Accepted.

## Context
In Draw.io-style tools, nodes own their own text and properties. If the same service or entity appears in multiple diagrams, edits diverge silently.

## Decision
Model semantic concepts (`ArchitectureComponent`, `ComponentRelationship`) independently of visual placements (`DiagramNode`, `DiagramEdge`). Editing a shared component updates all active diagrams referencing it, while historical snapshots (`DiagramVersion`) remain immutable JSON captures.

## Consequences
Consistent multi-view architecture modeling (C4, Execution Flow, UML, Dependency Graph) with accurate impact analysis (`GET /components/:id/usage`) and clean separation from React Flow.
