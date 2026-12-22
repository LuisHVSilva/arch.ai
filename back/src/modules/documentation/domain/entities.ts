import type { AdrStatus, DocumentationPageType } from '../../../shared/domain/types';

/**
 * Documentation page linked to components and diagrams.
 */
export interface DocumentationPageProps {
  readonly id: string;
  readonly projectId: string;
  readonly slug: string;
  readonly title: string;
  readonly pageType: DocumentationPageType;
  readonly bodyMarkdown: string;
  readonly tags: readonly string[];
  readonly relatedComponentIds: readonly string[];
  readonly relatedDiagramIds: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Architecture Decision Record (ADR) entity props.
 */
export interface ArchitectureDecisionProps {
  readonly id: string;
  readonly projectId: string;
  readonly adrKey: string;
  readonly title: string;
  readonly status: AdrStatus;
  readonly contextMd: string;
  readonly decisionMd: string;
  readonly alternativesMd: string;
  readonly consequencesMd: string;
  readonly decisionDate: string;
  readonly relatedComponentIds: readonly string[];
  readonly relatedDiagramIds: readonly string[];
  readonly supersededById: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Ubiquitous Language glossary term props.
 */
export interface GlossaryTermProps {
  readonly id: string;
  readonly projectId: string;
  readonly term: string;
  readonly definition: string;
  readonly boundedContext: string;
  readonly synonyms: readonly string[];
  readonly examples: readonly string[];
  readonly relatedComponentIds: readonly string[];
  readonly relatedDocumentIds: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}
