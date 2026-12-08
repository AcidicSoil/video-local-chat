"use client";
import {useState} from "react";
import {Button} from "@ui-sdk/react/button";
import {RefreshCw} from "lucide-react";
import {Switch,SwitchThumb} from "@ui-sdk/react/switch";
import {parseSettings,crvWhisperModels,cvvWhisperModels,type Settings} from "@/lib/settings";
import {cookieBrowsers} from "@/lib/download-settings";
import type {Inventory} from "@/lib/result-types";
type Props={settings:Settings;onChange:(s:Settings)=>void;inventory?:Inventory;inventoryError:string;onRefresh:()=>void;busy:boolean};
const numberFields = [
 ["frames","Sampled frames",2,2000,1],["batch","Vision batch size",1,4,1],
 ["frameWidth","Frame width (px; 0 = original)",0,8192,1],
 ["scene","Scene sensitivity",0,1,0.05],["fpsFloor","Max frame interval (seconds)",0.01,3600,0.1],
 ["dedup","Dedup threshold (%)",0,100,1],["dedupWindow","Dedup window",1,1000,1],
] as const;
const toggles=[["adaptive","Adaptive scene detection"],["textAnchors","Subtitle anchors"],["noTranscribe","Skip transcription"],["speakers","Identify speakers"],["grid","Generate contact sheets"],["viewer","Generate viewer"],["keepAudio","Keep extracted audio"],["extractionReport","Extraction diagnostics"]] as const;
export function SettingsPanel({settings:s,onChange,inventory,inventoryError,onRefresh,busy}:Props){
 const update=<K extends keyof Settings>(key:K,value:Settings[K])=>onChange({...s,[key]:value});
 const crv=s.engine!=="cvv-local";
 const [editingTime,setEditingTime]=useState(false);
 const timeField=(key:"from"|"to",label:string)=><label className="block min-w-0 text-[13px] leading-snug text-slate-200">{label}<input className="setting-input" type="text" value={s[key]??""} placeholder="0:01:30.5" onFocus={()=>setEditingTime(true)} onBlur={()=>setEditingTime(false)} onChange={e=>update(key,e.target.value)}/></label>;
 const whisperModels=crv?crvWhisperModels:cvvWhisperModels;

 const textField=(key:"config"|"knowledgeBase"|"cookies",label:string,placeholder:string)=><label className="block min-w-0 text-[13px] leading-snug text-slate-200">{label}<input className="setting-input" value={s[key]??""} placeholder={placeholder} onChange={e=>update(key,e.target.value)}/></label>;
 const profile=inventory?.profiles[s.engine==="cvv-local"?"cvv":"crv"];
 const field=(key:typeof numberFields[number][0])=>{
  const [,label,min,max,step]=numberFields.find(f=>f[0]===key)!;
  return <label key={key} className="block min-w-0 text-[13px] leading-snug text-slate-200">{label}<input className="setting-input" type="number" min={key==="frames"&&!crv?1:min} max={max} step={step} placeholder="Automatic" value={s[key]??""} onChange={e=>update(key,e.target.value===""?undefined:Number(e.target.value))}/></label>;
 };
 const toggle=(key:typeof toggles[number][0]|"grouped"|"overwrite"|"losslessCut",label:string)=> <label key={key} className="flex items-center justify-between gap-3 py-1 text-[13px] leading-snug text-slate-200">{label}<Switch checked={Boolean(s[key])} onCheckedChange={v=>update(key,v)} aria-label={label} className="relative flex h-5 w-9 shrink-0 items-center rounded-full bg-white/20 p-0.5 data-[checked]:bg-indigo-400"><SwitchThumb className="block size-4 rounded-full bg-white transition-transform data-[checked]:translate-x-4"/></Switch></label>;
 let error="";try{parseSettings(editingTime?{...s,from:undefined,to:undefined}:s);}catch(e){error=e instanceof Error?e.message:"Invalid settings";}
 return <div className="space-y-4 text-sm">
  <fieldset disabled={busy} className="min-w-0 space-y-2"><legend className="mb-1 text-sm font-semibold">Inference</legend>
   <label className="block min-w-0 text-[13px] leading-snug text-slate-200">Vision model<select className="setting-input" value={s.model} onChange={e=>update("model",e.target.value)}>
    <option value="">Configured · {profile?.model??"default"}</option>{[...new Set([...(inventory?.models??[]),...(s.model?[s.model]:[])])].map(m=><option key={m}>{m}</option>)}
   </select></label>
   <div className="flex items-center justify-between gap-2 text-[13px] leading-snug"><span className={inventoryError?"text-amber-300":"text-slate-300"}>{inventoryError?"Inventory unavailable":inventory?"Local model configuration loaded":"Loading configuration…"}</span><Button type="button" onClick={onRefresh} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10 active:bg-white/15"><RefreshCw size={14} aria-hidden="true"/>Refresh</Button></div>
   <label className="block min-w-0 text-[13px] leading-snug text-slate-200">Local inference server<input className="setting-input" type="url" value={s.server} onChange={e=>update("server",e.target.value)} placeholder={profile?.server??"Managed llama.cpp"} /></label>
   {field("batch")}
   {textField("config","Model configuration (YAML)","Default shared models.yaml")}
   <p className="text-[13px] leading-snug text-slate-300">Optional absolute path. Refresh to load the selected model profile.</p>
  </fieldset>
  <fieldset disabled={busy} className="min-w-0 space-y-2 border-t border-white/10 pt-2"><legend className="text-sm font-semibold">Media extraction</legend>
   {field("frames")}
   {crv&&<><div className="grid grid-cols-2 items-end gap-2">{timeField("from","Start time")}{timeField("to","End time")}</div><p className="text-xs text-slate-300">Seconds, MM:SS or HH:MM:SS. Existing extractions reuse their original time range.</p>{field("frameWidth")}<div className="grid grid-cols-2 items-end gap-2">{field("scene")}{field("fpsFloor")}</div><div className="grid grid-cols-2 items-end gap-2">{field("dedup")}{field("dedupWindow")}</div>{toggle("adaptive","Adaptive detection")}{toggle("textAnchors","Subtitle anchors")}</>}
   {s.engine==="both"&&<p className="text-[13px] leading-snug text-slate-300">Time window and scene controls apply to CRV only; CVV analyzes the full recording.</p>}
   {toggle("grouped","Group numbered segments")}
   <p className="text-[13px] leading-snug text-slate-300">Consecutive uploads named *_part_000, *_part_001… Local numbered directory paths are grouped automatically.</p>
  </fieldset>
  {crv&&<fieldset disabled={busy} className="min-w-0 space-y-2 border-t border-white/10 pt-2"><legend className="text-sm font-semibold">URL downloads (CRV)</legend>
   {textField("cookies","Netscape cookie file","/home/user/cookies.txt")}
   <label className="block min-w-0 text-[13px] leading-snug text-slate-200">Cookies from browser<select className="setting-input" value={s.cookiesFromBrowser??""} onChange={e=>update("cookiesFromBrowser",e.target.value)}><option value="">None</option>{cookieBrowsers.map(browser=><option key={browser} value={browser}>{browser}</option>)}</select></label>
   <p className="text-[13px] leading-snug text-slate-300">Choose one authentication method; use your own authorized account.</p>
   <label className="block min-w-0 text-[13px] leading-snug text-slate-200">yt-dlp options<textarea className="setting-input min-h-24 resize-y" rows={4} value={s.ytDlpArgs??""} placeholder={"-S\nres:1080"} onChange={e=>update("ytDlpArgs",e.target.value)}/></label>
   <p className="text-[13px] leading-snug text-slate-300">One token per line. Supports format, sorting, rate limits, retries, timeout, EJS components and selected download switches. Executable and configuration overrides are blocked.</p>
  </fieldset>}
  <fieldset disabled={busy} className="min-w-0 space-y-2 border-t border-white/10 pt-2"><legend className="text-sm font-semibold">Audio</legend>
   {crv&&toggle("noTranscribe","Skip transcription (CRV)")}
   <label className="block min-w-0 text-[13px] leading-snug text-slate-200">Whisper model<select className="setting-input" value={s.whisperModel} onChange={e=>update("whisperModel",e.target.value)}>{["",...new Set([...whisperModels,...(s.whisperModel?[s.whisperModel]:[])])].map(m=><option key={m} value={m}>{m||"Configured default"}</option>)}</select></label>
   {crv&&<><label className="block min-w-0 text-[13px] leading-snug text-slate-200">Language (CRV)<input className="setting-input" placeholder="auto" value={s.language} onChange={e=>update("language",e.target.value)}/></label>{toggle("speakers","Identify speakers")}</>}
  </fieldset>
  <fieldset disabled={busy} className="min-w-0 space-y-2 border-t border-white/10 pt-2"><legend className="text-sm font-semibold">Output</legend>
   <label className="block min-w-0 text-[13px] leading-snug text-slate-200">Export to local directory<input className="setting-input" value={s.outputFolder} placeholder="/home/user/Results" onChange={e=>update("outputFolder",e.target.value)}/></label>
   <p className="text-[13px] leading-snug text-slate-300">Optional existing WSL directory. Each export gets its own folder.</p>
   {toggle("overwrite","Overwrite matching cached results")}
   {crv&&<>{toggles.slice(4).map(([key,label])=>toggle(key,label))}
   {toggle("losslessCut","Export LosslessCut project")}
   {textField("knowledgeBase","Knowledge-base folder","/home/user/Notes")}
   {s.grouped&&<p className="text-[13px] leading-snug text-amber-300">Grouped CRV recordings cannot export LosslessCut, knowledge-base notes, full audio or diagnostics.</p>}</>}
  </fieldset>
  {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}
  <Button type="button" disabled={busy} className="w-full rounded-lg border border-white/15 p-2 text-xs" onClick={()=>onChange(parseSettings({engine:s.engine}))}>Reset settings</Button>
 </div>;
}
