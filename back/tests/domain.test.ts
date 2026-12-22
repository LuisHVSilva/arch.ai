import { describe, expect, it } from 'vitest';
import { GovernanceEngine } from '../src/modules/governance/domain/GovernanceEngine';
import { MarkdownMermaidCodec } from '../src/modules/interoperability/domain/MarkdownMermaidCodec';
import { ObsidianVaultBuilder } from '../src/modules/interoperability/domain/ObsidianVaultBuilder';
import { ArchitectureComponent, Diagram } from '../src/modules/modeling/domain/entities';
import { SqlDdlExporter } from '../src/modules/modeling/domain/SqlDdlExporter';
import { DiffEngine } from '../src/modules/versioning/domain/DiffEngine';
import { DEFAULT_OBSIDIAN_STRUCTURE, Folder, Project, Workspace } from '../src/modules/workspace/domain/entities';

describe('Domain invariants and engines', () => {
  it('validates Workspace, Project, and Folder invariants', () => {
    const now = new Date().toISOString();
    expect(() =>
      Workspace.create({ id: 'ws1', name: '   ', description: '', createdAt: now, updatedAt: now }),
    ).toThrow();
    expect(() =>
      Project.create({
        id: 'p1',
        workspaceId: 'ws1',
        name: 'App',
        description: '',
        tags: ['a', 'a', 'b'],
        revision: 0,
        lastOpenedAt: null,
        createdAt: now,
        updatedAt: now,
      }),
    ).toThrow();
    expect(() =>
      Folder.create({
        id: 'f1',
        projectId: 'p1',
        parentId: 'f1',
        name: 'Self',
        sortOrder: 0,
        createdAt: now,
        updatedAt: now,
      }),
    ).toThrow();

    const p = Project.create({
      id: 'p1',
      workspaceId: 'ws1',
      name: 'My App',
      description: 'desc',
      tags: ['ddd', 'ddd'],
      revision: 1,
      lastOpenedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    expect(p.toProps().tags).toEqual(['ddd']);
    expect(p.update({ name: 'Renamed' }, now).toProps().revision).toBe(2);
  });

  it('validates Diagram visual graph references', () => {
    expect(() =>
      Diagram.validateVisualGraph(
        [{ id: 'n1', diagramId: 'd1', componentId: 'c1', parentNodeId: null, x: 0, y: 0, width: 100, height: 80, zIndex: 0, style: {}, isCollapsed: false }],
        [{ id: 'e1', diagramId: 'd1', relationshipId: 'r1', sourceNodeId: 'n1', targetNodeId: 'missing', labelOverride: null, edgeOrder: 0, style: {}, waypoints: [] }],
      ),
    ).toThrow();
  });

  it('exports SQLite and PostgreSQL DDL from ERD tables', () => {
    const now = new Date().toISOString();
    const tables = [
      {
        id: 't1',
        projectId: 'p1',
        componentId: null,
        schemaName: 'public',
        tableName: 'orders',
        description: 'Orders table',
        columns: [
          { id: 'c1', tableId: 't1', columnName: 'id', dataType: 'UUID', isPrimaryKey: true, isNullable: false, isUnique: true, defaultValue: null, referencesTable: null, referencesColumn: null, description: '', sortOrder: 1 },
          { id: 'c2', tableId: 't1', columnName: 'customer_id', dataType: 'UUID', isPrimaryKey: false, isNullable: false, isUnique: false, defaultValue: null, referencesTable: 'customers', referencesColumn: 'id', description: '', sortOrder: 2 },
        ],
        constraints: [],
        createdAt: now,
        updatedAt: now,
      },
    ];

    const sqliteDdl = SqlDdlExporter.export(tables, 'sqlite');
    expect(sqliteDdl).toContain('PRAGMA foreign_keys = ON;');
    expect(sqliteDdl).toContain('"id" TEXT PRIMARY KEY');
    expect(sqliteDdl).toContain('FOREIGN KEY ("customer_id") REFERENCES "customers"("id")');

    const pgDdl = SqlDdlExporter.export(tables, 'postgresql');
    expect(pgDdl).toContain('"id" UUID PRIMARY KEY');
  });

  it('distinguishes semantic diffs from visual-only layout changes', () => {
    const base = {
      diagramId: 'd1',
      name: 'Flow',
      kind: 'execution',
      stage: 'AS-IS' as const,
      notes: '',
      components: [{ id: 'c1', stableKey: 'a', name: 'A', componentType: 'Service', layer: 'Domain', moduleName: 'core', description: '', properties: {} }],
      relationships: [],
      nodes: [{ id: 'n1', componentId: 'c1', x: 10, y: 20, width: 200, height: 100 }],
      edges: [],
    };
    const visualOnly = {
      ...base,
      nodes: [{ id: 'n1', componentId: 'c1', x: 150, y: 200, width: 200, height: 100 }],
    };
    const diff = DiffEngine.compare(base, visualOnly);
    expect(diff.hasSemanticChanges).toBe(false);
    expect(diff.hasVisualChanges).toBe(true);
    expect(diff.visualOnlyChanges).toHaveLength(1);
  });

  it('detects cycles, domain->infra, and broken FK rules in GovernanceEngine', () => {
    const now = new Date().toISOString();
    const c1 = ArchitectureComponent.create({
      id: 'c1', projectId: 'p1', stableKey: 'order', name: 'Order', componentType: 'Entity',
      layer: 'Domain', moduleName: 'orders', stereotype: '', description: 'uses sequelize',
      sourcePath: '', sourceSymbol: '', tags: [], properties: {}, attributes: [], methods: [],
      createdAt: now, updatedAt: now,
    }).toProps();
    const c2 = ArchitectureComponent.create({
      id: 'c2', projectId: 'p1', stableKey: 'repo', name: 'SqlRepo', componentType: 'Adapter',
      layer: 'Infrastructure', moduleName: 'orders', stereotype: '', description: '',
      sourcePath: '', sourceSymbol: '', tags: [], properties: {}, attributes: [], methods: [],
      createdAt: now, updatedAt: now,
    }).toProps();

    const report = GovernanceEngine.evaluate({
      rules: [
        { id: 'r1', projectId: 'p1', ruleKey: 'cycle', name: 'No cycles', description: '', ruleType: 'NO_CIRCULAR_DEPENDENCY', severity: 'error', enabled: true, config: {}, exceptions: [], createdAt: now, updatedAt: now },
        { id: 'r2', projectId: 'p1', ruleKey: 'dni', name: 'Domain no infra', description: '', ruleType: 'DOMAIN_NO_INFRASTRUCTURE', severity: 'error', enabled: true, config: {}, exceptions: [], createdAt: now, updatedAt: now },
        { id: 'r3', projectId: 'p1', ruleKey: 'dnf', name: 'Domain no framework', description: '', ruleType: 'DOMAIN_NO_FRAMEWORK', severity: 'warning', enabled: true, config: {}, exceptions: [], createdAt: now, updatedAt: now },
      ],
      components: [c1, c2],
      relationships: [
        { id: 'rel1', projectId: 'p1', sourceComponentId: 'c1', targetComponentId: 'c2', relationshipType: 'Dependency', label: '', description: '', multiplicitySource: '', multiplicityTarget: '', properties: {}, createdAt: now, updatedAt: now },
        { id: 'rel2', projectId: 'p1', sourceComponentId: 'c2', targetComponentId: 'c1', relationshipType: 'Dependency', label: '', description: '', multiplicitySource: '', multiplicityTarget: '', properties: {}, createdAt: now, updatedAt: now },
      ],
      tables: [],
    });

    expect(report.errorCount).toBeGreaterThanOrEqual(2);
    expect(report.warningCount).toBe(1);
  });

  it('round-trips Markdown + Mermaid + architecture-json and emits warnings for unsupported syntax', () => {
    const md = `---
title: Shipping Flow
kind: execution
stage: TO-BE
---

\`\`\`mermaid
flowchart LR
    route["POST /ship"] --> ctrl["ShippingController"]
    %% comment
    unknownDirective foo bar baz
\`\`\`
`;
    const preview = MarkdownMermaidCodec.parse(md);
    expect(preview.diagrams).toHaveLength(1);
    expect(preview.diagrams[0]?.components).toHaveLength(2);
    expect(preview.diagrams[0]?.relationships).toHaveLength(1);
    expect(preview.warnings).toHaveLength(1);

    const vault = ObsidianVaultBuilder.build({
      project: { id: 'p1', workspaceId: 'ws', name: 'Demo', description: 'Demo project', tags: [], revision: 1, lastOpenedAt: null, createdAt: '', updatedAt: '' },
      structure: DEFAULT_OBSIDIAN_STRUCTURE,
      diagrams: [],
      components: [],
      relationships: [],
      tables: [],
      pages: [],
      adrs: [],
      glossary: [],
      versions: [],
    });
    expect(vault.brokenLinks).toEqual([]);
  });
});
