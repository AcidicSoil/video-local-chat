import {sameOrigin} from "@/lib/origin";
import {createUIMessageStream,createUIMessageStreamResponse} from "ai";
import {analyze,followUp} from "@/lib/media";
import {parseMediaSources} from "@/lib/media-sources";
import {inspectLocalSource,validateLocalSources} from "@/lib/local-sources";
import {parseSettings} from "@/lib/settings";
export const runtime="nodejs";
export async function POST(request:Request){
  if(!sameOrigin(request))return Response.json({error:"Invalid origin"},{status:403});
  try{
    const body=await request.json();
    const refs=Array.isArray(body.refs)?body.refs:[];
    const prompt=typeof body.prompt==="string"?body.prompt.slice(0,16000):"Describe the media.";
    const settings=parseSettings(body.settings);
    const {ids,urls,paths=[]}=parseMediaSources(body.ids,body.urls,settings.grouped,body.paths);
    const localSources=await Promise.all(paths.map(inspectLocalSource));
    validateLocalSources(localSources,settings);
    if(!ids.length&&!urls.length&&!localSources.length&&!refs.length)throw new Error("Attach media first.");
    if(refs.length>12||refs.some((r:unknown)=>!r||typeof r!=="object"||!("id" in r)||!("engine" in r)))throw new Error("Invalid report references");
    const stream=createUIMessageStream({
      execute:async({writer})=>{
        writer.write({type:"start"});
        writer.write({type:"text-start",id:"report"});
        const progress=(text:string)=>writer.write({type:"data-progress",data:{text},transient:true});
        const report=(text:string)=>writer.write({type:"text-delta",id:"report",delta:text});
        if(ids.length||urls.length||localSources.length)await analyze(ids,urls,localSources,prompt,settings,request.signal,progress,report,(result)=>writer.write({type:"data-result",data:result}));
        else await followUp(refs,prompt,typeof body.history==="string"?body.history:"",settings,request.signal,progress,report);
        writer.write({type:"text-end",id:"report"});
        writer.write({type:"finish",finishReason:"stop"});
      },
      onError:(error)=>error instanceof Error?error.message:"Analysis failed"
    });
    return createUIMessageStreamResponse({stream});
  }catch(error){return Response.json({error:error instanceof Error?error.message:"Invalid request"},{status:400});}
}
