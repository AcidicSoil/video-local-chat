"use client";
import {Button} from "@ui-sdk/react/button";
import {Switch,SwitchThumb} from "@ui-sdk/react/switch";
import {parseSettings,type Settings} from "@/lib/settings";
import type {Inventory} from "@/lib/result-types";
type Props={settings:Settings;onChange:(s:Settings)=>void;inventory?:Inventory;inventoryError:string;onRefresh:()=>void;busy:boolean};
const numberFields = [
 ["frames","Sampled frames",2,2000,1],["batch","Vision batch size",1,4,1],
 ["frameWidth","Frame width (px)",128,8192,1],["from","Start (seconds)",0,864000,0.001],["to","End (seconds)",0,864000,0.001],
 ["scene","Scene sensitivity",0,1,0.05],["fpsFloor","Max frame interval (seconds)",0.01,3600,0.1],
 ["dedup","Dedup threshold (%)",0,100,1],["dedupWindow","Dedup window",1,1000,1],
] as const;
const toggles=[["adaptive","Adaptive scene detection"],["textAnchors","Subtitle anchors"],["noTranscribe","Skip transcription"],["speakers","Identify speakers"],["grid","Generate contact sheets"],["viewer","Generate viewer"],["keepAudio","Keep extracted audio"],["extractionReport","Extraction diagnostics"]] as const;
export function SettingsPanel({settings:s,onChange,inventory,inventoryError,onRefresh,busy}:Props){
 const update=<K extends keyof Settings>(key:K,value:Settings[K])=>onChange({...s,[key]:value});
 const crv=s.engine!=="cvv-local";
 const profile=inventory?.profiles[s.engine==="cvv-local"?"cvv":"crv"];
 const field=(key:typeof numberFields[number][0])=>{
  const [,label,min,max,step]=numberFields.find(f=>f[0]===key)!;
  return <label key={key} className="block text-xs text-slate-300">{label}<input className="setting-input" type="number" min={min} max={max} step={step} placeholder="Automatic" value={s[key]??""} onChange={e=>update(key,e.target.value===""?undefined:Number(e.target.value))}/></label>;
 };
 const toggle=(key:typeof toggles[number][0]|"grouped"|"overwrite",label:string)=> <label key={key} className="flex items-center justify-between gap-3 py-1.5 text-xs text-slate-200">{label}<Switch checked={s[key]} onCheckedChange={v=>update(key,v)} aria-label={label} className="relative flex h-5 w-9 shrink-0 items-center rounded-full bg-white/20 p-0.5 data-[checked]:bg-indigo-400"><SwitchThumb className="block size-4 rounded-full bg-white transition-transform data-[checked]:translate-x-4"/></Switch></label>;
 let error="";try{parseSettings(s);}catch(e){error=e instanceof Error?e.message:"Invalid settings";}
 return <div className="space-y-5 text-sm">
  <fieldset disabled={busy} className="space-y-3"><legend className="mb-2 font-semibold">Inference</legend>
   <label className="block text-xs text-slate-300">Vision model<select className="setting-input" value={s.model} onChange={e=>update("model",e.target.value)}>
    <option value="">Configured · {profile?.model??"default"}</option>{[...new Set([...(inventory?.models??[]),...(s.model?[s.model]:[])])].map(m=><option key={m}>{m}</option>)}
   </select></label>
   <div className="flex items-center justify-between gap-2 text-xs"><span className={inventoryError?"text-amber-300":"text-slate-400"}>{inventoryError?"Inventory unavailable":inventory?"Local model configuration loaded":"Loading configuration…"}</span><Button type="button" onClick={onRefresh}>Refresh</Button></div>
   <label className="block text-xs text-slate-300">Local inference server<input className="setting-input" type="url" value={s.server} onChange={e=>update("server",e.target.value)} placeholder={profile?.server??"Managed llama.cpp"} /></label>
   {field("batch")}
  </fieldset>
  <fieldset disabled={busy} className="space-y-3 border-t border-white/10 pt-3"><legend className="font-semibold">Media extraction</legend>
   {field("frames")}
   {crv&&<><div className="grid grid-cols-2 gap-2">{field("from")}{field("to")}</div>{field("frameWidth")}{field("scene")}{field("fpsFloor")}{field("dedup")}{field("dedupWindow")}{toggle("adaptive","Adaptive detection")}{toggle("textAnchors","Subtitle anchors")}</>}
   {s.engine==="both"&&<p className="text-xs text-slate-400">Time window and scene controls apply to CRV only; CVV analyzes the full recording.</p>}
   {toggle("grouped","Group numbered segments")}
   <p className="text-xs text-slate-400">Consecutive files named *_part_000, *_part_001…</p>
  </fieldset>
  <fieldset disabled={busy} className="space-y-3 border-t border-white/10 pt-3"><legend className="font-semibold">Audio</legend>
   {crv&&toggle("noTranscribe","Skip transcription (CRV)")}
   <label className="block text-xs text-slate-300">Whisper model<select className="setting-input" value={s.whisperModel} onChange={e=>update("whisperModel",e.target.value)}>{["","tiny","base","small","medium","large","turbo"].map(m=><option key={m} value={m}>{m||"Configured default"}</option>)}</select></label>
   {crv&&<><label className="block text-xs text-slate-300">Language (CRV)<input className="setting-input" placeholder="auto" value={s.language} onChange={e=>update("language",e.target.value)}/></label>{toggle("speakers","Identify speakers")}</>}
  </fieldset>
  <fieldset disabled={busy} className="space-y-3 border-t border-white/10 pt-3"><legend className="font-semibold">Output</legend>
   <label className="block text-xs text-slate-300">Export to local directory<input className="setting-input" value={s.outputFolder} placeholder="/home/user/Results" onChange={e=>update("outputFolder",e.target.value)}/></label>
   <p className="text-xs text-slate-400">Optional existing WSL directory. Each export gets its own folder.</p>
   {toggle("overwrite","Overwrite matching cached results")}
   {crv&&toggles.slice(4).map(([key,label])=>toggle(key,label))}
  </fieldset>
  {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}
  <Button type="button" disabled={busy} className="w-full rounded-lg border border-white/15 p-2 text-xs" onClick={()=>onChange(parseSettings({engine:s.engine}))}>Reset settings</Button>
 </div>;
}
