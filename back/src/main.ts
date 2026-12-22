import {Database,ProjectRepository} from './infrastructure/persistence';
import {ProjectService} from './application/projects';
import {Server} from './presentation/server';
/** Composition root. */
class Bootstrap {public static async start():Promise<void>{const db=await Database.open();new Server(new ProjectService(new ProjectRepository(db))).start();}}
void Bootstrap.start().catch((error:unknown)=>{console.error(error);process.exitCode=1;});
