import {test} from "node:test";
import assert from "node:assert/strict";
import {parseSettings, videoArgs} from "../src/lib/settings.ts";
test("passes validated settings as separate argv entries", () => {
  const settings = parseSettings({engine:"both", frames:12, batch:2, overwrite:true, model:"local-model"});
  assert.deepEqual(videoArgs("/tmp/a b.mp4","/tmp/out","review; not a command",settings), ["/tmp/a b.mp4","--out","/tmp/out","--why","review; not a command","--frames","12","--batch","2","--model","local-model","--overwrite"]);
});
test("rejects unsupported engines and excessive frame batches", () => {
  assert.throws(() => parseSettings({engine:"bash"}));
  assert.throws(() => parseSettings({engine:"crv-local",batch:9}));
});
test("CRV receives extraction controls, CVV does not",()=>{
  const s=parseSettings({engine:"both",from:5,to:20,scene:0.2,adaptive:true,noTranscribe:true,language:"en",speakers:true,grid:true,dedup:12,server:"http://127.0.0.1:8080"});
  const crv=videoArgs("a.mp4","out","focus",s,"crv-local");
  for(const flag of ["--from","--to","--scene","--adaptive","--no-transcribe","--lang","--grid","--dedup-threshold","--server"]) assert.ok(crv.includes(flag),flag);
  const cvv=videoArgs("a.mp4","out","focus",s,"cvv-local");
  assert.ok(cvv.includes("--server"));
  for(const flag of ["--from","--to","--scene","--adaptive","--no-transcribe","--lang","--grid","--dedup-threshold"]) assert.ok(!cvv.includes(flag),flag);
});
test("rejects invalid time window and non-local server",()=>{
  assert.throws(()=>parseSettings({from:20,to:10}));
  assert.throws(()=>parseSettings({server:"https://example.com"}));
  assert.throws(()=>parseSettings({scene:2}));
});
