import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {join} from "node:path";
import {localRead} from "@/lib/origin";
import {configPath} from "@/lib/settings";
export const runtime="nodejs";
export async function GET(request:Request){
 if(!localRead(request))return new Response(null,{status:403});
 try{
  const config=configPath(new URL(request.url).searchParams.get("config"));
  const {stdout}=await promisify(execFile)("python3",[join(process.cwd(),"scripts","local-inventory.py"),...(config?[config]:[])],{timeout:15000,maxBuffer:1024*1024});
  return Response.json(JSON.parse(stdout));
 }catch(e){return Response.json({error:e instanceof Error?e.message:"Inventory unavailable"},{status:503});}
}
