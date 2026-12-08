import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,readFile,rm,symlink,access} from "node:fs/promises";
import {parseSettings} from "../src/lib/settings.ts";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {parseLocalPath,parseMediaSources} from "../src/lib/media-sources.ts";
import {inspectLocalSource,stagePreparedSource,validateLocalSources} from "../src/lib/local-sources.ts";
test("accept explicit absolute local paths; reject relative and mixed grouped paths",()=>{
 assert.equal(parseLocalPath("/tmp/my video.mp4"),"/tmp/my video.mp4");
 for(const value of ["relative.mp4","file:///tmp/a.mp4","/","/tmp/a\n.mp4"])assert.throws(()=>parseLocalPath(value));
 assert.deepEqual(parseMediaSources([],[],false,["/tmp/my video.mp4"]).paths,["/tmp/my video.mp4"]);
 assert.throws(()=>parseMediaSources([],[],true,["/tmp/my video.mp4"]));
});
test("classifies files, numbered directories, and prepared extractions without changing originals",async()=>{
 const root=await mkdtemp(join(tmpdir(),"vlc-local-"));
 try{
  const file=join(root,"video.mp4");await writeFile(file,"video");
  const first=await inspectLocalSource(file);
  assert.equal(first.kind,"video");await writeFile(file,"different bytes");assert.notDeepEqual((await inspectLocalSource(file)).ids,first.ids);
  const segments=join(root,"segments");await mkdir(segments);
  await writeFile(join(segments,"clip_part_000.mp4"),"a");await writeFile(join(segments,"clip_part_001.mp4"),"b");
  const sequence=await inspectLocalSource(segments);assert.equal(sequence.kind,"segments");
  assert.throws(()=>validateLocalSources([sequence],parseSettings({losslessCut:true})));
  assert.doesNotThrow(()=>validateLocalSources([sequence],parseSettings({engine:"cvv-local",losslessCut:true})));
  const prepared=join(root,"prepared");await mkdir(join(prepared,"frames"),{recursive:true});
  await writeFile(join(prepared,"frames","a.jpg"),"pixels");
  await writeFile(join(prepared,"frames.json"),JSON.stringify({frames:[{file:"frames/a.jpg",timestamp:"00:00:01",timestamp_sec:1}]}));
  await writeFile(join(prepared,"MANIFEST.txt"),"duration: 2s");
  await writeFile(join(prepared,"analysis.md"),"original report");
  const source=await inspectLocalSource(prepared);
  assert.equal(source.kind,"prepared");
  assert.throws(()=>validateLocalSources([source],parseSettings({engine:"both"})));
  assert.doesNotThrow(()=>validateLocalSources([source],parseSettings({engine:"crv-local"})));
  const target=join(root,"result");await stagePreparedSource(source,target);
  assert.equal(await readFile(join(target,"frames","a.jpg"),"utf8"),"pixels");
  await assert.rejects(access(join(target,"analysis.md")));
  assert.equal(await readFile(join(prepared,"analysis.md"),"utf8"),"original report");
  await rm(join(prepared,"frames","a.jpg"));await symlink(file,join(prepared,"frames","a.jpg"));
  await assert.rejects(inspectLocalSource(prepared));
 }finally{await rm(root,{recursive:true,force:true});}
});
