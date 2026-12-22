import {Sequelize,Model,DataTypes,type InferAttributes,type InferCreationAttributes} from 'sequelize';
import {Project} from '../domain/schema';
import type {IProjectRepository} from '../application/projects';
/** ORM representation, intentionally separate from the aggregate. */
export class ProjectModel extends Model<InferAttributes<ProjectModel>,InferCreationAttributes<ProjectModel>> {declare id:string; declare payload:string;}
/** Maps stored JSON to a validated aggregate. */
export class ProjectMapper {
    /** Reconstitutes domain data. */
    public static toDomain(row:ProjectModel):Project{return Project.restore(JSON.parse(row.payload) as unknown);}
    /** Maps a domain aggregate to storage fields. */
    public static toRow(project:Project):{id:string;payload:string}{const data=project.snapshot();return {id:data.id,payload:JSON.stringify(data)};}
}
/** Sequelize adapter with transactional writes. */
export class ProjectRepository implements IProjectRepository {
    public constructor(private readonly db:Sequelize){}
    /** Reads all projects. */
    public async list():Promise<Project[]>{return (await ProjectModel.findAll()).map(ProjectMapper.toDomain);}
    /** Atomically upserts an aggregate. */
    public async save(project:Project):Promise<void>{await this.db.transaction(async transaction=>{await ProjectModel.upsert(ProjectMapper.toRow(project),{transaction});});}
    /** Deletes a project. */
    public async remove(id:string):Promise<void>{await ProjectModel.destroy({where:{id}});}
}
/** Initializes storage and applies numbered migrations. */
export class Database {
    /** Opens SQLite or a configured Sequelize connection. */
    public static async open():Promise<Sequelize>{
        const db=process.env.DATABASE_URL?new Sequelize(process.env.DATABASE_URL,{logging:false}):new Sequelize({dialect:'sqlite',storage:process.env.SQLITE_PATH??'studio.sqlite',logging:false});
        await db.authenticate();
        const qi=db.getQueryInterface();
        const tables=await qi.showAllTables();
        if(!tables.includes('projects')) await qi.createTable('projects',{id:{type:DataTypes.STRING,primaryKey:true},payload:{type:DataTypes.TEXT,allowNull:false}});
        ProjectModel.init({id:{type:DataTypes.STRING,primaryKey:true},payload:{type:DataTypes.TEXT,allowNull:false}},{sequelize:db,tableName:'projects',timestamps:false});
        return db;
    }
}
