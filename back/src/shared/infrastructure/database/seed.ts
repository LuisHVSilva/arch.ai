import { randomUUID } from 'node:crypto';
import type { Sequelize } from 'sequelize';
import { DomainConstants } from '../../domain/types';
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
  DiagramVersionModel,
  DocumentationPageModel,
  FolderModel,
  GlossaryTermModel,
  ProjectModel,
  ProjectSettingsModel,
  WorkspaceModel,
} from './models';

/**
 * Seeds a complete demonstration project showcasing all v1.0 Architecture Studio capabilities.
 * Strictly intended for demo and automated testing, never mutating existing user projects.
 */
export class DemoSeed {
  public static readonly DEMO_PROJECT_ID = 'demo-ecommerce-studio';

  /**
   * Seeds the demo workspace and project idempotently.
   *
   * @param sequelize Initialized Sequelize instance with registered models.
   * @returns Identifier of the seeded demo project.
   */
  public static async run(sequelize: Sequelize): Promise<string> {
    const existing = await ProjectModel.findByPk(this.DEMO_PROJECT_ID);
    if (existing) {
      return existing.id;
    }

    const now = new Date().toISOString();
    await sequelize.transaction(async (transaction) => {
      const ws = await WorkspaceModel.findByPk(DomainConstants.DEFAULT_WORKSPACE_ID, { transaction });
      if (!ws) {
        await WorkspaceModel.create(
          {
            id: DomainConstants.DEFAULT_WORKSPACE_ID,
            name: DomainConstants.DEFAULT_WORKSPACE_NAME,
            description: 'Default local Architecture Studio workspace',
            created_at: now,
            updated_at: now,
          },
          { transaction },
        );
      }

      await ProjectModel.create(
        {
          id: this.DEMO_PROJECT_ID,
          workspace_id: DomainConstants.DEFAULT_WORKSPACE_ID,
          name: 'Order & Shipping Platform (Demo)',
          description:
            'Demonstration project illustrating Clean Architecture, Hexagonal ports/adapters, DDD, UML, ERD, State Machine, Sequence, C4, ADRs, Ubiquitous Language, and Governance rules.',
          tags_json: JSON.stringify(['demo', 'ecommerce', 'clean-architecture', 'ddd']),
          revision: 1,
          last_opened_at: now,
          created_at: now,
          updated_at: now,
        },
        { transaction },
      );

      await ProjectSettingsModel.create(
        {
          id: randomUUID(),
          project_id: this.DEMO_PROJECT_ID,
          default_theme: 'dark',
          default_layout_direction: 'RIGHT',
          layer_order_json: JSON.stringify(['Domain', 'Application', 'Presentation', 'Infrastructure']),
          obsidian_structure_json: JSON.stringify({
            home: 'Home.md',
            architecture: 'Architecture',
            boundedContexts: 'Bounded Contexts',
            executionFlows: 'Execution Flows',
            dependencies: 'Dependencies',
            domain: 'Domain',
            application: 'Application',
            infrastructure: 'Infrastructure',
            database: 'Database',
            decisions: 'Decisions',
            glossary: 'Ubiquitous Language',
            documentation: 'Documentation',
            versions: 'Versions',
            assets: 'Assets',
          }),
          autosave_interval_ms: 2000,
          extra_json: '{}',
          updated_at: now,
        },
        { transaction },
      );

      const folderArch = 'folder-demo-arch';
      const folderData = 'folder-demo-data';
      await FolderModel.bulkCreate(
        [
          { id: folderArch, project_id: this.DEMO_PROJECT_ID, parent_id: null, name: 'Architecture', sort_order: 1, created_at: now, updated_at: now },
          { id: folderData, project_id: this.DEMO_PROJECT_ID, parent_id: null, name: 'Data & Domain', sort_order: 2, created_at: now, updated_at: now },
        ],
        { transaction },
      );

      const components: Array<{
        id: string;
        key: string;
        name: string;
        type: string;
        layer: string;
        moduleName: string;
        description: string;
        sourcePath: string;
      }> = [
        { id: 'cmp-route', key: 'post-orders-route', name: 'POST /orders', type: 'Route', layer: 'Presentation', moduleName: 'orders', description: 'HTTP endpoint receiving order placement requests', sourcePath: 'src/orders/presentation/routes.ts' },
        { id: 'cmp-ctrl', key: 'order-controller', name: 'OrderController', type: 'Controller', layer: 'Presentation', moduleName: 'orders', description: 'Validates DTOs and invokes PlaceOrderUseCase', sourcePath: 'src/orders/presentation/OrderController.ts' },
        { id: 'cmp-uc', key: 'place-order-uc', name: 'PlaceOrderUseCase', type: 'Use Case', layer: 'Application', moduleName: 'orders', description: 'Orchestrates order creation, pricing, and shipping calculation', sourcePath: 'src/orders/application/PlaceOrderUseCase.ts' },
        { id: 'cmp-order', key: 'order-aggregate', name: 'Order', type: 'Aggregate Root', layer: 'Domain', moduleName: 'orders', description: 'Core Order aggregate enforcing total and status invariants', sourcePath: 'src/orders/domain/Order.ts' },
        { id: 'cmp-money', key: 'money-vo', name: 'Money', type: 'Value Object', layer: 'Domain', moduleName: 'shared', description: 'Immutable monetary value object with currency', sourcePath: 'src/shared/domain/Money.ts' },
        { id: 'cmp-ship-port', key: 'shipping-port', name: 'IShippingPort', type: 'Port', layer: 'Application', moduleName: 'shipping', description: 'Outbound port for carrier shipping quotes', sourcePath: 'src/shipping/application/IShippingPort.ts' },
        { id: 'cmp-repo-port', key: 'order-repository-port', name: 'IOrderRepository', type: 'Repository', layer: 'Application', moduleName: 'orders', description: 'Persistence port for Order aggregate', sourcePath: 'src/orders/application/IOrderRepository.ts' },
        { id: 'cmp-ship-adapter', key: 'carrier-adapter', name: 'CarrierHttpAdapter', type: 'Adapter', layer: 'Infrastructure', moduleName: 'shipping', description: 'Driven adapter calling external carrier REST API', sourcePath: 'src/shipping/infrastructure/CarrierHttpAdapter.ts' },
        { id: 'cmp-db-adapter', key: 'order-sql-repo', name: 'SqlOrderRepository', type: 'Adapter', layer: 'Infrastructure', moduleName: 'orders', description: 'Relational SQL repository implementing IOrderRepository', sourcePath: 'src/orders/infrastructure/SqlOrderRepository.ts' },
        { id: 'cmp-ext-api', key: 'carrier-ext-api', name: 'External Carrier API', type: 'External API', layer: 'Infrastructure', moduleName: 'external', description: 'Third-party shipping quote service', sourcePath: '' },
      ];

      await ArchitectureComponentModel.bulkCreate(
        components.map((c) => ({
          id: c.id,
          project_id: this.DEMO_PROJECT_ID,
          stable_key: c.key,
          name: c.name,
          component_type: c.type,
          layer: c.layer,
          module_name: c.moduleName,
          stereotype: '',
          description: c.description,
          source_path: c.sourcePath,
          source_symbol: c.name,
          tags_json: JSON.stringify([c.moduleName, c.layer.toLowerCase()]),
          properties_json: '{}',
          created_at: now,
          updated_at: now,
        })),
        { transaction },
      );

      await ComponentAttributeModel.bulkCreate(
        [
          { id: randomUUID(), component_id: 'cmp-order', name: 'id', data_type: 'OrderId', visibility: 'public', is_static: false, is_readonly: true, default_value: null, description: 'Aggregate identifier', sort_order: 1 },
          { id: randomUUID(), component_id: 'cmp-order', name: 'status', data_type: 'OrderStatus', visibility: 'private', is_static: false, is_readonly: false, default_value: 'Draft', description: 'Current lifecycle status', sort_order: 2 },
          { id: randomUUID(), component_id: 'cmp-order', name: 'total', data_type: 'Money', visibility: 'private', is_static: false, is_readonly: false, default_value: null, description: 'Calculated order total', sort_order: 3 },
          { id: randomUUID(), component_id: 'cmp-money', name: 'amount', data_type: 'number', visibility: 'public', is_static: false, is_readonly: true, default_value: null, description: 'Decimal amount in minor units', sort_order: 1 },
          { id: randomUUID(), component_id: 'cmp-money', name: 'currency', data_type: 'string', visibility: 'public', is_static: false, is_readonly: true, default_value: 'USD', description: 'ISO 4217 currency code', sort_order: 2 },
        ],
        { transaction },
      );

      await ComponentMethodModel.bulkCreate(
        [
          { id: randomUUID(), component_id: 'cmp-order', name: 'confirm', parameters_json: '[]', return_type: 'void', visibility: 'public', is_static: false, is_abstract: false, description: 'Confirms order invariants', sort_order: 1 },
          { id: randomUUID(), component_id: 'cmp-order', name: 'addItem', parameters_json: JSON.stringify([{ name: 'item', type: 'OrderItem' }]), return_type: 'void', visibility: 'public', is_static: false, is_abstract: false, description: 'Adds item and recalculates total', sort_order: 2 },
          { id: randomUUID(), component_id: 'cmp-uc', name: 'execute', parameters_json: JSON.stringify([{ name: 'command', type: 'PlaceOrderCommand' }]), return_type: 'Promise<OrderDto>', visibility: 'public', is_static: false, is_abstract: false, description: 'Runs the order placement workflow', sort_order: 1 },
          { id: randomUUID(), component_id: 'cmp-ship-port', name: 'quote', parameters_json: JSON.stringify([{ name: 'destination', type: 'Address' }]), return_type: 'Promise<Money>', visibility: 'public', is_static: false, is_abstract: true, description: 'Quotes shipping cost', sort_order: 1 },
        ],
        { transaction },
      );

      const rels: Array<{ id: string; src: string; tgt: string; type: string; label: string }> = [
        { id: 'rel-1', src: 'cmp-route', tgt: 'cmp-ctrl', type: 'Invocation', label: 'routes to' },
        { id: 'rel-2', src: 'cmp-ctrl', tgt: 'cmp-uc', type: 'Invocation', label: 'execute()' },
        { id: 'rel-3', src: 'cmp-uc', tgt: 'cmp-order', type: 'Dependency', label: 'creates' },
        { id: 'rel-4', src: 'cmp-order', tgt: 'cmp-money', type: 'Composition', label: '1..*' },
        { id: 'rel-5', src: 'cmp-uc', tgt: 'cmp-ship-port', type: 'Invocation', label: 'quote()' },
        { id: 'rel-6', src: 'cmp-uc', tgt: 'cmp-repo-port', type: 'Invocation', label: 'save()' },
        { id: 'rel-7', src: 'cmp-ship-adapter', tgt: 'cmp-ship-port', type: 'Implementation', label: 'implements' },
        { id: 'rel-8', src: 'cmp-db-adapter', tgt: 'cmp-repo-port', type: 'Implementation', label: 'implements' },
        { id: 'rel-9', src: 'cmp-ship-adapter', tgt: 'cmp-ext-api', type: 'Data Flow', label: 'HTTPS JSON' },
      ];

      await ComponentRelationshipModel.bulkCreate(
        rels.map((r) => ({
          id: r.id,
          project_id: this.DEMO_PROJECT_ID,
          source_component_id: r.src,
          target_component_id: r.tgt,
          relationship_type: r.type,
          label: r.label,
          description: '',
          multiplicity_source: '',
          multiplicity_target: '',
          properties_json: '{}',
          created_at: now,
          updated_at: now,
        })),
        { transaction },
      );

      const dExec = 'diag-demo-exec';
      const dUml = 'diag-demo-uml';
      const dErd = 'diag-demo-erd';
      await DiagramModel.bulkCreate(
        [
          { id: dExec, project_id: this.DEMO_PROJECT_ID, folder_id: folderArch, name: 'Place Order Execution Flow', kind: 'execution', stage: 'AS-IS', notes: 'Primary HTTP execution path from route to persistence and external carrier API.', metadata_json: '{}', revision: 1, created_at: now, updated_at: now },
          { id: dUml, project_id: this.DEMO_PROJECT_ID, folder_id: folderData, name: 'Order Domain UML Class', kind: 'uml', stage: 'AS-IS', notes: 'Core domain entities, value objects, and outbound ports.', metadata_json: '{}', revision: 1, created_at: now, updated_at: now },
          { id: dErd, project_id: this.DEMO_PROJECT_ID, folder_id: folderData, name: 'Orders Database ERD', kind: 'erd', stage: 'AS-IS', notes: 'Relational persistence schema for orders and order items.', metadata_json: '{}', revision: 1, created_at: now, updated_at: now },
        ],
        { transaction },
      );

      const execCoords: Array<[string, string, number, number]> = [
        ['dn-e-route', 'cmp-route', 40, 140],
        ['dn-e-ctrl', 'cmp-ctrl', 280, 140],
        ['dn-e-uc', 'cmp-uc', 520, 140],
        ['dn-e-order', 'cmp-order', 780, 40],
        ['dn-e-ship', 'cmp-ship-port', 780, 160],
        ['dn-e-repo', 'cmp-repo-port', 780, 280],
        ['dn-e-sadap', 'cmp-ship-adapter', 1040, 160],
        ['dn-e-dadap', 'cmp-db-adapter', 1040, 280],
        ['dn-e-ext', 'cmp-ext-api', 1300, 160],
      ];
      await DiagramNodeModel.bulkCreate(
        execCoords.map(([id, componentId, x, y]) => ({
          id,
          diagram_id: dExec,
          component_id: componentId,
          parent_node_id: null,
          x,
          y,
          width: 210,
          height: 92,
          z_index: 0,
          style_json: '{}',
          is_collapsed: false,
        })),
        { transaction },
      );

      await DiagramEdgeModel.bulkCreate(
        [
          { id: 'de-e-1', diagram_id: dExec, relationship_id: 'rel-1', source_node_id: 'dn-e-route', target_node_id: 'dn-e-ctrl', label_override: null, edge_order: 1, style_json: '{}', waypoints_json: '[]' },
          { id: 'de-e-2', diagram_id: dExec, relationship_id: 'rel-2', source_node_id: 'dn-e-ctrl', target_node_id: 'dn-e-uc', label_override: null, edge_order: 2, style_json: '{}', waypoints_json: '[]' },
          { id: 'de-e-3', diagram_id: dExec, relationship_id: 'rel-3', source_node_id: 'dn-e-uc', target_node_id: 'dn-e-order', label_override: null, edge_order: 3, style_json: '{}', waypoints_json: '[]' },
          { id: 'de-e-4', diagram_id: dExec, relationship_id: 'rel-5', source_node_id: 'dn-e-uc', target_node_id: 'dn-e-ship', label_override: null, edge_order: 4, style_json: '{}', waypoints_json: '[]' },
          { id: 'de-e-5', diagram_id: dExec, relationship_id: 'rel-6', source_node_id: 'dn-e-uc', target_node_id: 'dn-e-repo', label_override: null, edge_order: 5, style_json: '{}', waypoints_json: '[]' },
          { id: 'de-e-6', diagram_id: dExec, relationship_id: 'rel-7', source_node_id: 'dn-e-sadap', target_node_id: 'dn-e-ship', label_override: null, edge_order: 6, style_json: '{}', waypoints_json: '[]' },
          { id: 'de-e-7', diagram_id: dExec, relationship_id: 'rel-8', source_node_id: 'dn-e-dadap', target_node_id: 'dn-e-repo', label_override: null, edge_order: 7, style_json: '{}', waypoints_json: '[]' },
          { id: 'de-e-8', diagram_id: dExec, relationship_id: 'rel-9', source_node_id: 'dn-e-sadap', target_node_id: 'dn-e-ext', label_override: null, edge_order: 8, style_json: '{}', waypoints_json: '[]' },
        ],
        { transaction },
      );

      await DiagramNodeModel.bulkCreate(
        [
          { id: 'dn-u-order', diagram_id: dUml, component_id: 'cmp-order', parent_node_id: null, x: 100, y: 100, width: 250, height: 180, z_index: 0, style_json: '{}', is_collapsed: false },
          { id: 'dn-u-money', diagram_id: dUml, component_id: 'cmp-money', parent_node_id: null, x: 460, y: 120, width: 220, height: 140, z_index: 0, style_json: '{}', is_collapsed: false },
        ],
        { transaction },
      );
      await DiagramEdgeModel.create(
        { id: 'de-u-1', diagram_id: dUml, relationship_id: 'rel-4', source_node_id: 'dn-u-order', target_node_id: 'dn-u-money', label_override: 'total', edge_order: 1, style_json: '{}', waypoints_json: '[]' },
        { transaction },
      );

      // Database tables independent of domain entities
      await DatabaseTableModel.bulkCreate(
        [
          { id: 'tbl-orders', project_id: this.DEMO_PROJECT_ID, component_id: null, schema_name: 'public', table_name: 'orders', description: 'Persisted order headers', created_at: now, updated_at: now },
          { id: 'tbl-order-items', project_id: this.DEMO_PROJECT_ID, component_id: null, schema_name: 'public', table_name: 'order_items', description: 'Persisted order line items', created_at: now, updated_at: now },
        ],
        { transaction },
      );

      await DatabaseColumnModel.bulkCreate(
        [
          { id: randomUUID(), table_id: 'tbl-orders', column_name: 'id', data_type: 'UUID', is_primary_key: true, is_nullable: false, is_unique: true, default_value: null, references_table: null, references_column: null, description: 'Primary key', sort_order: 1 },
          { id: randomUUID(), table_id: 'tbl-orders', column_name: 'status', data_type: 'VARCHAR(32)', is_primary_key: false, is_nullable: false, is_unique: false, default_value: "'DRAFT'", references_table: null, references_column: null, description: 'Order status', sort_order: 2 },
          { id: randomUUID(), table_id: 'tbl-orders', column_name: 'total_cents', data_type: 'INTEGER', is_primary_key: false, is_nullable: false, is_unique: false, default_value: '0', references_table: null, references_column: null, description: 'Total amount in cents', sort_order: 3 },
          { id: randomUUID(), table_id: 'tbl-order-items', column_name: 'id', data_type: 'UUID', is_primary_key: true, is_nullable: false, is_unique: true, default_value: null, references_table: null, references_column: null, description: 'Primary key', sort_order: 1 },
          { id: randomUUID(), table_id: 'tbl-order-items', column_name: 'order_id', data_type: 'UUID', is_primary_key: false, is_nullable: false, is_unique: false, default_value: null, references_table: 'orders', references_column: 'id', description: 'Owning order', sort_order: 2 },
          { id: randomUUID(), table_id: 'tbl-order-items', column_name: 'sku', data_type: 'VARCHAR(64)', is_primary_key: false, is_nullable: false, is_unique: false, default_value: null, references_table: null, references_column: null, description: 'Product SKU', sort_order: 3 },
        ],
        { transaction },
      );

      await DatabaseConstraintModel.create(
        {
          id: randomUUID(),
          table_id: 'tbl-order-items',
          constraint_name: 'fk_order_items_order_id',
          constraint_type: 'FOREIGN_KEY',
          columns_json: JSON.stringify(['order_id']),
          references_table: 'orders',
          references_columns_json: JSON.stringify(['id']),
          expression: null,
        },
        { transaction },
      );

      await DocumentationPageModel.create(
        {
          id: randomUUID(),
          project_id: this.DEMO_PROJECT_ID,
          slug: 'architecture-overview',
          title: 'Architecture Overview',
          page_type: 'Page',
          body_markdown: '# Order & Shipping Platform\n\nFollows Clean Architecture and Hexagonal Ports & Adapters. Core domain logic is isolated from HTTP and SQL infrastructure.\n',
          tags_json: JSON.stringify(['overview', 'architecture']),
          related_component_ids_json: JSON.stringify(['cmp-order', 'cmp-uc']),
          related_diagram_ids_json: JSON.stringify([dExec, dUml]),
          created_at: now,
          updated_at: now,
        },
        { transaction },
      );

      await ArchitectureDecisionModel.create(
        {
          id: randomUUID(),
          project_id: this.DEMO_PROJECT_ID,
          adr_key: 'ADR-001',
          title: 'Isolate shipping carrier behind outbound port',
          status: 'Accepted',
          context_md: 'Carrier APIs change frequently and have strict rate limits.',
          decision_md: 'Define `IShippingPort` in the Application layer and implement it via `CarrierHttpAdapter` in Infrastructure.',
          alternatives_md: 'Direct HTTP calls from `PlaceOrderUseCase`.',
          consequences_md: 'Enables contract testing and swapping carriers without touching domain or application code.',
          decision_date: now.slice(0, 10),
          related_component_ids_json: JSON.stringify(['cmp-ship-port', 'cmp-ship-adapter']),
          related_diagram_ids_json: JSON.stringify([dExec]),
          superseded_by_id: null,
          created_at: now,
          updated_at: now,
        },
        { transaction },
      );

      await GlossaryTermModel.create(
        {
          id: randomUUID(),
          project_id: this.DEMO_PROJECT_ID,
          term: 'Order',
          definition: 'A confirmed or draft customer purchase request containing one or more SKUs and a calculated Money total.',
          bounded_context: 'Orders',
          synonyms_json: JSON.stringify(['Purchase Order']),
          examples_json: JSON.stringify(['Customer places Order #1042 with 2 items.']),
          related_component_ids_json: JSON.stringify(['cmp-order']),
          related_document_ids_json: '[]',
          created_at: now,
          updated_at: now,
        },
        { transaction },
      );

      await ArchitectureRuleModel.bulkCreate(
        [
          { id: randomUUID(), project_id: this.DEMO_PROJECT_ID, rule_key: 'no-cycles', name: 'No circular dependencies', description: 'Prevents dependency cycles in architectural graphs.', rule_type: 'NO_CIRCULAR_DEPENDENCY', severity: 'error', enabled: true, config_json: '{}', exceptions_json: '[]', created_at: now, updated_at: now },
          { id: randomUUID(), project_id: this.DEMO_PROJECT_ID, rule_key: 'domain-no-infra', name: 'Domain must not depend on Infrastructure', description: 'Enforces Clean Architecture dependency rule.', rule_type: 'DOMAIN_NO_INFRASTRUCTURE', severity: 'error', enabled: true, config_json: '{}', exceptions_json: '[]', created_at: now, updated_at: now },
          { id: randomUUID(), project_id: this.DEMO_PROJECT_ID, rule_key: 'valid-fks', name: 'Valid foreign key references', description: 'All foreign key columns must reference existing tables and columns.', rule_type: 'VALID_FOREIGN_KEY', severity: 'warning', enabled: true, config_json: '{}', exceptions_json: '[]', created_at: now, updated_at: now },
        ],
        { transaction },
      );

      await DiagramVersionModel.create(
        {
          id: randomUUID(),
          project_id: this.DEMO_PROJECT_ID,
          diagram_id: dExec,
          version_name: 'v1.0 Baseline',
          version_number: 1,
          stage: 'BASELINE',
          message: 'Initial demo baseline snapshot',
          scope: 'diagram',
          snapshot_json: JSON.stringify({
            diagramId: dExec,
            name: 'Place Order Execution Flow',
            kind: 'execution',
            stage: 'AS-IS',
            nodes: execCoords.map(([id, componentId, x, y]) => ({ id, componentId, x, y, width: 210, height: 92 })),
            edges: [],
          }),
          created_at: now,
        },
        { transaction },
      );
    });

    return this.DEMO_PROJECT_ID;
  }
}
