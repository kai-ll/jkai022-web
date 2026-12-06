export function validate(x) {
  if (!x || !['YouTube','Instagram','Other'].includes(x.platform) || typeof x.term !== 'string' || !x.term.trim()) throw Error('플랫폼과 검색어를 확인하세요.');
  const u = new URL(x.url);
  if (u.protocol !== 'https:') throw Error('HTTPS 출처 URL이 필요합니다.');
  if (!Number.isSafeInteger(x.views) || x.views < 0 || !Number.isFinite(Date.parse(x.observedAt))) throw Error('조회수와 관측 시각을 확인하세요.');
  if (x.publishedAt && (!Number.isFinite(Date.parse(x.publishedAt)) || Date.parse(x.publishedAt)>Date.parse(x.observedAt))) throw Error('게시 시각을 확인하세요.');
  return {platform:x.platform,term:x.term.trim(),url:u.href,views:x.views,observedAt:new Date(x.observedAt).toISOString(),publishedAt:x.publishedAt?new Date(x.publishedAt).toISOString():null,method:'manual'};
}
export function merge(old, incoming){ const m=new Map(); for(const raw of [...old,...incoming]){const x=validate(raw);m.set(JSON.stringify([x.platform,x.url,x.observedAt]),x);}return [...m.values()]; }
export function latest(rows){const groups=new Map();for(const x of rows){const k=JSON.stringify([x.platform,x.url]);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x);}return [...groups.values()].map(g=>{g.sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt));const [a,b]=g;const hours=b?(Date.parse(a.observedAt)-Date.parse(b.observedAt))/3600000:0;return {...a,rate:hours>0&&a.views>=b.views?(a.views-b.views)/hours:null};}).sort((a,b)=>(b.rate??-1)-(a.rate??-1));}
