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
