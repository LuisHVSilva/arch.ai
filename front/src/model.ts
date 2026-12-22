export type Kind='execution'|'uml'|'erd'|'sequence'|'state'|'clean'|'hexagonal'|'ddd'|'c4';
export interface Component {id:string;name:string;kind:string;layer:string;description:string;members:string[];x:number;y:number}
export interface Link {id:string;source:string;target:string;label:string}
export interface Diagram {id:string;name:string;folder:string;kind:Kind;stage:'AS-IS'|'TO-BE';nodes:Component[];edges:Link[];notes:string}
export interface Project {id:string;name:string;diagrams:Diagram[];versions:{id:string;message:string;date:string;diagram:Diagram}[];documents:{id:string;title:string;kind:'ADR'|'Glossary'|'Note';body:string}[]}
/** Creates independent model identities. */
export class Factory {
    public static id():string{return crypto.randomUUID();}
    public static diagram(name:string,kind:Kind='execution'):Diagram{return {id:this.id(),name,kind,folder:'',stage:'AS-IS',nodes:[],edges:[],notes:''};}
    public static node(name:string,x:number,y:number):Component{return {id:this.id(),name,kind:'Custom',layer:'',description:'',members:[],x,y};}
    public static project(name:string):Project{return {id:this.id(),name,diagrams:[this.diagram('Overview')],versions:[],documents:[]};}
}
/** HTTP persistence adapter. */
export class Api {
    public static async list():Promise<Project[]>{const r=await fetch('/api/projects');if(!r.ok)throw Error(await r.text());return await r.json() as Project[];}
    public static async save(p:Project):Promise<void>{const r=await fetch('/api/projects/'+p.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});if(!r.ok)throw Error(await r.text());}
    public static async remove(id:string):Promise<void>{const r=await fetch('/api/projects/'+id,{method:'DELETE'});if(!r.ok)throw Error(await r.text());}
}
