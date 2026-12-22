import 'reflect-metadata';
import { container } from 'tsyringe';
import type { Sequelize } from 'sequelize';
import { DocumentationUseCases } from '../modules/documentation/application/DocumentationUseCases';
import { SequelizeDocumentationRepository } from '../modules/documentation/infrastructure/SequelizeDocumentationRepository';
import { GovernanceUseCases } from '../modules/governance/application/GovernanceUseCases';
import { SequelizeGovernanceRepository } from '../modules/governance/infrastructure/SequelizeGovernanceRepository';
import { InteroperabilityUseCases } from '../modules/interoperability/application/InteroperabilityUseCases';
import { ModelingUseCases } from '../modules/modeling/application/ModelingUseCases';
import { SequelizeModelingRepository } from '../modules/modeling/infrastructure/SequelizeModelingRepository';
import { VersioningUseCases } from '../modules/versioning/application/VersioningUseCases';
import { SequelizeVersioningRepository } from '../modules/versioning/infrastructure/SequelizeVersioningRepository';
import { WorkspaceUseCases } from '../modules/workspace/application/WorkspaceUseCases';
import {
  SequelizeProjectRepository,
  SequelizeWorkspaceRepository,
} from '../modules/workspace/infrastructure/SequelizeWorkspaceRepository';
import type { IClock, IIdGenerator, ILogger, IUnitOfWork } from '../shared/application/ports';
import { DiTokens } from '../shared/application/tokens';
import { SequelizeUnitOfWork } from '../shared/infrastructure/database/SequelizeUnitOfWork';
import { SystemClock, UuidGenerator } from '../shared/infrastructure/runtime';

/**
 * Resolved application services bag passed to the HTTP adapter.
 */
export interface AppServices {
  readonly workspace: WorkspaceUseCases;
  readonly modeling: ModelingUseCases;
  readonly versioning: VersioningUseCases;
  readonly documentation: DocumentationUseCases;
  readonly governance: GovernanceUseCases;
  readonly interoperability: InteroperabilityUseCases;
  readonly logger: ILogger;
}

/**
 * Configures Tsyringe DI registrations and resolves bounded-context application services.
 */
export class DependencyContainer {
  /**
   * Registers infrastructure adapters and constructs use-case services for the given database connection.
   */
  public static build(sequelize: Sequelize, logger: ILogger): AppServices {
    const child = container.createChildContainer();

    const clock: IClock = new SystemClock();
    const ids: IIdGenerator = new UuidGenerator();
    const unitOfWork: IUnitOfWork = new SequelizeUnitOfWork(sequelize);

    const workspaceRepo = new SequelizeWorkspaceRepository();
    const projectRepo = new SequelizeProjectRepository();
    const modelingRepo = new SequelizeModelingRepository();
    const versioningRepo = new SequelizeVersioningRepository();
    const docRepo = new SequelizeDocumentationRepository();
    const govRepo = new SequelizeGovernanceRepository();

    child.registerInstance(DiTokens.DATABASE, sequelize);
    child.registerInstance(DiTokens.UNIT_OF_WORK, unitOfWork);
    child.registerInstance(DiTokens.CLOCK, clock);
    child.registerInstance(DiTokens.ID_GENERATOR, ids);
    child.registerInstance(DiTokens.LOGGER, logger);
    child.registerInstance(DiTokens.WORKSPACE_REPOSITORY, workspaceRepo);
    child.registerInstance(DiTokens.PROJECT_REPOSITORY, projectRepo);
    child.registerInstance(DiTokens.MODELING_REPOSITORY, modelingRepo);
    child.registerInstance(DiTokens.VERSIONING_REPOSITORY, versioningRepo);
    child.registerInstance(DiTokens.DOCUMENTATION_REPOSITORY, docRepo);
    child.registerInstance(DiTokens.GOVERNANCE_REPOSITORY, govRepo);

    const workspace = new WorkspaceUseCases(workspaceRepo, projectRepo, unitOfWork, clock, ids);
    const modeling = new ModelingUseCases(modelingRepo, unitOfWork, clock, ids);
    const versioning = new VersioningUseCases(versioningRepo, modeling, clock, ids);
    const documentation = new DocumentationUseCases(docRepo, clock, ids);
    const governance = new GovernanceUseCases(govRepo, modeling, clock, ids);
    const interoperability = new InteroperabilityUseCases(
      workspace,
      modeling,
      versioning,
      documentation,
      governance,
      unitOfWork,
      clock,
      ids,
    );

    return {
      workspace,
      modeling,
      versioning,
      documentation,
      governance,
      interoperability,
      logger,
    };
  }
}
