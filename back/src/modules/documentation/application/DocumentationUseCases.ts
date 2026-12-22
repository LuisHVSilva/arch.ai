import type { IClock, IIdGenerator } from '../../../shared/application/ports';
import { NotFoundError, ValidationError } from '../../../shared/domain/errors';
import {
  IdentifierGuard,
  type AdrStatus,
  type DocumentationPageType,
  type ExactPartial,
} from '../../../shared/domain/types';
import type {
  ArchitectureDecisionProps,
  DocumentationPageProps,
  GlossaryTermProps,
} from '../domain/entities';

/**
 * Persistence boundary for documentation pages, ADRs, and Ubiquitous Language glossary terms.
 */
export interface IDocumentationRepository {
  listPages(projectId: string, search?: string): Promise<DocumentationPageProps[]>;
  findPageById(id: string): Promise<DocumentationPageProps | null>;
  savePage(page: DocumentationPageProps): Promise<void>;
  removePage(id: string): Promise<void>;

  listAdrs(projectId: string): Promise<ArchitectureDecisionProps[]>;
  findAdrById(id: string): Promise<ArchitectureDecisionProps | null>;
  saveAdr(adr: ArchitectureDecisionProps): Promise<void>;
  removeAdr(id: string): Promise<void>;

  listGlossary(projectId: string): Promise<GlossaryTermProps[]>;
  findGlossaryById(id: string): Promise<GlossaryTermProps | null>;
  saveGlossary(term: GlossaryTermProps): Promise<void>;
  removeGlossary(id: string): Promise<void>;
}

/**
 * Application service for architectural documentation, ADRs, and Ubiquitous Language.
 */
export class DocumentationUseCases {
  public constructor(
    private readonly repo: IDocumentationRepository,
    private readonly clock: IClock,
    private readonly ids: IIdGenerator,
  ) {}

  /**
   * Lists documentation pages for a project.
   */
  public async listPages(projectId: string, search?: string): Promise<DocumentationPageProps[]> {
    return this.repo.listPages(projectId, search);
  }

  /**
   * Creates a documentation page.
   */
  public async createPage(
    projectId: string,
    input: {
      readonly title: string;
      readonly pageType?: DocumentationPageType | undefined;
      readonly bodyMarkdown?: string | undefined;
      readonly tags?: readonly string[] | undefined;
      readonly relatedComponentIds?: readonly string[] | undefined;
      readonly relatedDiagramIds?: readonly string[] | undefined;
    },
  ): Promise<DocumentationPageProps> {
    const title = input.title.trim();
    if (title.length === 0) {
      throw new ValidationError('Page title is required');
    }
    const id = this.ids.nextId();
    const now = this.clock.nowIso();
    const page: DocumentationPageProps = {
      id,
      projectId,
      slug: `${IdentifierGuard.toSafeSlug(title)}-${id.slice(0, 6)}`,
      title,
      pageType: input.pageType ?? 'Page',
      bodyMarkdown: input.bodyMarkdown ?? '',
      tags: input.tags ?? [],
      relatedComponentIds: input.relatedComponentIds ?? [],
      relatedDiagramIds: input.relatedDiagramIds ?? [],
      createdAt: now,
      updatedAt: now,
    };
    await this.repo.savePage(page);
    return page;
  }

  /**
   * Updates an existing documentation page.
   */
  public async updatePage(
    id: string,
    patch: ExactPartial<Omit<DocumentationPageProps, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>>,
  ): Promise<DocumentationPageProps> {
    const existing = await this.repo.findPageById(id);
    if (!existing) {
      throw new NotFoundError('DocumentationPage', id);
    }
    const updated: DocumentationPageProps = {
      ...existing,
      title: patch.title?.trim() || existing.title,
      slug: patch.slug ?? existing.slug,
      pageType: patch.pageType ?? existing.pageType,
      bodyMarkdown: patch.bodyMarkdown ?? existing.bodyMarkdown,
      tags: patch.tags ?? existing.tags,
      relatedComponentIds: patch.relatedComponentIds ?? existing.relatedComponentIds,
      relatedDiagramIds: patch.relatedDiagramIds ?? existing.relatedDiagramIds,
      updatedAt: this.clock.nowIso(),
    };
    await this.repo.savePage(updated);
    return updated;
  }

  /**
   * Deletes a documentation page.
   */
  public async deletePage(id: string): Promise<void> {
    await this.repo.removePage(id);
  }

  /**
   * Lists ADRs in a project.
   */
  public async listAdrs(projectId: string): Promise<ArchitectureDecisionProps[]> {
    return this.repo.listAdrs(projectId);
  }

  /**
   * Creates an Architecture Decision Record.
   */
  public async createAdr(
    projectId: string,
    input: {
      readonly adrKey?: string | undefined;
      readonly title: string;
      readonly status?: AdrStatus | undefined;
      readonly contextMd?: string | undefined;
      readonly decisionMd?: string | undefined;
      readonly alternativesMd?: string | undefined;
      readonly consequencesMd?: string | undefined;
      readonly decisionDate?: string | undefined;
      readonly relatedComponentIds?: readonly string[] | undefined;
      readonly relatedDiagramIds?: readonly string[] | undefined;
      readonly supersededById?: string | null | undefined;
    },
  ): Promise<ArchitectureDecisionProps> {
    const title = input.title.trim();
    if (title.length === 0) {
      throw new ValidationError('ADR title is required');
    }
    const existing = await this.repo.listAdrs(projectId);
    const key =
      input.adrKey?.trim() || `ADR-${String(existing.length + 1).padStart(3, '0')}`;
    const now = this.clock.nowIso();
    const adr: ArchitectureDecisionProps = {
      id: this.ids.nextId(),
      projectId,
      adrKey: key,
      title,
      status: input.status ?? 'Proposed',
      contextMd: input.contextMd ?? '',
      decisionMd: input.decisionMd ?? '',
      alternativesMd: input.alternativesMd ?? '',
      consequencesMd: input.consequencesMd ?? '',
      decisionDate: input.decisionDate ?? now.slice(0, 10),
      relatedComponentIds: input.relatedComponentIds ?? [],
      relatedDiagramIds: input.relatedDiagramIds ?? [],
      supersededById: input.supersededById ?? null,
      createdAt: now,
      updatedAt: now,
    };
    await this.repo.saveAdr(adr);
    return adr;
  }

  /**
   * Updates an ADR.
   */
  public async updateAdr(
    id: string,
    patch: ExactPartial<Omit<ArchitectureDecisionProps, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>>,
  ): Promise<ArchitectureDecisionProps> {
    const existing = await this.repo.findAdrById(id);
    if (!existing) {
      throw new NotFoundError('ArchitectureDecision', id);
    }
    const updated: ArchitectureDecisionProps = {
      id: existing.id,
      projectId: existing.projectId,
      adrKey: patch.adrKey ?? existing.adrKey,
      title: patch.title ?? existing.title,
      status: patch.status ?? existing.status,
      contextMd: patch.contextMd ?? existing.contextMd,
      decisionMd: patch.decisionMd ?? existing.decisionMd,
      alternativesMd: patch.alternativesMd ?? existing.alternativesMd,
      consequencesMd: patch.consequencesMd ?? existing.consequencesMd,
      decisionDate: patch.decisionDate ?? existing.decisionDate,
      relatedComponentIds: patch.relatedComponentIds ?? existing.relatedComponentIds,
      relatedDiagramIds: patch.relatedDiagramIds ?? existing.relatedDiagramIds,
      supersededById: patch.supersededById !== undefined ? patch.supersededById : existing.supersededById,
      createdAt: existing.createdAt,
      updatedAt: this.clock.nowIso(),
    };
    await this.repo.saveAdr(updated);
    return updated;
  }

  /**
   * Deletes an ADR.
   */
  public async deleteAdr(id: string): Promise<void> {
    await this.repo.removeAdr(id);
  }

  /**
   * Lists Ubiquitous Language glossary terms.
   */
  public async listGlossary(projectId: string): Promise<GlossaryTermProps[]> {
    return this.repo.listGlossary(projectId);
  }

  /**
   * Creates a glossary term.
   */
  public async createGlossaryTerm(
    projectId: string,
    input: {
      readonly term: string;
      readonly definition?: string | undefined;
      readonly boundedContext?: string | undefined;
      readonly synonyms?: readonly string[] | undefined;
      readonly examples?: readonly string[] | undefined;
      readonly relatedComponentIds?: readonly string[] | undefined;
      readonly relatedDocumentIds?: readonly string[] | undefined;
    },
  ): Promise<GlossaryTermProps> {
    const term = input.term.trim();
    if (term.length === 0) {
      throw new ValidationError('Glossary term is required');
    }
    const now = this.clock.nowIso();
    const entity: GlossaryTermProps = {
      id: this.ids.nextId(),
      projectId,
      term,
      definition: input.definition ?? '',
      boundedContext: input.boundedContext ?? '',
      synonyms: input.synonyms ?? [],
      examples: input.examples ?? [],
      relatedComponentIds: input.relatedComponentIds ?? [],
      relatedDocumentIds: input.relatedDocumentIds ?? [],
      createdAt: now,
      updatedAt: now,
    };
    await this.repo.saveGlossary(entity);
    return entity;
  }

  /**
   * Updates a glossary term.
   */
  public async updateGlossaryTerm(
    id: string,
    patch: ExactPartial<Omit<GlossaryTermProps, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>>,
  ): Promise<GlossaryTermProps> {
    const existing = await this.repo.findGlossaryById(id);
    if (!existing) {
      throw new NotFoundError('GlossaryTerm', id);
    }
    const updated: GlossaryTermProps = {
      id: existing.id,
      projectId: existing.projectId,
      term: patch.term ?? existing.term,
      definition: patch.definition ?? existing.definition,
      boundedContext: patch.boundedContext ?? existing.boundedContext,
      synonyms: patch.synonyms ?? existing.synonyms,
      examples: patch.examples ?? existing.examples,
      relatedComponentIds: patch.relatedComponentIds ?? existing.relatedComponentIds,
      relatedDocumentIds: patch.relatedDocumentIds ?? existing.relatedDocumentIds,
      createdAt: existing.createdAt,
      updatedAt: this.clock.nowIso(),
    };
    await this.repo.saveGlossary(updated);
    return updated;
  }

  /**
   * Deletes a glossary term.
   */
  public async deleteGlossaryTerm(id: string): Promise<void> {
    await this.repo.removeGlossary(id);
  }
}
