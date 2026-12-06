import {test} from "node:test";
import assert from "node:assert/strict";
import {byteRange,inside} from "../src/lib/asset-files.ts";
import {mkdtemp,writeFile,symlink,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
test("supports bounded and suffix byte ranges",()=>{
 assert.deepEqual(byteRange("bytes=10-19",100),[10,19]);
 assert.deepEqual(byteRange("bytes=-10",100),[90,99]);
 assert.throws(()=>byteRange("bytes=100-",100));
});
test("asset resolution rejects traversal and escaping symlinks",async()=>{
 const root=await mkdtemp(join(tmpdir(),"vl-assets-"));
 try{await writeFile(join(root,"ok.txt"),"ok");await symlink("/etc/passwd",join(root,"escape"));
 assert.equal(await inside(root,["ok.txt"]),join(root,"ok.txt"));
 await assert.rejects(inside(root,["..","passwd"]));await assert.rejects(inside(root,["escape"]));}
 finally{await rm(root,{recursive:true,force:true});}
});
