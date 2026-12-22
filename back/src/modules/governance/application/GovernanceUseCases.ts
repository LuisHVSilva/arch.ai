import type { IClock, IIdGenerator } from '../../../shared/application/ports';
import { NotFoundError } from '../../../shared/domain/errors';
import type { ExactPartial, RuleSeverity, RuleType } from '../../../shared/domain/types';
import type { ModelingUseCases } from '../../modeling/application/ModelingUseCases';
import {
  GovernanceEngine,
  type ArchitectureRuleProps,
  type GovernanceReport,
} from '../domain/GovernanceEngine';

/**
 * Persistence boundary for project governance rules.
 */
export interface IGovernanceRepository {
  listByProject(projectId: string): Promise<ArchitectureRuleProps[]>;
  findById(id: string): Promise<ArchitectureRuleProps | null>;
  save(rule: ArchitectureRuleProps): Promise<void>;
  remove(id: string): Promise<void>;
}

/**
 * Application service managing architecture rules and running governance validations.
 */
export class GovernanceUseCases {
  public constructor(
    private readonly repo: IGovernanceRepository,
    private readonly modeling: ModelingUseCases,
    private readonly clock: IClock,
    private readonly ids: IIdGenerator,
  ) {}

  /**
   * Lists configured rules for a project, ensuring sensible defaults exist on first access.
   */
  public async listRules(projectId: string): Promise<ArchitectureRuleProps[]> {
    const existing = await this.repo.listByProject(projectId);
    if (existing.length > 0) {
      return existing;
    }
    const now = this.clock.nowIso();
    const defaults: Array<{
      key: string;
      name: string;
      description: string;
      type: RuleType;
      severity: RuleSeverity;
    }> = [
      { key: 'no-cycles', name: 'No circular dependencies', description: 'Detect circular dependencies across components.', type: 'NO_CIRCULAR_DEPENDENCY', severity: 'error' },
      { key: 'domain-no-infra', name: 'Domain must not depend on Infrastructure', description: 'Enforce Clean Architecture inward dependency rule.', type: 'DOMAIN_NO_INFRASTRUCTURE', severity: 'error' },
      { key: 'domain-no-framework', name: 'Domain must not reference frameworks', description: 'Prevent HTTP/ORM/DI leaks in Domain layer.', type: 'DOMAIN_NO_FRAMEWORK', severity: 'warning' },
      { key: 'valid-fks', name: 'Valid foreign key references', description: 'Ensure ERD foreign keys point to existing tables and columns.', type: 'VALID_FOREIGN_KEY', severity: 'warning' },
      { key: 'unreachable-states', name: 'No unreachable states', description: 'Detect isolated states in State Machine diagrams.', type: 'UNREACHABLE_STATE', severity: 'warning' },
    ];
    for (const d of defaults) {
      const rule: ArchitectureRuleProps = {
        id: this.ids.nextId(),
        projectId,
        ruleKey: d.key,
        name: d.name,
        description: d.description,
        ruleType: d.type,
        severity: d.severity,
        enabled: true,
        config: {},
        exceptions: [],
        createdAt: now,
        updatedAt: now,
      };
      await this.repo.save(rule);
    }
    return this.repo.listByProject(projectId);
  }

  /**
   * Creates a custom governance rule.
   */
  public async createRule(
    projectId: string,
    input: {
      readonly ruleKey: string;
      readonly name: string;
      readonly description?: string | undefined;
      readonly ruleType: RuleType;
      readonly severity: RuleSeverity;
      readonly enabled?: boolean | undefined;
      readonly config?: Readonly<Record<string, unknown>> | undefined;
      readonly exceptions?: readonly string[] | undefined;
    },
  ): Promise<ArchitectureRuleProps> {
    const now = this.clock.nowIso();
    const rule: ArchitectureRuleProps = {
      id: this.ids.nextId(),
      projectId,
      ruleKey: input.ruleKey.trim(),
      name: input.name.trim(),
      description: input.description ?? '',
      ruleType: input.ruleType,
      severity: input.severity,
      enabled: input.enabled ?? true,
      config: input.config ?? {},
      exceptions: input.exceptions ?? [],
      createdAt: now,
      updatedAt: now,
    };
    await this.repo.save(rule);
    return rule;
  }

  /**
   * Updates an existing governance rule.
   */
  public async updateRule(
    id: string,
    patch: ExactPartial<Omit<ArchitectureRuleProps, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>>,
  ): Promise<ArchitectureRuleProps> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError('ArchitectureRule', id);
    }
    const updated: ArchitectureRuleProps = {
      id: existing.id,
      projectId: existing.projectId,
      ruleKey: patch.ruleKey ?? existing.ruleKey,
      name: patch.name ?? existing.name,
      description: patch.description ?? existing.description,
      ruleType: patch.ruleType ?? existing.ruleType,
      severity: patch.severity ?? existing.severity,
      enabled: patch.enabled ?? existing.enabled,
      config: patch.config ?? existing.config,
      exceptions: patch.exceptions ?? existing.exceptions,
      createdAt: existing.createdAt,
      updatedAt: this.clock.nowIso(),
    };
    await this.repo.save(updated);
    return updated;
  }

  /**
   * Deletes a governance rule.
   */
  public async deleteRule(id: string): Promise<void> {
    await this.repo.remove(id);
  }

  /**
   * Executes all enabled governance rules for a project or a specific diagram.
   */
  public async evaluate(projectId: string, diagramId?: string): Promise<GovernanceReport> {
    const [rules, components, relationships, tables, diagram] = await Promise.all([
      this.listRules(projectId),
      this.modeling.listComponents(projectId),
      this.modeling.listRelationships(projectId),
      this.modeling.listDatabaseTables(projectId),
      diagramId ? this.modeling.getDiagramDetail(diagramId) : Promise.resolve(undefined),
    ]);
    return GovernanceEngine.evaluate({
      rules,
      components,
      relationships,
      tables,
      diagram,
    });
  }
}
