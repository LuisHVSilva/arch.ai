/**
 * Centralized dependency injection tokens for Tsyringe container resolution.
 */
export class DiTokens {
  public static readonly DATABASE = Symbol('Database');
  public static readonly UNIT_OF_WORK = Symbol('UnitOfWork');
  public static readonly CLOCK = Symbol('Clock');
  public static readonly ID_GENERATOR = Symbol('IdGenerator');
  public static readonly LOGGER = Symbol('Logger');
  public static readonly WORKSPACE_REPOSITORY = Symbol('WorkspaceRepository');
  public static readonly PROJECT_REPOSITORY = Symbol('ProjectRepository');
  public static readonly MODELING_REPOSITORY = Symbol('ModelingRepository');
  public static readonly VERSIONING_REPOSITORY = Symbol('VersioningRepository');
  public static readonly DOCUMENTATION_REPOSITORY = Symbol('DocumentationRepository');
  public static readonly GOVERNANCE_REPOSITORY = Symbol('GovernanceRepository');
}
