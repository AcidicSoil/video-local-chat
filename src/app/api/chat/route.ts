import {sameOrigin} from "@/lib/origin";
import {createUIMessageStream,createUIMessageStreamResponse} from "ai";
import {analyze} from "@/lib/media";
import {parseSettings} from "@/lib/settings";
export const runtime="nodejs";
export async function POST(request:Request){
  if(!sameOrigin(request))return Response.json({error:"Invalid origin"},{status:403});
  try{
    const body=await request.json();
    const ids=body.ids;
    if(!Array.isArray(ids)||!ids.length||ids.length>30||ids.some(id=>typeof id!=="string"))throw new Error("Attach media first.");
    const prompt=typeof body.prompt==="string"?body.prompt.slice(0,16000):"Describe the media.";
    const settings=parseSettings(body.settings);
    const stream=createUIMessageStream({
      execute:async({writer})=>{
        writer.write({type:"start"});
        writer.write({type:"text-start",id:"report"});
        await analyze(ids,prompt,settings,request.signal,
          (text)=>writer.write({type:"data-progress",data:{text},transient:true}),
          (text)=>writer.write({type:"text-delta",id:"report",delta:text}));
        writer.write({type:"text-end",id:"report"});
        writer.write({type:"finish",finishReason:"stop"});
      },
      onError:(error)=>error instanceof Error?error.message:"Analysis failed"
    });
    return createUIMessageStreamResponse({stream});
  }catch(error){return Response.json({error:error instanceof Error?error.message:"Invalid request"},{status:400});}
}
