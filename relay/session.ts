export type Session = {origin:string; reviewer:string; token:string};
export function endpoint(origin:string){
  const url=new URL(origin);
  if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)
    throw Error('Configure an HTTPS service URL.');
  return origin.replace(/\/+$/,'');
}
export function restore(raw:string|null, origin:string):Session|null {
  if(!raw)return null;
  const s=JSON.parse(raw);
  if(s?.origin!==endpoint(origin)||typeof s.reviewer!=='string'||!/^[-\w]{1,48}$/.test(s.reviewer)
      ||typeof s.token!=='string'||!/^[-\w]{43}$/.test(s.token))return null;
  return s;
}
export function storageKey(session:Session|null){
  return session?'relay:v2:'+encodeURIComponent(session.origin)+':'+session.reviewer:'relay:v1:demo';
}
export async function login(origin:string, key:string):Promise<Session>{
  const base=endpoint(origin),token=key.trim();
  if(!/^[-\w]{43}$/.test(token))throw Error('Check your access key.');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),8000);
  try{
    const result=await fetch(base+'/me',{headers:{Authorization:'Bearer '+token},signal:controller.signal,redirect:'error'});
    if(!result.ok)throw Error('Access denied');
    const {reviewer}=await result.json();
    const session=restore(JSON.stringify({origin:base,token,reviewer}),base);
    if(!session)throw Error('Unknown reviewer');
    return session;
  }finally{clearTimeout(timer)}
}
