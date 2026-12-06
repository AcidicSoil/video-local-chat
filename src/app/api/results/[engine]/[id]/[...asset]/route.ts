import {join} from "node:path";
import {inside,serveFile} from "@/lib/asset-files";
import {localRead} from "@/lib/origin";
export const runtime="nodejs";
export async function GET(request:Request,{params}:{params:Promise<{engine:string;id:string;asset:string[]}>}){
 if(!localRead(request))return new Response(null,{status:403});
 const {engine,id,asset}=await params;
 if(!["crv-local","cvv-local"].includes(engine)||!/^[a-f0-9]{24}$/.test(id)||asset.some(p=>p.startsWith(".")))return new Response(null,{status:404});
 try{return await serveFile(request,await inside(join(process.cwd(),".data","results",engine,id),asset),new URL(request.url).searchParams.has("download"));}
 catch{return new Response("Result not found",{status:404});}
}
