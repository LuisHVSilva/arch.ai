# Frontend Architecture

- **Framework**: React 18 + TypeScript (strict) + Vite 6 + React Router 7.
- **State**: Zustand store (`front/src/stores/useStudioStore.ts`) managing theme, open tabs, active diagram, undo/redo stacks (up to 50 steps), selection, governance highlights, dirty/autosave status, and toasts.
- **API Layer**: Typed class-based `ApiClient` (`front/src/services/ApiClient.ts`) targeting `/api/v1/*` proxied to `http://127.0.0.1:3001`.
- **Styling**: Modular SCSS (`_tokens.scss`, `_layout.scss`, `_components.scss`, `main.scss`) with CSS custom properties for dark and light themes.
- **Diagram Rendering**:
  - `DiagramCanvas.tsx`: React Flow infinite canvas with specialized custom node compartments (layer accent bar, stereotype, attributes, methods, state pills, DDD dashed context border), snap-to-grid, minimap, search & layer filters.
  - `SequenceDiagramView.tsx`: Dedicated SVG Sequence Diagram renderer with participants, lifelines, activation bars, sync/async/return messages, and temporal order controls.
- **Services**: `LayoutService` (ELK.js horizontal/vertical layered layout) and `VisualExportService` (PNG/SVG export, safe `remark-html` Markdown preview, browser downloads).
