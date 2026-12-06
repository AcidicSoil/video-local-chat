import {loadMedia} from "@/lib/media";
import {serveFile} from "@/lib/asset-files";
import {localRead} from "@/lib/origin";
export const runtime="nodejs";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 if(!localRead(request))return new Response(null,{status:403});
 try{return await serveFile(request,(await loadMedia((await params).id)).path);}
 catch{return new Response("Media not found",{status:404});}
}
