import {test} from "node:test";
import assert from "node:assert/strict";
import {sameOrigin} from "../src/lib/origin.ts";
test("allows local browser origin despite Next internal URL",()=>{
  const req = new Request("http://localhost:6606/api/upload",{headers:{host:"127.0.0.1:6606",origin:"http://127.0.0.1:6606"}});
  assert.equal(sameOrigin(req),true);
});
test("rejects cross-site and non-loopback origins",()=>{
  for(const [host,origin] of [["127.0.0.1:6606","http://example.com"],["evil.example","http://evil.example"]]){
    assert.equal(sameOrigin(new Request("http://localhost:6606/api/upload",{headers:{host,origin}})),false);
  }
});
