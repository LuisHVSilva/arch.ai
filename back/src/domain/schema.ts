import {z} from 'zod';
export const kinds = ['execution','uml','erd','sequence','state','clean','hexagonal','ddd','c4'] as const;
export const componentSchema = z.object({id:z.string().min(1),name:z.string().min(1),kind:z.string(),layer:z.string(),description:z.string(),members:z.array(z.string()),x:z.number(),y:z.number()});
export const edgeSchema = z.object({id:z.string(),source:z.string(),target:z.string(),label:z.string()});
export const diagramSchema = z.object({id:z.string(),name:z.string().min(1),folder:z.string(),kind:z.enum(kinds),stage:z.enum(['AS-IS','TO-BE']),nodes:z.array(componentSchema),edges:z.array(edgeSchema),notes:z.string()});
export const snapshotSchema = z.object({id:z.string(),message:z.string(),date:z.string(),diagram:diagramSchema});
export const projectSchema = z.object({id:z.string(),name:z.string().min(1),diagrams:z.array(diagramSchema),versions:z.array(snapshotSchema),documents:z.array(z.object({id:z.string(),title:z.string(),kind:z.enum(['ADR','Glossary','Note']),body:z.string()}))});
export type ProjectData = z.infer<typeof projectSchema>;
export type DiagramData = z.infer<typeof diagramSchema>;
/** Aggregate enforcing graph identity and referential integrity. */
export class Project {
    private constructor(private readonly data:ProjectData) {}
    /** Reconstitutes and validates an aggregate. */
    public static restore(input:unknown):Project {
        const data=projectSchema.parse(input);
        const ids=new Set<string>();
        for(const diagram of data.diagrams){
            if(ids.has(diagram.id)) throw new Error('Duplicate diagram ID');
            ids.add(diagram.id); Project.validateGraph(diagram);
        }
        for(const version of data.versions) Project.validateGraph(version.diagram);
        return new Project(data);
    }
    /** Validates graph references. */
    private static validateGraph(diagram:DiagramData):void {
        const ids=new Set(diagram.nodes.map(n=>n.id));
        if(ids.size!==diagram.nodes.length) throw new Error('Duplicate node ID');
        if(new Set(diagram.edges.map(e=>e.id)).size!==diagram.edges.length) throw new Error('Duplicate edge ID');
        for(const edge of diagram.edges) if(!ids.has(edge.source)||!ids.has(edge.target)) throw new Error('Invalid edge reference');
    }
    /** Returns a detached persistence representation. */
    public snapshot():ProjectData {return structuredClone(this.data);}
}
