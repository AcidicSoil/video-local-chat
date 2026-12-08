import {test} from "node:test";
import assert from "node:assert/strict";
import {parseVideoUrl,parseMediaSources,parseComposerInput} from "../src/lib/media-sources.ts";
import {parseSettings,videoArgs} from "../src/lib/settings.ts";
const url="https://www.youtube.com/watch?v=abc123&t=30";
test("URL-only and mixed media requests preserve the source",()=>{
  assert.deepEqual(parseMediaSources([], [url],false),{ids:[],urls:[url]});
  assert.deepEqual(parseMediaSources(["upload-id"],[url],false),{ids:["upload-id"],urls:[url]});
  assert.deepEqual(parseMediaSources(["upload-id"],undefined,false),{ids:["upload-id"],urls:[]});
});
test("both wrappers receive the video URL as one positional argument",()=>{
  const source=parseVideoUrl(" "+url+" ");
  for(const engine of ["crv-local","cvv-local"] as const){
    assert.deepEqual(videoArgs(source,"out","review",parseSettings({engine}),engine).slice(0,5),[url,"--out","out","--why","review"]);
  }
});
test("rejects invalid URL inputs and excessive or grouped URL batches",()=>{
  for(const value of ["file:///tmp/a.mp4","javascript:alert(1)","https://","https:///example.com","https://a.test/a b","https://user:pass@a.test/a","--help","https://a.test/\nfoo",null]){
    assert.throws(()=>parseVideoUrl(value));
  }
  assert.throws(()=>parseMediaSources([],url,false));
  assert.throws(()=>parseMediaSources(Array(200).fill("upload-id"),[url],false));
  assert.throws(()=>parseMediaSources([], [url],true));
});

test("a pasted URL becomes media with the default prompt",()=>{
  assert.deepEqual(parseComposerInput("  "+url+"  "),{prompt:"",urls:[url]});
});
test("a URL and a question can be sent together",()=>{
  assert.deepEqual(parseComposerInput(url+"\nDescribe the workflow."),{prompt:"Describe the workflow.",urls:[url]});
  assert.deepEqual(parseComposerInput("Analyze "+url+" for key steps."),{prompt:"Analyze for key steps.",urls:[url]});
});
test("multiple links are deduplicated; ordinary prompts remain intact",()=>{
  const other="https://example.com/clip.mp4?token=a%2Fb";
  assert.deepEqual(parseComposerInput(url+"\n"+other+"\n"+url),{prompt:"",urls:[url,other]});
  assert.deepEqual(parseComposerInput("What happens next?"),{prompt:"What happens next?",urls:[]});
  assert.deepEqual(parseComposerInput("Review file:///tmp/test.mp4"),{prompt:"Review file:///tmp/test.mp4",urls:[]});
});
