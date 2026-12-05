export type Engine = "crv-local" | "cvv-local" | "both";
export type Settings = {engine:Engine; frames?:number; batch:number; overwrite:boolean; grouped:boolean; model:string; frameWidth?:number; whisperModel:string};
function integer(value:unknown,min:number,max:number):number|undefined {
  if(value === undefined || value === "") return undefined;
  if(typeof value !== "number" || !Number.isInteger(value) || value<min || value>max) throw new Error("Invalid numeric setting");
  return value;
}
export function parseSettings(input:unknown):Settings {
  const raw = (input ?? {}) as Record<string,unknown>;
  const engine = raw.engine ?? "crv-local";
  if(engine !== "crv-local" && engine !== "cvv-local" && engine !== "both") throw new Error("Unsupported engine");
  const model = typeof raw.model === "string" ? raw.model.trim() : "";
  if(model.length > 200 || model.startsWith("-")) throw new Error("Invalid model");
  const whisperModel=typeof raw.whisperModel==="string"?raw.whisperModel:"";
  if(whisperModel && !["tiny","base","small","medium","large","turbo"].includes(whisperModel)) throw new Error("Invalid whisper model");
  return {engine,frames:integer(raw.frames,2,2000),batch:integer(raw.batch,1,4)??2,overwrite:raw.overwrite===true,grouped:raw.grouped===true,model,frameWidth:integer(raw.frameWidth,128,8192),whisperModel};
}
export function videoArgs(source:string,out:string,prompt:string,s:Settings,engine:Exclude<Engine,"both">="crv-local"):string[] {
  return [source,"--out",out,"--why",prompt,...(s.frames?["--frames",String(s.frames)]:[]),"--batch",String(s.batch),...(s.model?["--model",s.model]:[]),...(s.overwrite?["--overwrite"]:[]),...(engine==="crv-local"&&s.frameWidth?["--frame-width",String(s.frameWidth)]:[]),...(s.whisperModel?["--whisper-model",s.whisperModel]:[])];
}
