import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { DiagramDetailDto } from '../types/models';

export interface SequenceDiagramViewProps {
  readonly detail: DiagramDetailDto;
  readonly onAddMessage: (
    sourceComponentId: string,
    targetComponentId: string,
    label: string,
    relationshipType: string,
  ) => void;
  readonly onSelectNode: (nodeId: string) => void;
  readonly onSelectEdge: (edgeId: string) => void;
  readonly onReorderEdge: (edgeId: string, direction: 'up' | 'down') => void;
  readonly onRemoveEdge: (edgeId: string) => void;
}

/**
 * Specialized Sequence Diagram renderer with participants, lifelines, activation bars,
 * synchronous/asynchronous/return messages, and editable temporal ordering.
 */
export function SequenceDiagramView({
  detail,
  onAddMessage,
  onSelectNode,
  onSelectEdge,
  onReorderEdge,
  onRemoveEdge,
}: SequenceDiagramViewProps): React.JSX.Element {
  const compMap = useMemo(
    () => new Map(detail.components.map((c) => [c.id, c])),
    [detail.components],
  );
  const relMap = useMemo(
    () => new Map(detail.relationships.map((r) => [r.id, r])),
    [detail.relationships],
  );
  const nodeMap = useMemo(
    () => new Map(detail.nodes.map((n) => [n.id, n])),
    [detail.nodes],
  );

  const orderedNodes = useMemo(
    () => [...detail.nodes].sort((a, b) => a.x - b.x),
    [detail.nodes],
  );
  const orderedEdges = useMemo(
    () => [...detail.edges].sort((a, b) => a.edgeOrder - b.edgeOrder),
    [detail.edges],
  );

  const [srcId, setSrcId] = useState(orderedNodes[0]?.componentId ?? '');
  const [tgtId, setTgtId] = useState(orderedNodes[1]?.componentId ?? orderedNodes[0]?.componentId ?? '');
  const [label, setLabel] = useState('');
  const [msgType, setMsgType] = useState<'Invocation' | 'Event Publication' | 'Data Flow'>('Invocation');

  const colWidth = 190;
  const startX = 95;
  const headerY = 24;
  const rowStartY = 100;
  const rowHeight = 52;
  const svgWidth = Math.max(640, orderedNodes.length * colWidth + 40);
  const svgHeight = Math.max(300, rowStartY + orderedEdges.length * rowHeight + 80);

  const xByNodeId = new Map(orderedNodes.map((n, idx) => [n.id, startX + idx * colWidth]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'auto', padding: 16, gap: 12 }}>
      <div className="section-card" style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <select style={{ width: 150 }} value={srcId} onChange={(e) => setSrcId(e.target.value)}>
          <option value="">From participant...</option>
          {orderedNodes.map((n) => {
            const c = compMap.get(n.componentId);
            return (
              <option key={n.id} value={n.componentId}>
                {c?.name ?? n.id}
              </option>
            );
          })}
        </select>
        <select style={{ width: 150 }} value={tgtId} onChange={(e) => setTgtId(e.target.value)}>
          <option value="">To participant...</option>
          {orderedNodes.map((n) => {
            const c = compMap.get(n.componentId);
            return (
              <option key={n.id} value={n.componentId}>
                {c?.name ?? n.id}
              </option>
            );
          })}
        </select>
        <select
          style={{ width: 140 }}
          value={msgType}
          onChange={(e) => setMsgType(e.target.value as 'Invocation' | 'Event Publication' | 'Data Flow')}
        >
          <option value="Invocation">Sync call (-&gt;&gt;)</option>
          <option value="Event Publication">Async / Event (--&gt;&gt;)</option>
          <option value="Data Flow">Return / Response</option>
        </select>
        <input
          style={{ width: 200 }}
          placeholder="Message label (e.g. execute())"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <button
          className="btn primary sm"
          disabled={!srcId || !tgtId}
          onClick={() => {
            if (!srcId || !tgtId) return;
            onAddMessage(srcId, tgtId, label.trim() || 'call()', msgType);
            setLabel('');
          }}
        >
          <Plus size={12} /> Add Message
        </button>
      </div>

      <div style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 6, overflow: 'auto', padding: 12 }}>
        {orderedNodes.length === 0 ? (
          <div className="empty-state">Add participants using &quot;+ Node&quot; to build the sequence diagram.</div>
        ) : (
          <svg width={svgWidth} height={svgHeight} role="img" aria-label={`Sequence diagram: ${detail.diagram.name}`}>
            <defs>
              <marker id="seq-arrow" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                <polygon points="0 0, 10 3.5, 0 7" fill="var(--accent)" />
              </marker>
            </defs>

            {/* Participants & Lifelines */}
            {orderedNodes.map((n) => {
              const comp = compMap.get(n.componentId);
              const cx = xByNodeId.get(n.id) ?? startX;
              return (
                <g key={n.id} style={{ cursor: 'pointer' }} onClick={() => onSelectNode(n.id)}>
                  <line
                    x1={cx}
                    y1={headerY + 40}
                    x2={cx}
                    y2={svgHeight - 24}
                    stroke="var(--border-strong)"
                    strokeDasharray="6 5"
                    strokeWidth={1.5}
                  />
                  <rect
                    x={cx - 72}
                    y={headerY}
                    width={144}
                    height={40}
                    rx={4}
                    fill="var(--bg-elevated)"
                    stroke="var(--accent)"
                    strokeWidth={1.5}
                  />
                  <text
                    x={cx}
                    y={headerY + 16}
                    textAnchor="middle"
                    fill="var(--text-muted)"
                    fontSize={9}
                  >
                    {comp?.componentType ?? 'Participant'}
                  </text>
                  <text
                    x={cx}
                    y={headerY + 31}
                    textAnchor="middle"
                    fill="var(--text-primary)"
                    fontSize={12}
                    fontWeight={600}
                  >
                    {comp?.name ?? n.id}
                  </text>
                </g>
              );
            })}

            {/* Messages & Activation Bars */}
            {orderedEdges.map((e, idx) => {
              const rel = relMap.get(e.relationshipId);
              const srcX = xByNodeId.get(e.sourceNodeId) ?? startX;
              const tgtX = xByNodeId.get(e.targetNodeId) ?? startX;
              const y = rowStartY + idx * rowHeight;
              const isAsync = rel?.relationshipType === 'Event Publication';
              const isReturn = rel?.relationshipType === 'Data Flow';
              const text = e.labelOverride ?? rel?.label ?? rel?.relationshipType ?? 'message';
              const midX = (srcX + tgtX) / 2;

              return (
                <g key={e.id} style={{ cursor: 'pointer' }} onClick={() => onSelectEdge(e.id)}>
                  {/* Activation bars */}
                  <rect x={srcX - 5} y={y - 6} width={10} height={24} rx={2} fill="var(--bg-active)" stroke="var(--accent)" strokeWidth={1} />
                  <rect x={tgtX - 5} y={y - 2} width={10} height={26} rx={2} fill="var(--bg-active)" stroke="var(--accent)" strokeWidth={1} />
                  {srcX === tgtX ? (
                    <path
                      d={`M ${srcX + 5} ${y} H ${srcX + 44} V ${y + 18} H ${srcX + 5}`}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={1.5}
                      markerEnd="url(#seq-arrow)"
                    />
                  ) : (
                    <line
                      x1={srcX}
                      y1={y}
                      x2={tgtX}
                      y2={y}
                      stroke={isReturn ? 'var(--text-secondary)' : 'var(--accent)'}
                      strokeWidth={1.5}
                      strokeDasharray={isAsync || isReturn ? '5 4' : undefined}
                      markerEnd="url(#seq-arrow)"
                    />
                  )}
                  <text
                    x={srcX === tgtX ? srcX + 50 : midX}
                    y={y - 7}
                    textAnchor={srcX === tgtX ? 'start' : 'middle'}
                    fill="var(--text-primary)"
                    fontSize={11}
                  >
                    {idx + 1}. {text}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Temporal order controls */}
      {orderedEdges.length > 0 && (
        <div className="section-card">
          <strong style={{ fontSize: 11 }}>Message Sequence Order</strong>
          {orderedEdges.map((e, idx) => {
            const rel = relMap.get(e.relationshipId);
            const srcNode = nodeMap.get(e.sourceNodeId);
            const tgtNode = nodeMap.get(e.targetNodeId);
            const srcName = srcNode ? compMap.get(srcNode.componentId)?.name : e.sourceNodeId;
            const tgtName = tgtNode ? compMap.get(tgtNode.componentId)?.name : e.targetNodeId;
            return (
              <div key={e.id} className="list-item" style={{ cursor: 'default' }}>
                <span className="item-main">
                  <strong>{idx + 1}.</strong> {srcName} → {tgtName}:{' '}
                  <code>{e.labelOverride ?? rel?.label ?? rel?.relationshipType}</code>
                </span>
                <div style={{ display: 'flex', gap: 2 }}>
                  <button className="btn ghost sm" disabled={idx === 0} onClick={() => onReorderEdge(e.id, 'up')}>
                    <ArrowUp size={12} />
                  </button>
                  <button className="btn ghost sm" disabled={idx === orderedEdges.length - 1} onClick={() => onReorderEdge(e.id, 'down')}>
                    <ArrowDown size={12} />
                  </button>
                  <button className="btn ghost sm danger" onClick={() => onRemoveEdge(e.id)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
