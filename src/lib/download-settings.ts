export const cookieBrowsers=["chrome","chromium","firefox","edge","brave","opera","vivaldi","safari"] as const;
export type DownloadSettings={cookies?:string;cookiesFromBrowser?:string;ytDlpArgs?:string};
const valueFlags=new Set(["-S","--format-sort","-f","--format","--limit-rate","--retries","--fragment-retries","--socket-timeout","--remote-components"]);
const switches=new Set(["--no-playlist","--no-warnings","--no-mtime","--prefer-free-formats","--force-ipv4","--force-ipv6"]);
export function downloadTokens(raw:unknown):string[]{
 if(raw===undefined||raw==="")return [];
 if(typeof raw!=="string"||raw.length>4096)throw new Error("Invalid yt-dlp options");
 const lines=raw.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
 const tokens:string[]=[];
 for(let i=0;i<lines.length;i++){
  const line=lines[i],eq=line.indexOf("="),flag=eq<0?line:line.slice(0,eq);
  if(switches.has(flag)&&eq<0){tokens.push(flag);continue;}
  if(!valueFlags.has(flag))throw new Error("Unsupported yt-dlp option: "+flag);
  const value=eq<0?lines[++i]:line.slice(eq+1);
  if(!value||value.startsWith("-")||/[\x00-\x1f\x7f]/.test(value))throw new Error("Missing or invalid value for "+flag);
  if(flag==="--remote-components"&&!["ejs:github","ejs:npm"].includes(value))throw new Error("Unsupported yt-dlp remote component");
  tokens.push(flag,value);
 }
 return tokens;
}
export function parseDownloadSettings(input:Record<string,unknown>):DownloadSettings {
 const cookies=typeof input.cookies==="string"?input.cookies.trim():"";
 const browser=typeof input.cookiesFromBrowser==="string"?input.cookiesFromBrowser.trim():"";
 if(cookies&&(cookies.length>512||!cookies.startsWith("/")||/[\x00-\x1f\x7f]/.test(cookies)))throw new Error("Cookie file must be an absolute local path");
 if(browser&&!cookieBrowsers.some(item=>item===browser))throw new Error("Unsupported cookie browser");
 if(cookies&&browser)throw new Error("Choose a cookie file or a browser, not both");
 const tokens=downloadTokens(input.ytDlpArgs);
 return {...(cookies?{cookies}:{}),...(browser?{cookiesFromBrowser:browser}:{}),...(tokens.length?{ytDlpArgs:tokens.join("\n")}:{})};
}
