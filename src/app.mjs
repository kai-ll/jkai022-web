import {merge,latest,discoverYouTube,oauthClientId,oauthSession,scopes,folderId,snapshotFolder,saveSnapshot,loadSnapshot} from './core.mjs';
const $=id=>document.getElementById(id), key='jkai022.observations.v1';let data=[];
const status=t=>{$('status').textContent=t;};
try{data=merge([],JSON.parse(localStorage.getItem(key)||'[]'));}catch{status('기존 데이터를 읽지 못했습니다. 원본 로컬 저장은 유지됩니다.');}
function save(next){localStorage.setItem(key,JSON.stringify(next));data=next;render();}
function render(){const rows=latest(data).filter(x=>(!$('filter').value||x.platform===$('filter').value)&&x.term.toLowerCase().includes($('query').value.toLowerCase()));$('rows').replaceChildren();$('empty').hidden=!!rows.length;for(const x of rows){const tr=document.createElement('tr');for(const value of [x.platform,x.term,x.views.toLocaleString(),x.rate===null?'—':Math.round(x.rate).toLocaleString(),new Date(x.observedAt).toLocaleString()]){const td=document.createElement('td');td.textContent=value;tr.append(td);}const a=document.createElement('a');a.href=x.url;a.target='_blank';a.rel='noopener';a.textContent='출처 열기';tr.children[1].append(document.createElement('br'),a);$('rows').append(tr);}}
const now=new Date();$('entry').elements.observedAt.value=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
$('entry').onsubmit=e=>{e.preventDefault();try{const x=Object.fromEntries(new FormData(e.currentTarget));x.views=Number(x.views);save(merge(data,[x]));status('관측 저장 완료');}catch(err){status(err.message);}};
$('filter').onchange=render;$('query').oninput=render;
$('export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download='jkai022-observations.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$('import').onchange=async e=>{try{const incoming=JSON.parse(await e.target.files[0].text());if(!Array.isArray(incoming))throw Error('JSON 배열 형식이 필요합니다.');save(merge(data,incoming));status('가져오기 완료');}catch(err){status(err.message);}finally{e.target.value='';}};render();

$('manual-clear').onclick=()=>{if(confirm('브라우저에 저장된 수동 관측 전체를 삭제할까요?')){try{localStorage.removeItem(key);data=[];render();status('수동 기록 삭제 완료');}catch{status('수동 기록 삭제 실패');}}};
let ytController=null, ytEpoch=0;
const ytStatus=t=>{$('yt-status').textContent=t;};
const modeChange=()=>{const f=$('yt-form').elements;for(const n of ['term','days','duration','order'])f[n].disabled=f.mode.value==='popular';};
$('yt-form').elements.mode.onchange=modeChange;modeChange();
$('yt-clear').onclick=()=>{ytEpoch++;ytController?.abort();ytController=null;$('yt-rows').replaceChildren();$('yt-submit').disabled=!validSession('youtube');ytStatus('조회 결과 초기화 완료');};
function showYT(videos){$('yt-rows').replaceChildren();for(const v of videos){const tr=document.createElement('tr');const title=document.createElement('td'),a=document.createElement('a');a.href=v.url;a.target='_blank';a.rel='noopener';a.textContent=v.title??v.id;title.append(a,document.createElement('br'),document.createTextNode(v.channel??'—'));tr.append(title);for(const value of [v.views,v.likes,v.comments,v.publishedAt,v.duration,v.tags.join(' · ')]){const td=document.createElement('td');td.textContent=value??'—';tr.append(td);}$('yt-rows').append(tr);}}
$('yt-form').onsubmit=async e=>{e.preventDefault();if(!$('yt-form').elements.consent.checked||!validSession('youtube'))return;const epoch=++ytEpoch;ytController?.abort();ytController=new AbortController();const form=$('yt-form').elements;const opts={mode:form.mode.value,region:form.region.value,days:form.days.value,duration:form.duration.value,order:form.order.value,limit:form.limit.value,term:form.term.value};$('yt-submit').disabled=true;$('yt-rows').replaceChildren();ytStatus('YouTube 조회 중…');try{const videos=await discoverYouTube(opts,{accessToken:sessions.youtube.token,signal:ytController.signal});if(epoch!==ytEpoch)return;showYT(videos);ytStatus('YouTube API · '+opts.region+' · '+(opts.mode==='popular'?'인기 차트':'최근 영상 검색')+' · '+videos.length+'개 · '+new Date().toLocaleString()+(videos.length?'':' · 결과 없음'));}catch(err){if(epoch===ytEpoch)ytStatus(err.message);}finally{if(epoch===ytEpoch){$('yt-submit').disabled=!validSession('youtube');ytController=null;}}};

const sessions={drive:null,youtube:null}, generations={drive:0,youtube:0}, timers={drive:null,youtube:null};
let pendingAuth=false,driveBusy=false,connectedRoot='';
let configuredClientId='';try{configuredClientId=oauthClientId(document.querySelector('meta[name="google-oauth-client-id"]')?.content);}catch{}
const validSession=k=>sessions[k]&&sessions[k].expires>Date.now();
const driveStatus=t=>{$('drive-status').textContent=t;};
function updateAuth(){
 $('auth-status').textContent='Drive: '+(validSession('drive')?'연결됨':'미연결')+' · YouTube: '+(validSession('youtube')?'연결됨':'미연결')+(!configuredClientId?' · 배포 OAuth 설정 누락':'');
 $('drive-save').disabled=$('drive-load').disabled=!validSession('drive')||!connectedRoot||driveBusy;
 $('yt-submit').disabled=!validSession('youtube')||!!ytController;
 $('drive-connect').disabled=$('yt-connect').disabled=pendingAuth||driveBusy||!configuredClientId;
}
function disconnect(k){
 generations[k]++;clearTimeout(timers[k]);sessions[k]=null;
 if(k==='youtube'){ytEpoch++;ytController?.abort();ytController=null;$('yt-rows').replaceChildren();ytStatus('YouTube 연결 해제 · 결과 삭제');}
 else{connectedRoot='';driveStatus('Drive 연결 해제');}
 updateAuth();
}
function connect(k){
 if(pendingAuth||driveBusy)return;
 let clientId,root;
 try{
  clientId=oauthClientId(configuredClientId);
  if(k==='drive')root=folderId($('drive-root').value);
  if(k==='youtube'&&!$('yt-form').elements.consent.checked)throw Error('YouTube 이용약관 및 개인정보 처리 안내에 먼저 동의하세요.');
  if(!globalThis.google?.accounts?.oauth2)throw Error('Google 인증 모듈 로딩 실패 또는 아직 로딩 중입니다.');
 }catch(e){(k==='drive'?driveStatus:ytStatus)(e.message);return;}
 disconnect(k);const epoch=++generations[k];pendingAuth=true;updateAuth();
 const fail=()=>{pendingAuth=false;if(epoch===generations[k]){disconnect(k);(k==='drive'?driveStatus:ytStatus)('Google 인증 취소 또는 실패');}updateAuth();};
 try{google.accounts.oauth2.initTokenClient({client_id:clientId,scope:scopes[k],include_granted_scopes:false,error_callback:fail,callback:async response=>{
  pendingAuth=false;if(epoch!==generations[k]){updateAuth();return;}
  try{
   const session=oauthSession(response,scopes[k]);
   if(k==='drive'){driveBusy=true;updateAuth();await snapshotFolder(root,session.token);if(epoch!==generations[k])return;connectedRoot=root;}
   sessions[k]=session;timers[k]=setTimeout(()=>disconnect(k),Math.max(0,session.expires-Date.now()));
   (k==='drive'?driveStatus:ytStatus)(k==='drive'?'JKAI022/snapshots 확인 완료':'YouTube 읽기 전용 연결 완료');
  }catch(e){if(epoch===generations[k]){disconnect(k);(k==='drive'?driveStatus:ytStatus)(e.message);}}
  finally{if(k==='drive')driveBusy=false;updateAuth();}
 }}).requestAccessToken({prompt:'select_account'});}catch{fail();}
}
$('drive-connect').onclick=()=>connect('drive');$('yt-connect').onclick=()=>connect('youtube');
$('drive-disconnect').onclick=()=>disconnect('drive');$('yt-disconnect').onclick=()=>disconnect('youtube');
$('drive-root').onchange=()=>disconnect('drive');
async function driveAction(kind){
 if(!validSession('drive')||!connectedRoot||driveBusy)return;
 const epoch=generations.drive,session=sessions.drive,root=connectedRoot;driveBusy=true;updateAuth();
 try{
  if(kind==='save'){if(!data.length)throw Error('저장할 수동 관측이 없습니다.');driveStatus('Drive 저장 및 재조회 중…');const r=await saveSnapshot(root,data,session.token);if(epoch===generations.drive)driveStatus('저장 및 재조회 성공 · '+r.count+'개 · '+r.name);}
  else{driveStatus('Drive 최신 스냅샷 읽는 중…');const r=await loadSnapshot(root,session.token);if(epoch===generations.drive){save(merge(data,r.rows));driveStatus('병합 완료 · '+r.rows.length+'개 · '+r.name);}}
 }catch(e){if(epoch===generations.drive)driveStatus(e.message);}
 finally{driveBusy=false;updateAuth();}
}
$('drive-save').onclick=()=>driveAction('save');$('drive-load').onclick=()=>driveAction('load');updateAuth();
