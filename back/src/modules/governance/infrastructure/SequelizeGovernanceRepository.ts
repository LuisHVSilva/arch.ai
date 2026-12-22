import type { RuleSeverity, RuleType } from '../../../shared/domain/types';
import { ArchitectureRuleModel } from '../../../shared/infrastructure/database/models';
import type { IGovernanceRepository } from '../application/GovernanceUseCases';
import type { ArchitectureRuleProps } from '../domain/GovernanceEngine';

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Sequelize persistence adapter for governance rules.
 */
export class SequelizeGovernanceRepository implements IGovernanceRepository {
  /**
   * @inheritdoc
   */
  public async listByProject(projectId: string): Promise<ArchitectureRuleProps[]> {
    const rows = await ArchitectureRuleModel.findAll({
      where: { project_id: projectId },
      order: [['rule_key', 'ASC']],
    });
    return rows.map((r) => this.mapRow(r));
  }

  /**
   * @inheritdoc
   */
  public async findById(id: string): Promise<ArchitectureRuleProps | null> {
    const row = await ArchitectureRuleModel.findByPk(id);
    return row ? this.mapRow(row) : null;
  }

  /**
   * @inheritdoc
   */
  public async save(rule: ArchitectureRuleProps): Promise<void> {
    await ArchitectureRuleModel.upsert({
      id: rule.id,
      project_id: rule.projectId,
      rule_key: rule.ruleKey,
      name: rule.name,
      description: rule.description,
      rule_type: rule.ruleType,
      severity: rule.severity,
      enabled: rule.enabled,
      config_json: JSON.stringify(rule.config),
      exceptions_json: JSON.stringify(rule.exceptions),
      created_at: rule.createdAt,
      updated_at: rule.updatedAt,
    });
  }

  /**
   * @inheritdoc
   */
  public async remove(id: string): Promise<void> {
    await ArchitectureRuleModel.destroy({ where: { id } });
  }

  private mapRow(r: ArchitectureRuleModel): ArchitectureRuleProps {
    return {
      id: r.id,
      projectId: r.project_id,
      ruleKey: r.rule_key,
      name: r.name,
      description: r.description,
      ruleType: r.rule_type as RuleType,
      severity: r.severity as RuleSeverity,
      enabled: Boolean(r.enabled),
      config: parseJson<Record<string, unknown>>(r.config_json, {}),
      exceptions: parseJson<string[]>(r.exceptions_json, []),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }
}
