import type { IClock, IIdGenerator } from '../../../shared/application/ports';
import { NotFoundError, ValidationError } from '../../../shared/domain/errors';
import type { DiagramStage } from '../../../shared/domain/types';
import type { ModelingUseCases } from '../../modeling/application/ModelingUseCases';
import {
  DiffEngine,
  type DiagramSnapshotPayload,
  type DiagramVersionProps,
  type SnapshotDiffResult,
} from '../domain/DiffEngine';

/**
 * Persistence boundary for immutable diagram and project snapshots.
 */
export interface IVersioningRepository {
  listByProject(projectId: string, diagramId?: string): Promise<DiagramVersionProps[]>;
  findById(id: string): Promise<DiagramVersionProps | null>;
  create(version: DiagramVersionProps): Promise<void>;
  getNextVersionNumber(projectId: string, diagramId: string | null): Promise<number>;
}

/**
 * Application service for immutable versioning, snapshots, comparison, and non-destructive restore.
 */
export class VersioningUseCases {
  public constructor(
    private readonly repo: IVersioningRepository,
    private readonly modeling: ModelingUseCases,
    private readonly clock: IClock,
    private readonly ids: IIdGenerator,
  ) {}

  /**
   * Lists historical snapshots for a project or specific diagram.
   */
  public async listVersions(projectId: string, diagramId?: string): Promise<DiagramVersionProps[]> {
    return this.repo.listByProject(projectId, diagramId);
  }

  /**
   * Restores a historical snapshot record verbatim (used by backup/restore to preserve version history).
   */
  public async importSnapshot(version: DiagramVersionProps): Promise<void> {
    await this.repo.create(version);
  }

  /**
   * Captures an immutable snapshot of a diagram's semantic and visual state.
   */
  public async createDiagramSnapshot(
    diagramId: string,
    input: {
      readonly versionName: string;
      readonly message?: string | undefined;
      readonly stage?: DiagramStage | undefined;
    },
  ): Promise<DiagramVersionProps> {
    const detail = await this.modeling.getDiagramDetail(diagramId);
    const payload = this.buildPayload(detail);
    const versionNumber = await this.repo.getNextVersionNumber(detail.diagram.projectId, diagramId);
    const version: DiagramVersionProps = {
      id: this.ids.nextId(),
      projectId: detail.diagram.projectId,
      diagramId,
      versionName: input.versionName.trim() || `v${versionNumber}`,
      versionNumber,
      stage: input.stage ?? detail.diagram.stage,
      message: input.message?.trim() ?? '',
      scope: 'diagram',
      snapshotJson: JSON.stringify(payload),
      createdAt: this.clock.nowIso(),
    };
    await this.repo.create(version);
    return version;
  }

  /**
   * Compares a stored historical snapshot against either another snapshot or the current live diagram.
   */
  public async compareVersion(
    versionId: string,
    compareToVersionId?: string,
  ): Promise<SnapshotDiffResult> {
    const baseVersion = await this.repo.findById(versionId);
    if (!baseVersion) {
      throw new NotFoundError('DiagramVersion', versionId);
    }
    const basePayload = JSON.parse(baseVersion.snapshotJson) as DiagramSnapshotPayload;

    let targetPayload: DiagramSnapshotPayload;
    if (compareToVersionId) {
      const targetVersion = await this.repo.findById(compareToVersionId);
      if (!targetVersion) {
        throw new NotFoundError('DiagramVersion', compareToVersionId);
      }
      targetPayload = JSON.parse(targetVersion.snapshotJson) as DiagramSnapshotPayload;
    } else {
      if (!baseVersion.diagramId) {
        throw new ValidationError('Snapshot is not tied to a single diagram');
      }
      const live = await this.modeling.getDiagramDetail(baseVersion.diagramId);
      targetPayload = this.buildPayload(live);
    }

    return DiffEngine.compare(basePayload, targetPayload);
  }

  /**
   * Restores a diagram to a previous snapshot while preserving history (creates a backup snapshot first).
   */
  public async restoreVersion(versionId: string): Promise<DiagramVersionProps> {
    const targetVersion = await this.repo.findById(versionId);
    if (!targetVersion) {
      throw new NotFoundError('DiagramVersion', versionId);
    }
    if (!targetVersion.diagramId) {
      throw new ValidationError('Only diagram-scoped snapshots can be restored here');
    }
    const snapshot = JSON.parse(targetVersion.snapshotJson) as DiagramSnapshotPayload;

    // Preserve current live state before applying restore
    await this.createDiagramSnapshot(targetVersion.diagramId, {
      versionName: `Pre-restore backup`,
      message: `Automatic backup before restoring ${targetVersion.versionName}`,
      stage: 'DRAFT',
    });

    await this.modeling.saveDiagramGraph(targetVersion.diagramId, {
      name: snapshot.name,
      stage: snapshot.stage,
      notes: snapshot.notes,
      nodes: snapshot.nodes.map((n) => ({
        id: n.id,
        componentId: n.componentId,
        parentNodeId: null,
        x: n.x,
        y: n.y,
        width: n.width,
        height: n.height,
        zIndex: 0,
        style: {},
        isCollapsed: false,
      })),
      edges: snapshot.edges.map((e, idx) => ({
        id: e.id,
        relationshipId: e.relationshipId,
        sourceNodeId: e.sourceNodeId,
        targetNodeId: e.targetNodeId,
        labelOverride: e.labelOverride,
        edgeOrder: idx,
        style: {},
        waypoints: [],
      })),
    });

    return this.createDiagramSnapshot(targetVersion.diagramId, {
      versionName: `Restored ${targetVersion.versionName}`,
      message: `Restored from snapshot ${targetVersion.id}`,
      stage: snapshot.stage,
    });
  }

  private buildPayload(
    detail: Awaited<ReturnType<ModelingUseCases['getDiagramDetail']>>,
  ): DiagramSnapshotPayload {
    return {
      diagramId: detail.diagram.id,
      name: detail.diagram.name,
      kind: detail.diagram.kind,
      stage: detail.diagram.stage,
      notes: detail.diagram.notes,
      components: detail.components.map((c) => ({
        id: c.id,
        stableKey: c.stableKey,
        name: c.name,
        componentType: c.componentType,
        layer: c.layer,
        moduleName: c.moduleName,
        description: c.description,
        properties: c.properties,
      })),
      relationships: detail.relationships.map((r) => ({
        id: r.id,
        sourceComponentId: r.sourceComponentId,
        targetComponentId: r.targetComponentId,
        relationshipType: r.relationshipType,
        label: r.label,
      })),
      nodes: detail.nodes.map((n) => ({
        id: n.id,
        componentId: n.componentId,
        x: n.x,
        y: n.y,
        width: n.width,
        height: n.height,
      })),
      edges: detail.edges.map((e) => ({
        id: e.id,
        relationshipId: e.relationshipId,
        sourceNodeId: e.sourceNodeId,
        targetNodeId: e.targetNodeId,
        labelOverride: e.labelOverride,
      })),
    };
  }
}
