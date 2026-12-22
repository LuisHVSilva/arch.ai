import {Project, type ProjectData} from '../domain/schema';
/** Persistence boundary independent of ORM. */
export interface IProjectRepository {list():Promise<Project[]>; save(project:Project):Promise<void>; remove(id:string):Promise<void>;}
/** Coordinates project operations. */
export class ProjectService {
    public constructor(private readonly repository:IProjectRepository) {}
    /** Lists detached project representations. */
    public async list():Promise<ProjectData[]> {return (await this.repository.list()).map(p=>p.snapshot());}
    /** Validates and persists a project atomically. */
    public async save(input:unknown):Promise<ProjectData> {const project=Project.restore(input); await this.repository.save(project); return project.snapshot();}
    /** Deletes a project. */
    public async remove(id:string):Promise<void>{await this.repository.remove(id);}
}
