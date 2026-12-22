import React, { useEffect, useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { ApiClient } from '../services/ApiClient';
import {
  COMPONENT_TYPES,
  DIAGRAM_KIND_LABELS,
  DIAGRAM_KINDS,
  DIAGRAM_STAGES,
  LAYERS,
  RELATIONSHIP_TYPES,
  type ArchitectureComponentDto,
  type ComponentRelationshipDto,
  type DiagramDetailDto,
  type DiagramKind,
  type DiagramStage,
  type FolderDto,
} from '../types/models';

export interface InspectorPanelProps {
  readonly detail: DiagramDetailDto | null;
  readonly folders: readonly FolderDto[];
  readonly selectedNodeId: string | null;
  readonly selectedEdgeId: string | null;
  readonly onUpdateDiagramMeta: (patch: {
    name?: string;
    kind?: DiagramKind;
    stage?: DiagramStage;
    folderId?: string | null;
    notes?: string;
  }) => void;
  readonly onDuplicateDiagram: () => void;
  readonly onDeleteDiagram: () => void;
  readonly onComponentUpdated: (comp: ArchitectureComponentDto) => void;
  readonly onRelationshipUpdated: (rel: ComponentRelationshipDto) => void;
  readonly onRemoveSelectedNode: () => void;
  readonly onRemoveSelectedEdge: () => void;
}

/**
 * Right-hand semantic & visual inspector for diagram metadata, reusable components, attributes/methods, and relationships.
 */
export function InspectorPanel({
  detail,
  folders,
  selectedNodeId,
  selectedEdgeId,
  onUpdateDiagramMeta,
  onDuplicateDiagram,
  onDeleteDiagram,
  onComponentUpdated,
  onRelationshipUpdated,
  onRemoveSelectedNode,
  onRemoveSelectedEdge,
}: InspectorPanelProps): React.JSX.Element {
  const [usage, setUsage] = useState<Array<{ id: string; name: string }>>([]);
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrType, setNewAttrType] = useState('string');
  const [newMethodName, setNewMethodName] = useState('');
  const [newMethodRet, setNewMethodRet] = useState('void');

  const selectedNode = detail?.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedComp = selectedNode
    ? (detail?.components.find((c) => c.id === selectedNode.componentId) ?? null)
    : null;
  const selectedEdge = detail?.edges.find((e) => e.id === selectedEdgeId) ?? null;
  const selectedRel = selectedEdge
    ? (detail?.relationships.find((r) => r.id === selectedEdge.relationshipId) ?? null)
    : null;

  const selectedCompId = selectedComp?.id ?? null;

  useEffect(() => {
    if (!selectedCompId) {
      setUsage([]);
      return;
    }
    void ApiClient.getComponentUsage(selectedCompId)
      .then(setUsage)
      .catch(() => setUsage([]));
  }, [selectedCompId]);

  if (!detail) {
    return (
      <aside className="inspector-panel">
        <div className="empty-state">Select a diagram to inspect properties.</div>
      </aside>
    );
  }

  const patchComponent = async (patch: Parameters<typeof ApiClient.updateComponent>[1]): Promise<void> => {
    if (!selectedComp) return;
    const updated = await ApiClient.updateComponent(selectedComp.id, patch);
    onComponentUpdated(updated);
  };

  const patchRelationship = async (
    patch: Parameters<typeof ApiClient.updateRelationship>[1],
  ): Promise<void> => {
    if (!selectedRel) return;
    const updated = await ApiClient.updateRelationship(selectedRel.id, patch);
    onRelationshipUpdated(updated);
  };

  return (
    <aside className="inspector-panel">
      <div className="section-card">
        <strong>Diagram</strong>
        <label className="field">
          Name
          <input
            value={detail.diagram.name}
            onChange={(e) => onUpdateDiagramMeta({ name: e.target.value })}
          />
        </label>
        <label className="field">
          Type
          <select
            value={detail.diagram.kind}
            onChange={(e) => onUpdateDiagramMeta({ kind: e.target.value as DiagramKind })}
          >
            {DIAGRAM_KINDS.map((k) => (
              <option key={k} value={k}>
                {DIAGRAM_KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Stage
          <select
            value={detail.diagram.stage}
            onChange={(e) => onUpdateDiagramMeta({ stage: e.target.value as DiagramStage })}
          >
            {DIAGRAM_STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Folder
          <select
            value={detail.diagram.folderId ?? ''}
            onChange={(e) => onUpdateDiagramMeta({ folderId: e.target.value || null })}
          >
            <option value="">(Root)</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Notes
          <textarea
            value={detail.diagram.notes}
            onChange={(e) => onUpdateDiagramMeta({ notes: e.target.value })}
            placeholder="Architecture notes..."
          />
        </label>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn sm" onClick={onDuplicateDiagram} title="Duplicate as TO-BE">
            <Copy size={13} /> Duplicate TO-BE
          </button>
          <button className="btn sm danger" onClick={onDeleteDiagram} title="Delete diagram">
            <Trash2 size={13} /> Delete
          </button>
        </div>
      </div>

      {selectedComp && (
        <div className="section-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>Component</strong>
            <span className="badge">{selectedComp.stableKey}</span>
          </div>
          {usage.length > 1 && (
            <small style={{ color: 'var(--warning)' }}>
              Shared across {usage.length} diagrams — edits update all active references.
            </small>
          )}
          <label className="field">
            Name
            <input
              value={selectedComp.name}
              onChange={(e) => void patchComponent({ name: e.target.value })}
            />
          </label>
          <label className="field">
            Component Type
            <select
              value={selectedComp.componentType}
              onChange={(e) => void patchComponent({ componentType: e.target.value })}
            >
              {COMPONENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Layer
            <select
              value={selectedComp.layer}
              onChange={(e) => void patchComponent({ layer: e.target.value })}
            >
              {LAYERS.map((l) => (
                <option key={l} value={l}>
                  {l || '(None)'}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Module / Context
            <input
              value={selectedComp.moduleName}
              onChange={(e) => void patchComponent({ moduleName: e.target.value })}
            />
          </label>
          <label className="field">
            Source Path
            <input
              value={selectedComp.sourcePath}
              onChange={(e) => void patchComponent({ sourcePath: e.target.value })}
              placeholder="src/module/domain/Order.ts"
            />
          </label>
          <label className="field">
            Description
            <textarea
              value={selectedComp.description}
              onChange={(e) => void patchComponent({ description: e.target.value })}
            />
          </label>

          <strong style={{ fontSize: 11, marginTop: 4 }}>Attributes ({selectedComp.attributes.length})</strong>
          {selectedComp.attributes.map((attr) => (
            <div key={attr.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
              <code>
                {attr.name}: {attr.dataType}
              </code>
              <button
                className="btn ghost sm"
                onClick={() =>
                  void patchComponent({
                    attributes: selectedComp.attributes.filter((a) => a.id !== attr.id),
                  })
                }
              >
                <Trash2 size={11} />
              </button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 4 }}>
            <input
              placeholder="attr"
              value={newAttrName}
              onChange={(e) => setNewAttrName(e.target.value)}
            />
            <input
              placeholder="type"
              value={newAttrType}
              onChange={(e) => setNewAttrType(e.target.value)}
            />
            <button
              className="btn sm"
              onClick={() => {
                if (!newAttrName.trim()) return;
                void patchComponent({
                  attributes: [
                    ...selectedComp.attributes,
                    {
                      id: crypto.randomUUID(),
                      name: newAttrName.trim(),
                      dataType: newAttrType.trim() || 'unknown',
                      visibility: 'public',
                      isStatic: false,
                      isReadonly: false,
                      defaultValue: null,
                      description: '',
                      sortOrder: selectedComp.attributes.length,
                    },
                  ],
                });
                setNewAttrName('');
              }}
            >
              <Plus size={12} />
            </button>
          </div>

          <strong style={{ fontSize: 11, marginTop: 4 }}>Methods ({selectedComp.methods.length})</strong>
          {selectedComp.methods.map((method) => (
            <div key={method.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
              <code>
                {method.name}(): {method.returnType}
              </code>
              <button
                className="btn ghost sm"
                onClick={() =>
                  void patchComponent({
                    methods: selectedComp.methods.filter((m) => m.id !== method.id),
                  })
                }
              >
                <Trash2 size={11} />
              </button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 4 }}>
            <input
              placeholder="method"
              value={newMethodName}
              onChange={(e) => setNewMethodName(e.target.value)}
            />
            <input
              placeholder="return"
              value={newMethodRet}
              onChange={(e) => setNewMethodRet(e.target.value)}
            />
            <button
              className="btn sm"
              onClick={() => {
                if (!newMethodName.trim()) return;
                void patchComponent({
                  methods: [
                    ...selectedComp.methods,
                    {
                      id: crypto.randomUUID(),
                      name: newMethodName.trim(),
                      parameters: [],
                      returnType: newMethodRet.trim() || 'void',
                      visibility: 'public',
                      isStatic: false,
                      isAbstract: false,
                      description: '',
                      sortOrder: selectedComp.methods.length,
                    },
                  ],
                });
                setNewMethodName('');
              }}
            >
              <Plus size={12} />
            </button>
          </div>

          <button className="btn sm danger" onClick={onRemoveSelectedNode}>
            <Trash2 size={12} /> Remove from diagram
          </button>
        </div>
      )}

      {selectedRel && (
        <div className="section-card">
          <strong>Relationship</strong>
          <label className="field">
            Type
            <select
              value={selectedRel.relationshipType}
              onChange={(e) => void patchRelationship({ relationshipType: e.target.value })}
            >
              {RELATIONSHIP_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Label
            <input
              value={selectedRel.label}
              onChange={(e) => void patchRelationship({ label: e.target.value })}
            />
          </label>
          <div style={{ display: 'flex', gap: 6 }}>
            <label className="field" style={{ flex: 1 }}>
              Src Card.
              <input
                value={selectedRel.multiplicitySource}
                onChange={(e) => void patchRelationship({ multiplicitySource: e.target.value })}
                placeholder="1"
              />
            </label>
            <label className="field" style={{ flex: 1 }}>
              Dst Card.
              <input
                value={selectedRel.multiplicityTarget}
                onChange={(e) => void patchRelationship({ multiplicityTarget: e.target.value })}
                placeholder="0..*"
              />
            </label>
          </div>
          <button className="btn sm danger" onClick={onRemoveSelectedEdge}>
            <Trash2 size={12} /> Remove connection
          </button>
        </div>
      )}
    </aside>
  );
}
