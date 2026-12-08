"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {DefaultChatTransport} from "ai";
import {Button} from "@ui-sdk/react/button";
import {Film,FolderOpen,Paperclip,Settings2,Square,ShieldCheck,FileText,RotateCcw,Link2} from "lucide-react";
import AIChat,{type SendPayload,type UploadHandler} from "@/components/custom/blocks/Ai-chat";
import {crvWhisperModels,parseSettings,type Settings} from "@/lib/settings";
import type {Inventory,Result} from "@/lib/result-types";
import {SettingsPanel} from "@/components/workspace/settings-panel";
import {ResultsPanel} from "@/components/workspace/results-panel";
const engines=[{id:"crv-local",name:"CRV Local",description:"Scene-aware extraction"},{id:"cvv-local",name:"CVV Local",description:"Uniform video sampling"},{id:"both",name:"Compare both",description:"Run sequentially"}];
const tools=[{id:"media",label:"Add media",description:"Videos and screenshots",icon:<Paperclip size={16}/>,action:"upload" as const},{id:"url",label:"Add URL or local path",description:"Video links, local files and prepared folders",icon:<Link2 size={16}/>,action:"url" as const},{id:"directory",label:"Add directory",description:"Batch process its media files",icon:<FolderOpen size={16}/>,action:"directory" as const}];
const upload:UploadHandler=(file,onProgress,signal)=>new Promise((resolve,reject)=>{
 const req=new XMLHttpRequest();req.open("POST","/api/upload");
 req.upload.onprogress=e=>{if(e.lengthComputable)onProgress(e.loaded/e.total*100);};
 req.onload=()=>{try{const body=JSON.parse(req.responseText);if(req.status!==200)throw new Error(body.error||"Upload failed");resolve(body.id);}catch(e){reject(e);}};
 req.onerror=()=>reject(new Error("Upload failed"));req.onabort=()=>reject(new DOMException("Upload canceled","AbortError"));
 signal.addEventListener("abort",()=>req.abort(),{once:true});
 if(signal.aborted){reject(new DOMException("Upload canceled","AbortError"));return;}
 const form=new FormData();form.append("file",file);req.send(form);
});
export default function Page(){
 const [settings,setSettings]=useState<Settings>(()=>parseSettings({}));
 const [panel,setPanel]=useState<"settings"|"results"|null>("settings");
 const [inventory,setInventory]=useState<Inventory>();const [inventoryError,setInventoryError]=useState("");
 const [ready,setReady]=useState(false);const [activeChat,setActiveChat]=useState("conversation");
 const [results,setResults]=useState<Record<string,Result[]>>({});
 const [busy,setBusy]=useState(false);const [progress,setProgress]=useState("Ready · media stays on this computer");
 const [failed,setFailed]=useState(false);
 const controller=useRef<AbortController|null>(null);
 const lastRequest=useRef<{payload:SendPayload;onText:(text:string)=>void}|null>(null);
 const refreshInventory=useCallback(async(config="")=>{
  try{const res=await fetch("/api/inventory"+(config?"?config="+encodeURIComponent(config):""));if(!res.ok)throw new Error("Inventory unavailable");setInventory(await res.json());setInventoryError("");}
  catch(e){setInventoryError(String(e));}
 },[]);
 useEffect(()=>{
  let config="";
  try{const s=localStorage.getItem("local-vision-settings-v1");if(s){const saved=parseSettings(JSON.parse(s));setSettings(saved);config=saved.config??"";}const r=localStorage.getItem("local-vision-results-v1");if(r)setResults(JSON.parse(r));}catch{}
  setReady(true);void refreshInventory(config);
 },[refreshInventory]);
 useEffect(()=>{if(ready)try{localStorage.setItem("local-vision-settings-v1",JSON.stringify(settings));localStorage.setItem("local-vision-results-v1",JSON.stringify(results));}catch{}},[ready,settings,results]);
 const update=<K extends keyof Settings>(key:K,value:Settings[K])=>setSettings(s=>({...s,[key]:value}));
 async function send(payload:SendPayload,onText:(text:string)=>void){
  if(controller.current)return;
  lastRequest.current={payload,onText};setFailed(false);
  const abort=new AbortController();controller.current=abort;setBusy(true);setProgress("Starting analysis…");
  let text="";
  try{
   const selected=parseSettings({...settings,engine:payload.model.id});
   const refs=(results[payload.chatId]??[]).slice(-12).map(({id,engine})=>({id,engine}));
   const assets=payload.attachments.length?payload.attachments:refs.length?[]:payload.previousAttachments??[];
   const ids=assets.map(a=>a.assetId).filter((id):id is string=>Boolean(id));
   const urls=assets.flatMap(a=>a.sourceUrl?[a.sourceUrl]:[]);
   const paths=assets.flatMap(a=>a.sourcePath?[a.sourcePath]:[]);
   if(!ids.length&&!urls.length&&!paths.length&&!refs.length)throw new Error("Attach a video, URL or screenshot to start.");
   const transport=new DefaultChatTransport({api:"/api/chat"});
   const stream=await transport.sendMessages({chatId:payload.chatId,trigger:"submit-message",messageId:undefined,messages:[{id:crypto.randomUUID(),role:"user",parts:[{type:"text",text:payload.content}]}],abortSignal:abort.signal,body:{ids,urls,paths,refs,prompt:payload.content||"Describe the media.",history:payload.history.map(m=>m.role+": "+m.content).join("\n"),settings:selected}});
   const reader=stream.getReader();
   while(true){
    const {done,value}=await reader.read();if(done)break;
    if(value.type==="text-delta"){text+=value.delta;onText(text);}
    else if(value.type==="error")throw new Error(value.errorText);
    else if(value.type==="data-progress"&&"data" in value)setProgress(String((value.data as {text:string}).text).trim());
    else if(value.type==="data-result"&&"data" in value){
     const result=value.data as Result;
     setResults(r=>({...r,[payload.chatId]:[...(r[payload.chatId]??[]).filter(x=>x.id!==result.id||x.engine!==result.engine),result]}));
     setPanel("results");
    }
   }
   if(!text)throw new Error("No report returned.");
   setProgress("Analysis complete");
  }catch(e){
   const message=abort.signal.aborted?"Analysis canceled.":e instanceof Error?e.message:"Analysis failed.";
   onText(text?text+"\n\n"+message:message);setProgress(message);setFailed(true);
  }finally{setBusy(false);controller.current=null;}
 }
 return <main className="flex h-dvh min-h-0 flex-col gap-3 overflow-hidden p-3 sm:p-4">
  <header className="flex shrink-0 items-center justify-between gap-4 px-1">
   <div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-2xl border border-white/15 bg-white/10"><Film size={20}/></div><div><h1 className="text-base font-semibold">Local Vision Chat</h1><p className="text-[13px] text-slate-300">Video & screenshot analysis</p></div></div>
   <div className="flex items-center gap-2"><span className="hidden items-center gap-2 text-xs text-emerald-200 sm:flex"><ShieldCheck size={14}/>Local only</span>
    {(["settings","results"] as const).map(p=><Button key={p} onClick={()=>setPanel(v=>v===p?null:p)} aria-pressed={panel===p} className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-sm">{p==="settings"?<Settings2 size={16}/>:<FileText size={16}/>} {p==="settings"?"Settings":"Results"}</Button>)}</div>
  </header>
  <div className="relative flex min-h-0 flex-1 gap-3">
   <section className="min-h-0 min-w-0 flex-1 overflow-hidden rounded-3xl bg-[#1d293a]" aria-label="Media chat">
    {ready&&<AIChat variant="liquid-glass" color="#a7b8ff" showSidebar heroTitle="Analyze your media" heroSubtitle="Paste a video URL, drop videos or screenshots, and ask about what happens in them." models={engines} efforts={[{id:"medium",label:"Configured",level:2}]} defaultModelId={settings.engine} onModelChange={m=>setSettings(s=>({...s,engine:m.id as Settings["engine"],whisperModel:m.id!=="cvv-local"&&!(crvWhisperModels as readonly string[]).includes(s.whisperModel)?"":s.whisperModel}))} onChatChange={setActiveChat} onVideoTime={(edge,seconds)=>{update(edge,seconds);setPanel("settings");}} tools={tools} accept=".mp4,.mkv,.mov,.webm,.m4v,.avi,.png,.jpg,.jpeg,.webp" maxFiles={200} uploadFile={upload} onSend={send} className="h-full w-full"/>}
   </section>
   {panel&&<aside className="absolute inset-y-0 right-0 z-30 w-[min(340px,90vw)] shrink-0 overflow-auto rounded-2xl border border-white/10 bg-[#151e2d] px-4 pt-4 pb-6 scroll-pb-6 shadow-xl lg:static lg:w-80 lg:shadow-none" aria-label={panel==="settings"?"Analysis settings":"Analysis results"}>
    <h2 className="mb-3 text-base font-semibold">{panel==="settings"?"Analysis settings":"Analysis results"}</h2>
    {panel==="settings"?<SettingsPanel settings={settings} onChange={setSettings} inventory={inventory} inventoryError={inventoryError} onRefresh={()=>void refreshInventory(settings.config)} busy={busy}/>:<ResultsPanel results={results[activeChat]??[]}/>}
   </aside>}
  </div>
  <footer className="flex min-h-8 shrink-0 items-center justify-between gap-3 px-1"><p aria-live="polite" className="min-w-0 truncate text-[13px] text-slate-300" title={progress}>{progress}</p>
   {busy?<Button onClick={()=>controller.current?.abort()} className="flex items-center gap-2 rounded-lg bg-red-400/15 px-3 py-1.5 text-xs text-red-200"><Square size={12}/>Stop</Button>:failed&&<Button onClick={()=>{if(lastRequest.current)void send(lastRequest.current.payload,lastRequest.current.onText);}} className="flex items-center gap-2 rounded-lg border border-white/15 px-3 py-1.5 text-xs"><RotateCcw size={12}/>Retry</Button>}
  </footer>
 </main>;
}
