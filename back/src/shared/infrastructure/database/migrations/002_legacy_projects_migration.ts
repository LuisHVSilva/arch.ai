import { randomUUID } from 'node:crypto';
import type { QueryInterface } from 'sequelize';
import { DomainConstants, IdentifierGuard } from '../../../domain/types';
import type { IMigration } from './001_initial_relational_schema';

interface LegacyNode {
  id: string;
  name: string;
  kind?: string;
  layer?: string;
  description?: string;
  members?: string[];
  x?: number;
  y?: number;
}

interface LegacyEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

interface LegacyDiagram {
  id: string;
  name: string;
  folder?: string;
  kind?: string;
  stage?: string;
  nodes?: LegacyNode[];
  edges?: LegacyEdge[];
  notes?: string;
}

interface LegacyProject {
  id: string;
  name: string;
  diagrams?: LegacyDiagram[];
  versions?: Array<{ id: string; message: string; date: string; diagram: LegacyDiagram }>;
  documents?: Array<{ id: string; title: string; kind?: string; body?: string }>;
}

/**
 * Migration 002: Preserves data from legacy v0 JSON `projects` table into the relational schema.
 */
export class LegacyProjectsMigration implements IMigration {
  public readonly id = '002_legacy_projects_migration';
  public readonly description = 'Migrate any preserved legacy_projects_v0 JSON rows into normalized relational tables';

  /**
   * Migrates legacy rows idempotently when `legacy_projects_v0` exists.
   */
  public async up(qi: QueryInterface): Promise<void> {
    const tables = (await qi.showAllTables()).map((t) => String(t).toLowerCase());
    if (!tables.includes('legacy_projects_v0')) {
      return;
    }

    const [rows] = await qi.sequelize.query('SELECT id, payload FROM legacy_projects_v0');
    if (!Array.isArray(rows) || rows.length === 0) {
      return;
    }

    const now = new Date().toISOString();
    for (const rawRow of rows) {
      const row = rawRow as { id?: string; payload?: string };
      if (!row.payload) {
        continue;
      }
      const legacy = JSON.parse(row.payload) as LegacyProject;
      const [existing] = await qi.sequelize.query('SELECT id FROM projects WHERE id = :id', {
        replacements: { id: legacy.id },
      });
      if (Array.isArray(existing) && existing.length > 0) {
        continue;
      }

      await qi.bulkInsert('projects', [
        {
          id: legacy.id,
          workspace_id: DomainConstants.DEFAULT_WORKSPACE_ID,
          name: legacy.name || 'Migrated Project',
          description: 'Migrated automatically from legacy v0 format',
          tags_json: '[]',
          revision: 1,
          last_opened_at: null,
          created_at: now,
          updated_at: now,
        },
      ]);

      await qi.bulkInsert('project_settings', [
        {
          id: randomUUID(),
          project_id: legacy.id,
          default_theme: 'dark',
          default_layout_direction: 'RIGHT',
          layer_order_json: JSON.stringify(['Domain', 'Application', 'Presentation', 'Infrastructure']),
          obsidian_structure_json: '{}',
          autosave_interval_ms: 2000,
          extra_json: '{}',
          updated_at: now,
        },
      ]);

      const folderIds = new Map<string, string>();
      const componentIds = new Map<string, string>();

      for (const diagram of legacy.diagrams ?? []) {
        let folderId: string | null = null;
        const folderName = diagram.folder?.trim() ?? '';
        if (folderName.length > 0) {
          const existingFolder = folderIds.get(folderName);
          if (existingFolder) {
            folderId = existingFolder;
          } else {
            folderId = randomUUID();
            folderIds.set(folderName, folderId);
            await qi.bulkInsert('folders', [
              {
                id: folderId,
                project_id: legacy.id,
                parent_id: null,
                name: folderName,
                sort_order: folderIds.size,
                created_at: now,
                updated_at: now,
              },
            ]);
          }
        }

        await qi.bulkInsert('diagrams', [
          {
            id: diagram.id,
            project_id: legacy.id,
            folder_id: folderId,
            name: diagram.name || 'Diagram',
            kind: diagram.kind || 'execution',
            stage: diagram.stage || 'AS-IS',
            notes: diagram.notes || '',
            metadata_json: '{}',
            revision: 1,
            created_at: now,
            updated_at: now,
          },
        ]);

        const nodeIdMap = new Map<string, string>();
        for (const node of diagram.nodes ?? []) {
          const stableKey = IdentifierGuard.toSafeSlug(node.id || node.name);
          let compId = componentIds.get(stableKey);
          if (!compId) {
            compId = node.id || randomUUID();
            componentIds.set(stableKey, compId);
            await qi.bulkInsert('architecture_components', [
              {
                id: compId,
                project_id: legacy.id,
                stable_key: stableKey,
                name: node.name || 'Component',
                component_type: node.kind || 'Custom',
                layer: node.layer || '',
                module_name: '',
                stereotype: '',
                description: node.description || '',
                source_path: '',
                source_symbol: '',
                tags_json: '[]',
                properties_json: JSON.stringify({ legacyMembers: node.members ?? [] }),
                created_at: now,
                updated_at: now,
              },
            ]);
          }

          const dNodeId = randomUUID();
          nodeIdMap.set(node.id, dNodeId);
          await qi.bulkInsert('diagram_nodes', [
            {
              id: dNodeId,
              diagram_id: diagram.id,
              component_id: compId,
              parent_node_id: null,
              x: node.x ?? 100,
              y: node.y ?? 100,
              width: 220,
              height: 110,
              z_index: 0,
              style_json: '{}',
              is_collapsed: false,
            },
          ]);
        }

        for (const [edgeIndex, edge] of (diagram.edges ?? []).entries()) {
          const sourceNodeId = nodeIdMap.get(edge.source);
          const targetNodeId = nodeIdMap.get(edge.target);
          if (!sourceNodeId || !targetNodeId) {
            continue;
          }
          const sourceCompId = componentIds.get(IdentifierGuard.toSafeSlug(edge.source)) ?? edge.source;
          const targetCompId = componentIds.get(IdentifierGuard.toSafeSlug(edge.target)) ?? edge.target;
          const relId = randomUUID();
          await qi.bulkInsert('component_relationships', [
            {
              id: relId,
              project_id: legacy.id,
              source_component_id: sourceCompId,
              target_component_id: targetCompId,
              relationship_type: 'Dependency',
              label: edge.label ?? '',
              description: '',
              multiplicity_source: '',
              multiplicity_target: '',
              properties_json: '{}',
              created_at: now,
              updated_at: now,
            },
          ]);

          await qi.bulkInsert('diagram_edges', [
            {
              id: randomUUID(),
              diagram_id: diagram.id,
              relationship_id: relId,
              source_node_id: sourceNodeId,
              target_node_id: targetNodeId,
              label_override: edge.label ?? null,
              edge_order: edgeIndex,
              style_json: '{}',
              waypoints_json: '[]',
            },
          ]);
        }
      }

      for (const [vIndex, version] of (legacy.versions ?? []).entries()) {
        await qi.bulkInsert('diagram_versions', [
          {
            id: version.id || randomUUID(),
            project_id: legacy.id,
            diagram_id: null,
            version_name: `Migrated v${vIndex + 1}`,
            version_number: vIndex + 1,
            stage: version.diagram.stage || 'BASELINE',
            message: version.message || 'Migrated snapshot',
            scope: 'diagram',
            snapshot_json: JSON.stringify(version.diagram),
            created_at: version.date || now,
          },
        ]);
      }

      for (const doc of legacy.documents ?? []) {
        if (doc.kind === 'ADR') {
          await qi.bulkInsert('architecture_decisions', [
            {
              id: doc.id || randomUUID(),
              project_id: legacy.id,
              adr_key: `ADR-${IdentifierGuard.toSafeSlug(doc.id).slice(0, 8)}`,
              title: doc.title || 'Migrated ADR',
              status: 'Accepted',
              context_md: doc.body || '',
              decision_md: '',
              alternatives_md: '',
              consequences_md: '',
              decision_date: now.slice(0, 10),
              related_component_ids_json: '[]',
              related_diagram_ids_json: '[]',
              superseded_by_id: null,
              created_at: now,
              updated_at: now,
            },
          ]);
        } else if (doc.kind === 'Glossary') {
          await qi.bulkInsert('glossary_terms', [
            {
              id: doc.id || randomUUID(),
              project_id: legacy.id,
              term: doc.title || 'Migrated Term',
              definition: doc.body || '',
              bounded_context: '',
              synonyms_json: '[]',
              examples_json: '[]',
              related_component_ids_json: '[]',
              related_document_ids_json: '[]',
              created_at: now,
              updated_at: now,
            },
          ]);
        } else {
          await qi.bulkInsert('documentation_pages', [
            {
              id: doc.id || randomUUID(),
              project_id: legacy.id,
              slug: `${IdentifierGuard.toSafeSlug(doc.title || doc.id)}-${doc.id.slice(0, 6)}`,
              title: doc.title || 'Migrated Note',
              page_type: 'Note',
              body_markdown: doc.body || '',
              tags_json: '[]',
              related_component_ids_json: '[]',
              related_diagram_ids_json: '[]',
              created_at: now,
              updated_at: now,
            },
          ]);
        }
      }
    }
  }
}
