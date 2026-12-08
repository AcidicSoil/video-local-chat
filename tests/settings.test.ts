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
test("remaining wrapper options reach only supported engines",()=>{
 const s=parseSettings({engine:"both",config:"/home/user/model profiles.yaml",losslessCut:true,knowledgeBase:"/home/user/Notes",cookies:"/home/user/cookies.txt",cookiesFromBrowser:"",ytDlpArgs:"-S\nres:1080\n--remote-components\nejs:github"});
 const crv=videoArgs("https://example.com/video","out","focus",s,"crv-local");
 for(const pair of [["--config","/home/user/model profiles.yaml"],["--export","llc"],["--kb","/home/user/Notes"],["--cookies","/home/user/cookies.txt"]]){
  assert.deepEqual(crv.slice(crv.indexOf(pair[0]),crv.indexOf(pair[0])+2),pair);
 }
 for(const token of ["-S","res:1080","--remote-components","ejs:github"])assert.ok(crv.includes("--yt-dlp-arg="+token));
 const cvv=videoArgs("https://example.com/video","out","focus",s,"cvv-local");
 assert.ok(cvv.includes("--config"));
 for(const flag of ["--export","--kb","--cookies","--yt-dlp-arg=-S"])assert.ok(!cvv.includes(flag));
});
test("browser cookies and download overrides are restricted to CRV URLs",()=>{
 const s=parseSettings({cookiesFromBrowser:"firefox",ytDlpArgs:"--format=bv*+ba/b"});
 const url=videoArgs("https://example.com/video","out","focus",s);
 assert.deepEqual(url.slice(-4),["--cookies-from-browser","firefox","--yt-dlp-arg=--format","--yt-dlp-arg=bv*+ba/b"]);
 assert.ok(!videoArgs("a.mp4","out","focus",s).includes("--cookies-from-browser"));
});
test("rejects unsafe downloader options, incompatible settings and invalid paths",()=>{
 for(const ytDlpArgs of ["--exec\ntouch /tmp/oops","--config-locations=/tmp/config","--format\n--exec","--remote-components\nunknown","--output\n/tmp/a","--format","--plugin-dirs\n/tmp/plugins"])assert.throws(()=>parseSettings({ytDlpArgs}),ytDlpArgs);
 for(const input of [{config:"relative.yaml"},{config:"/tmp/config.txt"},{knowledgeBase:"relative"},{cookies:"/tmp/cookies",cookiesFromBrowser:"chrome"},{cookiesFromBrowser:"unknown"},{grouped:true,losslessCut:true},{grouped:true,knowledgeBase:"/tmp/kb"},{grouped:true,keepAudio:true},{grouped:true,extractionReport:true}])assert.throws(()=>parseSettings(input));
});
test("supports native frame width and CVV single-frame sampling",()=>{
 assert.ok(videoArgs("a.mp4","out","focus",parseSettings({frameWidth:0})).includes("0"));
 assert.equal(parseSettings({engine:"cvv-local",frames:1}).frames,1);
 assert.throws(()=>parseSettings({engine:"both",frames:1}));
});
test("native CRV timecodes are accepted and normalized",()=>{
 const s=parseSettings({from:"1:30",to:"0:02:30.5"});
 assert.equal(s.from,90);assert.equal(s.to,150.5);
 assert.throws(()=>parseSettings({from:"1:bogus"}));
 assert.throws(()=>parseSettings({from:"1:30",to:"1:00"}));
});
test("prepared CRV inputs omit every extraction-only flag",()=>{
 const s=parseSettings({frames:12,batch:3,model:"local-model",config:"/tmp/models.yaml",server:"http://localhost:8080",overwrite:true,frameWidth:640,from:2,scene:0.2,viewer:true,losslessCut:true,whisperModel:"base"});
 assert.deepEqual(videoArgs("/tmp/prepared","/tmp/unused","focus",s,"crv-local",true),["/tmp/prepared","--why","focus","--frames","12","--batch","3","--model","local-model","--server","http://localhost:8080","--config","/tmp/models.yaml"]);
});
test("CVV exposes native Whisper variants and maps shared legacy aliases",()=>{
 assert.ok(videoArgs("a.mp4","out","focus",parseSettings({engine:"cvv-local",whisperModel:"large-v3-turbo"}),"cvv-local").includes("large-v3-turbo"));
 const shared=parseSettings({engine:"both",whisperModel:"turbo"});
 assert.ok(videoArgs("a.mp4","out","focus",shared,"cvv-local").includes("large-v3-turbo"));
 assert.ok(videoArgs("a.mp4","out","focus",shared,"crv-local").includes("turbo"));
 assert.throws(()=>parseSettings({engine:"crv-local",whisperModel:"large-v3-turbo"}));
});
