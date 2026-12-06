"use client";
import {useState} from "react";
import type {Result} from "@/lib/result-types";
export function ResultsPanel({results}:{results:Result[]}){
 const [open,setOpen]=useState<string|null>(null);
 if(!results.length)return <p className="text-sm text-slate-400">Completed reports, extracted frames and transcripts appear here.</p>;
 return <div className="space-y-3">{[...results].reverse().map(result=>{
  const key=result.engine+"/"+result.id, active=open===key||(!open&&result===results.at(-1));
  const frames=result.artifacts.filter(a=>a.kind==="frame"||a.kind==="grid");
  const other=result.artifacts.filter(a=>a.kind!=="frame"&&a.kind!=="grid");
  return <section key={key} className="rounded-xl border border-white/10 bg-white/5 p-3">
   <button type="button" aria-expanded={active} className="w-full text-left" onClick={()=>setOpen(active?"closed":key)}><span className="block truncate font-medium text-sm">{result.label}</span><span className="text-xs text-slate-400">{result.engine} · {frames.length} images</span></button>
   {active&&<div className="mt-3 space-y-3">
    <p className="break-all text-xs text-slate-400">{result.exportDirectory??result.directory}</p>
    <div className="flex flex-wrap gap-2">{other.map(a=><a key={a.name} href={a.url+"?download=1"} download className="rounded-md border border-white/15 px-2 py-1 text-xs hover:bg-white/10">{a.name}</a>)}</div>
    {other.filter(a=>a.kind==="audio").map(a=><audio key={a.name} src={a.url} controls preload="none" className="w-full"/>)}
    {other.filter(a=>a.name==="transcript.txt").map(a=><a key={a.name} href={a.url} target="_blank" rel="noreferrer" className="text-xs underline">Read transcript</a>)}
    <div className="grid grid-cols-3 gap-1.5">{frames.map(a=><a key={a.name} href={a.url} target="_blank" rel="noreferrer"><img src={a.url} loading="lazy" alt={a.name} className="aspect-video w-full rounded object-cover"/></a>)}</div>
   </div>}
  </section>;
 })}</div>;
}
