import {
  DataTypes,
  Model,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';

/**
 * ORM model for workspaces.
 */
export class WorkspaceModel extends Model<
  InferAttributes<WorkspaceModel>,
  InferCreationAttributes<WorkspaceModel>
> {
  declare id: string;
  declare name: string;
  declare description: string;
  declare created_at: string;
  declare updated_at: string;
}

/**
 * ORM model for projects (relational, replaces legacy JSON blob storage).
 */
export class ProjectModel extends Model<
  InferAttributes<ProjectModel>,
  InferCreationAttributes<ProjectModel>
> {
  declare id: string;
  declare workspace_id: string;
  declare name: string;
  declare description: string;
  declare tags_json: string;
  declare revision: number;
  declare last_opened_at: string | null;
  declare created_at: string;
  declare updated_at: string;
}

/**
 * ORM model for project settings.
 */
export class ProjectSettingsModel extends Model<
  InferAttributes<ProjectSettingsModel>,
  InferCreationAttributes<ProjectSettingsModel>
> {
  declare id: string;
  declare project_id: string;
  declare default_theme: string;
  declare default_layout_direction: string;
  declare layer_order_json: string;
  declare obsidian_structure_json: string;
  declare autosave_interval_ms: number;
  declare extra_json: string;
  declare updated_at: string;
}

/**
 * ORM model for hierarchical folders within a project.
 */
export class FolderModel extends Model<
  InferAttributes<FolderModel>,
  InferCreationAttributes<FolderModel>
> {
  declare id: string;
  declare project_id: string;
  declare parent_id: string | null;
  declare name: string;
  declare sort_order: number;
  declare created_at: string;
  declare updated_at: string;
}

/**
 * ORM model for diagrams belonging to a project and optional folder.
 */
export class DiagramModel extends Model<
  InferAttributes<DiagramModel>,
  InferCreationAttributes<DiagramModel>
> {
  declare id: string;
  declare project_id: string;
  declare folder_id: string | null;
  declare name: string;
  declare kind: string;
  declare stage: string;
  declare notes: string;
  declare metadata_json: string;
  declare revision: number;
  declare created_at: string;
  declare updated_at: string;
}

/**
 * ORM model for semantic architecture components reusable across diagrams.
 */
export class ArchitectureComponentModel extends Model<
  InferAttributes<ArchitectureComponentModel>,
  InferCreationAttributes<ArchitectureComponentModel>
> {
  declare id: string;
  declare project_id: string;
  declare stable_key: string;
  declare name: string;
  declare component_type: string;
  declare layer: string;
  declare module_name: string;
  declare stereotype: string;
  declare description: string;
  declare source_path: string;
  declare source_symbol: string;
  declare tags_json: string;
  declare properties_json: string;
  declare created_at: string;
  declare updated_at: string;
}

/**
 * ORM model for structured component attributes (UML classes, DTOs, entities).
 */
export class ComponentAttributeModel extends Model<
  InferAttributes<ComponentAttributeModel>,
  InferCreationAttributes<ComponentAttributeModel>
> {
  declare id: string;
  declare component_id: string;
  declare name: string;
  declare data_type: string;
  declare visibility: string;
  declare is_static: boolean;
  declare is_readonly: boolean;
  declare default_value: string | null;
  declare description: string;
  declare sort_order: number;
}

/**
 * ORM model for structured component methods (UML classes, services, ports).
 */
export class ComponentMethodModel extends Model<
  InferAttributes<ComponentMethodModel>,
  InferCreationAttributes<ComponentMethodModel>
> {
  declare id: string;
  declare component_id: string;
  declare name: string;
  declare parameters_json: string;
  declare return_type: string;
  declare visibility: string;
  declare is_static: boolean;
  declare is_abstract: boolean;
  declare description: string;
  declare sort_order: number;
}

/**
 * ORM model for semantic relationships between architecture components.
 */
export class ComponentRelationshipModel extends Model<
  InferAttributes<ComponentRelationshipModel>,
  InferCreationAttributes<ComponentRelationshipModel>
> {
  declare id: string;
  declare project_id: string;
  declare source_component_id: string;
  declare target_component_id: string;
  declare relationship_type: string;
  declare label: string;
  declare description: string;
  declare multiplicity_source: string;
  declare multiplicity_target: string;
  declare properties_json: string;
  declare created_at: string;
  declare updated_at: string;
}

/**
 * ORM model for visual placement of a component inside a specific diagram.
 */
export class DiagramNodeModel extends Model<
  InferAttributes<DiagramNodeModel>,
  InferCreationAttributes<DiagramNodeModel>
> {
  declare id: string;
  declare diagram_id: string;
  declare component_id: string;
  declare parent_node_id: string | null;
  declare x: number;
  declare y: number;
  declare width: number;
  declare height: number;
  declare z_index: number;
  declare style_json: string;
  declare is_collapsed: boolean;
}

/**
 * ORM model for visual edge representation of a relationship inside a diagram.
 */
export class DiagramEdgeModel extends Model<
  InferAttributes<DiagramEdgeModel>,
  InferCreationAttributes<DiagramEdgeModel>
> {
  declare id: string;
  declare diagram_id: string;
  declare relationship_id: string;
  declare source_node_id: string;
  declare target_node_id: string;
  declare label_override: string | null;
  declare edge_order: number;
  declare style_json: string;
  declare waypoints_json: string;
}

/**
 * ORM model for database tables (independent of domain entities).
 */
export class DatabaseTableModel extends Model<
  InferAttributes<DatabaseTableModel>,
  InferCreationAttributes<DatabaseTableModel>
> {
  declare id: string;
  declare project_id: string;
  declare component_id: string | null;
  declare schema_name: string;
  declare table_name: string;
  declare description: string;
  declare created_at: string;
  declare updated_at: string;
}

/**
 * ORM model for database columns.
 */
export class DatabaseColumnModel extends Model<
  InferAttributes<DatabaseColumnModel>,
  InferCreationAttributes<DatabaseColumnModel>
> {
  declare id: string;
  declare table_id: string;
  declare column_name: string;
  declare data_type: string;
  declare is_primary_key: boolean;
  declare is_nullable: boolean;
  declare is_unique: boolean;
  declare default_value: string | null;
  declare references_table: string | null;
  declare references_column: string | null;
  declare description: string;
  declare sort_order: number;
}

/**
 * ORM model for database constraints and indexes.
 */
export class DatabaseConstraintModel extends Model<
  InferAttributes<DatabaseConstraintModel>,
  InferCreationAttributes<DatabaseConstraintModel>
> {
  declare id: string;
  declare table_id: string;
  declare constraint_name: string;
  declare constraint_type: string;
  declare columns_json: string;
  declare references_table: string | null;
  declare references_columns_json: string;
  declare expression: string | null;
}

/**
 * ORM model for immutable diagram and project snapshots.
 */
export class DiagramVersionModel extends Model<
  InferAttributes<DiagramVersionModel>,
  InferCreationAttributes<DiagramVersionModel>
> {
  declare id: string;
  declare project_id: string;
  declare diagram_id: string | null;
  declare version_name: string;
  declare version_number: number;
  declare stage: string;
  declare message: string;
  declare scope: string;
  declare snapshot_json: string;
  declare created_at: string;
}

/**
 * ORM model for documentation pages linked to a project.
 */
export class DocumentationPageModel extends Model<
  InferAttributes<DocumentationPageModel>,
  InferCreationAttributes<DocumentationPageModel>
> {
  declare id: string;
  declare project_id: string;
  declare slug: string;
  declare title: string;
  declare page_type: string;
  declare body_markdown: string;
  declare tags_json: string;
  declare related_component_ids_json: string;
  declare related_diagram_ids_json: string;
  declare created_at: string;
  declare updated_at: string;
}

/**
 * ORM model for Architecture Decision Records (ADRs).
 */
export class ArchitectureDecisionModel extends Model<
  InferAttributes<ArchitectureDecisionModel>,
  InferCreationAttributes<ArchitectureDecisionModel>
> {
  declare id: string;
  declare project_id: string;
  declare adr_key: string;
  declare title: string;
  declare status: string;
  declare context_md: string;
  declare decision_md: string;
  declare alternatives_md: string;
  declare consequences_md: string;
  declare decision_date: string;
  declare related_component_ids_json: string;
  declare related_diagram_ids_json: string;
  declare superseded_by_id: string | null;
  declare created_at: string;
  declare updated_at: string;
}

/**
 * ORM model for Ubiquitous Language glossary terms.
 */
export class GlossaryTermModel extends Model<
  InferAttributes<GlossaryTermModel>,
  InferCreationAttributes<GlossaryTermModel>
> {
  declare id: string;
  declare project_id: string;
  declare term: string;
  declare definition: string;
  declare bounded_context: string;
  declare synonyms_json: string;
  declare examples_json: string;
  declare related_component_ids_json: string;
  declare related_document_ids_json: string;
  declare created_at: string;
  declare updated_at: string;
}

/**
 * ORM model for configurable architecture governance rules.
 */
export class ArchitectureRuleModel extends Model<
  InferAttributes<ArchitectureRuleModel>,
  InferCreationAttributes<ArchitectureRuleModel>
> {
  declare id: string;
  declare project_id: string;
  declare rule_key: string;
  declare name: string;
  declare description: string;
  declare rule_type: string;
  declare severity: string;
  declare enabled: boolean;
  declare config_json: string;
  declare exceptions_json: string;
  declare created_at: string;
  declare updated_at: string;
}

/**
 * Registers all Sequelize models and associations on the provided connection.
 *
 * @param sequelize Active Sequelize instance.
 */
export function registerModels(sequelize: Sequelize): void {
  WorkspaceModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      name: { type: DataTypes.STRING(200), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    },
    { sequelize, tableName: 'workspaces', timestamps: false },
  );

  ProjectModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      workspace_id: { type: DataTypes.STRING(128), allowNull: false },
      name: { type: DataTypes.STRING(200), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      tags_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      revision: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      last_opened_at: { type: DataTypes.STRING(40), allowNull: true },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    },
    { sequelize, tableName: 'projects', timestamps: false },
  );

  ProjectSettingsModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: { type: DataTypes.STRING(128), allowNull: false, unique: true },
      default_theme: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'dark' },
      default_layout_direction: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'RIGHT' },
      layer_order_json: {
        type: DataTypes.TEXT,
        allowNull: false,
        defaultValue: JSON.stringify(['Domain', 'Application', 'Presentation', 'Infrastructure']),
      },
      obsidian_structure_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      autosave_interval_ms: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 2000 },
      extra_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    },
    { sequelize, tableName: 'project_settings', timestamps: false },
  );

  FolderModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: { type: DataTypes.STRING(128), allowNull: false },
      parent_id: { type: DataTypes.STRING(128), allowNull: true },
      name: { type: DataTypes.STRING(200), allowNull: false },
      sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    },
    { sequelize, tableName: 'folders', timestamps: false },
  );

  DiagramModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: { type: DataTypes.STRING(128), allowNull: false },
      folder_id: { type: DataTypes.STRING(128), allowNull: true },
      name: { type: DataTypes.STRING(200), allowNull: false },
      kind: { type: DataTypes.STRING(40), allowNull: false },
      stage: { type: DataTypes.STRING(20), allowNull: false },
      notes: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      metadata_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      revision: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    },
    { sequelize, tableName: 'diagrams', timestamps: false },
  );

  ArchitectureComponentModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: { type: DataTypes.STRING(128), allowNull: false },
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
    },
    { sequelize, tableName: 'architecture_components', timestamps: false },
  );

  ComponentAttributeModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      component_id: { type: DataTypes.STRING(128), allowNull: false },
      name: { type: DataTypes.STRING(160), allowNull: false },
      data_type: { type: DataTypes.STRING(160), allowNull: false, defaultValue: 'unknown' },
      visibility: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'public' },
      is_static: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      is_readonly: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      default_value: { type: DataTypes.STRING(200), allowNull: true },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    },
    { sequelize, tableName: 'component_attributes', timestamps: false },
  );

  ComponentMethodModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      component_id: { type: DataTypes.STRING(128), allowNull: false },
      name: { type: DataTypes.STRING(160), allowNull: false },
      parameters_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      return_type: { type: DataTypes.STRING(160), allowNull: false, defaultValue: 'void' },
      visibility: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'public' },
      is_static: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      is_abstract: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    },
    { sequelize, tableName: 'component_methods', timestamps: false },
  );

  ComponentRelationshipModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: { type: DataTypes.STRING(128), allowNull: false },
      source_component_id: { type: DataTypes.STRING(128), allowNull: false },
      target_component_id: { type: DataTypes.STRING(128), allowNull: false },
      relationship_type: { type: DataTypes.STRING(60), allowNull: false },
      label: { type: DataTypes.STRING(240), allowNull: false, defaultValue: '' },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      multiplicity_source: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
      multiplicity_target: { type: DataTypes.STRING(40), allowNull: false, defaultValue: '' },
      properties_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    },
    { sequelize, tableName: 'component_relationships', timestamps: false },
  );

  DiagramNodeModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      diagram_id: { type: DataTypes.STRING(128), allowNull: false },
      component_id: { type: DataTypes.STRING(128), allowNull: false },
      parent_node_id: { type: DataTypes.STRING(128), allowNull: true },
      x: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 0 },
      y: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 0 },
      width: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 220 },
      height: { type: DataTypes.DOUBLE, allowNull: false, defaultValue: 110 },
      z_index: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      style_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      is_collapsed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    { sequelize, tableName: 'diagram_nodes', timestamps: false },
  );

  DiagramEdgeModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      diagram_id: { type: DataTypes.STRING(128), allowNull: false },
      relationship_id: { type: DataTypes.STRING(128), allowNull: false },
      source_node_id: { type: DataTypes.STRING(128), allowNull: false },
      target_node_id: { type: DataTypes.STRING(128), allowNull: false },
      label_override: { type: DataTypes.STRING(240), allowNull: true },
      edge_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      style_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '{}' },
      waypoints_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
    },
    { sequelize, tableName: 'diagram_edges', timestamps: false },
  );

  DatabaseTableModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: { type: DataTypes.STRING(128), allowNull: false },
      component_id: { type: DataTypes.STRING(128), allowNull: true },
      schema_name: { type: DataTypes.STRING(120), allowNull: false, defaultValue: 'public' },
      table_name: { type: DataTypes.STRING(160), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    },
    { sequelize, tableName: 'database_tables', timestamps: false },
  );

  DatabaseColumnModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      table_id: { type: DataTypes.STRING(128), allowNull: false },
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
    },
    { sequelize, tableName: 'database_columns', timestamps: false },
  );

  DatabaseConstraintModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      table_id: { type: DataTypes.STRING(128), allowNull: false },
      constraint_name: { type: DataTypes.STRING(160), allowNull: false },
      constraint_type: { type: DataTypes.STRING(40), allowNull: false },
      columns_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      references_table: { type: DataTypes.STRING(160), allowNull: true },
      references_columns_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      expression: { type: DataTypes.TEXT, allowNull: true },
    },
    { sequelize, tableName: 'database_constraints', timestamps: false },
  );

  DiagramVersionModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: { type: DataTypes.STRING(128), allowNull: false },
      diagram_id: { type: DataTypes.STRING(128), allowNull: true },
      version_name: { type: DataTypes.STRING(120), allowNull: false },
      version_number: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
      stage: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'BASELINE' },
      message: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      scope: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'diagram' },
      snapshot_json: { type: DataTypes.TEXT, allowNull: false },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
    },
    { sequelize, tableName: 'diagram_versions', timestamps: false },
  );

  DocumentationPageModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: { type: DataTypes.STRING(128), allowNull: false },
      slug: { type: DataTypes.STRING(160), allowNull: false },
      title: { type: DataTypes.STRING(240), allowNull: false },
      page_type: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'Page' },
      body_markdown: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      tags_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      related_component_ids_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      related_diagram_ids_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    },
    { sequelize, tableName: 'documentation_pages', timestamps: false },
  );

  ArchitectureDecisionModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: { type: DataTypes.STRING(128), allowNull: false },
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
    },
    { sequelize, tableName: 'architecture_decisions', timestamps: false },
  );

  GlossaryTermModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: { type: DataTypes.STRING(128), allowNull: false },
      term: { type: DataTypes.STRING(200), allowNull: false },
      definition: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
      bounded_context: { type: DataTypes.STRING(160), allowNull: false, defaultValue: '' },
      synonyms_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      examples_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      related_component_ids_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      related_document_ids_json: { type: DataTypes.TEXT, allowNull: false, defaultValue: '[]' },
      created_at: { type: DataTypes.STRING(40), allowNull: false },
      updated_at: { type: DataTypes.STRING(40), allowNull: false },
    },
    { sequelize, tableName: 'glossary_terms', timestamps: false },
  );

  ArchitectureRuleModel.init(
    {
      id: { type: DataTypes.STRING(128), primaryKey: true },
      project_id: { type: DataTypes.STRING(128), allowNull: false },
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
    },
    { sequelize, tableName: 'architecture_rules', timestamps: false },
  );

  WorkspaceModel.hasMany(ProjectModel, { foreignKey: 'workspace_id', onDelete: 'CASCADE' });
  ProjectModel.belongsTo(WorkspaceModel, { foreignKey: 'workspace_id' });

  ProjectModel.hasOne(ProjectSettingsModel, { foreignKey: 'project_id', onDelete: 'CASCADE' });
  ProjectModel.hasMany(FolderModel, { foreignKey: 'project_id', onDelete: 'CASCADE' });
  ProjectModel.hasMany(DiagramModel, { foreignKey: 'project_id', onDelete: 'CASCADE' });
  ProjectModel.hasMany(ArchitectureComponentModel, { foreignKey: 'project_id', onDelete: 'CASCADE' });
  ProjectModel.hasMany(ComponentRelationshipModel, { foreignKey: 'project_id', onDelete: 'CASCADE' });
  ProjectModel.hasMany(DatabaseTableModel, { foreignKey: 'project_id', onDelete: 'CASCADE' });
  ProjectModel.hasMany(DiagramVersionModel, { foreignKey: 'project_id', onDelete: 'CASCADE' });
  ProjectModel.hasMany(DocumentationPageModel, { foreignKey: 'project_id', onDelete: 'CASCADE' });
  ProjectModel.hasMany(ArchitectureDecisionModel, { foreignKey: 'project_id', onDelete: 'CASCADE' });
  ProjectModel.hasMany(GlossaryTermModel, { foreignKey: 'project_id', onDelete: 'CASCADE' });
  ProjectModel.hasMany(ArchitectureRuleModel, { foreignKey: 'project_id', onDelete: 'CASCADE' });

  ArchitectureComponentModel.hasMany(ComponentAttributeModel, { foreignKey: 'component_id', onDelete: 'CASCADE' });
  ArchitectureComponentModel.hasMany(ComponentMethodModel, { foreignKey: 'component_id', onDelete: 'CASCADE' });

  DiagramModel.hasMany(DiagramNodeModel, { foreignKey: 'diagram_id', onDelete: 'CASCADE' });
  DiagramModel.hasMany(DiagramEdgeModel, { foreignKey: 'diagram_id', onDelete: 'CASCADE' });

  DatabaseTableModel.hasMany(DatabaseColumnModel, { foreignKey: 'table_id', onDelete: 'CASCADE' });
  DatabaseTableModel.hasMany(DatabaseConstraintModel, { foreignKey: 'table_id', onDelete: 'CASCADE' });
}
