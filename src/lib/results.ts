import {cp,mkdtemp,readdir,stat,writeFile,readFile} from "node:fs/promises";
import {join,basename,extname} from "node:path";
import type {Artifact,Result} from "./result-types";
const root=join(process.cwd(),".data","results");
export async function describeResult(engine:string,id:string,label:string,exportFolder:string):Promise<Result>{
 const directory=join(root,engine,id);
 const artifacts:Artifact[]=[];
 async function visit(parts:string[],kind?:Artifact["kind"]){
  for(const entry of await readdir(join(directory,...parts),{withFileTypes:true})){
   if(entry.name.startsWith(".")||entry.isSymbolicLink())continue;
   const path=[...parts,entry.name];
   if(entry.isDirectory()&&["frames","grids","dropped"].includes(entry.name)&&parts.length===0){
    await visit(path,entry.name==="grids"?"grid":"frame");continue;
   }
   if(!entry.isFile())continue;
   const ext=extname(entry.name).toLowerCase();
   if(kind&&![".png",".jpg",".jpeg",".webp"].includes(ext))continue;
   const artifactKind=kind??(entry.name==="analysis.md"?"report":entry.name.startsWith("transcript")?"transcript":ext===".m4a"||ext===".wav"?"audio":"other");
   artifacts.push({name:path.join("/"),kind:artifactKind,url:"/api/results/"+engine+"/"+id+"/"+path.map(encodeURIComponent).join("/")});
  }
 }
 await visit([]);
 const result:Result={id,engine,label,directory,artifacts};
 if(exportFolder){
  if(!(await stat(exportFolder)).isDirectory())throw new Error("Output directory does not exist");
  const safe=basename(label).replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,60)||"media";
  result.exportDirectory=await mkdtemp(join(exportFolder,safe+"-"+engine+"-"));
  await cp(directory,result.exportDirectory,{recursive:true,force:false,errorOnExist:true});
 }
 await writeFile(join(directory,".app-result.json"),JSON.stringify(result));
 return result;
}
export async function priorReports(refs:{id:string;engine:string}[]):Promise<string>{
 const reports=[];
 for(const {id,engine} of refs.slice(-12)){
  if(!/^[a-f0-9]{24}$/.test(id)||!["crv-local","cvv-local"].includes(engine))throw new Error("Invalid report reference");
  const text=await readFile(join(root,engine,id,"analysis.md"),"utf8");
  reports.push(text);
 }
 return reports.join("\n\n---\n\n").slice(-100000);
}
