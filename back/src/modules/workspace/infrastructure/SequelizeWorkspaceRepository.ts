import { randomUUID } from 'node:crypto';
import { Op, type WhereOptions } from 'sequelize';
import type { ITransactionContext } from '../../../shared/application/ports';
import {
  DomainConstants,
  type PageQuery,
  type PaginatedResult,
} from '../../../shared/domain/types';
import { SequelizeTransactionRegistry } from '../../../shared/infrastructure/database/SequelizeUnitOfWork';
import {
  ArchitectureComponentModel,
  ArchitectureDecisionModel,
  ArchitectureRuleModel,
  ComponentAttributeModel,
  ComponentMethodModel,
  ComponentRelationshipModel,
  DatabaseColumnModel,
  DatabaseConstraintModel,
  DatabaseTableModel,
  DiagramEdgeModel,
  DiagramModel,
  DiagramNodeModel,
  DocumentationPageModel,
  FolderModel,
  GlossaryTermModel,
  ProjectModel,
  ProjectSettingsModel,
  WorkspaceModel,
} from '../../../shared/infrastructure/database/models';
import type { IProjectRepository, IWorkspaceRepository } from '../application/WorkspaceUseCases';
import {
  DEFAULT_OBSIDIAN_STRUCTURE,
  Folder,
  Project,
  Workspace,
  type ObsidianStructure,
  type ProjectSettingsProps,
} from '../domain/entities';

/**
 * Safe JSON parser returning a typed fallback when stored JSON is missing or malformed.
 */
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
 * Sequelize repository adapter for workspaces.
 */
export class SequelizeWorkspaceRepository implements IWorkspaceRepository {
  /**
   * @inheritdoc
   */
  public async list(): Promise<Workspace[]> {
    const rows = await WorkspaceModel.findAll({ order: [['name', 'ASC']] });
    return rows.map((row) =>
      Workspace.create({
        id: row.id,
        name: row.name,
        description: row.description,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }),
    );
  }

  /**
   * @inheritdoc
   */
  public async findById(id: string, tx?: ITransactionContext): Promise<Workspace | null> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const row = await WorkspaceModel.findByPk(id, transaction ? { transaction } : {});
    if (!row) {
      return null;
    }
    return Workspace.create({
      id: row.id,
      name: row.name,
      description: row.description,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  /**
   * @inheritdoc
   */
  public async save(workspace: Workspace, tx?: ITransactionContext): Promise<void> {
    const p = workspace.toProps();
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await WorkspaceModel.upsert(
      {
        id: p.id,
        name: p.name,
        description: p.description,
        created_at: p.createdAt,
        updated_at: p.updatedAt,
      },
      transaction ? { transaction } : {},
    );
  }

  /**
   * @inheritdoc
   */
  public async remove(id: string, tx?: ITransactionContext): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await WorkspaceModel.destroy({
      where: { id },
      ...(transaction ? { transaction } : {}),
    });
  }
}

/**
 * Sequelize repository adapter for projects, settings, and folders.
 */
export class SequelizeProjectRepository implements IProjectRepository {
  /**
   * @inheritdoc
   */
  public async list(
    query: PageQuery & { readonly workspaceId?: string | undefined },
  ): Promise<PaginatedResult<Project>> {
    const page = Math.max(1, query.page || DomainConstants.DEFAULT_PAGE);
    const pageSize = Math.max(
      1,
      Math.min(query.pageSize || DomainConstants.DEFAULT_PAGE_SIZE, DomainConstants.MAX_PAGE_SIZE),
    );
    const where: WhereOptions<ProjectModel> = {};
    if (query.workspaceId) {
      where.workspace_id = query.workspaceId;
    }
    if (query.search && query.search.trim().length > 0) {
      const pattern = `%${query.search.trim()}%`;
      where.name = { [Op.like]: pattern };
    }
    const sortColumn =
      query.sortBy === 'name'
        ? 'name'
        : query.sortBy === 'createdAt'
          ? 'created_at'
          : 'updated_at';
    const sortDir = query.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const { rows, count } = await ProjectModel.findAndCountAll({
      where,
      order: [[sortColumn, sortDir]],
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });

    return {
      items: rows.map((row) => this.mapProject(row)),
      total: count,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(count / pageSize)),
    };
  }

  /**
   * @inheritdoc
   */
  public async listAll(workspaceId?: string): Promise<Project[]> {
    const where: WhereOptions<ProjectModel> = workspaceId ? { workspace_id: workspaceId } : {};
    const rows = await ProjectModel.findAll({ where, order: [['updated_at', 'DESC']] });
    return rows.map((row) => this.mapProject(row));
  }

  /**
   * @inheritdoc
   */
  public async listRecent(limit: number): Promise<Project[]> {
    const rows = await ProjectModel.findAll({
      order: [
        ['last_opened_at', 'DESC'],
        ['updated_at', 'DESC'],
      ],
      limit,
    });
    return rows.map((row) => this.mapProject(row));
  }

  /**
   * @inheritdoc
   */
  public async findById(id: string, tx?: ITransactionContext): Promise<Project | null> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const row = await ProjectModel.findByPk(id, transaction ? { transaction } : {});
    return row ? this.mapProject(row) : null;
  }

  /**
   * @inheritdoc
   */
  public async create(
    project: Project,
    settings: ProjectSettingsProps,
    tx?: ITransactionContext,
  ): Promise<void> {
    const p = project.toProps();
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await ProjectModel.create(
      {
        id: p.id,
        workspace_id: p.workspaceId,
        name: p.name,
        description: p.description,
        tags_json: JSON.stringify(p.tags),
        revision: p.revision,
        last_opened_at: p.lastOpenedAt,
        created_at: p.createdAt,
        updated_at: p.updatedAt,
      },
      transaction ? { transaction } : {},
    );
    await this.saveSettings(settings, tx);
  }

  /**
   * @inheritdoc
   */
  public async update(project: Project, tx?: ITransactionContext): Promise<void> {
    const p = project.toProps();
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await ProjectModel.update(
      {
        workspace_id: p.workspaceId,
        name: p.name,
        description: p.description,
        tags_json: JSON.stringify(p.tags),
        revision: p.revision,
        last_opened_at: p.lastOpenedAt,
        updated_at: p.updatedAt,
      },
      { where: { id: p.id }, ...(transaction ? { transaction } : {}) },
    );
  }

  /**
   * @inheritdoc
   */
  public async remove(id: string, tx?: ITransactionContext): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await ProjectModel.destroy({ where: { id }, ...(transaction ? { transaction } : {}) });
  }

  /**
   * @inheritdoc
   */
  public async getSettings(
    projectId: string,
    tx?: ITransactionContext,
  ): Promise<ProjectSettingsProps | null> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const row = await ProjectSettingsModel.findOne({
      where: { project_id: projectId },
      ...(transaction ? { transaction } : {}),
    });
    if (!row) {
      return null;
    }
    const theme = row.default_theme === 'light' ? 'light' : 'dark';
    const dir =
      row.default_layout_direction === 'DOWN' ||
      row.default_layout_direction === 'LEFT' ||
      row.default_layout_direction === 'UP'
        ? row.default_layout_direction
        : 'RIGHT';
    const rawStructure = parseJson<Partial<ObsidianStructure>>(row.obsidian_structure_json, {});
    return {
      id: row.id,
      projectId: row.project_id,
      defaultTheme: theme,
      defaultLayoutDirection: dir,
      layerOrder: parseJson<string[]>(row.layer_order_json, [
        'Domain',
        'Application',
        'Presentation',
        'Infrastructure',
      ]),
      obsidianStructure: { ...DEFAULT_OBSIDIAN_STRUCTURE, ...rawStructure },
      autosaveIntervalMs: row.autosave_interval_ms,
      extra: parseJson<Record<string, unknown>>(row.extra_json, {}),
      updatedAt: row.updated_at,
    };
  }

  /**
   * @inheritdoc
   */
  public async saveSettings(
    settings: ProjectSettingsProps,
    tx?: ITransactionContext,
  ): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await ProjectSettingsModel.upsert(
      {
        id: settings.id,
        project_id: settings.projectId,
        default_theme: settings.defaultTheme,
        default_layout_direction: settings.defaultLayoutDirection,
        layer_order_json: JSON.stringify(settings.layerOrder),
        obsidian_structure_json: JSON.stringify(settings.obsidianStructure),
        autosave_interval_ms: settings.autosaveIntervalMs,
        extra_json: JSON.stringify(settings.extra),
        updated_at: settings.updatedAt,
      },
      transaction ? { transaction } : {},
    );
  }

  /**
   * @inheritdoc
   */
  public async listFolders(projectId: string, tx?: ITransactionContext): Promise<Folder[]> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const rows = await FolderModel.findAll({
      where: { project_id: projectId },
      order: [
        ['sort_order', 'ASC'],
        ['name', 'ASC'],
      ],
      ...(transaction ? { transaction } : {}),
    });
    return rows.map((r) => this.mapFolder(r));
  }

  /**
   * @inheritdoc
   */
  public async findFolderById(id: string, tx?: ITransactionContext): Promise<Folder | null> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const row = await FolderModel.findByPk(id, transaction ? { transaction } : {});
    return row ? this.mapFolder(row) : null;
  }

  /**
   * @inheritdoc
   */
  public async saveFolder(folder: Folder, tx?: ITransactionContext): Promise<void> {
    const f = folder.toProps();
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await FolderModel.upsert(
      {
        id: f.id,
        project_id: f.projectId,
        parent_id: f.parentId,
        name: f.name,
        sort_order: f.sortOrder,
        created_at: f.createdAt,
        updated_at: f.updatedAt,
      },
      transaction ? { transaction } : {},
    );
  }

  /**
   * @inheritdoc
   */
  public async removeFolder(id: string, tx?: ITransactionContext): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    await FolderModel.destroy({ where: { id }, ...(transaction ? { transaction } : {}) });
  }

  /**
   * Deeply clones a project graph, tables, docs, ADRs, glossary, and governance rules inside one transaction.
   */
  public async duplicateProjectDeep(
    sourceProjectId: string,
    targetProject: Project,
    nowIso: string,
    tx?: ITransactionContext,
  ): Promise<void> {
    const transaction = SequelizeTransactionRegistry.resolve(tx);
    const opts = transaction ? { transaction } : {};
    const tp = targetProject.toProps();

    const sourceSettings = await this.getSettings(sourceProjectId, tx);
    const settings: ProjectSettingsProps = {
      id: randomUUID(),
      projectId: tp.id,
      defaultTheme: sourceSettings?.defaultTheme ?? 'dark',
      defaultLayoutDirection: sourceSettings?.defaultLayoutDirection ?? 'RIGHT',
      layerOrder: sourceSettings?.layerOrder ?? [
        'Domain',
        'Application',
        'Presentation',
        'Infrastructure',
      ],
      obsidianStructure: sourceSettings?.obsidianStructure ?? DEFAULT_OBSIDIAN_STRUCTURE,
      autosaveIntervalMs: sourceSettings?.autosaveIntervalMs ?? 2000,
      extra: sourceSettings?.extra ?? {},
      updatedAt: nowIso,
    };
    await this.create(targetProject, settings, tx);

    const folderMap = new Map<string, string>();
    const folders = await FolderModel.findAll({ where: { project_id: sourceProjectId }, ...opts });
    for (const f of folders) {
      folderMap.set(f.id, randomUUID());
    }
    for (const f of folders) {
      await FolderModel.create(
        {
          id: folderMap.get(f.id) ?? randomUUID(),
          project_id: tp.id,
          parent_id: f.parent_id ? (folderMap.get(f.parent_id) ?? null) : null,
          name: f.name,
          sort_order: f.sort_order,
          created_at: nowIso,
          updated_at: nowIso,
        },
        opts,
      );
    }

    const compMap = new Map<string, string>();
    const components = await ArchitectureComponentModel.findAll({
      where: { project_id: sourceProjectId },
      ...opts,
    });
    for (const c of components) {
      const newCompId = randomUUID();
      compMap.set(c.id, newCompId);
      await ArchitectureComponentModel.create(
        {
          id: newCompId,
          project_id: tp.id,
          stable_key: c.stable_key,
          name: c.name,
          component_type: c.component_type,
          layer: c.layer,
          module_name: c.module_name,
          stereotype: c.stereotype,
          description: c.description,
          source_path: c.source_path,
          source_symbol: c.source_symbol,
          tags_json: c.tags_json,
          properties_json: c.properties_json,
          created_at: nowIso,
          updated_at: nowIso,
        },
        opts,
      );

      const attrs = await ComponentAttributeModel.findAll({ where: { component_id: c.id }, ...opts });
      for (const a of attrs) {
        await ComponentAttributeModel.create(
          {
            id: randomUUID(),
            component_id: newCompId,
            name: a.name,
            data_type: a.data_type,
            visibility: a.visibility,
            is_static: a.is_static,
            is_readonly: a.is_readonly,
            default_value: a.default_value,
            description: a.description,
            sort_order: a.sort_order,
          },
          opts,
        );
      }

      const methods = await ComponentMethodModel.findAll({ where: { component_id: c.id }, ...opts });
      for (const m of methods) {
        await ComponentMethodModel.create(
          {
            id: randomUUID(),
            component_id: newCompId,
            name: m.name,
            parameters_json: m.parameters_json,
            return_type: m.return_type,
            visibility: m.visibility,
            is_static: m.is_static,
            is_abstract: m.is_abstract,
            description: m.description,
            sort_order: m.sort_order,
          },
          opts,
        );
      }
    }

    const relMap = new Map<string, string>();
    const rels = await ComponentRelationshipModel.findAll({
      where: { project_id: sourceProjectId },
      ...opts,
    });
    for (const r of rels) {
      const src = compMap.get(r.source_component_id);
      const tgt = compMap.get(r.target_component_id);
      if (!src || !tgt) {
        continue;
      }
      const newRelId = randomUUID();
      relMap.set(r.id, newRelId);
      await ComponentRelationshipModel.create(
        {
          id: newRelId,
          project_id: tp.id,
          source_component_id: src,
          target_component_id: tgt,
          relationship_type: r.relationship_type,
          label: r.label,
          description: r.description,
          multiplicity_source: r.multiplicity_source,
          multiplicity_target: r.multiplicity_target,
          properties_json: r.properties_json,
          created_at: nowIso,
          updated_at: nowIso,
        },
        opts,
      );
    }

    const diagrams = await DiagramModel.findAll({ where: { project_id: sourceProjectId }, ...opts });
    for (const d of diagrams) {
      const newDiagId = randomUUID();
      await DiagramModel.create(
        {
          id: newDiagId,
          project_id: tp.id,
          folder_id: d.folder_id ? (folderMap.get(d.folder_id) ?? null) : null,
          name: d.name,
          kind: d.kind,
          stage: d.stage,
          notes: d.notes,
          metadata_json: d.metadata_json,
          revision: 1,
          created_at: nowIso,
          updated_at: nowIso,
        },
        opts,
      );

      const nodeMap = new Map<string, string>();
      const nodes = await DiagramNodeModel.findAll({ where: { diagram_id: d.id }, ...opts });
      for (const n of nodes) {
        nodeMap.set(n.id, randomUUID());
      }
      for (const n of nodes) {
        const compId = compMap.get(n.component_id);
        if (!compId) {
          continue;
        }
        await DiagramNodeModel.create(
          {
            id: nodeMap.get(n.id) ?? randomUUID(),
            diagram_id: newDiagId,
            component_id: compId,
            parent_node_id: n.parent_node_id ? (nodeMap.get(n.parent_node_id) ?? null) : null,
            x: n.x,
            y: n.y,
            width: n.width,
            height: n.height,
            z_index: n.z_index,
            style_json: n.style_json,
            is_collapsed: n.is_collapsed,
          },
          opts,
        );
      }

      const edges = await DiagramEdgeModel.findAll({ where: { diagram_id: d.id }, ...opts });
      for (const e of edges) {
        const relId = relMap.get(e.relationship_id);
        const srcNode = nodeMap.get(e.source_node_id);
        const tgtNode = nodeMap.get(e.target_node_id);
        if (!relId || !srcNode || !tgtNode) {
          continue;
        }
        await DiagramEdgeModel.create(
          {
            id: randomUUID(),
            diagram_id: newDiagId,
            relationship_id: relId,
            source_node_id: srcNode,
            target_node_id: tgtNode,
            label_override: e.label_override,
            edge_order: e.edge_order,
            style_json: e.style_json,
            waypoints_json: e.waypoints_json,
          },
          opts,
        );
      }
    }

    const tables = await DatabaseTableModel.findAll({ where: { project_id: sourceProjectId }, ...opts });
    for (const t of tables) {
      const newTblId = randomUUID();
      await DatabaseTableModel.create(
        {
          id: newTblId,
          project_id: tp.id,
          component_id: t.component_id ? (compMap.get(t.component_id) ?? null) : null,
          schema_name: t.schema_name,
          table_name: t.table_name,
          description: t.description,
          created_at: nowIso,
          updated_at: nowIso,
        },
        opts,
      );
      const cols = await DatabaseColumnModel.findAll({ where: { table_id: t.id }, ...opts });
      for (const col of cols) {
        await DatabaseColumnModel.create(
          {
            id: randomUUID(),
            table_id: newTblId,
            column_name: col.column_name,
            data_type: col.data_type,
            is_primary_key: col.is_primary_key,
            is_nullable: col.is_nullable,
            is_unique: col.is_unique,
            default_value: col.default_value,
            references_table: col.references_table,
            references_column: col.references_column,
            description: col.description,
            sort_order: col.sort_order,
          },
          opts,
        );
      }
      const cons = await DatabaseConstraintModel.findAll({ where: { table_id: t.id }, ...opts });
      for (const c of cons) {
        await DatabaseConstraintModel.create(
          {
            id: randomUUID(),
            table_id: newTblId,
            constraint_name: c.constraint_name,
            constraint_type: c.constraint_type,
            columns_json: c.columns_json,
            references_table: c.references_table,
            references_columns_json: c.references_columns_json,
            expression: c.expression,
          },
          opts,
        );
      }
    }

    const docs = await DocumentationPageModel.findAll({ where: { project_id: sourceProjectId }, ...opts });
    for (const doc of docs) {
      await DocumentationPageModel.create(
        {
          id: randomUUID(),
          project_id: tp.id,
          slug: doc.slug,
          title: doc.title,
          page_type: doc.page_type,
          body_markdown: doc.body_markdown,
          tags_json: doc.tags_json,
          related_component_ids_json: doc.related_component_ids_json,
          related_diagram_ids_json: doc.related_diagram_ids_json,
          created_at: nowIso,
          updated_at: nowIso,
        },
        opts,
      );
    }

    const adrs = await ArchitectureDecisionModel.findAll({ where: { project_id: sourceProjectId }, ...opts });
    for (const adr of adrs) {
      await ArchitectureDecisionModel.create(
        {
          id: randomUUID(),
          project_id: tp.id,
          adr_key: adr.adr_key,
          title: adr.title,
          status: adr.status,
          context_md: adr.context_md,
          decision_md: adr.decision_md,
          alternatives_md: adr.alternatives_md,
          consequences_md: adr.consequences_md,
          decision_date: adr.decision_date,
          related_component_ids_json: adr.related_component_ids_json,
          related_diagram_ids_json: adr.related_diagram_ids_json,
          superseded_by_id: null,
          created_at: nowIso,
          updated_at: nowIso,
        },
        opts,
      );
    }

    const terms = await GlossaryTermModel.findAll({ where: { project_id: sourceProjectId }, ...opts });
    for (const term of terms) {
      await GlossaryTermModel.create(
        {
          id: randomUUID(),
          project_id: tp.id,
          term: term.term,
          definition: term.definition,
          bounded_context: term.bounded_context,
          synonyms_json: term.synonyms_json,
          examples_json: term.examples_json,
          related_component_ids_json: term.related_component_ids_json,
          related_document_ids_json: term.related_document_ids_json,
          created_at: nowIso,
          updated_at: nowIso,
        },
        opts,
      );
    }

    const rules = await ArchitectureRuleModel.findAll({ where: { project_id: sourceProjectId }, ...opts });
    for (const rule of rules) {
      await ArchitectureRuleModel.create(
        {
          id: randomUUID(),
          project_id: tp.id,
          rule_key: rule.rule_key,
          name: rule.name,
          description: rule.description,
          rule_type: rule.rule_type,
          severity: rule.severity,
          enabled: rule.enabled,
          config_json: rule.config_json,
          exceptions_json: rule.exceptions_json,
          created_at: nowIso,
          updated_at: nowIso,
        },
        opts,
      );
    }
  }

  private mapProject(row: ProjectModel): Project {
    return Project.create({
      id: row.id,
      workspaceId: row.workspace_id,
      name: row.name,
      description: row.description,
      tags: parseJson<string[]>(row.tags_json, []),
      revision: row.revision,
      lastOpenedAt: row.last_opened_at,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  private mapFolder(row: FolderModel): Folder {
    return Folder.create({
      id: row.id,
      projectId: row.project_id,
      parentId: row.parent_id,
      name: row.name,
      sortOrder: row.sort_order,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }
}
