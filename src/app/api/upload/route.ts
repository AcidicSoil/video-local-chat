import {sameOrigin} from "@/lib/origin";
import {storeMedia} from "@/lib/media";
export const runtime="nodejs";
export async function POST(request:Request){
  try {
    if(!sameOrigin(request))return Response.json({error:"Invalid origin"},{status:403});
    const data=await request.formData(), file=data.get("file");
    if(!(file instanceof File))throw new Error("Missing file");
    return Response.json({id:await storeMedia(file)});
  }catch(error){return Response.json({error:error instanceof Error?error.message:"Upload failed"},{status:400});}
}
