"use client";
import {useRef,useState} from "react";
import {DefaultChatTransport} from "ai";
import {Button} from "@ui-sdk/react/button";
import {Switch,SwitchThumb} from "@ui-sdk/react/switch";
import {Film,Paperclip,Settings2,Square,ShieldCheck} from "lucide-react";
import AIChat,{type SendPayload,type UploadHandler} from "@/components/custom/blocks/Ai-chat";
import {parseSettings,type Settings} from "@/lib/settings";

const engines=[{id:"crv-local",name:"CRV Local",description:"Scene-aware extraction"},{id:"cvv-local",name:"CVV Local",description:"Uniform video sampling"},{id:"both",name:"Compare both",description:"Run sequentially"}];
const tools=[{id:"media",label:"Videos & screenshots",description:"Attach local media",icon:<Paperclip size={16}/>,action:"upload" as const}];
const efforts=[{id:"medium",label:"Configured",level:2}];
const upload:UploadHandler=(file,onProgress,signal)=>new Promise((resolve,reject)=>{
  const req=new XMLHttpRequest();req.open("POST","/api/upload");
  req.upload.onprogress=e=>{if(e.lengthComputable)onProgress(e.loaded/e.total*100);};
  req.onload=()=>{try{const body=JSON.parse(req.responseText);if(req.status!==200)throw new Error(body.error||"Upload failed");resolve(body.id);}catch(e){reject(e);}};
  req.onerror=()=>reject(new Error("Upload failed"));
  req.onabort=()=>reject(new DOMException("Upload canceled","AbortError"));
  signal.addEventListener("abort",()=>req.abort(),{once:true});
  if(signal.aborted){reject(new DOMException("Upload canceled","AbortError"));return;}
  const form=new FormData();form.append("file",file);req.send(form);
});
function ToggleSetting({label,checked,onChange}:{label:string;checked:boolean;onChange:(value:boolean)=>void}){
  return <label className="flex items-center justify-between gap-3 py-2 text-sm">{label}<Switch checked={checked} onCheckedChange={onChange} aria-label={label} className="relative flex h-6 w-11 items-center rounded-full bg-white/20 p-0.5 data-[checked]:bg-indigo-400"><SwitchThumb className="block size-5 rounded-full bg-white transition-transform data-[checked]:translate-x-5"/></Switch></label>;
}
export default function Page(){
  const [settings,setSettings]=useState<Settings>(()=>parseSettings({}));
  const [showSettings,setShowSettings]=useState(true);
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState("Ready · media stays on this computer");
  const controller=useRef<AbortController|null>(null);
  const update=<K extends keyof Settings>(key:K,value:Settings[K])=>setSettings(s=>({...s,[key]:value}));
  async function send(payload:SendPayload,onText:(text:string)=>void){
    const assets=payload.attachments.length?payload.attachments:payload.previousAttachments??[];
    const ids=assets.map(a=>a.assetId).filter((id):id is string=>Boolean(id));
    if(!ids.length)throw new Error("Attach a video or screenshot to start.");
    const selected=parseSettings({...settings,engine:payload.model.id});
    const abort=new AbortController();controller.current=abort;setBusy(true);setProgress("Starting analysis…");
    let text="";
    try{
      const transport=new DefaultChatTransport({api:"/api/chat"});
      const stream=await transport.sendMessages({chatId:crypto.randomUUID(),trigger:"submit-message",messageId:undefined,messages:[{id:crypto.randomUUID(),role:"user",parts:[{type:"text",text:payload.content}]}],abortSignal:abort.signal,body:{ids,prompt:payload.content||"Describe the media.",settings:selected}});
      const reader=stream.getReader();
      while(true){
        const {done,value}=await reader.read();if(done)break;
        if(value.type==="text-delta"){text+=value.delta;onText(text);}
        else if(value.type==="error")throw new Error(value.errorText);
        else if(value.type==="data-progress" && "data" in value)setProgress(String((value.data as {text:string}).text).trim());
      }
      if(!text)throw new Error("No report returned.");
      setProgress("Analysis complete");
    }catch(e){
      const message=abort.signal.aborted?"Analysis canceled.":e instanceof Error?e.message:"Analysis failed.";
      onText(text?text+"\n\n"+message:message);setProgress(message);
    }finally{setBusy(false);controller.current=null;}
  }
  return <main className="flex h-dvh min-h-0 flex-col gap-3 overflow-hidden p-4 sm:p-6">
    <header className="flex shrink-0 items-center justify-between gap-4 px-1">
      <div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-2xl border border-white/15 bg-white/10"><Film size={20}/></div><div><h1 className="text-base font-semibold">Local Vision Chat</h1><p className="text-xs text-slate-400">Video & screenshot analysis</p></div></div>
      <div className="flex items-center gap-2"><span className="hidden items-center gap-2 text-xs text-emerald-200 sm:flex"><ShieldCheck size={14}/>Local only</span><Button onClick={()=>setShowSettings(v=>!v)} aria-expanded={showSettings} className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm"><Settings2 size={16}/> Settings</Button></div>
    </header>
    <div className="flex min-h-0 flex-1 gap-4">
      <section className="min-h-0 min-w-0 flex-1 overflow-hidden rounded-3xl bg-[#26314c] p-2 chat-backdrop" aria-label="Media chat">
        <AIChat variant="liquid-glass" color="#a7b8ff" showSidebar={false} heroTitle="What would you like to analyze?" heroSubtitle="Drop videos, clips, or screenshots and ask a question." models={engines} efforts={efforts} defaultModelId="crv-local" tools={tools} accept=".mp4,.mkv,.mov,.webm,.m4v,.avi,.png,.jpg,.jpeg,.webp" maxFiles={30} uploadFile={upload} onSend={send} className="h-full w-full"/>
      </section>
      {showSettings&&<aside className="w-72 shrink-0 overflow-auto rounded-3xl border border-white/10 bg-[#151e2d]/90 p-5" aria-label="Analysis settings">
        <h2 className="text-sm font-semibold">Analysis settings</h2><p className="mb-5 mt-1 text-xs leading-relaxed text-slate-400">Applied to the next message. Empty overrides use your existing local configuration.</p>
        <div className="flex flex-col gap-4">
          <label className="text-xs font-medium text-slate-300">Vision model<input className="setting-input" placeholder="Configured default" value={settings.model} onChange={e=>update("model",e.target.value)}/></label>
          <label className="text-xs font-medium text-slate-300">Sampled frames<input className="setting-input" type="number" min={2} max={2000} placeholder="Automatic" value={settings.frames??""} onChange={e=>update("frames",e.target.value?Number(e.target.value):undefined)}/></label>
          <label className="text-xs font-medium text-slate-300">Vision batch size<input className="setting-input" type="number" min={1} max={4} value={settings.batch} onChange={e=>update("batch",Number(e.target.value))}/></label>
          <label className="text-xs font-medium text-slate-300">CRV frame width<input className="setting-input" type="number" min={128} max={8192} placeholder="Source native" value={settings.frameWidth??""} onChange={e=>update("frameWidth",e.target.value?Number(e.target.value):undefined)}/></label>
          <label className="text-xs font-medium text-slate-300">Whisper model<select className="setting-input" value={settings.whisperModel} onChange={e=>update("whisperModel",e.target.value)}>{["","tiny","base","small","medium","large","turbo"].map(v=><option key={v} value={v}>{v||"Configured default"}</option>)}</select></label>
          <div className="border-t border-white/10 pt-2"><ToggleSetting label="Group numbered segments" checked={settings.grouped} onChange={v=>update("grouped",v)}/><p className="text-xs leading-relaxed text-slate-400">Treat one consecutive *_part_000 sequence as a single recording.</p><ToggleSetting label="Overwrite matching results" checked={settings.overwrite} onChange={v=>update("overwrite",v)}/></div>
          <Button className="rounded-xl border border-white/15 px-3 py-2 text-xs" onClick={()=>setSettings(parseSettings({}))}>Reset settings</Button>
        </div>
      </aside>}
    </div>
    <footer className="flex min-h-8 shrink-0 items-center justify-between gap-3 px-1"><p aria-live="polite" className="truncate text-xs text-slate-400">{progress}</p>{busy&&<Button onClick={()=>controller.current?.abort()} className="flex items-center gap-2 rounded-lg bg-red-400/15 px-3 py-1.5 text-xs text-red-200"><Square size={12}/>Stop</Button>}</footer>
  </main>;
}
