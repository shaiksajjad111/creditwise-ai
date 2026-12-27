export function bearer(header=''){const m=/^Bearer ([^\s]+)$/.exec(header);return m?.[1]||null;}
export async function authenticate(token,{url,key,fetcher=fetch}){
  if(!token)return null;
  const r=await fetcher(url.replace(/\/$/,'')+'/auth/v1/user',{headers:{apikey:key,Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)});
  if(r.status===401||r.status===403)return null;
  if(!r.ok)throw Error('Authentication unavailable');
  const user=await r.json();
  return typeof user.id==='string'&&user.id?user:null;
}
export function safeInput(body){
  const {mode,text='',audio,mime,profile=''}=body||{};
  if(!['expense','card'].includes(mode)||typeof text!=='string'||typeof profile!=='string'||text.length>18000||profile.length>3000||(!text.trim()&&!audio))throw Error('Enter valid text or audio (maximum 18,000 characters).');
  if(audio&&(typeof audio!=='string'||audio.length>9500000||!/^audio\/(webm|ogg|mp4|wav|mpeg|aac|x-m4a)(;|$)/i.test(mime||'')||!/^[A-Za-z0-9+/]+={0,2}$/.test(audio)))throw Error('Unsupported or oversized audio. Record up to one minute.');
  return {mode,text,audio,mime,profile};
}
