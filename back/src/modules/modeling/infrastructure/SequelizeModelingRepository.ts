import { Op, type WhereOptions } from 'sequelize';
import type { ITransactionContext } from '../../../shared/application/ports';
import type {
  DiagramKind,
  DiagramStage,
  VisibilityModifier,
} from '../../../shared/domain/types';
import { SequelizeTransactionRegistry } from '../../../shared/infrastructure/database/SequelizeUnitOfWork';
import {
  ArchitectureComponentModel,
  ComponentAttributeModel,
  ComponentMethodModel,
  ComponentRelationshipModel,
  DatabaseColumnModel,
  DatabaseConstraintModel,
  DatabaseTableModel,
  DiagramEdgeModel,
  DiagramModel,
  DiagramNodeModel,
} from '../../../shared/infrastructure/database/models';
import type { IModelingRepository } from '../application/ModelingUseCases';
import {
  ArchitectureComponent,
  Diagram,
  type ComponentRelationshipProps,
  type DatabaseConstraintProps,
  type DatabaseTableProps,
  type DiagramEdgeProps,
  type DiagramNodeProps,
  type MethodParameter,
} from '../domain/entities';

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) {
    return fallback;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Sequelize persistence adapter for the Modeling bounded context.
 */
export class SequelizeModelingRepository implements IModelingRepository {
  /**
   * @inheritdoc
   */
  public async listDiagrams(
    projectId: string,
    filter?: { readonly folderId?: string | undefined; readonly kind?: string | undefined; readonly search?: string | undefined },
  ): Promise<Diagram[]> {
    const where: WhereOptions<DiagramModel> = { project_id: projectId };
    if (filter?.folderId) {
      where.folder_id = filter.folderId;
    }
    if (filter?.kind) {
      where.kind = filter.kind;
    }
    if (filter?.search && filter.search.trim().length > 0) {
      where.name = { [Op.like]: `%${filter.search.trim()}%` };
    }
    const rows = await DiagramModel.findAll({ where, order: [['updated_at', 'DESC']] });
    return rows.map((r) => this.mapDiagram(r));
  }

  /**
   * @inheritdoc
   */
  public async findDiagramById(id: string, tx?: ITransactionContext): Promise<Diagram | null> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const row = await DiagramModel.findByPk(id, transaction ? { transaction } : {});
    return row ? this.mapDiagram(row) : null;
  }

  /**
   * @inheritdoc
   */
  public async saveDiagram(diagram: Diagram, tx?: ITransactionContext): Promise<void> {
    const d = diagram.toProps();
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await DiagramModel.upsert(
      {
        id: d.id,
        project_id: d.projectId,
        folder_id: d.folderId,
        name: d.name,
        kind: d.kind,
        stage: d.stage,
        notes: d.notes,
        metadata_json: JSON.stringify(d.metadata),
        revision: d.revision,
        created_at: d.createdAt,
        updated_at: d.updatedAt,
      },
      transaction ? { transaction } : {},
    );
  }

  /**
   * @inheritdoc
   */
  public async removeDiagram(id: string, tx?: ITransactionContext): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await DiagramModel.destroy({ where: { id }, ...(transaction ? { transaction } : {}) });
  }

  /**
   * @inheritdoc
   */
  public async getDiagramNodes(diagramId: string, tx?: ITransactionContext): Promise<DiagramNodeProps[]> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const rows = await DiagramNodeModel.findAll({
      where: { diagram_id: diagramId },
      order: [['z_index', 'ASC']],
      ...(transaction ? { transaction } : {}),
    });
    return rows.map((r) => ({
      id: r.id,
      diagramId: r.diagram_id,
      componentId: r.component_id,
      parentNodeId: r.parent_node_id,
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height,
      zIndex: r.z_index,
      style: parseJson<Record<string, unknown>>(r.style_json, {}),
      isCollapsed: Boolean(r.is_collapsed),
    }));
  }

  /**
   * @inheritdoc
   */
  public async getDiagramEdges(diagramId: string, tx?: ITransactionContext): Promise<DiagramEdgeProps[]> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const rows = await DiagramEdgeModel.findAll({
      where: { diagram_id: diagramId },
      order: [['edge_order', 'ASC']],
      ...(transaction ? { transaction } : {}),
    });
    return rows.map((r) => ({
      id: r.id,
      diagramId: r.diagram_id,
      relationshipId: r.relationship_id,
      sourceNodeId: r.source_node_id,
      targetNodeId: r.target_node_id,
      labelOverride: r.label_override,
      edgeOrder: r.edge_order,
      style: parseJson<Record<string, unknown>>(r.style_json, {}),
      waypoints: parseJson<Array<{ x: number; y: number }>>(r.waypoints_json, []),
    }));
  }

  /**
   * @inheritdoc
   */
  public async replaceDiagramGraph(
    diagramId: string,
    nodes: readonly DiagramNodeProps[],
    edges: readonly DiagramEdgeProps[],
    tx?: ITransactionContext,
  ): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const opts = transaction ? { transaction } : {};
    await DiagramEdgeModel.destroy({ where: { diagram_id: diagramId }, ...opts });
    await DiagramNodeModel.destroy({ where: { diagram_id: diagramId }, ...opts });

    if (nodes.length > 0) {
      await DiagramNodeModel.bulkCreate(
        nodes.map((n) => ({
          id: n.id,
          diagram_id: diagramId,
          component_id: n.componentId,
          parent_node_id: n.parentNodeId,
          x: n.x,
          y: n.y,
          width: n.width,
          height: n.height,
          z_index: n.zIndex,
          style_json: JSON.stringify(n.style),
          is_collapsed: n.isCollapsed,
        })),
        opts,
      );
    }

    if (edges.length > 0) {
      await DiagramEdgeModel.bulkCreate(
        edges.map((e) => ({
          id: e.id,
          diagram_id: diagramId,
          relationship_id: e.relationshipId,
          source_node_id: e.sourceNodeId,
          target_node_id: e.targetNodeId,
          label_override: e.labelOverride,
          edge_order: e.edgeOrder,
          style_json: JSON.stringify(e.style),
          waypoints_json: JSON.stringify(e.waypoints),
        })),
        opts,
      );
    }
  }

  /**
   * @inheritdoc
   */
  public async listComponents(projectId: string, search?: string): Promise<ArchitectureComponent[]> {
    const where: WhereOptions<ArchitectureComponentModel> = { project_id: projectId };
    if (search && search.trim().length > 0) {
      where.name = { [Op.like]: `%${search.trim()}%` };
    }
    const rows = await ArchitectureComponentModel.findAll({ where, order: [['name', 'ASC']] });
    const ids = rows.map((r) => r.id);
    if (ids.length === 0) {
      return [];
    }
    const [attrs, methods] = await Promise.all([
      ComponentAttributeModel.findAll({ where: { component_id: ids }, order: [['sort_order', 'ASC']] }),
      ComponentMethodModel.findAll({ where: { component_id: ids }, order: [['sort_order', 'ASC']] }),
    ]);
    return rows.map((row) =>
      this.mapComponent(
        row,
        attrs.filter((a) => a.component_id === row.id),
        methods.filter((m) => m.component_id === row.id),
      ),
    );
  }

  /**
   * @inheritdoc
   */
  public async findComponentById(id: string, tx?: ITransactionContext): Promise<ArchitectureComponent | null> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const opts = transaction ? { transaction } : {};
    const row = await ArchitectureComponentModel.findByPk(id, opts);
    if (!row) {
      return null;
    }
    const [attrs, methods] = await Promise.all([
      ComponentAttributeModel.findAll({ where: { component_id: id }, order: [['sort_order', 'ASC']], ...opts }),
      ComponentMethodModel.findAll({ where: { component_id: id }, order: [['sort_order', 'ASC']], ...opts }),
    ]);
    return this.mapComponent(row, attrs, methods);
  }

  /**
   * @inheritdoc
   */
  public async findComponentByStableKey(
    projectId: string,
    stableKey: string,
    tx?: ITransactionContext,
  ): Promise<ArchitectureComponent | null> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const row = await ArchitectureComponentModel.findOne({
      where: { project_id: projectId, stable_key: stableKey },
      ...(transaction ? { transaction } : {}),
    });
    if (!row) {
      return null;
    }
    return this.findComponentById(row.id, tx);
  }

  /**
   * @inheritdoc
   */
  public async saveComponent(component: ArchitectureComponent, tx?: ITransactionContext): Promise<void> {
    const c = component.toProps();
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const opts = transaction ? { transaction } : {};
    await ArchitectureComponentModel.upsert(
      {
        id: c.id,
        project_id: c.projectId,
        stable_key: c.stableKey,
        name: c.name,
        component_type: c.componentType,
        layer: c.layer,
        module_name: c.moduleName,
        stereotype: c.stereotype,
        description: c.description,
        source_path: c.sourcePath,
        source_symbol: c.sourceSymbol,
        tags_json: JSON.stringify(c.tags),
        properties_json: JSON.stringify(c.properties),
        created_at: c.createdAt,
        updated_at: c.updatedAt,
      },
      opts,
    );

    await ComponentAttributeModel.destroy({ where: { component_id: c.id }, ...opts });
    if (c.attributes.length > 0) {
      await ComponentAttributeModel.bulkCreate(
        c.attributes.map((a) => ({
          id: a.id,
          component_id: c.id,
          name: a.name,
          data_type: a.dataType,
          visibility: a.visibility,
          is_static: a.isStatic,
          is_readonly: a.isReadonly,
          default_value: a.defaultValue,
          description: a.description,
          sort_order: a.sortOrder,
        })),
        opts,
      );
    }

    await ComponentMethodModel.destroy({ where: { component_id: c.id }, ...opts });
    if (c.methods.length > 0) {
      await ComponentMethodModel.bulkCreate(
        c.methods.map((m) => ({
          id: m.id,
          component_id: c.id,
          name: m.name,
          parameters_json: JSON.stringify(m.parameters),
          return_type: m.returnType,
          visibility: m.visibility,
          is_static: m.isStatic,
          is_abstract: m.isAbstract,
          description: m.description,
          sort_order: m.sortOrder,
        })),
        opts,
      );
    }
  }

  /**
   * @inheritdoc
   */
  public async removeComponent(id: string, tx?: ITransactionContext): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await ArchitectureComponentModel.destroy({
      where: { id },
      ...(transaction ? { transaction } : {}),
    });
  }

  /**
   * @inheritdoc
   */
  public async getDiagramUsageForComponent(
    componentId: string,
  ): Promise<Array<{ readonly id: string; readonly name: string }>> {
    const nodeRows = await DiagramNodeModel.findAll({
      where: { component_id: componentId },
      attributes: ['diagram_id'],
    });
    const diagramIds = Array.from(new Set(nodeRows.map((n) => n.diagram_id)));
    if (diagramIds.length === 0) {
      return [];
    }
    const diagrams = await DiagramModel.findAll({
      where: { id: diagramIds },
      attributes: ['id', 'name'],
    });
    return diagrams.map((d) => ({ id: d.id, name: d.name }));
  }

  /**
   * @inheritdoc
   */
  public async listRelationships(projectId: string): Promise<ComponentRelationshipProps[]> {
    const rows = await ComponentRelationshipModel.findAll({
      where: { project_id: projectId },
      order: [['created_at', 'ASC']],
    });
    return rows.map((r) => this.mapRelationship(r));
  }

  /**
   * @inheritdoc
   */
  public async findRelationshipById(
    id: string,
    tx?: ITransactionContext,
  ): Promise<ComponentRelationshipProps | null> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const row = await ComponentRelationshipModel.findByPk(id, transaction ? { transaction } : {});
    return row ? this.mapRelationship(row) : null;
  }

  /**
   * @inheritdoc
   */
  public async saveRelationship(
    rel: ComponentRelationshipProps,
    tx?: ITransactionContext,
  ): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await ComponentRelationshipModel.upsert(
      {
        id: rel.id,
        project_id: rel.projectId,
        source_component_id: rel.sourceComponentId,
        target_component_id: rel.targetComponentId,
        relationship_type: rel.relationshipType,
        label: rel.label,
        description: rel.description,
        multiplicity_source: rel.multiplicitySource,
        multiplicity_target: rel.multiplicityTarget,
        properties_json: JSON.stringify(rel.properties),
        created_at: rel.createdAt,
        updated_at: rel.updatedAt,
      },
      transaction ? { transaction } : {},
    );
  }

  /**
   * @inheritdoc
   */
  public async removeRelationship(id: string, tx?: ITransactionContext): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await ComponentRelationshipModel.destroy({
      where: { id },
      ...(transaction ? { transaction } : {}),
    });
  }

  /**
   * @inheritdoc
   */
  public async listDatabaseTables(projectId: string): Promise<DatabaseTableProps[]> {
    const tables = await DatabaseTableModel.findAll({
      where: { project_id: projectId },
      order: [['table_name', 'ASC']],
    });
    if (tables.length === 0) {
      return [];
    }
    const ids = tables.map((t) => t.id);
    const [cols, cons] = await Promise.all([
      DatabaseColumnModel.findAll({ where: { table_id: ids }, order: [['sort_order', 'ASC']] }),
      DatabaseConstraintModel.findAll({ where: { table_id: ids } }),
    ]);
    return tables.map((t) =>
      this.mapDatabaseTable(
        t,
        cols.filter((c) => c.table_id === t.id),
        cons.filter((c) => c.table_id === t.id),
      ),
    );
  }

  /**
   * @inheritdoc
   */
  public async findDatabaseTableById(
    id: string,
    tx?: ITransactionContext,
  ): Promise<DatabaseTableProps | null> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const opts = transaction ? { transaction } : {};
    const t = await DatabaseTableModel.findByPk(id, opts);
    if (!t) {
      return null;
    }
    const [cols, cons] = await Promise.all([
      DatabaseColumnModel.findAll({ where: { table_id: id }, order: [['sort_order', 'ASC']], ...opts }),
      DatabaseConstraintModel.findAll({ where: { table_id: id }, ...opts }),
    ]);
    return this.mapDatabaseTable(t, cols, cons);
  }

  /**
   * @inheritdoc
   */
  public async saveDatabaseTable(table: DatabaseTableProps, tx?: ITransactionContext): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const opts = transaction ? { transaction } : {};
    await DatabaseTableModel.upsert(
      {
        id: table.id,
        project_id: table.projectId,
        component_id: table.componentId,
        schema_name: table.schemaName,
        table_name: table.tableName,
        description: table.description,
        created_at: table.createdAt,
        updated_at: table.updatedAt,
      },
      opts,
    );
    await DatabaseColumnModel.destroy({ where: { table_id: table.id }, ...opts });
    if (table.columns.length > 0) {
      await DatabaseColumnModel.bulkCreate(
        table.columns.map((c) => ({
          id: c.id,
          table_id: table.id,
          column_name: c.columnName,
          data_type: c.dataType,
          is_primary_key: c.isPrimaryKey,
          is_nullable: c.isNullable,
          is_unique: c.isUnique,
          default_value: c.defaultValue,
          references_table: c.referencesTable,
          references_column: c.referencesColumn,
          description: c.description,
          sort_order: c.sortOrder,
        })),
        opts,
      );
    }
    await DatabaseConstraintModel.destroy({ where: { table_id: table.id }, ...opts });
    if (table.constraints.length > 0) {
      await DatabaseConstraintModel.bulkCreate(
        table.constraints.map((c) => ({
          id: c.id,
          table_id: table.id,
          constraint_name: c.constraintName,
          constraint_type: c.constraintType,
          columns_json: JSON.stringify(c.columns),
          references_table: c.referencesTable,
          references_columns_json: JSON.stringify(c.referencesColumns),
          expression: c.expression,
        })),
        opts,
      );
    }
  }

  /**
   * @inheritdoc
   */
  public async removeDatabaseTable(id: string, tx?: ITransactionContext): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await DatabaseTableModel.destroy({
      where: { id },
      ...(transaction ? { transaction } : {}),
    });
  }

  private mapDiagram(row: DiagramModel): Diagram {
    return Diagram.create({
      id: row.id,
      projectId: row.project_id,
      folderId: row.folder_id,
      name: row.name,
      kind: row.kind as DiagramKind,
      stage: row.stage as DiagramStage,
      notes: row.notes,
      metadata: parseJson<Record<string, unknown>>(row.metadata_json, {}),
      revision: row.revision,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  private mapComponent(
    row: ArchitectureComponentModel,
    attrs: ComponentAttributeModel[],
    methods: ComponentMethodModel[],
  ): ArchitectureComponent {
    return ArchitectureComponent.create({
      id: row.id,
      projectId: row.project_id,
      stableKey: row.stable_key,
      name: row.name,
      componentType: row.component_type,
      layer: row.layer,
      moduleName: row.module_name,
      stereotype: row.stereotype,
      description: row.description,
      sourcePath: row.source_path,
      sourceSymbol: row.source_symbol,
      tags: parseJson<string[]>(row.tags_json, []),
      properties: parseJson<Record<string, unknown>>(row.properties_json, {}),
      attributes: attrs.map((a) => ({
        id: a.id,
        componentId: a.component_id,
        name: a.name,
        dataType: a.data_type,
        visibility: a.visibility as VisibilityModifier,
        isStatic: Boolean(a.is_static),
        isReadonly: Boolean(a.is_readonly),
        defaultValue: a.default_value,
        description: a.description,
        sortOrder: a.sort_order,
      })),
      methods: methods.map((m) => ({
        id: m.id,
        componentId: m.component_id,
        name: m.name,
        parameters: parseJson<MethodParameter[]>(m.parameters_json, []),
        returnType: m.return_type,
        visibility: m.visibility as VisibilityModifier,
        isStatic: Boolean(m.is_static),
        isAbstract: Boolean(m.is_abstract),
        description: m.description,
        sortOrder: m.sort_order,
      })),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  private mapRelationship(row: ComponentRelationshipModel): ComponentRelationshipProps {
    return {
      id: row.id,
      projectId: row.project_id,
      sourceComponentId: row.source_component_id,
      targetComponentId: row.target_component_id,
      relationshipType: row.relationship_type,
      label: row.label,
      description: row.description,
      multiplicitySource: row.multiplicity_source,
      multiplicityTarget: row.multiplicity_target,
      properties: parseJson<Record<string, unknown>>(row.properties_json, {}),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapDatabaseTable(
    t: DatabaseTableModel,
    cols: DatabaseColumnModel[],
    cons: DatabaseConstraintModel[],
  ): DatabaseTableProps {
    return {
      id: t.id,
      projectId: t.project_id,
      componentId: t.component_id,
      schemaName: t.schema_name,
      tableName: t.table_name,
      description: t.description,
      columns: cols.map((c) => ({
        id: c.id,
        tableId: c.table_id,
        columnName: c.column_name,
        dataType: c.data_type,
        isPrimaryKey: Boolean(c.is_primary_key),
        isNullable: Boolean(c.is_nullable),
        isUnique: Boolean(c.is_unique),
        defaultValue: c.default_value,
        referencesTable: c.references_table,
        referencesColumn: c.references_column,
        description: c.description,
        sortOrder: c.sort_order,
      })),
      constraints: cons.map((c) => ({
        id: c.id,
        tableId: c.table_id,
        constraintName: c.constraint_name,
        constraintType: c.constraint_type as DatabaseConstraintProps['constraintType'],
        columns: parseJson<string[]>(c.columns_json, []),
        referencesTable: c.references_table,
        referencesColumns: parseJson<string[]>(c.references_columns_json, []),
        expression: c.expression,
      })),
      createdAt: t.created_at,
      updatedAt: t.updated_at,
    };
  }
}
