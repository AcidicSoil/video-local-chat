export function parseVideoUrl(value:unknown):string {
  if(typeof value!=="string")throw new Error("Enter an HTTP or HTTPS video URL.");
  const source=value.trim();
  if(source.length>8192||!/^https?:\/\/[^/?#]/i.test(source)||/[\s\\\x00-\x1f\x7f]/.test(source))throw new Error("Enter an HTTP or HTTPS video URL.");
  const url=URL.parse(source);
  if(!url||!url.hostname||url.username||url.password)throw new Error("Enter a valid video URL without credentials.");
  return source;
}
export function parseMediaSources(ids:unknown,urls:unknown,grouped:boolean):{ids:string[];urls:string[]} {
  const list=urls===undefined?[]:urls;
  if(!Array.isArray(ids)||ids.some(id=>typeof id!=="string")||!Array.isArray(list)||ids.length+list.length>200)throw new Error("Invalid media attachments (200 maximum).");
  if(grouped&&list.length)throw new Error("Turn off segment grouping to analyze video URLs.");
  return {ids,urls:list.map(parseVideoUrl)};
}

export function parseComposerInput(input:string):{prompt:string;urls:string[]} {
  const urls=new Set<string>();
  const prompt=input.replace(/(^|\s)(https?:\/\/\S+)/gi,(match,_space,source)=>{
    try{urls.add(parseVideoUrl(source));return "";}
    catch{return match;}
  }).trim();
  return {prompt,urls:[...urls]};
}
