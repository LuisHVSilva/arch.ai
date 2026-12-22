import { ValidationError } from '../../../shared/domain/errors';
import {
  IdentifierGuard,
  type ComponentType,
  type DiagramKind,
  type DiagramStage,
  type RelationshipType,
  type VisibilityModifier,
} from '../../../shared/domain/types';

/**
 * Structured method parameter value object.
 */
export interface MethodParameter {
  readonly name: string;
  readonly type: string;
  readonly optional?: boolean | undefined;
}

/**
 * Structured attribute belonging to a semantic component.
 */
export interface ComponentAttributeProps {
  readonly id: string;
  readonly componentId: string;
  readonly name: string;
  readonly dataType: string;
  readonly visibility: VisibilityModifier;
  readonly isStatic: boolean;
  readonly isReadonly: boolean;
  readonly defaultValue: string | null;
  readonly description: string;
  readonly sortOrder: number;
}

/**
 * Structured method belonging to a semantic component.
 */
export interface ComponentMethodProps {
  readonly id: string;
  readonly componentId: string;
  readonly name: string;
  readonly parameters: readonly MethodParameter[];
  readonly returnType: string;
  readonly visibility: VisibilityModifier;
  readonly isStatic: boolean;
  readonly isAbstract: boolean;
  readonly description: string;
  readonly sortOrder: number;
}

/**
 * Semantic architecture component shared across diagrams.
 */
export interface ArchitectureComponentProps {
  readonly id: string;
  readonly projectId: string;
  readonly stableKey: string;
  readonly name: string;
  readonly componentType: ComponentType | string;
  readonly layer: string;
  readonly moduleName: string;
  readonly stereotype: string;
  readonly description: string;
  readonly sourcePath: string;
  readonly sourceSymbol: string;
  readonly tags: readonly string[];
  readonly properties: Readonly<Record<string, unknown>>;
  readonly attributes: readonly ComponentAttributeProps[];
  readonly methods: readonly ComponentMethodProps[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Domain entity representing a reusable semantic architecture component.
 */
export class ArchitectureComponent {
  private constructor(private readonly props: ArchitectureComponentProps) {}

  /**
   * Validates and instantiates an ArchitectureComponent.
   */
  public static create(props: ArchitectureComponentProps): ArchitectureComponent {
    const id = IdentifierGuard.assertNonEmpty(props.id, 'Component ID');
    const projectId = IdentifierGuard.assertNonEmpty(props.projectId, 'Project ID');
    const name = props.name.trim();
    if (name.length === 0) {
      throw new ValidationError('Component name is required');
    }
    const stableKey =
      props.stableKey.trim().length > 0
        ? IdentifierGuard.toSafeSlug(props.stableKey)
        : IdentifierGuard.toSafeSlug(name);

    return new ArchitectureComponent({
      ...props,
      id,
      projectId,
      stableKey,
      name,
      layer: props.layer.trim(),
      moduleName: props.moduleName.trim(),
      stereotype: props.stereotype.trim(),
      description: props.description,
      sourcePath: props.sourcePath.trim(),
      sourceSymbol: props.sourceSymbol.trim(),
      tags: Array.from(new Set(props.tags.map((t) => t.trim()).filter((t) => t.length > 0))),
      attributes: [...props.attributes],
      methods: [...props.methods],
    });
  }

  /**
   * Returns a detached immutable snapshot.
   */
  public toProps(): ArchitectureComponentProps {
    return {
      ...this.props,
      tags: [...this.props.tags],
      properties: { ...this.props.properties },
      attributes: this.props.attributes.map((a) => ({ ...a })),
      methods: this.props.methods.map((m) => ({
        ...m,
        parameters: m.parameters.map((p) => ({ ...p })),
      })),
    };
  }
}

/**
 * Semantic relationship connecting two architecture components.
 */
export interface ComponentRelationshipProps {
  readonly id: string;
  readonly projectId: string;
  readonly sourceComponentId: string;
  readonly targetComponentId: string;
  readonly relationshipType: RelationshipType | string;
  readonly label: string;
  readonly description: string;
  readonly multiplicitySource: string;
  readonly multiplicityTarget: string;
  readonly properties: Readonly<Record<string, unknown>>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Visual node placement of a semantic component within a diagram.
 */
export interface DiagramNodeProps {
  readonly id: string;
  readonly diagramId: string;
  readonly componentId: string;
  readonly parentNodeId: string | null;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly zIndex: number;
  readonly style: Readonly<Record<string, unknown>>;
  readonly isCollapsed: boolean;
}

/**
 * Visual edge rendering of a semantic relationship within a diagram.
 */
export interface DiagramEdgeProps {
  readonly id: string;
  readonly diagramId: string;
  readonly relationshipId: string;
  readonly sourceNodeId: string;
  readonly targetNodeId: string;
  readonly labelOverride: string | null;
  readonly edgeOrder: number;
  readonly style: Readonly<Record<string, unknown>>;
  readonly waypoints: readonly { readonly x: number; readonly y: number }[];
}

/**
 * Diagram aggregate metadata independent of its visual rendering library.
 */
export interface DiagramProps {
  readonly id: string;
  readonly projectId: string;
  readonly folderId: string | null;
  readonly name: string;
  readonly kind: DiagramKind;
  readonly stage: DiagramStage;
  readonly notes: string;
  readonly metadata: Readonly<Record<string, unknown>>;
  readonly revision: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/**
 * Full diagram view joining visual nodes/edges with resolved semantic components and relationships.
 */
export interface DiagramDetailDto {
  readonly diagram: DiagramProps;
  readonly nodes: readonly DiagramNodeProps[];
  readonly edges: readonly DiagramEdgeProps[];
  readonly components: readonly ArchitectureComponentProps[];
  readonly relationships: readonly ComponentRelationshipProps[];
}

/**
 * Diagram entity enforcing valid graph references and naming invariants.
 */
export class Diagram {
  private constructor(private readonly props: DiagramProps) {}

  /**
   * Creates or reconstitutes a validated Diagram entity.
   */
  public static create(props: DiagramProps): Diagram {
    const id = IdentifierGuard.assertNonEmpty(props.id, 'Diagram ID');
    const projectId = IdentifierGuard.assertNonEmpty(props.projectId, 'Project ID');
    const name = props.name.trim();
    if (name.length === 0) {
      throw new ValidationError('Diagram name is required');
    }
    return new Diagram({
      ...props,
      id,
      projectId,
      name,
    });
  }

  /**
   * Validates that every visual edge connects existing nodes in the diagram.
   */
  public static validateVisualGraph(
    nodes: readonly DiagramNodeProps[],
    edges: readonly DiagramEdgeProps[],
  ): void {
    const nodeIds = new Set<string>();
    for (const node of nodes) {
      if (nodeIds.has(node.id)) {
        throw new ValidationError(`Duplicate diagram node ID: ${node.id}`);
      }
      nodeIds.add(node.id);
    }
    const edgeIds = new Set<string>();
    for (const edge of edges) {
      if (edgeIds.has(edge.id)) {
        throw new ValidationError(`Duplicate diagram edge ID: ${edge.id}`);
      }
      edgeIds.add(edge.id);
      if (!nodeIds.has(edge.sourceNodeId) || !nodeIds.has(edge.targetNodeId)) {
        throw new ValidationError(
          `Diagram edge ${edge.id} references missing node (${edge.sourceNodeId} -> ${edge.targetNodeId})`,
        );
      }
    }
  }

  /**
   * Returns a detached immutable snapshot.
   */
  public toProps(): DiagramProps {
    return { ...this.props, metadata: { ...this.props.metadata } };
  }
}

/**
 * Database column definition independent of domain entities.
 */
export interface DatabaseColumnProps {
  readonly id: string;
  readonly tableId: string;
  readonly columnName: string;
  readonly dataType: string;
  readonly isPrimaryKey: boolean;
  readonly isNullable: boolean;
  readonly isUnique: boolean;
  readonly defaultValue: string | null;
  readonly referencesTable: string | null;
  readonly referencesColumn: string | null;
  readonly description: string;
  readonly sortOrder: number;
}

/**
 * Database constraint or index definition.
 */
export interface DatabaseConstraintProps {
  readonly id: string;
  readonly tableId: string;
  readonly constraintName: string;
  readonly constraintType: 'PRIMARY_KEY' | 'FOREIGN_KEY' | 'UNIQUE' | 'INDEX' | 'CHECK';
  readonly columns: readonly string[];
  readonly referencesTable: string | null;
  readonly referencesColumns: readonly string[];
  readonly expression: string | null;
}

/**
 * Database table model used in ERD diagrams and SQL DDL export.
 */
export interface DatabaseTableProps {
  readonly id: string;
  readonly projectId: string;
  readonly componentId: string | null;
  readonly schemaName: string;
  readonly tableName: string;
  readonly description: string;
  readonly columns: readonly DatabaseColumnProps[];
  readonly constraints: readonly DatabaseConstraintProps[];
  readonly createdAt: string;
  readonly updatedAt: string;
}
