import type { WhereOptions } from 'sequelize';
import type { DiagramStage } from '../../../shared/domain/types';
import { DiagramVersionModel } from '../../../shared/infrastructure/database/models';
import type { IVersioningRepository } from '../application/VersioningUseCases';
import type { DiagramVersionProps } from '../domain/DiffEngine';

/**
 * Sequelize adapter for immutable diagram and project snapshots.
 */
export class SequelizeVersioningRepository implements IVersioningRepository {
  /**
   * @inheritdoc
   */
  public async listByProject(projectId: string, diagramId?: string): Promise<DiagramVersionProps[]> {
    const where: WhereOptions<DiagramVersionModel> = { project_id: projectId };
    if (diagramId) {
      where.diagram_id = diagramId;
    }
    const rows = await DiagramVersionModel.findAll({
      where,
      order: [['created_at', 'DESC']],
    });
    return rows.map((r) => this.mapRow(r));
  }

  /**
   * @inheritdoc
   */
  public async findById(id: string): Promise<DiagramVersionProps | null> {
    const row = await DiagramVersionModel.findByPk(id);
    return row ? this.mapRow(row) : null;
  }

  /**
   * @inheritdoc
   */
  public async create(version: DiagramVersionProps): Promise<void> {
    await DiagramVersionModel.create({
      id: version.id,
      project_id: version.projectId,
      diagram_id: version.diagramId,
      version_name: version.versionName,
      version_number: version.versionNumber,
      stage: version.stage,
      message: version.message,
      scope: version.scope,
      snapshot_json: version.snapshotJson,
      created_at: version.createdAt,
    });
  }

  /**
   * @inheritdoc
   */
  public async getNextVersionNumber(projectId: string, diagramId: string | null): Promise<number> {
    const where: WhereOptions<DiagramVersionModel> = { project_id: projectId };
    if (diagramId) {
      where.diagram_id = diagramId;
    }
    const count = await DiagramVersionModel.count({ where });
    return count + 1;
  }

  private mapRow(row: DiagramVersionModel): DiagramVersionProps {
    return {
      id: row.id,
      projectId: row.project_id,
      diagramId: row.diagram_id,
      versionName: row.version_name,
      versionNumber: row.version_number,
      stage: row.stage as DiagramStage,
      message: row.message,
      scope: row.scope === 'project' ? 'project' : 'diagram',
      snapshotJson: row.snapshot_json,
      createdAt: row.created_at,
    };
  }
}
