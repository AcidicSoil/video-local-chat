import {createHash,randomUUID} from "node:crypto";
import {mkdir,readFile,readdir,writeFile,symlink} from "node:fs/promises";
import {basename,join} from "node:path";
import {spawn} from "node:child_process";
import {homedir} from "node:os";
import {videoArgs, type Settings} from "./settings";
const root=join(process.cwd(),".data");
export const allowedMedia = /\.(mp4|mkv|mov|webm|m4v|avi|png|jpe?g|webp)$/i;
export const isImage=(name:string)=>/\.(png|jpe?g|webp)$/i.test(name);
const validId=(id:string)=>/^[a-f0-9-]{36}$/.test(id);
export async function storeMedia(file:File) {
  if(!allowedMedia.test(file.name) || file.size===0 || file.size>512*1024*1024) throw new Error("Unsupported or oversized media (512 MB maximum)");
  const id=randomUUID(), dir=join(root,"uploads",id);
  const name=basename(file.name).replace(/[\x00-\x1f]/g,"_");
  await mkdir(dir,{recursive:true});
  await writeFile(join(dir,name),new Uint8Array(await file.arrayBuffer()),{flag:"wx"});
  return id;
}
export async function loadMedia(id:string) {
  if(!validId(id)) throw new Error("Invalid upload ID");
  const dir=join(root,"uploads",id), names=await readdir(dir);
  if(names.length!==1 || !allowedMedia.test(names[0])) throw new Error("Upload not found");
  return {id,name:names[0],path:join(dir,names[0])};
}
function execute(command:string,args:string[],signal:AbortSignal,onProgress:(line:string)=>void):Promise<void> {
  return new Promise((resolve,reject)=>{
    if(signal.aborted) { reject(new Error("Canceled")); return; }
    const proc=spawn(command,args,{shell:false,stdio:["ignore","pipe","pipe"]});
    let tail="", timer:ReturnType<typeof setTimeout>|undefined;
    const cancel=()=>{proc.kill("SIGINT");timer=setTimeout(()=>proc.kill("SIGKILL"),5000);};
    signal.addEventListener("abort",cancel,{once:true});
    proc.stderr.setEncoding("utf8");
    proc.stderr.on("data",(chunk:string)=>{tail=(tail+chunk).slice(-4000);onProgress(chunk.trim());});
    proc.stdout.resume();
    proc.once("error",reject);
    proc.once("close",(code)=>{signal.removeEventListener("abort",cancel); if(timer)clearTimeout(timer); if(code===0&&!signal.aborted)resolve();else reject(new Error(signal.aborted?"Canceled":tail.trim()||"Media analysis failed"));});
  });
}
export async function analyze(ids:string[],prompt:string,settings:Settings,signal:AbortSignal,onProgress:(text:string)=>void,onReport:(text:string)=>void) {
  const files=await Promise.all(ids.map(loadMedia));
  if(!files.length)throw new Error("Attach a video or screenshot first.");
  const jobs=files.map(f=>({source:f.path,label:f.name,ids:[f.id],image:isImage(f.name)}));
  if(settings.grouped){
    if(files.some(f=>isImage(f.name)) || new Set(files.map(f=>f.name)).size!==files.length) throw new Error("Segment group requires distinct video filenames.");
    const matches=files.map(f=>/^(.+)_part_(\d+)\.[^.]+$/i.exec(f.name));
    if(matches.some(m=>!m)||new Set(matches.map(m=>m?.[1])).size!==1||matches.map(m=>Number(m?.[2])).sort((a,b)=>a-b).some((n,i)=>n!==i)) throw new Error("Group requires one consecutive *_part_000 sequence.");
    const key=createHash("sha256").update(JSON.stringify([...ids].sort())).digest("hex").slice(0,24);
    const dir=join(root,"segments",key); await mkdir(dir,{recursive:true});
    for(const f of files) await symlink(f.path,join(dir,f.name)).catch((err:NodeJS.ErrnoException)=>{if(err.code!=="EEXIST")throw err;});
    jobs.splice(0,jobs.length,{source:dir,label:"Segment sequence",ids:[...ids].sort(),image:false});
  }
  const engines=settings.engine==="both"?["crv-local","cvv-local"] as const:[settings.engine];
  for(const job of jobs){
    for(const engine of (job.image?["crv-local"] as const:engines)){
      const key=createHash("sha256").update(JSON.stringify([job.ids,prompt,{...settings,overwrite:false},engine])).digest("hex").slice(0,24);
      const out=join(root,"results",engine,key);await mkdir(join(root,"results",engine),{recursive:true});
      onProgress("Analyzing "+job.label+" with "+(job.image?"local vision":engine));
      if(job.image) await execute("python3",[join(process.cwd(),"scripts","analyze-image.py"),job.source,out,prompt,settings.model,settings.overwrite?"1":"0"],signal,onProgress);
      else await execute(join(homedir(),".local/bin",engine),videoArgs(job.source,out,prompt,settings,engine),signal,onProgress);
      const report=await readFile(join(out,"analysis.md"),"utf8");
      onReport("## "+job.label+" — "+(job.image?"Local vision":engine)+"\n\n"+report+"\n\n");
    }
  }
}
