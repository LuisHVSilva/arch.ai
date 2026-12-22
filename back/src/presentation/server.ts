import express,{type Request,type Response,type NextFunction} from 'express';
import type {ProjectService} from '../application/projects';
/** HTTP adapter for project operations. */
export class Server {
    public constructor(private readonly service:ProjectService){}
    /** Starts a loopback-only REST server. */
    public start():void{
        const app=express();app.use(express.json({limit:'20mb'}));
        app.get('/api/health',(_req,res)=>res.json({status:'ok'}));
        app.get('/api/projects',async (_req,res,next)=>{try{res.json(await this.service.list());}catch(e){next(e);}});
        app.put('/api/projects/:id',async (req,res,next)=>{try{const body:unknown=req.body;if(typeof body!=='object'||body===null||!('id' in body)||body.id!==req.params.id){res.status(400).json({error:'ID mismatch'});return;}res.json(await this.service.save(body));}catch(e){next(e);}});
        app.delete('/api/projects/:id',async(req,res,next)=>{try{await this.service.remove(req.params.id);res.sendStatus(204);}catch(e){next(e);}});
        app.use((error:unknown,_req:Request,res:Response,_next:NextFunction)=>{res.status(400).json({error:error instanceof Error?error.message:'Unknown error'});});
        app.listen(3001,'127.0.0.1',()=>console.log('API http://127.0.0.1:3001'));
    }
}
