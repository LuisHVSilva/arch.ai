import type { DiagramStage } from '../../../shared/domain/types';

/**
 * Immutable snapshot payload captured for a diagram revision.
 */
export interface DiagramSnapshotPayload {
  readonly diagramId: string;
  readonly name: string;
  readonly kind: string;
  readonly stage: DiagramStage;
  readonly notes: string;
  readonly components: readonly {
    readonly id: string;
    readonly stableKey: string;
    readonly name: string;
    readonly componentType: string;
    readonly layer: string;
    readonly moduleName: string;
    readonly description: string;
    readonly properties: Readonly<Record<string, unknown>>;
  }[];
  readonly relationships: readonly {
    readonly id: string;
    readonly sourceComponentId: string;
    readonly targetComponentId: string;
    readonly relationshipType: string;
    readonly label: string;
  }[];
  readonly nodes: readonly {
    readonly id: string;
    readonly componentId: string;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  }[];
  readonly edges: readonly {
    readonly id: string;
    readonly relationshipId: string;
    readonly sourceNodeId: string;
    readonly targetNodeId: string;
    readonly labelOverride: string | null;
  }[];
}

/**
 * Stored version metadata and immutable snapshot payload.
 */
export interface DiagramVersionProps {
  readonly id: string;
  readonly projectId: string;
  readonly diagramId: string | null;
  readonly versionName: string;
  readonly versionNumber: number;
  readonly stage: DiagramStage;
  readonly message: string;
  readonly scope: 'diagram' | 'project';
  readonly snapshotJson: string;
  readonly createdAt: string;
}

/**
 * Describes a single property change between two revisions.
 */
export interface PropertyChange {
  readonly field: string;
  readonly before: unknown;
  readonly after: unknown;
}

/**
 * Structured comparison distinguishing semantic changes from visual layout-only changes.
 */
export interface SnapshotDiffResult {
  readonly addedComponents: readonly { readonly id: string; readonly name: string }[];
  readonly removedComponents: readonly { readonly id: string; readonly name: string }[];
  readonly modifiedComponents: readonly {
    readonly id: string;
    readonly name: string;
    readonly changes: readonly PropertyChange[];
  }[];
  readonly addedRelationships: readonly { readonly id: string; readonly label: string }[];
  readonly removedRelationships: readonly { readonly id: string; readonly label: string }[];
  readonly modifiedRelationships: readonly {
    readonly id: string;
    readonly label: string;
    readonly changes: readonly PropertyChange[];
  }[];
  readonly visualOnlyChanges: readonly {
    readonly nodeId: string;
    readonly componentId: string;
    readonly changes: readonly PropertyChange[];
  }[];
  readonly hasSemanticChanges: boolean;
  readonly hasVisualChanges: boolean;
  readonly summaryText: string;
}

/**
 * Computes semantic and visual diffs between two diagram snapshots.
 */
export class DiffEngine {
  /**
   * Compares a baseline snapshot against a target snapshot.
   */
  public static compare(
    base: DiagramSnapshotPayload,
    target: DiagramSnapshotPayload,
  ): SnapshotDiffResult {
    const baseComps = new Map(base.components.map((c) => [c.id, c]));
    const targetComps = new Map(target.components.map((c) => [c.id, c]));

    const addedComponents = target.components
      .filter((c) => !baseComps.has(c.id))
      .map((c) => ({ id: c.id, name: c.name }));
    const removedComponents = base.components
      .filter((c) => !targetComps.has(c.id))
      .map((c) => ({ id: c.id, name: c.name }));
    const modifiedComponents: Array<{
      id: string;
      name: string;
      changes: PropertyChange[];
    }> = [];

    for (const tc of target.components) {
      const bc = baseComps.get(tc.id);
      if (!bc) {
        continue;
      }
      const changes: PropertyChange[] = [];
      const keys = ['name', 'componentType', 'layer', 'moduleName', 'description'] as const;
      for (const k of keys) {
        if (bc[k] !== tc[k]) {
          changes.push({ field: k, before: bc[k], after: tc[k] });
        }
      }
      if (JSON.stringify(bc.properties) !== JSON.stringify(tc.properties)) {
        changes.push({ field: 'properties', before: bc.properties, after: tc.properties });
      }
      if (changes.length > 0) {
        modifiedComponents.push({ id: tc.id, name: tc.name, changes });
      }
    }

    const baseRels = new Map(base.relationships.map((r) => [r.id, r]));
    const targetRels = new Map(target.relationships.map((r) => [r.id, r]));
    const addedRelationships = target.relationships
      .filter((r) => !baseRels.has(r.id))
      .map((r) => ({ id: r.id, label: r.label || r.relationshipType }));
    const removedRelationships = base.relationships
      .filter((r) => !targetRels.has(r.id))
      .map((r) => ({ id: r.id, label: r.label || r.relationshipType }));
    const modifiedRelationships: Array<{
      id: string;
      label: string;
      changes: PropertyChange[];
    }> = [];

    for (const tr of target.relationships) {
      const br = baseRels.get(tr.id);
      if (!br) {
        continue;
      }
      const changes: PropertyChange[] = [];
      if (br.relationshipType !== tr.relationshipType) {
        changes.push({ field: 'relationshipType', before: br.relationshipType, after: tr.relationshipType });
      }
      if (br.label !== tr.label) {
        changes.push({ field: 'label', before: br.label, after: tr.label });
      }
      if (br.sourceComponentId !== tr.sourceComponentId) {
        changes.push({ field: 'sourceComponentId', before: br.sourceComponentId, after: tr.sourceComponentId });
      }
      if (br.targetComponentId !== tr.targetComponentId) {
        changes.push({ field: 'targetComponentId', before: br.targetComponentId, after: tr.targetComponentId });
      }
      if (changes.length > 0) {
        modifiedRelationships.push({ id: tr.id, label: tr.label || tr.relationshipType, changes });
      }
    }

    const baseNodes = new Map(base.nodes.map((n) => [n.id, n]));
    const visualOnlyChanges: Array<{
      nodeId: string;
      componentId: string;
      changes: PropertyChange[];
    }> = [];
    for (const tn of target.nodes) {
      const bn = baseNodes.get(tn.id);
      if (!bn) {
        continue;
      }
      const changes: PropertyChange[] = [];
      if (Math.round(bn.x) !== Math.round(tn.x)) {
        changes.push({ field: 'x', before: Math.round(bn.x), after: Math.round(tn.x) });
      }
      if (Math.round(bn.y) !== Math.round(tn.y)) {
        changes.push({ field: 'y', before: Math.round(bn.y), after: Math.round(tn.y) });
      }
      if (Math.round(bn.width) !== Math.round(tn.width)) {
        changes.push({ field: 'width', before: Math.round(bn.width), after: Math.round(tn.width) });
      }
      if (Math.round(bn.height) !== Math.round(tn.height)) {
        changes.push({ field: 'height', before: Math.round(bn.height), after: Math.round(tn.height) });
      }
      if (changes.length > 0) {
        visualOnlyChanges.push({ nodeId: tn.id, componentId: tn.componentId, changes });
      }
    }

    const lines: string[] = [];
    for (const c of addedComponents) lines.push(`+ Component: ${c.name}`);
    for (const c of removedComponents) lines.push(`- Component: ${c.name}`);
    for (const c of modifiedComponents) {
      lines.push(`~ Component: ${c.name} (${c.changes.map((x) => x.field).join(', ')})`);
    }
    for (const r of addedRelationships) lines.push(`+ Relationship: ${r.label}`);
    for (const r of removedRelationships) lines.push(`- Relationship: ${r.label}`);
    for (const r of modifiedRelationships) {
      lines.push(`~ Relationship: ${r.label} (${r.changes.map((x) => x.field).join(', ')})`);
    }
    if (visualOnlyChanges.length > 0) {
      lines.push(`# Visual layout changes on ${visualOnlyChanges.length} node(s)`);
    }

    const hasSemanticChanges =
      addedComponents.length > 0 ||
      removedComponents.length > 0 ||
      modifiedComponents.length > 0 ||
      addedRelationships.length > 0 ||
      removedRelationships.length > 0 ||
      modifiedRelationships.length > 0;
    const hasVisualChanges = visualOnlyChanges.length > 0;

    return {
      addedComponents,
      removedComponents,
      modifiedComponents,
      addedRelationships,
      removedRelationships,
      modifiedRelationships,
      visualOnlyChanges,
      hasSemanticChanges,
      hasVisualChanges,
      summaryText: lines.length > 0 ? lines.join('\n') : 'No changes detected.',
    };
  }
}
