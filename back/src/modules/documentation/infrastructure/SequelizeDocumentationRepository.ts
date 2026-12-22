import { Op, type WhereOptions } from 'sequelize';
import type { AdrStatus, DocumentationPageType } from '../../../shared/domain/types';
import {
  ArchitectureDecisionModel,
  DocumentationPageModel,
  GlossaryTermModel,
} from '../../../shared/infrastructure/database/models';
import type { IDocumentationRepository } from '../application/DocumentationUseCases';
import type {
  ArchitectureDecisionProps,
  DocumentationPageProps,
  GlossaryTermProps,
} from '../domain/entities';

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Sequelize persistence adapter for documentation pages, ADRs, and glossary terms.
 */
export class SequelizeDocumentationRepository implements IDocumentationRepository {
  /**
   * @inheritdoc
   */
  public async listPages(projectId: string, search?: string): Promise<DocumentationPageProps[]> {
    const where: WhereOptions<DocumentationPageModel> = { project_id: projectId };
    if (search && search.trim().length > 0) {
      where.title = { [Op.like]: `%${search.trim()}%` };
    }
    const rows = await DocumentationPageModel.findAll({ where, order: [['updated_at', 'DESC']] });
    return rows.map((r) => this.mapPage(r));
  }

  /**
   * @inheritdoc
   */
  public async findPageById(id: string): Promise<DocumentationPageProps | null> {
    const row = await DocumentationPageModel.findByPk(id);
    return row ? this.mapPage(row) : null;
  }

  /**
   * @inheritdoc
   */
  public async savePage(page: DocumentationPageProps): Promise<void> {
    await DocumentationPageModel.upsert({
      id: page.id,
      project_id: page.projectId,
      slug: page.slug,
      title: page.title,
      page_type: page.pageType,
      body_markdown: page.bodyMarkdown,
      tags_json: JSON.stringify(page.tags),
      related_component_ids_json: JSON.stringify(page.relatedComponentIds),
      related_diagram_ids_json: JSON.stringify(page.relatedDiagramIds),
      created_at: page.createdAt,
      updated_at: page.updatedAt,
    });
  }

  /**
   * @inheritdoc
   */
  public async removePage(id: string): Promise<void> {
    await DocumentationPageModel.destroy({ where: { id } });
  }

  /**
   * @inheritdoc
   */
  public async listAdrs(projectId: string): Promise<ArchitectureDecisionProps[]> {
    const rows = await ArchitectureDecisionModel.findAll({
      where: { project_id: projectId },
      order: [['adr_key', 'ASC']],
    });
    return rows.map((r) => this.mapAdr(r));
  }

  /**
   * @inheritdoc
   */
  public async findAdrById(id: string): Promise<ArchitectureDecisionProps | null> {
    const row = await ArchitectureDecisionModel.findByPk(id);
    return row ? this.mapAdr(row) : null;
  }

  /**
   * @inheritdoc
   */
  public async saveAdr(adr: ArchitectureDecisionProps): Promise<void> {
    await ArchitectureDecisionModel.upsert({
      id: adr.id,
      project_id: adr.projectId,
      adr_key: adr.adrKey,
      title: adr.title,
      status: adr.status,
      context_md: adr.contextMd,
      decision_md: adr.decisionMd,
      alternatives_md: adr.alternativesMd,
      consequences_md: adr.consequencesMd,
      decision_date: adr.decisionDate,
      related_component_ids_json: JSON.stringify(adr.relatedComponentIds),
      related_diagram_ids_json: JSON.stringify(adr.relatedDiagramIds),
      superseded_by_id: adr.supersededById,
      created_at: adr.createdAt,
      updated_at: adr.updatedAt,
    });
  }

  /**
   * @inheritdoc
   */
  public async removeAdr(id: string): Promise<void> {
    await ArchitectureDecisionModel.destroy({ where: { id } });
  }

  /**
   * @inheritdoc
   */
  public async listGlossary(projectId: string): Promise<GlossaryTermProps[]> {
    const rows = await GlossaryTermModel.findAll({
      where: { project_id: projectId },
      order: [['term', 'ASC']],
    });
    return rows.map((r) => this.mapGlossary(r));
  }

  /**
   * @inheritdoc
   */
  public async findGlossaryById(id: string): Promise<GlossaryTermProps | null> {
    const row = await GlossaryTermModel.findByPk(id);
    return row ? this.mapGlossary(row) : null;
  }

  /**
   * @inheritdoc
   */
  public async saveGlossary(term: GlossaryTermProps): Promise<void> {
    await GlossaryTermModel.upsert({
      id: term.id,
      project_id: term.projectId,
      term: term.term,
      definition: term.definition,
      bounded_context: term.boundedContext,
      synonyms_json: JSON.stringify(term.synonyms),
      examples_json: JSON.stringify(term.examples),
      related_component_ids_json: JSON.stringify(term.relatedComponentIds),
      related_document_ids_json: JSON.stringify(term.relatedDocumentIds),
      created_at: term.createdAt,
      updated_at: term.updatedAt,
    });
  }

  /**
   * @inheritdoc
   */
  public async removeGlossary(id: string): Promise<void> {
    await GlossaryTermModel.destroy({ where: { id } });
  }

  private mapPage(r: DocumentationPageModel): DocumentationPageProps {
    return {
      id: r.id,
      projectId: r.project_id,
      slug: r.slug,
      title: r.title,
      pageType: r.page_type as DocumentationPageType,
      bodyMarkdown: r.body_markdown,
      tags: parseJson<string[]>(r.tags_json, []),
      relatedComponentIds: parseJson<string[]>(r.related_component_ids_json, []),
      relatedDiagramIds: parseJson<string[]>(r.related_diagram_ids_json, []),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  private mapAdr(r: ArchitectureDecisionModel): ArchitectureDecisionProps {
    return {
      id: r.id,
      projectId: r.project_id,
      adrKey: r.adr_key,
      title: r.title,
      status: r.status as AdrStatus,
      contextMd: r.context_md,
      decisionMd: r.decision_md,
      alternativesMd: r.alternatives_md,
      consequencesMd: r.consequences_md,
      decisionDate: r.decision_date,
      relatedComponentIds: parseJson<string[]>(r.related_component_ids_json, []),
      relatedDiagramIds: parseJson<string[]>(r.related_diagram_ids_json, []),
      supersededById: r.superseded_by_id,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  private mapGlossary(r: GlossaryTermModel): GlossaryTermProps {
    return {
      id: r.id,
      projectId: r.project_id,
      term: r.term,
      definition: r.definition,
      boundedContext: r.bounded_context,
      synonyms: parseJson<string[]>(r.synonyms_json, []),
      examples: parseJson<string[]>(r.examples_json, []),
      relatedComponentIds: parseJson<string[]>(r.related_component_ids_json, []),
      relatedDocumentIds: parseJson<string[]>(r.related_document_ids_json, []),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }
}
