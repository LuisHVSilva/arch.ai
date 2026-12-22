import { IdentifierGuard } from '../../../shared/domain/types';
import type {
  ArchitectureDecisionProps,
  DocumentationPageProps,
  GlossaryTermProps,
} from '../../documentation/domain/entities';
import type {
  ArchitectureComponentProps,
  ComponentRelationshipProps,
  DatabaseTableProps,
  DiagramDetailDto,
} from '../../modeling/domain/entities';
import { SqlDdlExporter } from '../../modeling/domain/SqlDdlExporter';
import type { DiagramVersionProps } from '../../versioning/domain/DiffEngine';
import type { ObsidianStructure, ProjectProps } from '../../workspace/domain/entities';
import { MarkdownMermaidCodec } from './MarkdownMermaidCodec';

/**
 * Represents a single generated file inside an Obsidian Vault export.
 */
export interface VaultFileEntry {
  readonly path: string;
  readonly content: string;
}

/**
 * Result of building an Obsidian Vault with internal wikilink integrity diagnostics.
 */
export interface VaultBuildResult {
  readonly files: readonly VaultFileEntry[];
  readonly totalLinks: number;
  readonly brokenLinks: readonly string[];
}

/**
 * Generates an Obsidian-compatible Markdown Vault with wikilinks, YAML frontmatter, backlinks, and Mermaid diagrams.
 * Requires no external Obsidian plugins.
 */
export class ObsidianVaultBuilder {
  /**
   * Builds all Markdown, DDL, and JSON backup entries for a complete project Vault.
   */
  public static build(input: {
    readonly project: ProjectProps;
    readonly structure: ObsidianStructure;
    readonly diagrams: readonly DiagramDetailDto[];
    readonly components: readonly ArchitectureComponentProps[];
    readonly relationships: readonly ComponentRelationshipProps[];
    readonly tables: readonly DatabaseTableProps[];
    readonly pages: readonly DocumentationPageProps[];
    readonly adrs: readonly ArchitectureDecisionProps[];
    readonly glossary: readonly GlossaryTermProps[];
    readonly versions: readonly DiagramVersionProps[];
  }): VaultBuildResult {
    const files: VaultFileEntry[] = [];
    const s = input.structure;
    const compSlugMap = new Map<string, string>();
    const usedPaths = new Set<string>();

    const uniquePath = (folder: string, name: string, ext = '.md'): string => {
      const baseSlug = IdentifierGuard.toSafeSlug(name);
      let candidate = folder ? `${folder}/${baseSlug}${ext}` : `${baseSlug}${ext}`;
      let suffix = 2;
      while (usedPaths.has(candidate.toLowerCase())) {
        candidate = folder ? `${folder}/${baseSlug}-${suffix}${ext}` : `${baseSlug}-${suffix}${ext}`;
        suffix += 1;
      }
      usedPaths.add(candidate.toLowerCase());
      return candidate;
    };

    // Map components to layer folders
    const compPathMap = new Map<string, string>();
    for (const c of input.components) {
      const layerFolder =
        c.layer.toLowerCase() === 'domain'
          ? s.domain
          : c.layer.toLowerCase() === 'application'
            ? s.application
            : c.layer.toLowerCase() === 'infrastructure'
              ? s.infrastructure
              : s.architecture;
      const p = uniquePath(layerFolder, c.name);
      compPathMap.set(c.id, p.replace(/\.md$/, ''));
      compSlugMap.set(c.id, c.name);
    }

    // Write component notes with outgoing & incoming backlinks
    for (const c of input.components) {
      const notePath = `${compPathMap.get(c.id)!}.md`;
      const outgoing = input.relationships.filter((r) => r.sourceComponentId === c.id);
      const incoming = input.relationships.filter((r) => r.targetComponentId === c.id);
      const lines = [
        '---',
        `id: ${c.id}`,
        `type: ${c.componentType}`,
        `layer: ${c.layer || 'Unassigned'}`,
        `module: ${c.moduleName || 'General'}`,
        `tags: [${c.tags.map((t) => `"${t}"`).join(', ')}]`,
        '---',
        '',
        `# ${c.name}`,
        '',
        c.description || '_No description provided._',
        '',
        c.sourcePath ? `- **Source:** \`${c.sourcePath}\`` : '',
        c.attributes.length > 0 ? '\n## Attributes\n' + c.attributes.map((a) => `- \`${a.visibility} ${a.name}: ${a.dataType}\``).join('\n') : '',
        c.methods.length > 0 ? '\n## Methods\n' + c.methods.map((m) => `- \`${m.visibility} ${m.name}(): ${m.returnType}\``).join('\n') : '',
        '\n## Outgoing Relationships\n',
        outgoing.length > 0
          ? outgoing.map((r) => `- ${r.relationshipType}${r.label ? ` (${r.label})` : ''} → [[${compPathMap.get(r.targetComponentId) ?? r.targetComponentId}|${compSlugMap.get(r.targetComponentId) ?? r.targetComponentId}]]`).join('\n')
          : '_None_',
        '\n## Backlinks (Incoming)\n',
        incoming.length > 0
          ? incoming.map((r) => `- ← [[${compPathMap.get(r.sourceComponentId) ?? r.sourceComponentId}|${compSlugMap.get(r.sourceComponentId) ?? r.sourceComponentId}]] (${r.relationshipType})`).join('\n')
          : '_None_',
      ];
      files.push({ path: notePath, content: lines.filter((l) => l !== '').join('\n') + '\n' });
    }

    // Write diagrams grouped by category
    const diagramLinks: string[] = [];
    for (const d of input.diagrams) {
      const folder =
        d.diagram.kind === 'execution'
          ? s.executionFlows
          : d.diagram.kind === 'dependency'
            ? s.dependencies
            : d.diagram.kind === 'ddd'
              ? s.boundedContexts
              : d.diagram.kind === 'erd'
                ? s.database
                : s.architecture;
      const p = uniquePath(folder, d.diagram.name);
      const wiki = p.replace(/\.md$/, '');
      diagramLinks.push(`- [[${wiki}|${d.diagram.name}]] (${d.diagram.kind} · ${d.diagram.stage})`);
      const refs = d.components
        .map((c) => `- [[${compPathMap.get(c.id) ?? c.id}|${c.name}]]`)
        .join('\n');
      files.push({
        path: p,
        content: `${MarkdownMermaidCodec.exportMarkdown(d)}\n## Components\n\n${refs || '_None_'}\n`,
      });
    }

    // Write Database tables & SQL DDL
    if (input.tables.length > 0) {
      for (const t of input.tables) {
        const p = uniquePath(s.database, t.tableName);
        const colRows = t.columns.map(
          (c) => `| ${c.columnName} | ${c.dataType} | ${c.isPrimaryKey ? 'PK' : ''}${c.referencesTable ? ` FK→${c.referencesTable}` : ''} | ${c.isNullable ? 'YES' : 'NO'} |`,
        );
        files.push({
          path: p,
          content: [
            `# Table: ${t.tableName}`,
            '',
            t.description,
            '',
            '| Column | Type | Keys | Nullable |',
            '| --- | --- | --- | --- |',
            ...colRows,
            '',
          ].join('\n'),
        });
      }
      files.push({
        path: `${s.database}/schema-sqlite.sql`,
        content: SqlDdlExporter.export(input.tables, 'sqlite'),
      });
      files.push({
        path: `${s.database}/schema-postgresql.sql`,
        content: SqlDdlExporter.export(input.tables, 'postgresql'),
      });
    }

    // Write ADRs
    const adrLinks: string[] = [];
    for (const adr of input.adrs) {
      const p = uniquePath(s.decisions, `${adr.adrKey}-${adr.title}`);
      adrLinks.push(`- [[${p.replace(/\.md$/, '')}|${adr.adrKey}: ${adr.title}]] (${adr.status})`);
      files.push({
        path: p,
        content: [
          '---',
          `id: ${adr.adrKey}`,
          `status: ${adr.status}`,
          `date: ${adr.decisionDate}`,
          '---',
          '',
          `# ${adr.adrKey} — ${adr.title}`,
          '',
          '## Context',
          adr.contextMd,
          '',
          '## Decision',
          adr.decisionMd,
          '',
          '## Alternatives Considered',
          adr.alternativesMd,
          '',
          '## Consequences',
          adr.consequencesMd,
          '',
        ].join('\n'),
      });
    }

    // Write Ubiquitous Language glossary
    const glossaryLinks: string[] = [];
    for (const term of input.glossary) {
      const p = uniquePath(s.glossary, term.term);
      glossaryLinks.push(`- [[${p.replace(/\.md$/, '')}|${term.term}]]`);
      files.push({
        path: p,
        content: [
          '---',
          `bounded_context: ${term.boundedContext}`,
          `synonyms: [${term.synonyms.map((syn) => `"${syn}"`).join(', ')}]`,
          '---',
          '',
          `# ${term.term}`,
          '',
          term.definition,
          '',
          term.examples.length > 0 ? '## Examples\n' + term.examples.map((ex) => `- ${ex}`).join('\n') : '',
        ].join('\n'),
      });
    }

    // Write Documentation pages
    const docLinks: string[] = [];
    for (const page of input.pages) {
      const p = uniquePath(s.documentation, page.title);
      docLinks.push(`- [[${p.replace(/\.md$/, '')}|${page.title}]]`);
      files.push({
        path: p,
        content: [
          '---',
          `type: ${page.pageType}`,
          `tags: [${page.tags.map((t) => `"${t}"`).join(', ')}]`,
          '---',
          '',
          page.bodyMarkdown,
        ].join('\n'),
      });
    }

    // Write Versions summary
    const versionLines = input.versions.map(
      (v) => `- **${v.versionName}** (v${v.versionNumber} · ${v.stage}) — ${v.createdAt.slice(0, 10)}: ${v.message}`,
    );
    files.push({
      path: `${s.versions}/History.md`,
      content: `# Version History\n\n${versionLines.length > 0 ? versionLines.join('\n') : '_No snapshots saved yet._'}\n`,
    });

    // Write Home index
    files.push({
      path: s.home,
      content: [
        '---',
        `project: "${input.project.name.replace(/"/g, '\\"')}"`,
        `exported_at: ${new Date().toISOString()}`,
        '---',
        '',
        `# ${input.project.name}`,
        '',
        input.project.description,
        '',
        '## Diagrams',
        diagramLinks.length > 0 ? diagramLinks.join('\n') : '_None_',
        '',
        '## Architecture Decision Records',
        adrLinks.length > 0 ? adrLinks.join('\n') : '_None_',
        '',
        '## Ubiquitous Language',
        glossaryLinks.length > 0 ? glossaryLinks.join('\n') : '_None_',
        '',
        '## Documentation',
        docLinks.length > 0 ? docLinks.join('\n') : '_None_',
        '',
        `## Versions\n- [[${s.versions}/History|Version History]]`,
        '',
      ].join('\n'),
    });

    // Validate internal wikilinks
    const allNoteTargets = new Set(
      files.filter((f) => f.path.endsWith('.md')).map((f) => f.path.replace(/\.md$/, '').toLowerCase()),
    );
    let totalLinks = 0;
    const brokenLinks: string[] = [];
    const wikiRegex = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
    for (const file of files) {
      if (!file.path.endsWith('.md')) continue;
      let match: RegExpExecArray | null;
      while ((match = wikiRegex.exec(file.content)) !== null) {
        totalLinks += 1;
        const target = (match[1] ?? '').trim().toLowerCase();
        if (!allNoteTargets.has(target)) {
          brokenLinks.push(`${file.path} -> [[${match[1] ?? ''}]]`);
        }
      }
    }

    return { files, totalLinks, brokenLinks };
  }
}
