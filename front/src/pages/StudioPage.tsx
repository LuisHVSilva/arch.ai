import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  BookOpen,
  Boxes,
  Command,
  Database,
  Download,
  FileText,
  FolderTree,
  GitBranch,
  History,
  LayoutGrid,
  Moon,
  PanelLeft,
  PanelRight,
  Plus,
  Redo2,
  Save,
  ShieldCheck,
  Sun,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { DiagramCanvas } from '../components/DiagramCanvas';
import { InspectorPanel } from '../components/InspectorPanel';
import { SequenceDiagramView } from '../components/SequenceDiagramView';
import { SidebarPanels } from '../components/SidebarPanels';
import {
  CommandPalette,
  ConfirmDialog,
  ImportMarkdownModal,
  NewDiagramModal,
} from '../components/StudioModals';
import { ApiClient } from '../services/ApiClient';
import { LayoutService } from '../services/LayoutService';
import { VisualExportService } from '../services/VisualExportService';
import { useStudioStore, type LeftTab } from '../stores/useStudioStore';
import {
  DIAGRAM_KIND_LABELS,
  LAYERS,
  type ArchitectureComponentDto,
  type DiagramDetailDto,
} from '../types/models';

const ACTIVITY_ITEMS: readonly { id: LeftTab; label: string; icon: React.ReactNode }[] = [
  { id: 'explorer', label: 'Explorer', icon: <FolderTree size={16} /> },
  { id: 'components', label: 'Shared Components', icon: <Boxes size={16} /> },
  { id: 'database', label: 'Database / ERD', icon: <Database size={16} /> },
  { id: 'docs', label: 'Documentation', icon: <FileText size={16} /> },
  { id: 'adrs', label: 'ADRs', icon: <GitBranch size={16} /> },
  { id: 'glossary', label: 'Ubiquitous Language', icon: <BookOpen size={16} /> },
  { id: 'versions', label: 'Versions & Diff', icon: <History size={16} /> },
  { id: 'governance', label: 'Governance', icon: <ShieldCheck size={16} /> },
];

/**
 * Main IDE-like Architecture Studio workspace page.
 */
export function StudioPage(): React.JSX.Element {
  const { projectId = '' } = useParams<{ projectId: string }>();
  const {
    theme,
    toggleTheme,
    leftTab,
    leftCollapsed,
    rightCollapsed,
    commandPaletteOpen,
    activeProject,
    folders,
    diagrams,
    openTabIds,
    activeDiagram,
    selectedNodeId,
    selectedEdgeId,
    highlightedComponentIds,
    dirty,
    savingStatus,
    undoStack,
    redoStack,
    setLeftTab,
    toggleLeft,
    toggleRight,
    setCommandPaletteOpen,
    setProjectContext,
    setActiveDiagram,
    mutateActiveDiagram,
    undo,
    redo,
    closeTab,
    setSelection,
    setHighlightedComponents,
    setSavingStatus,
    pushToast,
  } = useStudioStore();

  const [showNewDiagram, setShowNewDiagram] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showDeleteDiagram, setShowDeleteDiagram] = useState(false);
  const [canvasSearch, setCanvasSearch] = useState('');
  const [layerFilter, setLayerFilter] = useState('');
  const [snapToGrid, setSnapToGrid] = useState(true);
  const autosaveTimer = useRef<number | null>(null);

  const loadProject = useCallback(async (): Promise<void> => {
    if (!projectId) return;
    try {
      const [ctx, diagList] = await Promise.all([
        ApiClient.getProject(projectId),
        ApiClient.listDiagrams(projectId),
      ]);
      setProjectContext(ctx.project, ctx.settings, ctx.folders, diagList);
      void ApiClient.updateProject(projectId, { markOpened: true }).catch(() => undefined);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to load project', 'error');
    }
  }, [projectId, pushToast, setProjectContext]);

  const openDiagram = useCallback(async (diagramId: string): Promise<void> => {
    try {
      const detail = await ApiClient.getDiagramDetail(diagramId);
      setActiveDiagram(detail);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to open diagram', 'error');
    }
  }, [pushToast, setActiveDiagram]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  useEffect(() => {
    if (!activeDiagram && diagrams.length > 0 && diagrams[0]) {
      void openDiagram(diagrams[0].id);
    }
  }, [diagrams, activeDiagram, openDiagram]);

  const persistActiveDiagram = useCallback(
    async (detail: DiagramDetailDto): Promise<void> => {
      setSavingStatus('saving');
      try {
        const saved = await ApiClient.saveDiagramGraph(detail.diagram.id, {
          name: detail.diagram.name,
          kind: detail.diagram.kind,
          stage: detail.diagram.stage,
          folderId: detail.diagram.folderId,
          notes: detail.diagram.notes,
          nodes: detail.nodes.map((n) => ({
            id: n.id,
            componentId: n.componentId,
            parentNodeId: n.parentNodeId,
            x: n.x,
            y: n.y,
            width: n.width,
            height: n.height,
            zIndex: n.zIndex,
            style: n.style,
            isCollapsed: n.isCollapsed,
          })),
          edges: detail.edges.map((e, idx) => ({
            id: e.id,
            relationshipId: e.relationshipId,
            sourceNodeId: e.sourceNodeId,
            targetNodeId: e.targetNodeId,
            labelOverride: e.labelOverride,
            edgeOrder: idx,
            style: e.style,
            waypoints: e.waypoints,
          })),
        });
        setSavingStatus('saved', false);
        useStudioStore.setState((s) => ({
          diagrams: s.diagrams.map((d) => (d.id === saved.diagram.id ? saved.diagram : d)),
        }));
      } catch (err) {
        setSavingStatus('error', true);
        pushToast(err instanceof Error ? err.message : 'Failed to save diagram', 'error');
      }
    },
    [pushToast, setSavingStatus],
  );

  // Debounced autosave
  useEffect(() => {
    if (!dirty || !activeDiagram) return;
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(() => {
      void persistActiveDiagram(activeDiagram);
    }, 1200);
    return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
  }, [dirty, activeDiagram, persistActiveDiagram]);

  // Global keyboard shortcuts (Ctrl+K, Ctrl+S, Ctrl+Z, Ctrl+Y)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (activeDiagram) void persistActiveDiagram(activeDiagram);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          redo();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDiagram, commandPaletteOpen, persistActiveDiagram, redo, setCommandPaletteOpen, undo]);

  const handleAddNewNode = async (): Promise<void> => {
    if (!activeDiagram || !activeProject) return;
    try {
      const comp = await ApiClient.createComponent(activeProject.id, {
        name: `Component ${activeDiagram.nodes.length + 1}`,
        componentType: activeDiagram.diagram.kind === 'erd' ? 'Database Table' : activeDiagram.diagram.kind === 'state' ? 'State' : 'Component',
      });
      handlePlaceExistingComponent(comp);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to create node', 'error');
    }
  };

  const handlePlaceExistingComponent = (comp: ArchitectureComponentDto): void => {
    if (!activeDiagram) return;
    const nodeId = crypto.randomUUID();
    const offset = activeDiagram.nodes.length * 24;
    mutateActiveDiagram((cur) => ({
      ...cur,
      components: cur.components.some((c) => c.id === comp.id)
        ? cur.components
        : [...cur.components, comp],
      nodes: [
        ...cur.nodes,
        {
          id: nodeId,
          diagramId: cur.diagram.id,
          componentId: comp.id,
          parentNodeId: null,
          x: 100 + offset,
          y: 100 + offset,
          width: 220,
          height: 110,
          zIndex: cur.nodes.length,
          style: {},
          isCollapsed: false,
        },
      ],
    }));
    setSelection(nodeId, null);
  };

  const handleConnectNodes = async (sourceNodeId: string, targetNodeId: string): Promise<void> => {
    if (!activeDiagram || !activeProject) return;
    const srcNode = activeDiagram.nodes.find((n) => n.id === sourceNodeId);
    const tgtNode = activeDiagram.nodes.find((n) => n.id === targetNodeId);
    if (!srcNode || !tgtNode) return;
    try {
      const rel = await ApiClient.createRelationship(activeProject.id, {
        sourceComponentId: srcNode.componentId,
        targetComponentId: tgtNode.componentId,
        relationshipType: activeDiagram.diagram.kind === 'state' ? 'State Transition' : 'Dependency',
      });
      mutateActiveDiagram((cur) => ({
        ...cur,
        relationships: [...cur.relationships, rel],
        edges: [
          ...cur.edges,
          {
            id: crypto.randomUUID(),
            diagramId: cur.diagram.id,
            relationshipId: rel.id,
            sourceNodeId,
            targetNodeId,
            labelOverride: null,
            edgeOrder: cur.edges.length,
            style: {},
            waypoints: [],
          },
        ],
      }));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to connect nodes', 'error');
    }
  };

  const handleAutoLayout = async (direction: 'RIGHT' | 'DOWN'): Promise<void> => {
    if (!activeDiagram) return;
    try {
      const laidOut = await LayoutService.autoLayout(
        activeDiagram.nodes,
        activeDiagram.edges,
        direction,
      );
      mutateActiveDiagram((cur) => ({ ...cur, nodes: laidOut }));
      pushToast(`Applied ${direction === 'RIGHT' ? 'horizontal' : 'vertical'} layout`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Auto-layout failed', 'error');
    }
  };

  const handleExportObsidian = async (): Promise<void> => {
    if (!activeProject) return;
    try {
      const res = await ApiClient.downloadObsidianVault(activeProject.id);
      VisualExportService.download(res.fileName, res.blob, 'application/zip');
      pushToast(
        `Exported Obsidian Vault (${res.brokenLinks} broken links)`,
        res.brokenLinks === 0 ? 'success' : 'warning',
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Obsidian export failed', 'error');
    }
  };

  const commands = [
    { id: 'new-diag', label: 'Diagram: Create new diagram', action: () => setShowNewDiagram(true) },
    { id: 'add-node', label: 'Canvas: Add component node', action: () => void handleAddNewNode() },
    { id: 'layout-lr', label: 'Layout: Auto-layout horizontal (ELK)', action: () => void handleAutoLayout('RIGHT') },
    { id: 'layout-td', label: 'Layout: Auto-layout vertical (ELK)', action: () => void handleAutoLayout('DOWN') },
    { id: 'import', label: 'Import: Markdown / Mermaid', action: () => setShowImport(true) },
    { id: 'obsidian', label: 'Export: Obsidian Vault ZIP', action: () => void handleExportObsidian() },
    { id: 'theme', label: 'View: Toggle dark / light theme', action: toggleTheme },
    { id: 'gov', label: 'Governance: Open rules & validation', action: () => setLeftTab('governance') },
  ];

  return (
    <div className="studio-shell">
      <header className="studio-header">
        <div className="breadcrumb">
          <Link to="/" className="brand">
            <span>◈</span>
            <span>Architecture Studio</span>
          </Link>
          <span>/</span>
          <span>{activeProject?.name ?? 'Loading...'}</span>
          {activeDiagram && (
            <>
              <span>/</span>
              <strong>{activeDiagram.diagram.name}</strong>
              <span className="badge">{DIAGRAM_KIND_LABELS[activeDiagram.diagram.kind]}</span>
            </>
          )}
        </div>
        <div className="header-actions">
          <button className="btn ghost sm" onClick={() => setCommandPaletteOpen(true)} title="Command Palette (Ctrl+K)">
            <Command size={13} /> Ctrl+K
          </button>
          <button className="btn sm" onClick={() => setShowImport(true)}>
            <Upload size={13} /> Import
          </button>
          <button className="btn sm" onClick={() => void handleExportObsidian()}>
            <Archive size={13} /> Obsidian Vault
          </button>
          <button className="btn ghost sm" onClick={toggleLeft} title="Toggle left panel">
            <PanelLeft size={14} />
          </button>
          <button className="btn ghost sm" onClick={toggleRight} title="Toggle inspector">
            <PanelRight size={14} />
          </button>
          <button className="btn ghost sm" onClick={toggleTheme} title="Toggle theme">
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
      </header>

      <div className="studio-body">
        <nav className="activity-bar" aria-label="Studio navigation">
          {ACTIVITY_ITEMS.map((item) => (
            <button
              key={item.id}
              className={!leftCollapsed && leftTab === item.id ? 'active' : ''}
              title={item.label}
              aria-label={item.label}
              onClick={() => setLeftTab(item.id)}
            >
              {item.icon}
            </button>
          ))}
        </nav>

        {!leftCollapsed && (
          <SidebarPanels
            tab={leftTab}
            projectId={projectId}
            folders={folders}
            diagrams={diagrams}
            activeDiagramId={activeDiagram?.diagram.id ?? null}
            onOpenDiagram={(id) => void openDiagram(id)}
            onNewDiagram={() => setShowNewDiagram(true)}
            onRefreshProject={() => void loadProject()}
            onAddComponentToCanvas={handlePlaceExistingComponent}
            onHighlightComponents={(ids) => setHighlightedComponents(ids)}
            onNotify={pushToast}
          />
        )}

        <main className="editor-column">
          <div className="diagram-tabs">
            {openTabIds.map((tabId) => {
              const meta = diagrams.find((d) => d.id === tabId);
              if (!meta) return null;
              return (
                <div
                  key={tabId}
                  className={`tab ${activeDiagram?.diagram.id === tabId ? 'active' : ''}`}
                  onClick={() => void openDiagram(tabId)}
                >
                  <span>{meta.name}</span>
                  <button
                    className="close-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTab(tabId);
                    }}
                  >
                    <X size={12} />
                  </button>
                </div>
              );
            })}
            <button className="btn ghost sm" onClick={() => setShowNewDiagram(true)} title="New diagram">
              <Plus size={13} />
            </button>
          </div>

          {activeDiagram && (
            <div className="editor-toolbar">
              <button className="btn primary sm" onClick={() => void handleAddNewNode()}>
                <Plus size={13} /> Node
              </button>
              <button
                className="btn sm"
                disabled={undoStack.length === 0}
                onClick={undo}
                title="Undo (Ctrl+Z)"
              >
                <Undo2 size={13} />
              </button>
              <button
                className="btn sm"
                disabled={redoStack.length === 0}
                onClick={redo}
                title="Redo (Ctrl+Y)"
              >
                <Redo2 size={13} />
              </button>
              <div className="separator" />
              <button className="btn sm" onClick={() => void handleAutoLayout('RIGHT')}>
                <LayoutGrid size={13} /> LR
              </button>
              <button className="btn sm" onClick={() => void handleAutoLayout('DOWN')}>
                TD
              </button>
              <button
                className={`btn sm ${snapToGrid ? 'primary' : ''}`}
                onClick={() => setSnapToGrid((v) => !v)}
              >
                Snap
              </button>
              <div className="separator" />
              <input
                style={{ width: 150, padding: '3px 7px' }}
                placeholder="Find on canvas..."
                value={canvasSearch}
                onChange={(e) => setCanvasSearch(e.target.value)}
              />
              <select
                style={{ width: 120, padding: '3px 6px' }}
                value={layerFilter}
                onChange={(e) => setLayerFilter(e.target.value)}
              >
                {LAYERS.map((l) => (
                  <option key={l} value={l}>
                    {l || 'All layers'}
                  </option>
                ))}
              </select>
              <div className="separator" />
              <button
                className="btn sm"
                onClick={() => void persistActiveDiagram(activeDiagram)}
              >
                <Save size={13} /> Save
              </button>
              <button
                className="btn sm"
                onClick={() =>
                  void ApiClient.exportDiagramText(activeDiagram.diagram.id, 'markdown').then((md) =>
                    VisualExportService.download(`${activeDiagram.diagram.name}.md`, md, 'text/markdown'),
                  )
                }
              >
                <Download size={12} /> MD
              </button>
              <button
                className="btn sm"
                onClick={() =>
                  void ApiClient.exportDiagramText(activeDiagram.diagram.id, 'mermaid').then((mmd) =>
                    VisualExportService.download(`${activeDiagram.diagram.name}.mmd`, mmd),
                  )
                }
              >
                MMD
              </button>
              <button
                className="btn sm"
                onClick={() =>
                  void VisualExportService.exportCanvas(
                    'png',
                    activeDiagram.diagram.name,
                    theme === 'dark' ? '#0c1015' : '#eef2f6',
                  ).catch((e: Error) => pushToast(e.message, 'error'))
                }
              >
                PNG
              </button>
              <button
                className="btn sm"
                onClick={() =>
                  void VisualExportService.exportCanvas(
                    'svg',
                    activeDiagram.diagram.name,
                    theme === 'dark' ? '#0c1015' : '#eef2f6',
                  ).catch((e: Error) => pushToast(e.message, 'error'))
                }
              >
                SVG
              </button>
            </div>
          )}

          <div className="canvas-wrapper">
            {activeDiagram ? (
              activeDiagram.diagram.kind === 'sequence' ? (
                <SequenceDiagramView
                  detail={activeDiagram}
                  onSelectNode={(id) => setSelection(id, null)}
                  onSelectEdge={(id) => setSelection(null, id)}
                  onAddMessage={(srcCompId, tgtCompId, label, relType) => {
                    if (!activeProject) return;
                    const srcNode = activeDiagram.nodes.find((n) => n.componentId === srcCompId);
                    const tgtNode = activeDiagram.nodes.find((n) => n.componentId === tgtCompId);
                    if (!srcNode || !tgtNode) return;
                    void ApiClient.createRelationship(activeProject.id, {
                      sourceComponentId: srcCompId,
                      targetComponentId: tgtCompId,
                      relationshipType: relType,
                      label,
                    }).then((rel) => {
                      mutateActiveDiagram((cur) => ({
                        ...cur,
                        relationships: [...cur.relationships, rel],
                        edges: [
                          ...cur.edges,
                          {
                            id: crypto.randomUUID(),
                            diagramId: cur.diagram.id,
                            relationshipId: rel.id,
                            sourceNodeId: srcNode.id,
                            targetNodeId: tgtNode.id,
                            labelOverride: label,
                            edgeOrder: cur.edges.length,
                            style: {},
                            waypoints: [],
                          },
                        ],
                      }));
                    });
                  }}
                  onReorderEdge={(edgeId, direction) => {
                    mutateActiveDiagram((cur) => {
                      const sorted = [...cur.edges].sort((a, b) => a.edgeOrder - b.edgeOrder);
                      const idx = sorted.findIndex((e) => e.id === edgeId);
                      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
                      if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return cur;
                      const current = sorted[idx]!;
                      sorted[idx] = sorted[swapIdx]!;
                      sorted[swapIdx] = current;
                      return {
                        ...cur,
                        edges: sorted.map((e, order) => ({ ...e, edgeOrder: order })),
                      };
                    });
                  }}
                  onRemoveEdge={(edgeId) =>
                    mutateActiveDiagram((cur) => ({
                      ...cur,
                      edges: cur.edges.filter((e) => e.id !== edgeId),
                    }))
                  }
                />
              ) : (
                <DiagramCanvas
                detail={activeDiagram}
                selectedNodeId={selectedNodeId}
                selectedEdgeId={selectedEdgeId}
                highlightedComponentIds={highlightedComponentIds}
                searchQuery={canvasSearch}
                layerFilter={layerFilter}
                snapToGrid={snapToGrid}
                onSelectNode={(id) => setSelection(id, null)}
                onSelectEdge={(id) => setSelection(null, id)}
                onMoveNode={(id, x, y) =>
                  mutateActiveDiagram((cur) => ({
                    ...cur,
                    nodes: cur.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)),
                  }))
                }
                onRemoveNodes={(ids) =>
                  mutateActiveDiagram((cur) => {
                    const rm = new Set(ids);
                    return {
                      ...cur,
                      nodes: cur.nodes.filter((n) => !rm.has(n.id)),
                      edges: cur.edges.filter((e) => !rm.has(e.sourceNodeId) && !rm.has(e.targetNodeId)),
                    };
                  })
                }
                onRemoveEdges={(ids) =>
                  mutateActiveDiagram((cur) => {
                    const rm = new Set(ids);
                    return {
                      ...cur,
                      edges: cur.edges.filter((e) => !rm.has(e.id)),
                    };
                  })
                }
                  onConnectNodes={(src, tgt) => void handleConnectNodes(src, tgt)}
                />
              )
            ) : (
              <div className="empty-state">
                <p>Select or create a diagram to start modeling.</p>
                <button className="btn primary" onClick={() => setShowNewDiagram(true)}>
                  <Plus size={14} /> Create Diagram
                </button>
              </div>
            )}
          </div>
        </main>

        {!rightCollapsed && (
          <InspectorPanel
            detail={activeDiagram}
            folders={folders}
            selectedNodeId={selectedNodeId}
            selectedEdgeId={selectedEdgeId}
            onUpdateDiagramMeta={(patch) =>
              mutateActiveDiagram((cur) => ({
                ...cur,
                diagram: { ...cur.diagram, ...patch },
              }))
            }
            onDuplicateDiagram={() => {
              if (!activeDiagram) return;
              void ApiClient.duplicateDiagram(activeDiagram.diagram.id, {
                stage: 'TO-BE',
              }).then(async (copy) => {
                await loadProject();
                setActiveDiagram(copy);
                pushToast('Duplicated as TO-BE diagram', 'success');
              });
            }}
            onDeleteDiagram={() => setShowDeleteDiagram(true)}
            onComponentUpdated={(comp) => {
              mutateActiveDiagram(
                (cur) => ({
                  ...cur,
                  components: cur.components.map((c) => (c.id === comp.id ? comp : c)),
                }),
                false,
              );
              setSavingStatus('saved', false);
            }}
            onRelationshipUpdated={(rel) => {
              mutateActiveDiagram(
                (cur) => ({
                  ...cur,
                  relationships: cur.relationships.map((r) => (r.id === rel.id ? rel : r)),
                }),
                false,
              );
              setSavingStatus('saved', false);
            }}
            onRemoveSelectedNode={() => {
              if (!selectedNodeId) return;
              mutateActiveDiagram((cur) => ({
                ...cur,
                nodes: cur.nodes.filter((n) => n.id !== selectedNodeId),
                edges: cur.edges.filter(
                  (e) => e.sourceNodeId !== selectedNodeId && e.targetNodeId !== selectedNodeId,
                ),
              }));
              setSelection(null, null);
            }}
            onRemoveSelectedEdge={() => {
              if (!selectedEdgeId) return;
              mutateActiveDiagram((cur) => ({
                ...cur,
                edges: cur.edges.filter((e) => e.id !== selectedEdgeId),
              }));
              setSelection(null, null);
            }}
          />
        )}
      </div>

      <footer className="status-bar">
        <div className="status-group">
          <span>{dirty ? 'Unsaved changes' : savingStatus === 'saving' ? 'Saving...' : 'Saved'}</span>
          {activeDiagram && (
            <>
              <span>{activeDiagram.nodes.length} nodes</span>
              <span>{activeDiagram.edges.length} edges</span>
            </>
          )}
        </div>
        <div className="status-group">
          <span>Local Mode (127.0.0.1)</span>
        </div>
      </footer>

      {showNewDiagram && (
        <NewDiagramModal
          onClose={() => setShowNewDiagram(false)}
          onCreate={async (name, kind, stage) => {
            const created = await ApiClient.createDiagram(projectId, { name, kind, stage });
            await loadProject();
            await openDiagram(created.id);
            pushToast(`Created "${created.name}"`, 'success');
          }}
        />
      )}

      {showImport && (
        <ImportMarkdownModal
          projectId={projectId}
          onClose={() => setShowImport(false)}
          onImported={async (res) => {
            await loadProject();
            if (res.diagramIds[0]) await openDiagram(res.diagramIds[0]);
            pushToast(`Imported ${res.diagramIds.length} diagram(s)`, 'success');
          }}
        />
      )}

      {showDeleteDiagram && activeDiagram && (
        <ConfirmDialog
          title="Delete Diagram"
          message={`Delete diagram "${activeDiagram.diagram.name}"? Shared components remain available in the project.`}
          confirmLabel="Delete"
          onClose={() => setShowDeleteDiagram(false)}
          onConfirm={() => {
            void ApiClient.deleteDiagram(activeDiagram.diagram.id).then(async () => {
              closeTab(activeDiagram.diagram.id);
              await loadProject();
              pushToast('Diagram deleted', 'success');
            });
          }}
        />
      )}

      {commandPaletteOpen && (
        <CommandPalette commands={commands} onClose={() => setCommandPaletteOpen(false)} />
      )}
    </div>
  );
}
