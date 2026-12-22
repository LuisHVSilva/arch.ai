import type { RuleSeverity, RuleType } from '../../../shared/domain/types';
import type {
  ArchitectureComponentProps,
  ComponentRelationshipProps,
  DatabaseTableProps,
  DiagramDetailDto,
} from '../../modeling/domain/entities';

/**
 * Configurable governance rule definition stored per project.
 */
export interface ArchitectureRuleProps {
  readonly id: string;
  readonly projectId: string;
  readonly ruleKey: string;
  readonly name: string;
  readonly description: string;
  readonly ruleType: RuleType;
  readonly severity: RuleSeverity;
  readonly enabled: boolean;
  readonly config: Readonly<Record<string, unknown>>;
  readonly exceptions: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * A single architectural finding emitted by the GovernanceEngine.
 */
export interface GovernanceFinding {
  readonly id: string;
  readonly ruleKey: string;
  readonly ruleName: string;
  readonly severity: RuleSeverity;
  readonly message: string;
  readonly scope: 'model' | 'database' | 'diagram';
  readonly componentIds: readonly string[];
  readonly relationshipIds: readonly string[];
  readonly diagramId?: string | undefined;
}

/**
 * Summary report returned after evaluating architecture governance rules.
 */
export interface GovernanceReport {
  readonly evaluatedAt: string;
  readonly rulesEvaluated: number;
  readonly errorCount: number;
  readonly warningCount: number;
  readonly infoCount: number;
  readonly note: string;
  readonly findings: readonly GovernanceFinding[];
}

/**
 * Evaluates configurable architectural governance rules over semantic models, diagrams, and database schemas.
 * Explicitly scopes findings to modeled architecture — never claims source-code verification.
 */
export class GovernanceEngine {
  private static readonly FRAMEWORK_KEYWORDS = [
    'express',
    'sequelize',
    'sqlite',
    'postgres',
    'prisma',
    'typeorm',
    'tsyringe',
    'fastify',
    'nestjs',
    'axios',
    'react',
  ];

  /**
   * Evaluates enabled rules against a project's components, relationships, tables, and optional diagram.
   */
  public static evaluate(input: {
    readonly rules: readonly ArchitectureRuleProps[];
    readonly components: readonly ArchitectureComponentProps[];
    readonly relationships: readonly ComponentRelationshipProps[];
    readonly tables: readonly DatabaseTableProps[];
    readonly diagram?: DiagramDetailDto | undefined;
    readonly defaultLayerOrder?: readonly string[] | undefined;
  }): GovernanceReport {
    const findings: GovernanceFinding[] = [];
    const compMap = new Map(input.components.map((c) => [c.id, c]));
    const activeRules = input.rules.filter((r) => r.enabled);
    const layerOrder =
      input.defaultLayerOrder && input.defaultLayerOrder.length > 0
        ? input.defaultLayerOrder
        : ['Domain', 'Application', 'Presentation', 'Infrastructure'];

    let counter = 0;
    const pushFinding = (
      rule: ArchitectureRuleProps,
      message: string,
      scope: 'model' | 'database' | 'diagram',
      componentIds: readonly string[] = [],
      relationshipIds: readonly string[] = [],
      diagramId?: string,
    ): void => {
      const hasException = rule.exceptions.some(
        (ex) => componentIds.includes(ex) || relationshipIds.includes(ex),
      );
      if (hasException) {
        return;
      }
      counter += 1;
      findings.push({
        id: `finding-${counter}`,
        ruleKey: rule.ruleKey,
        ruleName: rule.name,
        severity: rule.severity,
        message,
        scope,
        componentIds,
        relationshipIds,
        ...(diagramId ? { diagramId } : {}),
      });
    };

    for (const rule of activeRules) {
      switch (rule.ruleType) {
        case 'NO_CIRCULAR_DEPENDENCY':
          this.checkCycles(rule, input.components, input.relationships, pushFinding);
          break;
        case 'DOMAIN_NO_INFRASTRUCTURE':
          this.checkDomainNoInfra(rule, compMap, input.relationships, pushFinding);
          break;
        case 'DOMAIN_NO_FRAMEWORK':
          this.checkDomainNoFramework(rule, input.components, pushFinding);
          break;
        case 'FORBIDDEN_LAYER_DEPENDENCY':
        case 'CUSTOM_LAYER_ORDER':
          this.checkLayerOrder(rule, compMap, input.relationships, layerOrder, pushFinding);
          break;
        case 'FORBIDDEN_MODULE_DEPENDENCY':
          this.checkForbiddenModules(rule, compMap, input.relationships, pushFinding);
          break;
        case 'APPLICATION_NO_CONCRETE_ADAPTER':
          this.checkApplicationNoAdapter(rule, compMap, input.relationships, pushFinding);
          break;
        case 'COMPONENT_REQUIRED_FIELDS':
          this.checkRequiredFields(rule, input.components, pushFinding);
          break;
        case 'VALID_RELATIONSHIP':
          this.checkValidRelationships(rule, compMap, input.relationships, pushFinding);
          break;
        case 'VALID_FOREIGN_KEY':
        case 'CARDINALITY_CONSISTENCY':
          this.checkForeignKeys(rule, input.tables, pushFinding);
          break;
        case 'UNREACHABLE_STATE':
          if (input.diagram && input.diagram.diagram.kind === 'state') {
            this.checkUnreachableStates(rule, input.diagram, compMap, pushFinding);
          }
          break;
      }
    }

    return {
      evaluatedAt: new Date().toISOString(),
      rulesEvaluated: activeRules.length,
      errorCount: findings.filter((f) => f.severity === 'error').length,
      warningCount: findings.filter((f) => f.severity === 'warning').length,
      infoCount: findings.filter((f) => f.severity === 'info').length,
      note: 'Validated against the modeled architecture only. Source-code static analysis is not executed in v1.0.',
      findings,
    };
  }

  private static checkCycles(
    rule: ArchitectureRuleProps,
    components: readonly ArchitectureComponentProps[],
    relationships: readonly ComponentRelationshipProps[],
    push: (
      rule: ArchitectureRuleProps,
      message: string,
      scope: 'model' | 'database' | 'diagram',
      cIds?: readonly string[],
      rIds?: readonly string[],
    ) => void,
  ): void {
    const adjacency = new Map<string, ComponentRelationshipProps[]>();
    for (const rel of relationships) {
      const list = adjacency.get(rel.sourceComponentId) ?? [];
      list.push(rel);
      adjacency.set(rel.sourceComponentId, list);
    }
    const compNames = new Map(components.map((c) => [c.id, c.name]));
    const visited = new Set<string>();
    const active = new Set<string>();

    const dfs = (id: string, path: string[]): void => {
      visited.add(id);
      active.add(id);
      for (const rel of adjacency.get(id) ?? []) {
        const next = rel.targetComponentId;
        if (active.has(next)) {
          const cycleStart = path.indexOf(next);
          const cycleIds = cycleStart >= 0 ? path.slice(cycleStart) : [id, next];
          const names = [...cycleIds, next].map((cid) => compNames.get(cid) ?? cid).join(' → ');
          push(rule, `Circular dependency detected: ${names}`, 'model', cycleIds, [rel.id]);
        } else if (!visited.has(next)) {
          dfs(next, [...path, next]);
        }
      }
      active.delete(id);
    };

    for (const comp of components) {
      if (!visited.has(comp.id)) {
        dfs(comp.id, [comp.id]);
      }
    }
  }

  private static checkDomainNoInfra(
    rule: ArchitectureRuleProps,
    compMap: Map<string, ArchitectureComponentProps>,
    relationships: readonly ComponentRelationshipProps[],
    push: (
      rule: ArchitectureRuleProps,
      message: string,
      scope: 'model' | 'database' | 'diagram',
      cIds?: readonly string[],
      rIds?: readonly string[],
    ) => void,
  ): void {
    for (const rel of relationships) {
      const src = compMap.get(rel.sourceComponentId);
      const tgt = compMap.get(rel.targetComponentId);
      if (!src || !tgt) continue;
      if (src.layer.toLowerCase() === 'domain' && tgt.layer.toLowerCase() === 'infrastructure') {
        push(
          rule,
          `Domain component "${src.name}" depends on Infrastructure component "${tgt.name}"`,
          'model',
          [src.id, tgt.id],
          [rel.id],
        );
      }
    }
  }

  private static checkDomainNoFramework(
    rule: ArchitectureRuleProps,
    components: readonly ArchitectureComponentProps[],
    push: (
      rule: ArchitectureRuleProps,
      message: string,
      scope: 'model' | 'database' | 'diagram',
      cIds?: readonly string[],
    ) => void,
  ): void {
    for (const comp of components) {
      if (comp.layer.toLowerCase() !== 'domain') continue;
      const hay = `${comp.name} ${comp.description} ${comp.tags.join(' ')} ${comp.sourcePath}`.toLowerCase();
      const matched = this.FRAMEWORK_KEYWORDS.find((kw) => hay.includes(kw));
      if (matched) {
        push(
          rule,
          `Domain component "${comp.name}" references framework/technology keyword "${matched}"`,
          'model',
          [comp.id],
        );
      }
    }
  }

  private static checkLayerOrder(
    rule: ArchitectureRuleProps,
    compMap: Map<string, ArchitectureComponentProps>,
    relationships: readonly ComponentRelationshipProps[],
    defaultOrder: readonly string[],
    push: (
      rule: ArchitectureRuleProps,
      message: string,
      scope: 'model' | 'database' | 'diagram',
      cIds?: readonly string[],
      rIds?: readonly string[],
    ) => void,
  ): void {
    const order = Array.isArray(rule.config.layerOrder)
      ? rule.config.layerOrder.map((x) => String(x))
      : defaultOrder;
    const rank = new Map(order.map((l, idx) => [l.toLowerCase(), idx]));
    for (const rel of relationships) {
      const src = compMap.get(rel.sourceComponentId);
      const tgt = compMap.get(rel.targetComponentId);
      if (!src || !tgt) continue;
      const sr = rank.get(src.layer.toLowerCase());
      const tr = rank.get(tgt.layer.toLowerCase());
      if (sr !== undefined && tr !== undefined && sr < tr && sr < 2) {
        push(
          rule,
          `Forbidden layer dependency: "${src.name}" (${src.layer}) → "${tgt.name}" (${tgt.layer})`,
          'model',
          [src.id, tgt.id],
          [rel.id],
        );
      }
    }
  }

  private static checkForbiddenModules(
    rule: ArchitectureRuleProps,
    compMap: Map<string, ArchitectureComponentProps>,
    relationships: readonly ComponentRelationshipProps[],
    push: (
      rule: ArchitectureRuleProps,
      message: string,
      scope: 'model' | 'database' | 'diagram',
      cIds?: readonly string[],
      rIds?: readonly string[],
    ) => void,
  ): void {
    const pairs = Array.isArray(rule.config.forbidden)
      ? (rule.config.forbidden as Array<{ from?: string; to?: string }>)
      : [];
    for (const rel of relationships) {
      const src = compMap.get(rel.sourceComponentId);
      const tgt = compMap.get(rel.targetComponentId);
      if (!src || !tgt) continue;
      for (const pair of pairs) {
        if (
          pair.from &&
          pair.to &&
          src.moduleName.toLowerCase() === pair.from.toLowerCase() &&
          tgt.moduleName.toLowerCase() === pair.to.toLowerCase()
        ) {
          push(
            rule,
            `Forbidden module dependency: "${src.moduleName}" (${src.name}) → "${tgt.moduleName}" (${tgt.name})`,
            'model',
            [src.id, tgt.id],
            [rel.id],
          );
        }
      }
    }
  }

  private static checkApplicationNoAdapter(
    rule: ArchitectureRuleProps,
    compMap: Map<string, ArchitectureComponentProps>,
    relationships: readonly ComponentRelationshipProps[],
    push: (
      rule: ArchitectureRuleProps,
      message: string,
      scope: 'model' | 'database' | 'diagram',
      cIds?: readonly string[],
      rIds?: readonly string[],
    ) => void,
  ): void {
    for (const rel of relationships) {
      const src = compMap.get(rel.sourceComponentId);
      const tgt = compMap.get(rel.targetComponentId);
      if (!src || !tgt) continue;
      if (src.layer.toLowerCase() === 'application' && tgt.componentType === 'Adapter') {
        push(
          rule,
          `Application component "${src.name}" depends directly on concrete Adapter "${tgt.name}"`,
          'model',
          [src.id, tgt.id],
          [rel.id],
        );
      }
    }
  }

  private static checkRequiredFields(
    rule: ArchitectureRuleProps,
    components: readonly ArchitectureComponentProps[],
    push: (
      rule: ArchitectureRuleProps,
      message: string,
      scope: 'model' | 'database' | 'diagram',
      cIds?: readonly string[],
    ) => void,
  ): void {
    for (const comp of components) {
      if (comp.stableKey.trim().length === 0 || comp.name.trim().length === 0) {
        push(rule, `Component "${comp.id}" is missing required identifier or name`, 'model', [comp.id]);
      }
    }
  }

  private static checkValidRelationships(
    rule: ArchitectureRuleProps,
    compMap: Map<string, ArchitectureComponentProps>,
    relationships: readonly ComponentRelationshipProps[],
    push: (
      rule: ArchitectureRuleProps,
      message: string,
      scope: 'model' | 'database' | 'diagram',
      cIds?: readonly string[],
      rIds?: readonly string[],
    ) => void,
  ): void {
    for (const rel of relationships) {
      if (!compMap.has(rel.sourceComponentId) || !compMap.has(rel.targetComponentId)) {
        push(
          rule,
          `Relationship "${rel.id}" references a missing component`,
          'model',
          [rel.sourceComponentId, rel.targetComponentId],
          [rel.id],
        );
      }
    }
  }

  private static checkForeignKeys(
    rule: ArchitectureRuleProps,
    tables: readonly DatabaseTableProps[],
    push: (
      rule: ArchitectureRuleProps,
      message: string,
      scope: 'model' | 'database' | 'diagram',
    ) => void,
  ): void {
    const tableMap = new Map(tables.map((t) => [t.tableName.toLowerCase(), t]));
    for (const table of tables) {
      for (const col of table.columns) {
        if (!col.referencesTable) continue;
        const target = tableMap.get(col.referencesTable.toLowerCase());
        if (!target) {
          push(
            rule,
            `Foreign key "${table.tableName}.${col.columnName}" references unknown table "${col.referencesTable}"`,
            'database',
          );
          continue;
        }
        if (
          col.referencesColumn &&
          !target.columns.some(
            (tc) => tc.columnName.toLowerCase() === col.referencesColumn?.toLowerCase(),
          )
        ) {
          push(
            rule,
            `Foreign key "${table.tableName}.${col.columnName}" references unknown column "${col.referencesTable}.${col.referencesColumn}"`,
            'database',
          );
        }
      }
    }
  }

  private static checkUnreachableStates(
    rule: ArchitectureRuleProps,
    diagram: DiagramDetailDto,
    compMap: Map<string, ArchitectureComponentProps>,
    push: (
      rule: ArchitectureRuleProps,
      message: string,
      scope: 'model' | 'database' | 'diagram',
      cIds?: readonly string[],
      rIds?: readonly string[],
      diagramId?: string,
    ) => void,
  ): void {
    const nodes = diagram.nodes;
    if (nodes.length <= 1) return;
    const incoming = new Set(diagram.edges.map((e) => e.targetNodeId));
    const roots = nodes.filter((n) => !incoming.has(n.id));
    if (roots.length === 0) return;

    const visited = new Set<string>();
    const queue = [roots[0]!.id];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);
      for (const edge of diagram.edges) {
        if (edge.sourceNodeId === current && !visited.has(edge.targetNodeId)) {
          queue.push(edge.targetNodeId);
        }
      }
    }
    for (const node of nodes) {
      if (!visited.has(node.id)) {
        const comp = compMap.get(node.componentId);
        push(
          rule,
          `State "${comp?.name ?? node.id}" is unreachable from the initial state "${compMap.get(roots[0]!.componentId)?.name ?? roots[0]!.id}"`,
          'diagram',
          [node.componentId],
          [],
          diagram.diagram.id,
        );
      }
    }
  }
}
