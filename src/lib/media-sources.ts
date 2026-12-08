export function parseVideoUrl(value:unknown):string {
  if(typeof value!=="string")throw new Error("Enter an HTTP or HTTPS video URL.");
  const source=value.trim();
  if(source.length>8192||!/^https?:\/\/[^/?#]/i.test(source)||/[\s\\\x00-\x1f\x7f]/.test(source))throw new Error("Enter an HTTP or HTTPS video URL.");
  const url=URL.parse(source);
  if(!url||!url.hostname||url.username||url.password)throw new Error("Enter a valid video URL without credentials.");
  return source;
}
export function parseLocalPath(value:unknown):string {
  if(typeof value!=="string")throw new Error("Enter an absolute local video or directory path");
  const path=value.trim();
  if(!path.startsWith("/")||path==="/"||path.length>4096||/[\x00-\x1f\x7f]/.test(path))throw new Error("Enter an absolute local video or directory path");
  return path;
}
export function parseMediaSources(ids:unknown,urls:unknown,grouped:boolean,paths?:unknown):{ids:string[];urls:string[];paths?:string[]} {
  const list=urls===undefined?[]:urls;
  if(!Array.isArray(ids)||ids.some(id=>typeof id!=="string")||!Array.isArray(list)||ids.length+list.length>200)throw new Error("Invalid media attachments (200 maximum).");
  const local=paths===undefined?[]:paths;
  if(!Array.isArray(local)||ids.length+list.length+local.length>200)throw new Error("Invalid media attachments (200 maximum).");
  if(grouped&&local.length)throw new Error("Turn off segment grouping for local paths; numbered directories are handled automatically.");
  if(grouped&&list.length)throw new Error("Turn off segment grouping to analyze video URLs.");
  return {ids,urls:list.map(parseVideoUrl),...(paths===undefined?{}:{paths:local.map(parseLocalPath)})};
}

export function parseComposerInput(input:string):{prompt:string;urls:string[]} {
  const urls=new Set<string>();
  const prompt=input.replace(/(^|\s)(https?:\/\/\S+)/gi,(match,_space,source)=>{
    try{urls.add(parseVideoUrl(source));return "";}
    catch{return match;}
  }).trim();
  return {prompt,urls:[...urls]};
}
