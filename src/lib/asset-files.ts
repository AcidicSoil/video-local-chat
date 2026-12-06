import {createReadStream} from "node:fs";
import {stat,realpath} from "node:fs/promises";
import {resolve,sep,extname} from "node:path";
import {Readable} from "node:stream";
const types:Record<string,string>={".mp4":"video/mp4",".m4v":"video/mp4",".webm":"video/webm",".mov":"video/quicktime",".mkv":"video/x-matroska",".avi":"video/x-msvideo",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".webp":"image/webp",".md":"text/markdown; charset=utf-8",".txt":"text/plain; charset=utf-8",".json":"application/json",".m4a":"audio/mp4",".wav":"audio/wav",".html":"text/plain; charset=utf-8",".llc":"application/json"};
export function byteRange(header:string|null,size:number):[number,number]|undefined {
  if(!header)return undefined;
  const m=/^bytes=(\d*)-(\d*)$/.exec(header);
  if(!m||(!m[1]&&!m[2])||size<=0)throw new Error("Invalid range");
  const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
  const end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=size)throw new Error("Invalid range");
  return [start,end];
}
export async function inside(root:string,parts:string[]):Promise<string>{
  const base=await realpath(root);
  if(parts.some(p=>!p||p==="."||p===".."||/[\\/\x00]/.test(p)))throw new Error("Invalid asset path");
  const path=await realpath(resolve(base,...parts));
  if(!path.startsWith(base+sep)||!(await stat(path)).isFile())throw new Error("Invalid asset");
  return path;
}
export async function serveFile(request:Request,path:string,download=false){
  const {size}=await stat(path);
  const mime=types[extname(path).toLowerCase()]??"application/octet-stream";
  const headers=new Headers({"Content-Type":mime,"Accept-Ranges":"bytes","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"});
  if(download)headers.set("Content-Disposition","attachment; filename*=UTF-8''"+encodeURIComponent(path.split("/").pop()??"download"));
  let range:[number,number]|undefined;
  try{range=byteRange(request.headers.get("range"),size);}catch{headers.set("Content-Range","bytes */"+size);return new Response(null,{status:416,headers});}
  if(range)headers.set("Content-Range","bytes "+range[0]+"-"+range[1]+"/"+size);
  headers.set("Content-Length",String(range?range[1]-range[0]+1:size));
  const body=Readable.toWeb(createReadStream(path,range?{start:range[0],end:range[1]}:{})) as ReadableStream<Uint8Array>;
  return new Response(body,{status:range?206:200,headers});
}
