import {copyFile,lstat,mkdir,readFile,readdir,realpath,stat} from "node:fs/promises";
import {basename,dirname,join} from "node:path";
import type {Settings} from "./settings.ts";
import {parseLocalPath} from "./media-sources.ts";
const video=/\.(mp4|mkv|mov|webm|m4v|avi)$/i;
const image=/\.(jpg|jpeg|png|webp)$/i;
export type LocalSource={source:string;label:string;ids:string[];kind:"video"|"segments"|"prepared";files:string[]};
async function regularFile(path:string){
 const info=await lstat(path);
 if(!info.isFile())throw new Error("Expected a regular file: "+path);
 return info;
}
async function optionalFile(path:string):Promise<boolean>{
 try{await regularFile(path);return true;}catch(error){if((error as NodeJS.ErrnoException).code==="ENOENT")return false;throw error;}
}
async function preparedFiles(directory:string):Promise<string[]>{
 if(!(await lstat(join(directory,"frames"))).isDirectory())throw new Error("CRV frames must be a real directory");
 const data=JSON.parse(await readFile(join(directory,"frames.json"),"utf8"));
 if(!Array.isArray(data.frames)||!data.frames.length)throw new Error("CRV extraction contains no frames");
 const frames=new Set<string>();
 for(const row of data.frames){
  if(typeof row?.file!=="string"||typeof row.timestamp!=="string"||!Number.isFinite(Number(row.timestamp_sec))||Number(row.timestamp_sec)<0||!image.test(basename(row.file)))throw new Error("Invalid CRV frame metadata");
  frames.add(join("frames",basename(row.file)));
 }
 const files=["frames.json","MANIFEST.txt",...frames];
 for(const name of ["transcript.json","transcript.txt","audio.m4a","audio.wav"]){if(await optionalFile(join(/*turbopackIgnore: true*/ directory,name)))files.push(name);}
 return files;
}
export async function inspectLocalSource(input:string):Promise<LocalSource>{
 const source=await realpath(parseLocalPath(input)),info=await stat(source);
 const label=basename(source);
 if(info.isFile()&&video.test(label))return {source,label,kind:"video",files:[],ids:["local",source,String(info.size),String(info.mtimeMs)]};
 if(!info.isDirectory())throw new Error("Select a video file, numbered segment directory or CRV extraction directory");
 const prepared=await optionalFile(join(source,"frames.json"));
 const files=prepared?await preparedFiles(source):(await readdir(source,{withFileTypes:true})).filter(entry=>entry.isFile()&&video.test(entry.name)).map(entry=>entry.name).sort();
 if(!files.length)throw new Error("No video files found in local directory");
 if(!prepared&&files.length>1){
  const parts=files.map(name=>/^(.+)_part_(\d+)\.[^.]+$/i.exec(name));
  if(parts.some(part=>!part)||new Set(parts.map(part=>part?.[1])).size!==1||parts.map(part=>Number(part?.[2])).sort((a,b)=>a-b).some((n,i)=>n!==i))throw new Error("Directory requires one consecutive *_part_000 video sequence");
 }
 const ids=["local",source];
 for(const name of files){const file=await regularFile(join(source,name));ids.push(name,String(file.size),String(file.mtimeMs));}
 return {source,label,ids,files,kind:prepared?"prepared":"segments"};
}
export async function stagePreparedSource(source:LocalSource,target:string){
 if(source.kind!=="prepared")throw new Error("Expected a prepared CRV extraction");
 await mkdir(target,{recursive:true});
 for(const name of source.files){
  const from=join(source.source,name),to=join(target,name);
  await regularFile(from);await mkdir(dirname(to),{recursive:true});await copyFile(from,to);
 }
}

export function validateLocalSources(sources:LocalSource[],settings:Settings){
 if(sources.some(source=>source.kind==="prepared")&&settings.engine!=="crv-local")throw new Error("Prepared extraction directories require CRV Local.");
 if(settings.engine!=="cvv-local"&&sources.some(source=>source.kind==="segments")&&(settings.losslessCut||settings.knowledgeBase||settings.keepAudio||settings.extractionReport))throw new Error("Numbered CRV directories do not support LosslessCut, knowledge-base output, full audio or diagnostics.");
}
