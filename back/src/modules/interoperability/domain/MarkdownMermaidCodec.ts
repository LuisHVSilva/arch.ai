import type { DiagramKind, DiagramStage } from '../../../shared/domain/types';
import type { DiagramDetailDto } from '../../modeling/domain/entities';

/**
 * Diagnostic warning emitted during Markdown/Mermaid parsing.
 */
export interface ImportWarning {
  readonly line: number;
  readonly message: string;
  readonly rawText: string;
}

/**
 * Parsed semantic component extracted from Markdown/Mermaid.
 */
export interface ParsedComponent {
  readonly stableKey: string;
  readonly name: string;
  readonly componentType: string;
  readonly layer: string;
  readonly attributes: readonly {
    readonly name: string;
    readonly dataType: string;
    readonly visibility: 'public' | 'private' | 'protected' | 'package';
    readonly isStatic: boolean;
    readonly isReadonly: boolean;
  }[];
  readonly methods: readonly {
    readonly name: string;
    readonly returnType: string;
    readonly visibility: 'public' | 'private' | 'protected' | 'package';
    readonly isStatic: boolean;
    readonly isAbstract: boolean;
  }[];
}

/**
 * Parsed semantic relationship extracted from Markdown/Mermaid.
 */
export interface ParsedRelationship {
  readonly sourceKey: string;
  readonly targetKey: string;
  readonly relationshipType: string;
  readonly label: string;
  readonly multiplicitySource?: string | undefined;
  readonly multiplicityTarget?: string | undefined;
}

/**
 * Parsed diagram ready for preview and conflict-checked import.
 */
export interface ParsedDiagram {
  readonly name: string;
  readonly kind: DiagramKind;
  readonly stage: DiagramStage;
  readonly notes: string;
  readonly components: readonly ParsedComponent[];
  readonly relationships: readonly ParsedRelationship[];
  readonly warnings: readonly ImportWarning[];
  readonly unsupportedBlocks: readonly string[];
  readonly sourceMermaid: string;
}

/**
 * Full preview result for a Markdown or Mermaid document import.
 */
export interface ImportPreviewResult {
  readonly frontmatter: Readonly<Record<string, string>>;
  readonly diagrams: readonly ParsedDiagram[];
  readonly warnings: readonly ImportWarning[];
  readonly documentationMarkdown: string;
}

/**
 * Encodes and decodes Architecture Studio diagrams in Markdown + Mermaid + optional `architecture-json`.
 * Never executes arbitrary HTML or embedded scripts.
 */
export class MarkdownMermaidCodec {
  private static readonly MAX_DOCUMENT_CHARS = 5 * 1024 * 1024;

  /**
   * Parses a Markdown or raw Mermaid document into editable diagram definitions plus warnings.
   */
  public static parse(rawText: string, defaultName = 'Imported Diagram'): ImportPreviewResult {
    if (rawText.length > this.MAX_DOCUMENT_CHARS) {
      throw new Error('Imported document exceeds maximum allowed size (5 MB)');
    }

    const { frontmatter, body, lineOffset } = this.extractFrontmatter(rawText);
    const warnings: ImportWarning[] = [];
    const diagrams: ParsedDiagram[] = [];

    // 1. Check native lossless architecture-json blocks first
    const nativeRegex = /```architecture-json\s*\n([\s\S]*?)```/g;
    let nativeMatch: RegExpExecArray | null;
    while ((nativeMatch = nativeRegex.exec(body)) !== null) {
      const jsonText = nativeMatch[1] ?? '';
      try {
        const parsed = JSON.parse(jsonText) as Partial<ParsedDiagram>;
        if (parsed && typeof parsed.name === 'string' && Array.isArray(parsed.components)) {
          diagrams.push({
            name: parsed.name,
            kind: (parsed.kind as DiagramKind) || 'free',
            stage: (parsed.stage as DiagramStage) || 'AS-IS',
            notes: typeof parsed.notes === 'string' ? parsed.notes : '',
            components: parsed.components,
            relationships: Array.isArray(parsed.relationships) ? parsed.relationships : [],
            warnings: [],
            unsupportedBlocks: [],
            sourceMermaid: '',
          });
        }
      } catch (err) {
        warnings.push({
          line: lineOffset + this.countLines(body.slice(0, nativeMatch.index)),
          message: `Invalid architecture-json block: ${err instanceof Error ? err.message : 'parse error'}`,
          rawText: jsonText.slice(0, 120),
        });
      }
    }

    if (diagrams.length > 0) {
      return {
        frontmatter,
        diagrams,
        warnings,
        documentationMarkdown: body.replace(nativeRegex, '').trim(),
      };
    }

    // 2. Parse fenced Mermaid blocks
    const mermaidRegex = /```mermaid\s*\n([\s\S]*?)```/g;
    const mermaidBlocks: Array<{ text: string; startLine: number }> = [];
    let mMatch: RegExpExecArray | null;
    while ((mMatch = mermaidRegex.exec(body)) !== null) {
      mermaidBlocks.push({
        text: mMatch[1] ?? '',
        startLine: lineOffset + this.countLines(body.slice(0, mMatch.index)) + 1,
      });
    }

    if (mermaidBlocks.length === 0) {
      const trimmed = body.trim();
      if (this.looksLikeMermaid(trimmed)) {
        mermaidBlocks.push({ text: trimmed, startLine: lineOffset + 1 });
      }
    }

    const baseTitle = frontmatter.title || defaultName;
    mermaidBlocks.forEach((block, index) => {
      const dName = mermaidBlocks.length === 1 ? baseTitle : `${baseTitle} (${index + 1})`;
      const parsed = this.parseMermaidBlock(block.text, dName, block.startLine, frontmatter);
      diagrams.push(parsed);
      warnings.push(...parsed.warnings);
    });

    const docOnly = body.replace(mermaidRegex, '').trim();
    return {
      frontmatter,
      diagrams,
      warnings,
      documentationMarkdown: docOnly,
    };
  }

  /**
   * Serializes a DiagramDetailDto into portable Markdown containing both Mermaid and lossless `architecture-json`.
   */
  public static exportMarkdown(detail: DiagramDetailDto): string {
    const fm = [
      '---',
      `format: architecture-studio/1.0`,
      `id: ${detail.diagram.id}`,
      `title: "${detail.diagram.name.replace(/"/g, '\\"')}"`,
      `kind: ${detail.diagram.kind}`,
      `stage: ${detail.diagram.stage}`,
      '---',
      '',
    ].join('\n');

    const mermaid = this.exportMermaid(detail);
    const portableJson: ParsedDiagram = {
      name: detail.diagram.name,
      kind: detail.diagram.kind,
      stage: detail.diagram.stage,
      notes: detail.diagram.notes,
      components: detail.components.map((c) => ({
        stableKey: c.stableKey,
        name: c.name,
        componentType: c.componentType,
        layer: c.layer,
        attributes: c.attributes.map((a) => ({
          name: a.name,
          dataType: a.dataType,
          visibility: a.visibility,
          isStatic: a.isStatic,
          isReadonly: a.isReadonly,
        })),
        methods: c.methods.map((m) => ({
          name: m.name,
          returnType: m.returnType,
          visibility: m.visibility,
          isStatic: m.isStatic,
          isAbstract: m.isAbstract,
        })),
      })),
      relationships: detail.relationships.map((r) => {
        const src = detail.components.find((c) => c.id === r.sourceComponentId);
        const tgt = detail.components.find((c) => c.id === r.targetComponentId);
        return {
          sourceKey: src?.stableKey ?? r.sourceComponentId,
          targetKey: tgt?.stableKey ?? r.targetComponentId,
          relationshipType: r.relationshipType,
          label: r.label,
          multiplicitySource: r.multiplicitySource || undefined,
          multiplicityTarget: r.multiplicityTarget || undefined,
        };
      }),
      warnings: [],
      unsupportedBlocks: [],
      sourceMermaid: '',
    };

    return [
      fm,
      `# ${detail.diagram.name}`,
      '',
      detail.diagram.notes,
      '',
      '```mermaid',
      mermaid,
      '```',
      '',
      '```architecture-json',
      JSON.stringify(portableJson, null, 2),
      '```',
      '',
    ].join('\n');
  }

  /**
   * Generates specialized Mermaid syntax based on the diagram kind.
   */
  public static exportMermaid(detail: DiagramDetailDto): string {
    const keyMap = new Map(detail.components.map((c) => [c.id, this.safeMermaidId(c.stableKey || c.id)]));

    if (detail.diagram.kind === 'uml') {
      const lines = ['classDiagram'];
      for (const c of detail.components) {
        const cid = keyMap.get(c.id) ?? this.safeMermaidId(c.id);
        lines.push(`    class ${cid} {`);
        for (const a of c.attributes) {
          lines.push(`        ${this.visSymbol(a.visibility)}${a.dataType} ${a.name}`);
        }
        for (const m of c.methods) {
          lines.push(`        ${this.visSymbol(m.visibility)}${m.name}() ${m.returnType}`);
        }
        lines.push('    }');
      }
      for (const r of detail.relationships) {
        const src = keyMap.get(r.sourceComponentId);
        const tgt = keyMap.get(r.targetComponentId);
        if (!src || !tgt) continue;
        const arrow = this.umlArrow(r.relationshipType);
        lines.push(`    ${src} ${arrow} ${tgt}${r.label ? ` : ${r.label}` : ''}`);
      }
      return lines.join('\n');
    }

    if (detail.diagram.kind === 'sequence') {
      const lines = ['sequenceDiagram'];
      for (const c of detail.components) {
        const cid = keyMap.get(c.id) ?? this.safeMermaidId(c.id);
        lines.push(`    participant ${cid} as ${c.name.replace(/[\n:]/g, ' ')}`);
      }
      for (const r of detail.relationships) {
        const src = keyMap.get(r.sourceComponentId);
        const tgt = keyMap.get(r.targetComponentId);
        if (!src || !tgt) continue;
        const arrow = r.relationshipType === 'Event Publication' ? '-->>' : '->>';
        lines.push(`    ${src}${arrow}${tgt}: ${(r.label || r.relationshipType).replace(/\n/g, ' ')}`);
      }
      return lines.join('\n');
    }

    if (detail.diagram.kind === 'state') {
      const lines = ['stateDiagram-v2'];
      for (const c of detail.components) {
        const cid = keyMap.get(c.id) ?? this.safeMermaidId(c.id);
        lines.push(`    ${cid} : ${c.name.replace(/[\n:]/g, ' ')}`);
      }
      for (const r of detail.relationships) {
        const src = keyMap.get(r.sourceComponentId);
        const tgt = keyMap.get(r.targetComponentId);
        if (!src || !tgt) continue;
        lines.push(`    ${src} --> ${tgt}${r.label ? ` : ${r.label}` : ''}`);
      }
      return lines.join('\n');
    }

    if (detail.diagram.kind === 'erd') {
      const lines = ['erDiagram'];
      for (const c of detail.components) {
        const cid = keyMap.get(c.id) ?? this.safeMermaidId(c.id);
        lines.push(`    ${cid} {`);
        for (const a of c.attributes) {
          lines.push(`        ${a.dataType.replace(/\s+/g, '_')} ${a.name}`);
        }
        lines.push('    }');
      }
      for (const r of detail.relationships) {
        const src = keyMap.get(r.sourceComponentId);
        const tgt = keyMap.get(r.targetComponentId);
        if (!src || !tgt) continue;
        lines.push(`    ${src} ||--o{ ${tgt} : "${(r.label || r.relationshipType).replace(/"/g, "'")}"`);
      }
      return lines.join('\n');
    }

    const lines = ['flowchart LR'];
    for (const c of detail.components) {
      const cid = keyMap.get(c.id) ?? this.safeMermaidId(c.id);
      lines.push(`    ${cid}["${c.name.replace(/["\n]/g, ' ')}"]`);
    }
    for (const r of detail.relationships) {
      const src = keyMap.get(r.sourceComponentId);
      const tgt = keyMap.get(r.targetComponentId);
      if (!src || !tgt) continue;
      const lbl = r.label.replace(/[|\n]/g, ' ').trim();
      lines.push(`    ${src} -->${lbl ? `|${lbl}|` : ''} ${tgt}`);
    }
    return lines.join('\n');
  }

  private static extractFrontmatter(raw: string): {
    frontmatter: Record<string, string>;
    body: string;
    lineOffset: number;
  } {
    const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    if (!match) {
      return { frontmatter: {}, body: raw, lineOffset: 0 };
    }
    const fm: Record<string, string> = {};
    for (const line of (match[1] ?? '').split(/\r?\n/)) {
      const idx = line.indexOf(':');
      if (idx > 0) {
        const key = line.slice(0, idx).trim();
        const value = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
        fm[key] = value;
      }
    }
    return {
      frontmatter: fm,
      body: raw.slice(match[0].length),
      lineOffset: this.countLines(match[0]),
    };
  }

  private static looksLikeMermaid(text: string): boolean {
    return /^(flowchart|graph|classDiagram|erDiagram|sequenceDiagram|stateDiagram)/m.test(text);
  }

  private static parseMermaidBlock(
    block: string,
    name: string,
    startLine: number,
    frontmatter: Readonly<Record<string, string>>,
  ): ParsedDiagram {
    const lines = block.split(/\r?\n/);
    const first = lines.find((l) => l.trim().length > 0)?.trim() ?? '';
    const stage: DiagramStage =
      frontmatter.stage === 'TO-BE' || frontmatter.stage === 'BASELINE' || frontmatter.stage === 'DRAFT'
        ? frontmatter.stage
        : 'AS-IS';

    let kind: DiagramKind = 'execution';
    if (first.startsWith('classDiagram')) kind = 'uml';
    else if (first.startsWith('erDiagram')) kind = 'erd';
    else if (first.startsWith('sequenceDiagram')) kind = 'sequence';
    else if (first.startsWith('stateDiagram')) kind = 'state';
    else if (frontmatter.kind) {
      kind = frontmatter.kind as DiagramKind;
    }

    const compMap = new Map<string, ParsedComponent>();
    const relationships: ParsedRelationship[] = [];
    const warnings: ImportWarning[] = [];
    const unsupportedBlocks: string[] = [];

    const ensureComp = (rawKey: string, label?: string, compType = 'Component'): ParsedComponent => {
      const cleanKey = rawKey.trim().replace(/^["']|["']$/g, '');
      const existing = compMap.get(cleanKey);
      if (existing) {
        if (label && label.trim().length > 0 && existing.name === existing.stableKey) {
          const updated = { ...existing, name: label.trim() };
          compMap.set(cleanKey, updated);
          return updated;
        }
        return existing;
      }
      const created: ParsedComponent = {
        stableKey: cleanKey,
        name: label?.trim() || cleanKey,
        componentType: compType,
        layer: '',
        attributes: [],
        methods: [],
      };
      compMap.set(cleanKey, created);
      return created;
    };

    let inClassBlock: string | null = null;
    lines.forEach((rawLine, idx) => {
      const lineNum = startLine + idx;
      const line = rawLine.trim();
      if (line.length === 0 || line.startsWith('%%')) return;
      if (
        idx === lines.findIndex((l) => l.trim().length > 0) &&
        /^(flowchart|graph|classDiagram|erDiagram|sequenceDiagram|stateDiagram)/.test(line)
      ) {
        return;
      }

      if (kind === 'uml') {
        if (inClassBlock) {
          if (line === '}') {
            inClassBlock = null;
            return;
          }
          const comp = compMap.get(inClassBlock);
          if (comp) {
            const vis = line.startsWith('-') ? 'private' : line.startsWith('#') ? 'protected' : 'public';
            const clean = line.replace(/^[+\-#~]/, '').trim();
            if (clean.includes('(')) {
              const mName = clean.slice(0, clean.indexOf('(')).trim();
              const ret = clean.slice(clean.indexOf(')') + 1).replace(/^:/, '').trim() || 'void';
              compMap.set(inClassBlock, {
                ...comp,
                methods: [...comp.methods, { name: mName, returnType: ret, visibility: vis, isStatic: false, isAbstract: false }],
              });
            } else {
              const parts = clean.split(/\s+/);
              const attrName = parts.length > 1 ? parts[parts.length - 1]! : clean;
              const dataType = parts.length > 1 ? parts.slice(0, -1).join(' ') : 'unknown';
              compMap.set(inClassBlock, {
                ...comp,
                attributes: [...comp.attributes, { name: attrName, dataType, visibility: vis, isStatic: false, isReadonly: false }],
              });
            }
          }
          return;
        }
        const classOpen = line.match(/^class\s+([\w-]+)\s*\{$/);
        if (classOpen && classOpen[1]) {
          ensureComp(classOpen[1], classOpen[1], 'Class');
          inClassBlock = classOpen[1];
          return;
        }
        const classEdge = line.match(/^([\w-]+)\s+(<\|--|\.\.\|>|<\|\.\.|--\*|--o|-->|--)\s+([\w-]+)(?:\s*:\s*(.+))?$/);
        if (classEdge && classEdge[1] && classEdge[2] && classEdge[3]) {
          ensureComp(classEdge[1], classEdge[1], 'Class');
          ensureComp(classEdge[3], classEdge[3], 'Class');
          relationships.push({
            sourceKey: classEdge[1],
            targetKey: classEdge[3],
            relationshipType: this.umlRelType(classEdge[2]),
            label: classEdge[4]?.trim() ?? '',
          });
          return;
        }
      }

      if (kind === 'sequence') {
        const participant = line.match(/^(?:participant|actor)\s+([\w-]+)(?:\s+as\s+(.+))?$/);
        if (participant && participant[1]) {
          ensureComp(participant[1], participant[2] ?? participant[1], line.startsWith('actor') ? 'Actor' : 'Component');
          return;
        }
        const msg = line.match(/^([\w-]+)\s*(->>|-->>|->|-->)\s*([\w-]+)\s*:\s*(.+)$/);
        if (msg && msg[1] && msg[2] && msg[3] && msg[4]) {
          ensureComp(msg[1]);
          ensureComp(msg[3]);
          relationships.push({
            sourceKey: msg[1],
            targetKey: msg[3],
            relationshipType: msg[2].startsWith('--') ? 'Event Publication' : 'Invocation',
            label: msg[4].trim(),
          });
          return;
        }
      }

      if (kind === 'state') {
        const tr = line.match(/^(\[\*\]|[\w-]+)\s*-->\s*(\[\*\]|[\w-]+)(?:\s*:\s*(.+))?$/);
        if (tr && tr[1] && tr[2]) {
          ensureComp(tr[1], tr[1] === '[*]' ? 'Start/End' : tr[1], 'State');
          ensureComp(tr[2], tr[2] === '[*]' ? 'Start/End' : tr[2], 'State');
          relationships.push({
            sourceKey: tr[1],
            targetKey: tr[2],
            relationshipType: 'State Transition',
            label: tr[3]?.trim() ?? '',
          });
          return;
        }
      }

      if (kind === 'erd') {
        const erRel = line.match(/^([\w-]+)\s+[|o}{]+--[|o}{]+\s+([\w-]+)\s*:\s*"?([^"]*)"?$/);
        if (erRel && erRel[1] && erRel[2]) {
          ensureComp(erRel[1], erRel[1], 'Database Table');
          ensureComp(erRel[2], erRel[2], 'Database Table');
          relationships.push({
            sourceKey: erRel[1],
            targetKey: erRel[2],
            relationshipType: 'Foreign Key',
            label: erRel[3]?.trim() ?? '',
          });
          return;
        }
      }

      // Default flowchart / graph syntax
      const flowEdge = line.match(/^([\w-]+)(?:\["?([^\]"]+)"?\])?\s*(?:-->|-.->|==>)\s*(?:\|([^|]*)\|\s*)?([\w-]+)(?:\["?([^\]"]+)"?\])?$/);
      if (flowEdge && flowEdge[1] && flowEdge[4]) {
        ensureComp(flowEdge[1], flowEdge[2]);
        ensureComp(flowEdge[4], flowEdge[5]);
        relationships.push({
          sourceKey: flowEdge[1],
          targetKey: flowEdge[4],
          relationshipType: 'Dependency',
          label: flowEdge[3]?.trim() ?? '',
        });
        return;
      }

      const flowNode = line.match(/^([\w-]+)(?:\["?([^\]"]+)"?\])?$/);
      if (flowNode && flowNode[1]) {
        ensureComp(flowNode[1], flowNode[2]);
        return;
      }

      warnings.push({
        line: lineNum,
        message: 'Unsupported Mermaid statement preserved without semantic interpretation',
        rawText: line,
      });
      unsupportedBlocks.push(line);
    });

    return {
      name,
      kind,
      stage,
      notes: '',
      components: Array.from(compMap.values()),
      relationships,
      warnings,
      unsupportedBlocks,
      sourceMermaid: block,
    };
  }

  private static countLines(text: string): number {
    return text.split(/\r?\n/).length;
  }

  private static safeMermaidId(id: string): string {
    const clean = id.replace(/[^a-zA-Z0-9_]/g, '_');
    return /^[0-9]/.test(clean) ? `n_${clean}` : clean || 'node';
  }

  private static visSymbol(vis: string): string {
    if (vis === 'private') return '-';
    if (vis === 'protected') return '#';
    if (vis === 'package') return '~';
    return '+';
  }

  private static umlArrow(relType: string): string {
    switch (relType) {
      case 'Inheritance': return '--|>';
      case 'Implementation': return '..|>';
      case 'Composition': return '*--';
      case 'Aggregation': return 'o--';
      default: return '-->';
    }
  }

  private static umlRelType(arrow: string): string {
    switch (arrow) {
      case '<|--': return 'Inheritance';
      case '<|..':
      case '..|>': return 'Implementation';
      case '--*': return 'Composition';
      case '--o': return 'Aggregation';
      default: return 'Association';
    }
  }
}
