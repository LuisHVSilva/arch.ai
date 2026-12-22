import { create } from 'zustand';
import type {
  DiagramDetailDto,
  DiagramDto,
  FolderDto,
  ProjectDto,
  ProjectSettingsDto,
} from '../types/models';

export interface ToastItem {
  readonly id: string;
  readonly message: string;
  readonly kind: 'info' | 'success' | 'warning' | 'error';
}

export type LeftTab = 'explorer' | 'components' | 'database' | 'docs' | 'adrs' | 'glossary' | 'versions' | 'governance';

interface StudioState {
  theme: 'dark' | 'light';
  leftTab: LeftTab;
  leftCollapsed: boolean;
  rightCollapsed: boolean;
  commandPaletteOpen: boolean;
  activeProject: ProjectDto | null;
  projectSettings: ProjectSettingsDto | null;
  folders: FolderDto[];
  diagrams: DiagramDto[];
  openTabIds: string[];
  activeDiagram: DiagramDetailDto | null;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  highlightedComponentIds: string[];
  dirty: boolean;
  savingStatus: 'idle' | 'saving' | 'saved' | 'error';
  undoStack: DiagramDetailDto[];
  redoStack: DiagramDetailDto[];
  toasts: ToastItem[];
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  setLeftTab: (tab: LeftTab) => void;
  toggleLeft: () => void;
  toggleRight: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setProjectContext: (project: ProjectDto | null, settings: ProjectSettingsDto | null, folders: FolderDto[], diagrams: DiagramDto[]) => void;
  setActiveDiagram: (detail: DiagramDetailDto | null, pushTab?: boolean) => void;
  mutateActiveDiagram: (updater: (current: DiagramDetailDto) => DiagramDetailDto, recordUndo?: boolean) => void;
  undo: () => void;
  redo: () => void;
  closeTab: (diagramId: string) => void;
  setSelection: (nodeId: string | null, edgeId: string | null) => void;
  setHighlightedComponents: (ids: string[]) => void;
  setSavingStatus: (status: StudioState['savingStatus'], dirty?: boolean) => void;
  pushToast: (message: string, kind?: ToastItem['kind']) => void;
  dismissToast: (id: string) => void;
}

/**
 * Centralized Zustand store managing editor state, tabs, undo/redo history, theme, and notifications.
 */
export const useStudioStore = create<StudioState>((set, get) => ({
  theme: (localStorage.getItem('arch-studio-theme') as 'dark' | 'light') || 'dark',
  leftTab: 'explorer',
  leftCollapsed: false,
  rightCollapsed: false,
  commandPaletteOpen: false,
  activeProject: null,
  projectSettings: null,
  folders: [],
  diagrams: [],
  openTabIds: [],
  activeDiagram: null,
  selectedNodeId: null,
  selectedEdgeId: null,
  highlightedComponentIds: [],
  dirty: false,
  savingStatus: 'idle',
  undoStack: [],
  redoStack: [],
  toasts: [],

  setTheme: (theme) => {
    localStorage.setItem('arch-studio-theme', theme);
    document.documentElement.dataset.theme = theme;
    set({ theme });
  },
  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    get().setTheme(next);
  },
  setLeftTab: (leftTab) => set({ leftTab, leftCollapsed: false }),
  toggleLeft: () => set((s) => ({ leftCollapsed: !s.leftCollapsed })),
  toggleRight: () => set((s) => ({ rightCollapsed: !s.rightCollapsed })),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setProjectContext: (activeProject, projectSettings, folders, diagrams) =>
    set({ activeProject, projectSettings, folders, diagrams }),
  setActiveDiagram: (detail, pushTab = true) =>
    set((s) => {
      if (!detail) {
        return { activeDiagram: null, selectedNodeId: null, selectedEdgeId: null, undoStack: [], redoStack: [], dirty: false };
      }
      const tabs =
        pushTab && !s.openTabIds.includes(detail.diagram.id)
          ? [...s.openTabIds, detail.diagram.id]
          : s.openTabIds;
      return {
        activeDiagram: detail,
        openTabIds: tabs,
        selectedNodeId: null,
        selectedEdgeId: null,
        undoStack: [],
        redoStack: [],
        dirty: false,
        savingStatus: 'saved',
      };
    }),
  mutateActiveDiagram: (updater, recordUndo = true) =>
    set((s) => {
      if (!s.activeDiagram) return s;
      const next = updater(s.activeDiagram);
      const nextUndo = recordUndo ? [...s.undoStack.slice(-49), structuredClone(s.activeDiagram)] : s.undoStack;
      return {
        activeDiagram: next,
        undoStack: nextUndo,
        redoStack: recordUndo ? [] : s.redoStack,
        dirty: true,
        savingStatus: 'idle',
      };
    }),
  undo: () =>
    set((s) => {
      if (!s.activeDiagram || s.undoStack.length === 0) return s;
      const previous = s.undoStack[s.undoStack.length - 1]!;
      return {
        activeDiagram: previous,
        undoStack: s.undoStack.slice(0, -1),
        redoStack: [structuredClone(s.activeDiagram), ...s.redoStack.slice(0, 49)],
        dirty: true,
      };
    }),
  redo: () =>
    set((s) => {
      if (!s.activeDiagram || s.redoStack.length === 0) return s;
      const next = s.redoStack[0]!;
      return {
        activeDiagram: next,
        undoStack: [...s.undoStack, structuredClone(s.activeDiagram)],
        redoStack: s.redoStack.slice(1),
        dirty: true,
      };
    }),
  closeTab: (diagramId) =>
    set((s) => ({
      openTabIds: s.openTabIds.filter((id) => id !== diagramId),
      activeDiagram: s.activeDiagram?.diagram.id === diagramId ? null : s.activeDiagram,
    })),
  setSelection: (selectedNodeId, selectedEdgeId) => set({ selectedNodeId, selectedEdgeId }),
  setHighlightedComponents: (highlightedComponentIds) => set({ highlightedComponentIds }),
  setSavingStatus: (savingStatus, dirty) =>
    set((s) => ({ savingStatus, dirty: dirty !== undefined ? dirty : s.dirty })),
  pushToast: (message, kind = 'info') => {
    const id = crypto.randomUUID();
    set((s) => ({ toasts: [...s.toasts, { id, message, kind }] }));
    window.setTimeout(() => get().dismissToast(id), 4000);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
