const response=(data,status=200,ttl=0)=>Response.json(data,{status,headers:{'Cache-Control':ttl?'public, max-age=0':'no-store','Netlify-CDN-Cache-Control':ttl?'public, s-maxage='+ttl:'no-store'}});
let cache=null,pending=null;
const base='https://api.apexlegendsstatus.com/maprotation';
function timestamp(v){if(v==null||v==='')return NaN;const n=Number(v);return Number.isFinite(n)?(n>1e12?n/1000:n):Date.parse(v)/1000}
function slot(x){if(!x)return null;const name=typeof x.map==='string'?x.map:x.map?.name??x.mapName;const start=timestamp(x.start??x.startTimestamp??x.startTime??x.startDate),end=timestamp(x.end??x.endTimestamp??x.endTime??x.endDate);if(typeof name!=='string'||!name.trim()||!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return null;return {map:name.trim().slice(0,80),start,end}}
function rotation(x){const current=slot(x?.current),next=slot(x?.next);return current?{current,next}:null}
function active(x,now){return x&&x.current.start<=now+5&&x.current.end>now?x:null}
function failure(error,upstreamStatus){const result={error,...(Number.isInteger(upstreamStatus)?{upstreamStatus}:{})};console.warn('map-rotation:',error,upstreamStatus??'');return result}
async function load(key){let r;try{const url=new URL(base);url.searchParams.set('auth',key);url.searchParams.set('version','2');r=await fetch(url,{headers:{'User-Agent':'DropPoint/0.3.2 (Simple Man Studios; apex-droppoint.netlify.app)','Accept':'*/*'},redirect:'error',signal:AbortSignal.timeout(8000)});}catch(e){return failure(e?.name==='TimeoutError'?'UPSTREAM_TIMEOUT':'UPSTREAM_NETWORK_ERROR')}
if(!r.ok)return failure(r.status===403||r.status===401?'UPSTREAM_AUTH_REJECTED':r.status===429?'UPSTREAM_RATE_LIMITED':r.status===406?'UPSTREAM_REQUEST_NOT_ACCEPTED':'UPSTREAM_HTTP_ERROR',r.status);
let payload;try{payload=await r.json()}catch{return failure('UPSTREAM_INVALID_JSON',r.status)}
if(!payload||typeof payload!=='object')return failure('INVALID_ROTATION',r.status);
const j=payload.data&&typeof payload.data==='object'?payload.data:payload;
const modes=Object.fromEntries(Object.entries(j).map(([k,v])=>[k.toLowerCase().replace(/[^a-z0-9]/g,''),v]));
const casual=rotation(modes.battleroyale??modes.battleroyal??modes.pubs??modes.casual??j),ranked=rotation(modes.ranked??modes.battleroyaleranked??modes.battleroyalranked??modes.rankedbattleroyale);
if(!casual&&!ranked)return failure('INVALID_ROTATION',r.status);
const now=Date.now()/1000, a=active(casual,now),b=active(ranked,now);
if(!a&&!b)return failure('STALE_ROTATION',r.status);
const ttl=Math.max(1,Math.min(30,Math.floor(Math.min(...[a,b].filter(Boolean).map(x=>x.current.end))-now)));
const data={casual:a,ranked:b,fetchedAt:new Date().toISOString()};
cache={data,expires:Date.now()+ttl*1000};return {data,ttl}}
export default async function handler(req){if(req.method!=='GET')return response({code:'METHOD_NOT_ALLOWED'},405);try{const key=(globalThis.Netlify?.env?.get('APEX_API_KEY')??process.env.APEX_API_KEY??'').trim();if(!key){console.warn('map-rotation: NOT_CONFIGURED');return response({code:'NOT_CONFIGURED'},503)}if(cache&&cache.expires>Date.now())return response(cache.data,200,Math.max(1,Math.floor((cache.expires-Date.now())/1000)));if(!pending)pending=load(key).finally(()=>{pending=null});const out=await pending;return out.error?response({code:out.error,...(out.upstreamStatus?{upstreamStatus:out.upstreamStatus}:{})},502):response(out.data,200,out.ttl)}catch{console.error('map-rotation: FUNCTION_ERROR');return response({code:'FUNCTION_ERROR'},500)}}
