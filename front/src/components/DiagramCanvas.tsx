import React, { useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type {
  ArchitectureComponentDto,
  DiagramDetailDto,
  DiagramKind,
} from '../types/models';

interface ArchNodeData extends Record<string, unknown> {
  readonly component: ArchitectureComponentDto;
  readonly diagramKind: DiagramKind;
  readonly isHighlighted: boolean;
}

function visibilityGlyph(vis: string): string {
  if (vis === 'private') return '-';
  if (vis === 'protected') return '#';
  if (vis === 'package') return '~';
  return '+';
}

/**
 * Specialized React Flow node renderer adapting visually to the active diagram modality
 * (UML Class, ERD Table, State Machine, DDD Context Map, Clean/Hexagonal/C4/Execution).
 */
function ArchNodeComponent({ data, selected }: NodeProps<Node<ArchNodeData>>): React.JSX.Element {
  const { component, diagramKind, isHighlighted } = data;
  const layerKey = component.layer.toLowerCase();
  const isState = diagramKind === 'state' || component.componentType === 'State';
  const isContext = diagramKind === 'ddd' && component.componentType === 'Bounded Context';
  const showCompartments =
    diagramKind === 'uml' ||
    diagramKind === 'erd' ||
    component.attributes.length > 0 ||
    component.methods.length > 0;

  return (
    <div
      className={`arch-node ${selected ? 'selected' : ''} ${isHighlighted ? 'highlighted' : ''} ${isState ? 'state-node' : ''} ${isContext ? 'ddd-context' : ''}`}
    >
      <Handle type="target" position={Position.Left} />
      {!isState && <div className="node-accent" data-layer={layerKey} />}
      <div className="node-header">
        {!isState && (
          <div className="node-meta">
            <span>{component.stereotype ? `«${component.stereotype}»` : component.componentType}</span>
            {component.layer && <span>{component.layer}</span>}
          </div>
        )}
        <div className="node-title">{component.name}</div>
      </div>
      {showCompartments && !isState && component.attributes.length > 0 && (
        <div className="node-section">
          {component.attributes.map((attr) => (
            <div key={attr.id}>
              {visibilityGlyph(attr.visibility)} {attr.name}: {attr.dataType}
            </div>
          ))}
        </div>
      )}
      {showCompartments && !isState && component.methods.length > 0 && (
        <div className="node-section">
          {component.methods.map((method) => (
            <div key={method.id}>
              {visibilityGlyph(method.visibility)} {method.name}(): {method.returnType}
            </div>
          ))}
        </div>
      )}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const NODE_TYPES = { archNode: ArchNodeComponent };

export interface DiagramCanvasProps {
  readonly detail: DiagramDetailDto;
  readonly selectedNodeId: string | null;
  readonly selectedEdgeId: string | null;
  readonly highlightedComponentIds: readonly string[];
  readonly searchQuery: string;
  readonly layerFilter: string;
  readonly snapToGrid: boolean;
  readonly onSelectNode: (nodeId: string | null) => void;
  readonly onSelectEdge: (edgeId: string | null) => void;
  readonly onMoveNode: (nodeId: string, x: number, y: number) => void;
  readonly onRemoveNodes: (nodeIds: string[]) => void;
  readonly onRemoveEdges: (edgeIds: string[]) => void;
  readonly onConnectNodes: (sourceNodeId: string, targetNodeId: string) => void;
}

/**
 * Interactive React Flow canvas decoupled from backend persistence.
 */
export function DiagramCanvas({
  detail,
  selectedNodeId,
  selectedEdgeId,
  highlightedComponentIds,
  searchQuery,
  layerFilter,
  snapToGrid,
  onSelectNode,
  onSelectEdge,
  onMoveNode,
  onRemoveNodes,
  onRemoveEdges,
  onConnectNodes,
}: DiagramCanvasProps): React.JSX.Element {
  const compMap = useMemo(
    () => new Map(detail.components.map((c) => [c.id, c])),
    [detail.components],
  );
  const relMap = useMemo(
    () => new Map(detail.relationships.map((r) => [r.id, r])),
    [detail.relationships],
  );

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const rfNodes = useMemo<Node<ArchNodeData>[]>(() => {
    const items: Node<ArchNodeData>[] = [];
    for (const n of detail.nodes) {
      const comp = compMap.get(n.componentId);
      if (!comp) continue;
      if (layerFilter && comp.layer.toLowerCase() !== layerFilter.toLowerCase()) continue;
      const matchesSearch =
        normalizedSearch.length === 0 ||
        comp.name.toLowerCase().includes(normalizedSearch) ||
        comp.componentType.toLowerCase().includes(normalizedSearch);
      items.push({
        id: n.id,
        type: 'archNode',
        position: { x: n.x, y: n.y },
        selected: n.id === selectedNodeId,
        style: { opacity: matchesSearch ? 1 : 0.3 },
        data: {
          component: comp,
          diagramKind: detail.diagram.kind,
          isHighlighted: highlightedComponentIds.includes(comp.id),
        },
      });
    }
    return items;
  }, [detail.nodes, detail.diagram.kind, compMap, selectedNodeId, highlightedComponentIds, layerFilter, normalizedSearch]);

  const rfEdges = useMemo<Edge[]>(() => {
    const visibleNodeIds = new Set(rfNodes.map((n) => n.id));
    return detail.edges
      .filter((e) => visibleNodeIds.has(e.sourceNodeId) && visibleNodeIds.has(e.targetNodeId))
      .map((e) => {
        const rel = relMap.get(e.relationshipId);
        const label = e.labelOverride ?? (rel?.label || rel?.relationshipType || '');
        const dashed =
          rel?.relationshipType === 'Implementation' ||
          rel?.relationshipType === 'Event Publication' ||
          rel?.relationshipType === 'Data Flow';
        return {
          id: e.id,
          source: e.sourceNodeId,
          target: e.targetNodeId,
          label,
          selected: e.id === selectedEdgeId,
          animated: rel?.relationshipType === 'Event Publication',
          style: {
            stroke: e.id === selectedEdgeId ? 'var(--accent)' : 'var(--text-muted)',
            strokeWidth: e.id === selectedEdgeId ? 2 : 1.5,
            strokeDasharray: dashed ? '5 4' : undefined,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: e.id === selectedEdgeId ? 'var(--accent)' : 'var(--text-muted)',
          },
        };
      });
  }, [detail.edges, relMap, rfNodes, selectedEdgeId]);

  const handleNodesChange = (changes: NodeChange<Node<ArchNodeData>>[]): void => {
    const removed: string[] = [];
    for (const change of changes) {
      if (change.type === 'position' && change.position && change.dragging === false) {
        onMoveNode(change.id, Math.round(change.position.x), Math.round(change.position.y));
      } else if (change.type === 'remove') {
        removed.push(change.id);
      }
    }
    if (removed.length > 0) {
      onRemoveNodes(removed);
    }
  };

  const handleConnect = (connection: Connection): void => {
    if (connection.source && connection.target) {
      onConnectNodes(connection.source, connection.target);
    }
  };

  return (
    <ReactFlow
      nodes={rfNodes}
      edges={rfEdges}
      nodeTypes={NODE_TYPES}
      onNodesChange={handleNodesChange}
      onEdgesDelete={(deleted) => onRemoveEdges(deleted.map((d) => d.id))}
      onConnect={handleConnect}
      onNodeClick={(_evt, node) => onSelectNode(node.id)}
      onEdgeClick={(_evt, edge) => onSelectEdge(edge.id)}
      onPaneClick={() => {
        onSelectNode(null);
        onSelectEdge(null);
      }}
      snapToGrid={snapToGrid}
      snapGrid={[16, 16]}
      fitView
      deleteKeyCode={['Delete', 'Backspace']}
    >
      <Background variant={BackgroundVariant.Dots} gap={16} size={1} color="var(--border-strong)" />
      <Controls showInteractive={false} />
      <MiniMap
        pannable
        zoomable
        nodeColor="var(--border-strong)"
        maskColor="rgba(0,0,0,0.28)"
        style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
      />
    </ReactFlow>
  );
}
