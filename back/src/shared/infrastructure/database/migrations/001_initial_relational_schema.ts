import { DataTypes, type QueryInterface } from 'sequelize';
import { DomainConstants } from '../../../domain/types';

/**
 * Describes a single versioned database migration.
 */
export interface IMigration {
  readonly id: string;
  readonly description: string;
  up(queryInterface: QueryInterface): Promise<void>;
}

/**
 * Safely creates a table if it does not already exist.
 */
async function ensureTable(
  qi: QueryInterface,
  tableName: string,
  attributes: Parameters<QueryInterface['createTable']>[1],
): Promise<boolean> {
  const existing = await qi.showAllTables();
  const normalized = existing.map((name) => String(name).toLowerCase());
  if (normalized.includes(tableName.toLowerCase())) {
    return false;
  }
  await qi.createTable(tableName, attributes);
  return true;
}

/**
 * Migration 001: Creates the normalized relational schema for Architecture Studio v1.0.
 */
export class InitialRelationalSchemaMigration implements IMigration {
  public readonly id = '001_initial_relational_schema';
  public readonly description = 'Create normalized relational tables, foreign keys, indexes, and unique constraints';

  /**
   * Applies the initial relational schema without dropping existing legacy tables.
   */
  public async up(qi: QueryInterface): Promise<void> {
    const existingTables = (await qi.showAllTables()).map((t) => String(t).toLowerCase());

    // Preserve legacy v0 projects(id, payload) table before creating relational projects table
    if (existingTables.includes('projects')) {
      const description = await qi.describeTable('projects');
      if ('payload' in description && !('workspace_id' in description)) {
        await qi.renameTable('projects', 'legacy_projects_v0');
      }
    }

    await ensureTable(qi, 'workspaces', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      name: { type: DataTypes.STRING(200), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });

    // Ensure default workspace exists
    const now = new Date().toISOString();
    const [workspaceRows] = await qi.sequelize.query(
      'SELECT id FROM workspaces WHERE id = :id',
      { replacements: { id: DomainConstants.DEFAULT_WORKSPACE_ID } },
    );
    if (Array.isArray(workspaceRows) && workspaceRows.length === 0) {
      await qi.bulkInsert('workspaces', [
        {
          id: DomainConstants.DEFAULT_WORKSPACE_ID,
          name: DomainConstants.DEFAULT_WORKSPACE_NAME,
          description: 'Default local Architecture Studio workspace',
          created_at: now,
          updated_at: now,
        },
      ]);
    }

    const createdProjects = await ensureTable(qi, 'projects', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      workspace_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'workspaces', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: DataTypes.STRING(200), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      tags_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      revision: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      last_opened_at: { type: DataTypes.STRING(40), allowNull: true },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });
    if (createdProjects) {
      await qi.addIndex('projects', ['workspace_id'], { name: 'idx_projects_workspace' });
      await qi.addIndex('projects', ['name'], { name: 'idx_projects_name' });
    }

    await ensureTable(qi, 'project_settings', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        unique: true,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      default_theme: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'dark' },
      default_layout_direction: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'RIGHT' },
      layer_order_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      obsidian_structure_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      autosave_interval_ms: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 2000 },
      extra_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });

    const createdFolders = await ensureTable(qi, 'folders', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      parent_id: {
        type: DataTypes.STRING(128),
        allowNull: true,
        references: { model: 'folders', key: 'id' },
        onDelete: 'SET NULL',
      },
      name: { type: DataTypes.STRING(200), allowNull: false },
      sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });
    if (createdFolders) {
      await qi.addIndex('folders', ['project_id'], { name: 'idx_folders_project' });
    }

    const createdDiagrams = await ensureTable(qi, 'diagrams', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      folder_id: {
        type: DataTypes.STRING(128),
        allowNull: true,
        references: { model: 'folders', key: 'id' },
        onDelete: 'SET NULL',
      },
      name: { type: DataTypes.STRING(200), allowNull: false },
      kind: { type: DataTypes.STRING(40), allowNull: false },
      stage: { type: DataTypes.STRING(20), allowNull: false },
      notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      metadata_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      revision: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });
    if (createdDiagrams) {
      await qi.addIndex('diagrams', ['project_id'], { name: 'idx_diagrams_project' });
      await qi.addIndex('diagrams', ['folder_id'], { name: 'idx_diagrams_folder' });
    }

    const createdComponents = await ensureTable(qi, 'architecture_components', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      stable_key: { type: DataTypes.STRING(160), allowNull: false },
      name: { type: DataTypes.STRING(200), allowNull: false },
      component_type: { type: DataTypes.STRING(60), allowNull: false },
      layer: { type: DataTypes.STRING(80), allowNull: false, defaultValue: '' },
      module_name: { type: DataTypes.STRING(120), allowNull: false, defaultValue: '' },
      stereotype: { type: DataTypes.STRING(80), allowNull: false, defaultValue: '' },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      source_path: { type: DataTypes.STRING(500), allowNull: false, defaultValue: '' },
      source_symbol: { type: DataTypes.STRING(200), allowNull: false, defaultValue: '' },
      tags_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      properties_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });
    if (createdComponents) {
      await qi.addIndex('architecture_components', ['project_id', 'stable_key'], {
        name: 'uq_components_project_key',
        unique: true,
      });
      await qi.addIndex('architecture_components', ['project_id', 'component_type'], {
        name: 'idx_components_project_type',
      });
    }

    const createdAttrs = await ensureTable(qi, 'component_attributes', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      component_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'architecture_components', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: DataTypes.STRING(160), allowNull: false },
      data_type: { type: DataTypes.STRING(160), allowNull: false, defaultValue: 'unknown' },
      visibility: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'public' },
      is_static: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      is_readonly: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      default_value: { type: DataTypes.STRING(200), allowNull: true },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    });
    if (createdAttrs) {
      await qi.addIndex('component_attributes', ['component_id'], { name: 'idx_comp_attrs_component' });
    }

    const createdMethods = await ensureTable(qi, 'component_methods', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      component_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'architecture_components', key: 'id' },
        onDelete: 'CASCADE',
      },
      name: { type: DataTypes.STRING(160), allowNull: false },
      parameters_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      return_type: { type: DataTypes.STRING(160), allowNull: false, defaultValue: 'void' },
      visibility: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'public' },
      is_static: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      is_abstract: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    });
    if (createdMethods) {
      await qi.addIndex('component_methods', ['component_id'], { name: 'idx_comp_methods_component' });
    }

    const createdRels = await ensureTable(qi, 'component_relationships', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      source_component_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'architecture_components', key: 'id' },
        onDelete: 'CASCADE',
      },
      target_component_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'architecture_components', key: 'id' },
        onDelete: 'CASCADE',
      },
      relationship_type: { type: DataTypes.STRING(60), allowNull: false },
      label: { type: DataTypes.STRING(240), allowNull: false, defaultValue: '' },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      multiplicity_source: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
      multiplicity_target: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
      properties_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });
    if (createdRels) {
      await qi.addIndex('component_relationships', ['project_id'], { name: 'idx_rels_project' });
      await qi.addIndex('component_relationships', ['source_component_id'], { name: 'idx_rels_source' });
      await qi.addIndex('component_relationships', ['target_component_id'], { name: 'idx_rels_target' });
    }

    const createdNodes = await ensureTable(qi, 'diagram_nodes', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      diagram_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'diagrams', key: 'id' },
        onDelete: 'CASCADE',
      },
      component_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'architecture_components', key: 'id' },
        onDelete: 'CASCADE',
      },
      parent_node_id: { type: DataTypes.STRING(128), allowNull: true },
      x: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 0 },
      y: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 0 },
      width: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 220 },
      height: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 110 },
      z_index: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      style_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      is_collapsed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    });
    if (createdNodes) {
      await qi.addIndex('diagram_nodes', ['diagram_id'], { name: 'idx_dnodes_diagram' });
      await qi.addIndex('diagram_nodes', ['component_id'], { name: 'idx_dnodes_component' });
    }

    const createdEdges = await ensureTable(qi, 'diagram_edges', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      diagram_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'diagrams', key: 'id' },
        onDelete: 'CASCADE',
      },
      relationship_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'component_relationships', key: 'id' },
        onDelete: 'CASCADE',
      },
      source_node_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'diagram_nodes', key: 'id' },
        onDelete: 'CASCADE',
      },
      target_node_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'diagram_nodes', key: 'id' },
        onDelete: 'CASCADE',
      },
      label_override: { type: DataTypes.STRING(240), allowNull: true },
      edge_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      style_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      waypoints_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
    });
    if (createdEdges) {
      await qi.addIndex('diagram_edges', ['diagram_id'], { name: 'idx_dedges_diagram' });
    }

    const createdDbTables = await ensureTable(qi, 'database_tables', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      component_id: {
        type: DataTypes.STRING(128),
        allowNull: true,
        references: { model: 'architecture_components', key: 'id' },
        onDelete: 'SET NULL',
      },
      schema_name: { type: DataTypes.STRING(120), allowNull: false, defaultValue: 'public' },
      table_name: { type: DataTypes.STRING(160), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });
    if (createdDbTables) {
      await qi.addIndex('database_tables', ['project_id', 'schema_name', 'table_name'], {
        name: 'uq_db_tables_project_name',
        unique: true,
      });
    }

    const createdDbCols = await ensureTable(qi, 'database_columns', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      table_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'database_tables', key: 'id' },
        onDelete: 'CASCADE',
      },
      column_name: { type: DataTypes.STRING(160), allowNull: false },
      data_type: { type: DataTypes.STRING(120), allowNull: false },
      is_primary_key: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      is_nullable: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      is_unique: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      default_value: { type: DataTypes.STRING(240), allowNull: true },
      references_table: { type: DataTypes.STRING(160), allowNull: true },
      references_column: { type: DataTypes.STRING(160), allowNull: true },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    });
    if (createdDbCols) {
      await qi.addIndex('database_columns', ['table_id', 'column_name'], {
        name: 'uq_db_cols_table_name',
        unique: true,
      });
    }

    const createdDbCons = await ensureTable(qi, 'database_constraints', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      table_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'database_tables', key: 'id' },
        onDelete: 'CASCADE',
      },
      constraint_name: { type: DataTypes.STRING(160), allowNull: false },
      constraint_type: { type: DataTypes.STRING(40), allowNull: false },
      columns_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      references_table: { type: DataTypes.STRING(160), allowNull: true },
      references_columns_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      expression: { type: DataTypes.TEXT, allowNull: true },
    });
    if (createdDbCons) {
      await qi.addIndex('database_constraints', ['table_id'], { name: 'idx_db_constraints_table' });
    }

    const createdVersions = await ensureTable(qi, 'diagram_versions', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      diagram_id: {
        type: DataTypes.STRING(128),
        allowNull: true,
        references: { model: 'diagrams', key: 'id' },
        onDelete: 'SET NULL',
      },
      version_name: { type: DataTypes.STRING(120), allowNull: false },
      version_number: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      stage: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'BASELINE' },
      message: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      scope: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'diagram' },
      snapshot_json: { type: DataTypes.TEXT, allowNull: false },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
    });
    if (createdVersions) {
      await qi.addIndex('diagram_versions', ['project_id', 'diagram_id'], { name: 'idx_versions_project_diagram' });
    }

    const createdDocs = await ensureTable(qi, 'documentation_pages', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      slug: { type: DataTypes.STRING(160), allowNull: false },
      title: { type: DataTypes.STRING(240), allowNull: false },
      page_type: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'Page' },
      body_markdown: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      tags_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      related_component_ids_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      related_diagram_ids_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });
    if (createdDocs) {
      await qi.addIndex('documentation_pages', ['project_id', 'slug'], {
        name: 'uq_doc_pages_project_slug',
        unique: true,
      });
    }

    const createdAdrs = await ensureTable(qi, 'architecture_decisions', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      adr_key: { type: DataTypes.STRING(40), allowNull: false },
      title: { type: DataTypes.STRING(240), allowNull: false },
      status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'Proposed' },
      context_md: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      decision_md: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      alternatives_md: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      consequences_md: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      decision_date: { type: DataTypes.STRING(40), allowNull: false },
      related_component_ids_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      related_diagram_ids_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      superseded_by_id: { type: DataTypes.STRING(128), allowNull: true },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });
    if (createdAdrs) {
      await qi.addIndex('architecture_decisions', ['project_id', 'adr_key'], {
        name: 'uq_adrs_project_key',
        unique: true,
      });
    }

    const createdGlossary = await ensureTable(qi, 'glossary_terms', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      term: { type: DataTypes.STRING(200), allowNull: false },
      definition: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      bounded_context: { type: DataTypes.STRING(160), allowNull: false, defaultValue: '' },
      synonyms_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      examples_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      related_component_ids_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      related_document_ids_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });
    if (createdGlossary) {
      await qi.addIndex('glossary_terms', ['project_id', 'term'], {
        name: 'uq_glossary_project_term',
        unique: true,
      });
    }

    const createdRules = await ensureTable(qi, 'architecture_rules', {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: {
        type: DataTypes.STRING(128),
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onDelete: 'CASCADE',
      },
      rule_key: { type: DataTypes.STRING(100), allowNull: false },
      name: { type: DataTypes.STRING(200), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      rule_type: { type: DataTypes.STRING(80), allowNull: false },
      severity: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'warning' },
      enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      config_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      exceptions_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    });
    if (createdRules) {
      await qi.addIndex('architecture_rules', ['project_id', 'rule_key'], {
        name: 'uq_rules_project_key',
        unique: true,
      });
    }
  }
}
