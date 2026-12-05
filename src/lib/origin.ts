export function sameOrigin(request:Request):boolean{
  const host=request.headers.get("host");
  if(!host || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host))return false;
  return request.headers.get("origin")==="http://"+host;
}
