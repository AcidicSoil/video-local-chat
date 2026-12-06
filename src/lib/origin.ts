export function sameOrigin(request:Request):boolean{
  const host=request.headers.get("host");
  if(!host || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host))return false;
  return request.headers.get("origin")==="http://"+host;
}
export function localRead(request:Request):boolean{
 const host=request.headers.get("host");
 const site=request.headers.get("sec-fetch-site");
 return Boolean(host&&/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)&&(!site||site==="same-origin"||site==="none"));
}
