export function validate(x) {
  if (!x || !['YouTube','Instagram','Other'].includes(x.platform) || typeof x.term !== 'string' || !x.term.trim()) throw Error('플랫폼과 검색어를 확인하세요.');
  if(x.method && x.method!=='manual') throw Error('API 데이터는 수동 관측에 가져올 수 없습니다.');
  const u = new URL(x.url);
  if (u.protocol !== 'https:') throw Error('HTTPS 출처 URL이 필요합니다.');
  if (!Number.isSafeInteger(x.views) || x.views < 0 || !Number.isFinite(Date.parse(x.observedAt))) throw Error('조회수와 관측 시각을 확인하세요.');
  if (x.publishedAt && (!Number.isFinite(Date.parse(x.publishedAt)) || Date.parse(x.publishedAt)>Date.parse(x.observedAt))) throw Error('게시 시각을 확인하세요.');
  return {platform:x.platform,term:x.term.trim(),url:u.href,views:x.views,observedAt:new Date(x.observedAt).toISOString(),publishedAt:x.publishedAt?new Date(x.publishedAt).toISOString():null,method:'manual'};
}
export function merge(old, incoming){ const m=new Map(); for(const raw of [...old,...incoming]){const x=validate(raw);m.set(JSON.stringify([x.platform,x.url,x.observedAt]),x);}return [...m.values()]; }
export function latest(rows){const groups=new Map();for(const x of rows){const k=JSON.stringify([x.platform,x.url]);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x);}return [...groups.values()].map(g=>{g.sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt));const [a,b]=g;const hours=b?(Date.parse(a.observedAt)-Date.parse(b.observedAt))/3600000:0;return {...a,rate:hours>0&&a.views>=b.views?(a.views-b.views)/hours:null};}).sort((a,b)=>(b.rate??-1)-(a.rate??-1));}

const YT_BASE='https://www.googleapis.com/youtube/v3/';
const allowedRegions=['US','KR','JP','GB','IN','BR'];
export function youtubeParams(opts, now=new Date()) {
  const {mode,region,days,duration,order,limit,term}=opts;
  if(!allowedRegions.includes(region)||![10,25,50].includes(Number(limit))) throw Error('지역 또는 결과 수가 올바르지 않습니다.');
  const common={regionCode:region,maxResults:String(limit)};
  if(mode==='popular') return {endpoint:'videos',params:{...common,part:'snippet,statistics,contentDetails',chart:'mostPopular'}};
  if(mode!=='search'||![1,3,7,30].includes(Number(days))||!['short','any'].includes(duration)||!['viewCount','date','relevance'].includes(order)) throw Error('검색 조건을 확인하세요.');
  return {endpoint:'search',params:{...common,part:'snippet',type:'video',order,videoDuration:duration,publishedAfter:new Date(now.getTime()-Number(days)*86400000).toISOString(),...(String(term||'').trim()?{q:String(term).trim()}:{} )}};
}
async function ytRequest(endpoint,params,apiKey,fetcher,signal){
  const u=new URL(endpoint,YT_BASE);u.search=new URLSearchParams(params).toString();
  let response;
  try{response=await fetcher(u.href,{headers:{'X-Goog-Api-Key':apiKey},cache:'no-store',credentials:'omit',signal});}catch{throw Error('YouTube API 연결 실패 또는 취소. 네트워크 및 키 설정을 확인하세요.');}
  if(!response.ok){
    let reason='';try{reason=(await response.json()).error?.errors?.[0]?.reason||'';}catch{}
    const msg=['quotaExceeded','dailyLimitExceeded','rateLimitExceeded','userRateLimitExceeded'].includes(reason)?'API 할당량 또는 호출 제한에 도달했습니다.':response.status===400||response.status===401||response.status===403?'API 키, YouTube Data API 활성화, 웹사이트 제한 또는 권한을 확인하세요.':'YouTube API 요청 실패.';
    throw Error(msg+' (HTTP '+response.status+')');
  }
  let json;try{json=await response.json();}catch{throw Error('YouTube API 응답을 읽을 수 없습니다.');}
  if(!Array.isArray(json.items))throw Error('YouTube API 응답 형식 오류.');
  return json.items;
}
export async function discoverYouTube(opts,{apiKey,fetcher=globalThis.fetch,now=new Date(),signal}={}){
  if(typeof apiKey!=='string'||!apiKey.trim())throw Error('JKAI022 전용 API 키를 입력하세요.');
  const {endpoint,params}=youtubeParams(opts,now);
  const items=await ytRequest(endpoint,params,apiKey.trim(),fetcher,signal);
  let videos=items;
  if(endpoint==='search'){
    const ids=[...new Set(items.map(x=>x.id?.videoId).filter(x=>typeof x==='string'&&/^[A-Za-z0-9_-]{11}$/.test(x)))];
    if(!ids.length)return [];
    const details=await ytRequest('videos',{part:'snippet,statistics,contentDetails',id:ids.join(',')},apiKey.trim(),fetcher,signal);
    const byId=new Map(details.map(x=>[x.id,x]));videos=ids.map(id=>byId.get(id)).filter(Boolean);
  }
  return videos.filter(v=>typeof v.id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(v.id)).map(v=>({id:v.id,url:'https://www.youtube.com/watch?v='+v.id,title:v.snippet?.title??null,channel:v.snippet?.channelTitle??null,publishedAt:v.snippet?.publishedAt??null,tags:Array.isArray(v.snippet?.tags)?v.snippet.tags.filter(t=>typeof t==='string'):[],duration:v.contentDetails?.duration??null,views:v.statistics?.viewCount??null,likes:v.statistics?.likeCount??null,comments:v.statistics?.commentCount??null}));
}
