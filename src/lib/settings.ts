import {downloadTokens,parseDownloadSettings,type DownloadSettings} from "./download-settings.ts";
export type Engine = "crv-local" | "cvv-local" | "both";
export type Settings = DownloadSettings & {
  config?:string; losslessCut?:boolean; knowledgeBase?:string;
  engine:Engine; frames?:number; batch:number; overwrite:boolean; grouped:boolean;
  model:string; frameWidth?:number; whisperModel:string; server:string;
  from?:number|string; to?:number|string; scene?:number; fpsFloor?:number; dedup?:number; dedupWindow?:number;
  adaptive:boolean; textAnchors:boolean; noTranscribe:boolean; language:string; speakers:boolean;
  grid:boolean; viewer:boolean; keepAudio:boolean; extractionReport:boolean; outputFolder:string;
};
function number(value:unknown,min:number,max:number,integer=false):number|undefined {
  if(value===undefined||value==="")return undefined;
  if(typeof value!=="number"||!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isInteger(value)))throw new Error("Invalid numeric setting");
  return value;
}
function string(value:unknown,max=200):string {
  const result=typeof value==="string"?value.trim():"";
  if(result.length>max||result.startsWith("-")||/[\x00-\x1f]/.test(result))throw new Error("Invalid text setting");
  return result;
}
export function localPath(value:unknown,label:string):string {
  const path=string(value,512);
  if(path&&!path.startsWith("/"))throw new Error(label+" must be an absolute local path");
  return path;
}
export function configPath(value:unknown):string {
  const path=localPath(value,"Model YAML");
  if(path&&!/\.ya?ml$/i.test(path))throw new Error("Model configuration must be a YAML file");
  return path;
}
export const crvWhisperModels=["tiny","base","small","medium","large","turbo"] as const;
export const cvvWhisperModels=["auto","tiny","tiny.en","base","base.en","small","small.en","medium","medium.en","large-v1","large-v2","large-v3","large-v3-turbo"] as const;
function timecode(value:unknown):number|undefined {
  if(typeof value==="string"&&value.trim()==="")return undefined;
  if(typeof value==="string"){
    if(!/^\d+(?::[0-5]?\d){0,2}(?:\.\d+)?$/.test(value.trim()))throw new Error("Use seconds, MM:SS or HH:MM:SS for timecodes");
    value=value.trim().split(":").reduce((total,part)=>total*60+Number(part),0);
  }
  return number(value,0,864000);
}
export function parseSettings(input:unknown):Settings {
  const r=(input??{}) as Record<string,unknown>;
  const engine=r.engine??"crv-local";
  if(engine!=="crv-local"&&engine!=="cvv-local"&&engine!=="both")throw new Error("Unsupported engine");
  const server=string(r.server);
  if(server){
    const u=new URL(server);
    if(u.protocol!=="http:"||!["localhost","127.0.0.1","[::1]"].includes(u.hostname)||u.username||u.password||u.search||u.hash||u.pathname!=="/")throw new Error("Use a local HTTP server base URL");
  }
  const from=timecode(r.from),to=timecode(r.to);
  if(to!==undefined&&to<=(from??0))throw new Error("End must be later than start");
  const whisperModel=string(r.whisperModel);
  if(whisperModel&&!(crvWhisperModels as readonly string[]).includes(whisperModel)&&!(engine==="cvv-local"&&(cvvWhisperModels as readonly string[]).includes(whisperModel)))throw new Error("Unsupported Whisper model for the selected engine");
  const language=string(r.language,16);
  if(language&&!/^[a-z]{2,3}(-[A-Za-z]{2,8})?$|^auto$/.test(language))throw new Error("Invalid transcription language");
  const outputFolder=string(r.outputFolder,512);
  if(outputFolder&&!/^\/[\w .~@+()/-]+$/.test(outputFolder))throw new Error("Output directory must be an absolute local path");
  const config=configPath(r.config),knowledgeBase=localPath(r.knowledgeBase,"Knowledge base");
  const losslessCut=r.losslessCut===true;
  if(engine!=="cvv-local"&&r.grouped===true&&(losslessCut||knowledgeBase||r.keepAudio===true||r.extractionReport===true))throw new Error("Grouped CRV videos do not support LosslessCut, knowledge-base output, full audio or diagnostics");
  const downloads=parseDownloadSettings(r);
  return {engine,server,from,to,model:string(r.model),frames:number(r.frames,engine==="cvv-local"?1:2,2000,true),batch:number(r.batch,1,4,true)??2,
    overwrite:r.overwrite===true,grouped:r.grouped===true,frameWidth:r.frameWidth===0?0:number(r.frameWidth,128,8192,true),whisperModel,
    scene:number(r.scene,0,1),fpsFloor:number(r.fpsFloor,0.01,3600),dedup:number(r.dedup,0,100),dedupWindow:number(r.dedupWindow,1,1000,true),
    adaptive:r.adaptive===true,textAnchors:r.textAnchors===true,noTranscribe:r.noTranscribe===true,language,speakers:r.speakers===true,
    grid:r.grid===true,viewer:r.viewer===true,keepAudio:r.keepAudio===true,extractionReport:r.extractionReport===true,outputFolder,...(config?{config}:{}),...(losslessCut?{losslessCut}:{}),...(knowledgeBase?{knowledgeBase}:{}),...downloads};
}
export function videoArgs(source:string,out:string,prompt:string,s:Settings,engine:Exclude<Engine,"both">="crv-local",prepared=false):string[] {
  const a=prepared?[source,"--why",prompt]:[source,"--out",out,"--why",prompt];
  const add=(flag:string,value:string|number|undefined)=>{if(value!==undefined&&value!=="")a.push(flag,String(value));};
  add("--frames",s.frames);add("--batch",s.batch);add("--model",s.model);if(s.overwrite&&!prepared)a.push("--overwrite");
  if(prepared){add("--server",s.server);add("--config",s.config);return a;}
  if(engine==="crv-local")add("--frame-width",s.frameWidth);
  add("--whisper-model",engine==="cvv-local"?(s.whisperModel==="large"?"large-v3":s.whisperModel==="turbo"?"large-v3-turbo":s.whisperModel):s.whisperModel);add("--server",s.server);add("--config",s.config);
  if(engine==="crv-local"){
    if(s.losslessCut)add("--export","llc");
    add("--kb",s.knowledgeBase);
    if(/^https?:\/\//i.test(source)){
      add("--cookies",s.cookies);add("--cookies-from-browser",s.cookiesFromBrowser);
      for(const token of downloadTokens(s.ytDlpArgs))a.push("--yt-dlp-arg="+token);
    }
    add("--from",s.from);add("--to",s.to);add("--scene",s.scene);add("--fps-floor",s.fpsFloor);
    add("--dedup-threshold",s.dedup);add("--dedup-window",s.dedupWindow);add("--lang",s.language);
    for(const [enabled,flag] of [[s.adaptive,"--adaptive"],[s.textAnchors,"--text-anchors"],[s.noTranscribe,"--no-transcribe"],[s.speakers&&!s.noTranscribe,"--speakers"],[s.grid,"--grid"],[s.viewer,"--viewer"],[s.keepAudio,"--keep-audio"],[s.extractionReport,"--report"]] as const)if(enabled)a.push(flag);
  }
  return a;
}
