import {merge,latest,discoverYouTube,discoverKoreaEntertainment,oauthClientId,oauthSession,googleScopes,restoreGoogleSession,rememberGoogleSession,clearGoogleSession,folderId,snapshotFolder,saveSnapshot,loadSnapshot,resolveDriveRoot,oauthErrorMessage,trendsLinks,trendRegion,readSharedRelay,checkSharedRelay,collectRelayTrends,saveTrendSnapshot,loadTrendSnapshot,loadIdeaBoard,saveIdeaReviews,loadRadar} from './core.mjs?v=0.7.0';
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
let ytController=null, ytEpoch=0,ytGroups=[];
const ytStatus=t=>{$('yt-status').textContent=t;};
const batchStatus=t=>{$('yt-batch-status').textContent=t;};
function updateYTControls(){const connected=!!validSession('youtube')&&$('yt-consent').checked;$('yt-submit').disabled=$('yt-batch').disabled=!connected||!!ytController;$('yt-stop').disabled=!ytController;$('yt-group').disabled=!ytGroups.length;}
function clearYTGroups(){ytGroups=[];$('yt-group').replaceChildren(new Option('조회 그룹 선택',''));$('yt-group').disabled=true;batchStatus('검색 4회, 상세 조회 최대 4회. API 결과는 현재 페이지에서만 확인합니다.');}
function showGroup(index){const g=ytGroups[index];if(!g)return;showYT(g.videos);ytStatus(g.status==='ok'?g.term+' · KR · 최근 3일 · '+g.videos.length+'개 · 조회수순 (검색량 아님)':g.term+' · '+g.error);}
$('yt-group').onchange=()=>{if($('yt-group').value!=='')showGroup(Number($('yt-group').value));};
$('yt-stop').onclick=()=>ytController?.abort();
const modeChange=()=>{const f=$('yt-form').elements;for(const n of ['term','days','duration','order'])f[n].disabled=f.mode.value==='popular';};
$('yt-form').elements.mode.onchange=modeChange;modeChange();
$('yt-clear').onclick=()=>{ytEpoch++;ytController?.abort();ytController=null;clearYTGroups();$('yt-rows').replaceChildren();updateYTControls();ytStatus('조회 결과 초기화 완료');};
function showYT(videos){$('yt-rows').replaceChildren();for(const v of videos){const tr=document.createElement('tr');const title=document.createElement('td'),a=document.createElement('a');a.href=v.url;a.target='_blank';a.rel='noopener';a.textContent=v.title??v.id;title.append(a,document.createElement('br'),document.createTextNode(v.channel??'—'));tr.append(title);for(const value of [v.views,v.likes,v.comments,v.publishedAt,v.duration,v.tags.join(' · ')]){const td=document.createElement('td');td.textContent=value??'—';tr.append(td);}$('yt-rows').append(tr);}}
$('yt-form').onsubmit=async e=>{e.preventDefault();if(!$('yt-consent').checked||!validSession('youtube'))return;const epoch=++ytEpoch;ytController?.abort();clearYTGroups();ytController=new AbortController();updateYTControls();const form=$('yt-form').elements;const opts={mode:form.mode.value,region:form.region.value,days:form.days.value,duration:form.duration.value,order:form.order.value,limit:form.limit.value,term:form.term.value};$('yt-submit').disabled=true;$('yt-rows').replaceChildren();ytStatus('YouTube 조회 중…');try{const videos=await discoverYouTube(opts,{accessToken:sessions.youtube.token,signal:ytController.signal});if(epoch!==ytEpoch)return;showYT(videos);ytStatus('YouTube API · '+opts.region+' · '+(opts.mode==='popular'?'인기 차트':'최근 영상 검색')+' · '+videos.length+'개 · '+new Date().toLocaleString()+(videos.length?'':' · 결과 없음'));}catch(err){if(epoch===ytEpoch)ytStatus(err.message);}finally{if(epoch===ytEpoch){ytController=null;updateYTControls();}}};

$('yt-batch').onclick=async()=>{
 if(!$('yt-consent').checked||!validSession('youtube')||ytController)return;
 const epoch=++ytEpoch,controller=new AbortController();ytController=controller;clearYTGroups();$('yt-rows').replaceChildren();updateYTControls();
 try{
 const result=await discoverKoreaEntertainment({accessToken:sessions.youtube.token,signal:controller.signal,onProgress:({completed,total,term})=>{if(epoch===ytEpoch)batchStatus((completed+1)+'/'+total+' · '+term+' 조회 중…');},onGroup:g=>{
 if(epoch!==ytEpoch)return;const index=ytGroups.push(g)-1;$('yt-group').append(new Option(g.term+(g.status==='error'?' · 실패':' · '+g.videos.length+'개'),String(index)));$('yt-group').disabled=false;if(index===0){$('yt-group').value='0';showGroup(0);}
 }});
 if(epoch===ytEpoch)batchStatus((result.cancelled?'중지 · ':'')+result.completed+'/'+result.total+'개 탐색 처리 · 성공 '+result.groups.filter(g=>g.status==='ok').length+'개 · 결과는 현재 페이지에서만 확인');
 }catch(e){if(epoch===ytEpoch)batchStatus(e.message);}
 finally{if(epoch===ytEpoch){ytController=null;updateYTControls();}}
};

const sessions={drive:null,youtube:null}, generations={drive:0,youtube:0}, timers={google:null};
let pendingAuth=null,authTimeout=null,driveBusy=false,connectedRoot='',gisState='loading';
let tabStorage;try{tabStorage=window.sessionStorage;}catch{}
const authNotice=t=>{$('auth-error').textContent=t;};
let configuredClientId='';try{configuredClientId=oauthClientId(document.querySelector('meta[name="google-oauth-client-id"]')?.content);}catch{}
const validSession=k=>sessions[k]&&sessions[k].expires>Date.now();
const driveStatus=t=>{$('drive-status').textContent=t;};
function updateAuth(){
 $('auth-status').textContent='Drive: '+(validSession('drive')?'연결됨':'미연결')+' · YouTube: '+(validSession('youtube')?'연결됨':'미연결')+(!configuredClientId?' · 배포 OAuth 설정 누락':gisState==='loading'?' · Google 인증 모듈 로딩 중':gisState==='error'?' · Google 인증 모듈 로딩 실패':' · Google 인증 모듈 준비됨')+(pendingAuth?' · 인증 응답 대기 중':'')+(driveBusy?' · Drive 확인/작업 중':'');
 $('drive-save').disabled=$('drive-load').disabled=!validSession('drive')||!connectedRoot||driveBusy;
 updateYTControls();
 $('google-connect').disabled=!!pendingAuth||driveBusy||!configuredClientId||gisState==='loading';
 $('google-connect').textContent=validSession('drive')&&validSession('youtube')?'Reconnect Google':'Connect Google';
 $('google-disconnect').disabled=!pendingAuth&&!driveBusy&&!validSession('drive')&&!validSession('youtube');
 $('auth-cancel').hidden=!pendingAuth;
 updateIdeaControls();updateRadarControls();

}
function finishAuth(ticket){
 if(pendingAuth!==ticket)return false;
 clearTimeout(authTimeout);pendingAuth=null;updateAuth();return true;
}
function disconnect(){
 clearGoogleSession(tabStorage);
 if(pendingAuth)finishAuth(pendingAuth);
 for(const k of ['drive','youtube']){generations[k]++;sessions[k]=null;}
 clearTimeout(timers.google);timers.google=null;
 ytEpoch++;ytController?.abort();ytController=null;clearYTGroups();$('yt-rows').replaceChildren();ytStatus('YouTube 연결 해제 · 결과 삭제');
 connectedRoot='';$('relay-status').textContent='Relay: Google Drive 연결 필요';driveStatus('Drive 연결 해제');
 clearIdea();clearRadar();trendSnapshot=null;trendLoadId++;$('trend-rows').replaceChildren();$('trend-empty').hidden=true;
 $('trend-refresh').disabled=$('trend-load').disabled=$('trend-region').disabled=false;
 trendStatus('Google Drive 연결 후 실시간 수집을 누르세요.');
 updateAuth();
}
async function activateGoogleSession(session,root,epoch,restored){
   authNotice(restored?'이전 Google 연결 복원 중…':'Google 인증 성공 · JKAI022 폴더 확인 중…');
   root=await resolveDriveRoot(root,session.token);await snapshotFolder(root,session.token);
   if(epoch!==generations.drive)return;
   if(session.expires<=Date.now())throw Error('Google 인증이 만료되었습니다. 다시 연결하세요.');
   connectedRoot=root;$('drive-root').value=root;
   sessions.drive=sessions.youtube=session;
   timers.google=setTimeout(()=>{disconnect();authNotice('Google 인증 만료 · 다시 연결하세요.');},Math.max(0,session.expires-Date.now()));
   const saved=rememberGoogleSession(tabStorage,configuredClientId,session,root);
   void refreshIdeaBoard();void refreshRadar();
   authNotice((restored?'Google 연결 복원 완료':'Google Drive 및 YouTube 읽기 전용 연결 완료')+(saved?'':' · 탭 저장소 사용 불가, 새로고침 시 재연결 필요'));driveStatus('Google Drive 연결 완료 · JKAI022/snapshots 확인됨');ytStatus('YouTube 읽기 전용 연결 완료');
   $('relay-status').textContent='Relay: 설정 및 인증 확인 중…';
   try{await checkSharedRelay(root,session.token);if(epoch===generations.drive)$('relay-status').textContent='Relay: 연결됨';}
   catch{if(epoch===generations.drive)$('relay-status').textContent='Relay: 연결 실패 · 비공개 config/relay.json 및 Relay 인증 확인 필요';}
}
async function restoreConnection(){
 const saved=restoreGoogleSession(tabStorage,configuredClientId);
 if(!saved)return;
 const epoch=generations.drive;
 $('yt-consent').checked=true;$('drive-root').value=saved.root;driveBusy=true;updateAuth();
 try{await activateGoogleSession(saved.session,saved.root,epoch,true);}
 catch{if(epoch===generations.drive){disconnect();authNotice('이전 연결을 복원할 수 없습니다. Google을 다시 연결하세요.');}}
 finally{driveBusy=false;updateAuth();}
}
function connect(){
 if(pendingAuth||driveBusy)return;
 authNotice('');
 let clientId,root;
 try{
  clientId=oauthClientId(configuredClientId);
  root=$('drive-root').value.trim();if(root)folderId(root);
  if(!$('yt-consent').checked){$('yt-consent').focus();throw Error('YouTube 이용약관 및 개인정보 처리 안내에 먼저 동의하세요.');}
  if(!globalThis.google?.accounts?.oauth2){loadGis();throw Error('Google 인증 모듈을 다시 로딩합니다. 준비됨 표시 후 Connect를 누르세요.');}
 }catch(e){authNotice(e.message);return;}
 disconnect();const epoch=generations.drive,ticket={epoch};pendingAuth=ticket;authNotice('Google 계정을 선택하고 Drive 및 YouTube 권한에 동의하세요.');updateAuth();
 const fail=e=>{if(!finishAuth(ticket)||epoch!==generations.drive)return;disconnect();authNotice(oauthErrorMessage(e?.type||e?.error));};
 authTimeout=setTimeout(()=>{if(pendingAuth===ticket){finishAuth(ticket);disconnect();authNotice('Google 인증 응답 시간이 초과되었습니다. 팝업을 닫고 다시 연결하세요.');}},120000);
 try{google.accounts.oauth2.initTokenClient({client_id:clientId,scope:googleScopes,include_granted_scopes:false,error_callback:fail,callback:async response=>{
  if(!finishAuth(ticket)||epoch!==generations.drive)return;
  if(response?.error){disconnect();authNotice(oauthErrorMessage(response.error));return;}
  driveBusy=true;updateAuth();
  try{
   const session=oauthSession(response,googleScopes);
   await activateGoogleSession(session,root,epoch,false);
  }catch(e){if(epoch===generations.drive){disconnect();authNotice('Google 연결 실패 · '+e.message+' · Drive와 YouTube 권한을 모두 확인하세요.');}}
  finally{driveBusy=false;updateAuth();}
 }}).requestAccessToken({prompt:'select_account'});}catch{fail({type:'popup_failed_to_open'});}
}
let gisAttempt=0;
function loadGis(){
 if(globalThis.google?.accounts?.oauth2){gisState='ready';updateAuth();return;}
 const attempt=++gisAttempt;gisState='loading';updateAuth();
 document.getElementById('jkai-gis')?.remove();
 const script=document.createElement('script');script.id='jkai-gis';script.src='https://accounts.google.com/gsi/client';script.async=true;
 const finish=()=>{if(attempt!==gisAttempt)return;clearTimeout(timeout);gisState=globalThis.google?.accounts?.oauth2?'ready':'error';updateAuth();if(gisState==='error')authNotice('Google 인증 모듈을 불러올 수 없습니다. 네트워크/콘텐츠 차단 설정 확인 후 Connect로 재시도하세요.');};
 const timeout=setTimeout(finish,15000);script.onload=finish;script.onerror=finish;document.head.append(script);
}
$('google-connect').onclick=connect;$('google-disconnect').onclick=()=>{disconnect();authNotice('Google 연결 해제 완료');};
$('drive-root').onchange=()=>{disconnect();authNotice('Drive 폴더 변경 · Google을 다시 연결하세요.');};
$('yt-consent').onchange=()=>{if(!$('yt-consent').checked){disconnect();authNotice('동의 해제 · Google 연결 및 YouTube 결과 삭제');}updateAuth();};
$('auth-cancel').onclick=()=>{if(pendingAuth){disconnect();authNotice('연결 요청 초기화 완료. 이전 팝업을 닫고 다시 연결하세요.');}};
async function driveAction(kind){
 if(!validSession('drive')||!connectedRoot||driveBusy)return;
 const epoch=generations.drive,session=sessions.drive,root=connectedRoot;driveBusy=true;updateAuth();
 try{
  if(kind==='save'){if(!data.length)throw Error('저장할 수동 관측이 없습니다.');driveStatus('Drive 저장 및 재조회 중…');const r=await saveSnapshot(root,data,session.token);if(epoch===generations.drive)driveStatus('저장 및 재조회 성공 · '+r.count+'개 · '+r.name);}
  else{driveStatus('Drive 최신 스냅샷 읽는 중…');const r=await loadSnapshot(root,session.token);if(epoch===generations.drive){save(merge(data,r.rows));driveStatus('병합 완료 · '+r.rows.length+'개 · '+r.name);}}
 }catch(e){if(epoch===generations.drive)driveStatus(e.message);}
 finally{driveBusy=false;updateAuth();}
}
$('drive-save').onclick=()=>driveAction('save');$('drive-load').onclick=()=>driveAction('load');

let trendSnapshot=null,trendLoadId=0;
const trendStatus=t=>{$('trend-status').textContent=t;};
function setTrendLinks(){const links=trendsLinks($('trend-region').value);$('trends-source').href=links.source;$('trend-explore').href=links.explore;}
function renderTrends(){
 setTrendLinks();$('trend-rows').replaceChildren();$('trend-empty').hidden=true;
 if(!trendSnapshot)return;
 if(!trendSnapshot.regions?.[$('trend-region').value]){trendStatus('이 국가의 실시간 수집 또는 Drive 기록 읽기를 실행하세요.');return;}
 const region=$('trend-region').value;try{
 const r=trendRegion(trendSnapshot,region);
 if(r.status==='error'){trendStatus('Google Trends 수집 실패 · '+region+' · '+new Date(r.fetchedAt).toLocaleString()+' · 원본 링크 이용');return;}
 const age=Date.now()-Date.parse(r.fetchedAt),filter=$('trend-filter').value.trim().toLowerCase();
 const items=r.items.filter(x=>x.term.toLowerCase().includes(filter));
 trendStatus('Google Trends RSS · '+region+' · '+items.length+'/'+r.items.length+'개 · 수집 '+new Date(r.fetchedAt).toLocaleString()+(age>6*3600000?' · 6시간 이상 경과 (오래된 데이터)':''));
 $('trend-empty').hidden=!!items.length;
 for(const x of items){
  const tr=document.createElement('tr');
  for(const value of [x.term,x.traffic??'—',x.publishedAt?new Date(x.publishedAt).toLocaleString():'—']){const td=document.createElement('td');td.textContent=value;tr.append(td);}
  const actions=document.createElement('td');actions.className='trend-actions';
  const button=document.createElement('button');button.type='button';button.textContent='YouTube 검색 설정';button.onclick=()=>{
   const f=$('yt-form').elements;f.mode.value='search';f.term.value=x.term;f.region.value=region;modeChange();$('youtube').scrollIntoView({behavior:'smooth'});f.term.focus();
   ytStatus(validSession('youtube')?'검색 조건 설정 완료 · 영상 수집을 누르세요.':'검색 조건 설정 완료 · 위에서 YouTube를 연결하세요.');
  };
  const link=document.createElement('a');link.textContent='검색 관심도 ↗';link.href=trendsLinks(region,x.term).explore;link.target='_blank';link.rel='noopener';
  actions.append(button,link);tr.append(actions);$('trend-rows').append(tr);
 }
 }catch{trendStatus('지역별 데이터 형식 오류 · Google Trends 원본 링크 이용');}
}
async function loadTrends(kind='collect'){
 if(!validSession('drive')||!connectedRoot){trendStatus('Google Drive 연결이 필요합니다.');return;}
 const id=++trendLoadId,region=$('trend-region').value,epoch=generations.drive,token=sessions.drive.token,root=connectedRoot;
 $('trend-refresh').disabled=$('trend-load').disabled=$('trend-region').disabled=true;
 trendStatus(kind==='collect'?'공용 Relay 설정 확인 및 RSS 수집 중…':'Drive 최신 트렌드 읽는 중…');
 try{
 let snapshot;
 if(kind==='collect'){
 const key=await readSharedRelay(root,token);
 if(epoch!==generations.drive)return;
 snapshot=await collectRelayTrends(region,key);
 if(epoch!==generations.drive)return;
 $('relay-status').textContent='Relay: 연결됨';trendSnapshot=snapshot;renderTrends();
 try{const name=await saveTrendSnapshot(root,region,snapshot,token);if(epoch===generations.drive&&id===trendLoadId)trendStatus($('trend-status').textContent+' · Drive 저장 및 검증 완료: '+name);}
 catch(e){if(epoch===generations.drive&&id===trendLoadId)trendStatus($('trend-status').textContent+' · Drive 저장 실패: '+e.message);}
 }else{snapshot=await loadTrendSnapshot(root,region,token);if(epoch===generations.drive&&id===trendLoadId){trendSnapshot=snapshot;renderTrends();}}
 }catch(e){if(epoch===generations.drive&&id===trendLoadId){if(kind==='collect')$('relay-status').textContent=e.relayStatus===502?'Relay: 외부 데이터 수집 실패':e.relayStatus===401?'Relay: 인증 실패':'Relay: 수집 실패';trendStatus('트렌드 조회 실패 · '+e.message);}}
 finally{if(id===trendLoadId)$('trend-refresh').disabled=$('trend-load').disabled=$('trend-region').disabled=false;}
}
$('trend-region').onchange=renderTrends;$('trend-filter').oninput=renderTrends;$('trend-refresh').onclick=()=>loadTrends('collect');$('trend-load').onclick=()=>loadTrends('load');setTrendLinks();

let ideaBoard=null,ideaBusy=false,ideaRequest=0,ideaChoices=new Map();
const ideaStatus=t=>{$('idea-status').textContent=t;};
function updateIdeaControls(){
 $('idea-load').disabled=!validSession('drive')||!connectedRoot||driveBusy||ideaBusy;
 $('idea-submit').disabled=!validSession('drive')||!connectedRoot||driveBusy||ideaBusy||!ideaBoard||!!ideaBoard.errors.length||!Array.from(ideaChoices.values()).some(x=>x.decision);
}
function clearIdea(){ideaRequest++;ideaBoard=null;ideaChoices.clear();$('idea-list').replaceChildren();ideaStatus('Google 연결 후 자동 조회합니다.');updateIdeaControls();}
function renderIdeaBoard(){
 $('idea-list').replaceChildren();if(!ideaBoard)return;
 const filter=$('idea-filter').value;
 const market=$('idea-market').value;
 const rows=ideaBoard.ideas.filter(i=>(market==='all'||i.draft.evidence.region===market)&&(filter==='all'||(filter==='pending'?!i.review:i.review?.decision===filter)));
 if(!rows.length){const p=document.createElement('p');p.textContent='표시할 기획 후보가 없습니다.';$('idea-list').append(p);}
 for(const i of rows){
  const d=i.draft,card=document.createElement('article');card.className='idea-card';
  const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;card.append(el);return el;};
  add('h3',d.series+' · '+d.title);
  add('p',(i.review?'검토: '+({approved:'승인',revise:'수정 요청',rejected:'반려',hold:'보류'}[i.review.decision]):'검토 대기')+' · '+new Date(d.createdAt).toLocaleString());
  add('p','근거: '+d.evidence.term+' · '+d.evidence.region+' · '+(d.evidence.kind==='public-editorial'?'공개 트렌드 자료 · 검색량 미확인':'Google 검색량 '+(d.evidence.traffic??'미확인'))+' · '+new Date(d.evidence.observedAt).toLocaleString());
  if(d.evidence.kind==='public-editorial'){for(const s of d.evidence.sources){const link=add('a',s.title+' ↗');link.href=s.url;link.target='_blank';link.rel='noopener noreferrer';add('p',(s.publishedAt??'게시일 미확인')+' · '+s.note);}}else{const link=add('a','트렌드 출처 ↗');link.href=d.evidence.source;link.target='_blank';link.rel='noopener';}
  add('pre','활용 근거: '+d.rationale+'\n\n스토리: '+d.story+'\n\n태그: '+d.tags.join(', ')+'\n\n권리: '+d.rights.status+' · '+d.rights.note+'\n평가 점수: 미산정');
  if(d.search){add('pre','목표 검색어: '+d.search.keyword+'\n검색 의도: '+d.search.intent+'\n적합성: '+d.search.fit+' · '+d.search.fitReason+'\n검증: '+d.search.verification+'\n\nYouTube 제목: '+d.search.youtubeTitle+'\n설명: '+d.search.youtubeDescription+'\nInstagram 캡션: '+d.search.instagramCaption+'\n해시태그: '+d.search.hashtags.join(' '));}else add('p','이전 기획 규격 · 검색 의도 및 업로드 정보 보완 필요 (승인 불가)');
  if(i.review){add('p','검토 의견: '+(i.review.note||'없음'));$('idea-list').append(card);continue;}
  const choice=ideaChoices.get(i.fileId)||{fileId:i.fileId,version:i.version,decision:'',note:''};
  ideaChoices.set(i.fileId,choice);
  const label=add('label','검토 결정'),sel=document.createElement('select');
  for(const [value,title] of [['','선택 안 함'],['approved','승인'],['revise','수정 요청'],['rejected','반려'],['hold','보류']]){const opt=document.createElement('option');opt.value=value;opt.textContent=title;if(value==='approved'&&(d.rights.status!=='reviewed'||d.search?.fit!=='pass'))opt.disabled=true;sel.append(opt);}
  sel.value=choice.decision;sel.disabled=ideaBusy||!!ideaBoard.errors.length;sel.onchange=()=>{choice.decision=sel.value;updateIdeaControls();};label.append(sel);
  const n=add('label','검토 의견'),note=document.createElement('textarea');note.maxLength=2000;note.value=choice.note;note.disabled=sel.disabled;note.oninput=()=>{choice.note=note.value;};n.append(note);$('idea-list').append(card);
 }
 updateIdeaControls();
}
async function refreshIdeaBoard({force=false}={}){
 if(!validSession('drive')||!connectedRoot||ideaBusy)return;
 if(Array.from(ideaChoices.values()).some(x=>x.decision||x.note)&&!force)return;
 const epoch=generations.drive,id=++ideaRequest;ideaBusy=true;updateIdeaControls();ideaStatus('Drive 기획 후보 조회 중…');
 try{const board=await loadIdeaBoard(connectedRoot,sessions.drive.token);if(epoch!==generations.drive||id!==ideaRequest)return;ideaBoard=board;ideaChoices.clear();const pending=board.ideas.filter(x=>!x.review).length;ideaStatus('총 '+board.ideas.length+'개 · 검토 대기 '+pending+'개'+(board.errors.length?' · 파일 오류 '+board.errors.length+'개 (검토 저장 중단)':''));}
 catch(e){if(epoch===generations.drive&&id===ideaRequest){ideaBoard=null;ideaStatus('기획 후보 조회 실패 · '+e.message);}}
 finally{ideaBusy=false;if(epoch===generations.drive&&id===ideaRequest)renderIdeaBoard();updateIdeaControls();}
}
$('idea-filter').onchange=renderIdeaBoard;$('idea-market').onchange=renderIdeaBoard;
$('idea-load').onclick=()=>{if(Array.from(ideaChoices.values()).some(x=>x.decision||x.note)&&!confirm('저장하지 않은 검토 선택을 버리고 새로고침할까요?'))return;void refreshIdeaBoard({force:true});};
$('idea-submit').onclick=async()=>{if(ideaBusy||!ideaBoard||ideaBoard.errors.length||!validSession('drive'))return;const entries=Array.from(ideaChoices.values()).filter(x=>x.decision);if(!entries.length)return;if(!confirm(entries.length+'개의 검토 결과를 저장할까요?'))return;
 const epoch=generations.drive;ideaBusy=true;renderIdeaBoard();ideaStatus('검토 결과 일괄 저장 중…');
 let ok=false;try{const name=await saveIdeaReviews(connectedRoot,entries,sessions.drive.token);if(epoch===generations.drive){ideaChoices.clear();ideaStatus('검토 저장 및 검증 완료 · '+name);ok=true;}}
 catch(e){if(epoch===generations.drive)ideaStatus('검토 저장 실패 · '+e.message);}
 finally{ideaBusy=false;if(epoch===generations.drive){if(ok){await refreshIdeaBoard({force:true});}else renderIdeaBoard();}updateIdeaControls();}
};
window.addEventListener('focus',()=>{void refreshIdeaBoard();void refreshRadar();});
let radar=null,radarBusy=false,radarEpoch=0;
function updateRadarControls(){$('radar-load').disabled=!validSession('drive')||!connectedRoot||driveBusy||radarBusy;}
function clearRadar(){radarEpoch++;radar=null;radarBusy=false;$('radar-list').replaceChildren();$('radar-status').textContent='Google 연결 후 자동 조회합니다.';updateRadarControls();}
function renderRadar(){
 $('radar-list').replaceChildren();if(!radar)return;
 const d=radar.report,kind=$('radar-type').value,fit=$('radar-fit').value;
 const rows=d.items.filter(i=>(kind==='all'||i.type===kind)&&(fit==='all'||i.fit===fit));
 $('radar-status').textContent=new Date(d.createdAt).toLocaleString()+' · '+rows.length+'/'+d.items.length+'개 · '+d.summary+(Date.now()-Date.parse(d.createdAt)>48*3600000?' · 48시간 이상 경과, 재검증 필요':'');
 for(const i of rows){const card=document.createElement('article');card.className='idea-card';const add=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;card.append(e);return e;};
 add('h3',i.keyword+' · '+({challenge:'챌린지',meme:'밈 / 릴스',audio:'음원',keyword:'검색어'}[i.type]));
 add('p',({candidate:'우선 검증 후보',hold:'보류',exclude:'제외'}[i.fit])+' · '+({reported:'최근 보도',historical:'과거 / 연간 결산',unverified:'검증 부족'}[i.signal])+' · 검색량·점수 미확인');
 add('pre','검색 의도: '+i.intent+'\n기획 판단: '+i.reason+'\n추천 시리즈: '+i.series+'\n음원: '+(i.audio??'미지정')+'\n권리: '+i.rights.status+' · '+i.rights.note+'\n검증: '+i.verification);
 for(const s of i.sources){const link=add('a',s.title+' ↗');link.href=s.url;link.target='_blank';link.rel='noopener noreferrer';add('p',(s.publishedAt??'게시일 미확인')+' · '+s.note);}
 const search=add('a','YouTube에서 목표 검색어 확인 ↗');search.href='https://www.youtube.com/results?search_query='+encodeURIComponent(i.keyword);search.target='_blank';search.rel='noopener noreferrer';
 $('radar-list').append(card);}
 if(!rows.length){const p=document.createElement('p');p.textContent='해당 필터의 후보가 없습니다.';$('radar-list').append(p);}
}
async function refreshRadar(){
 if(!validSession('drive')||!connectedRoot||radarBusy)return;
 const id=++radarEpoch,epoch=generations.drive;radarBusy=true;updateRadarControls();$('radar-status').textContent='Drive Radar 조회 중…';
 try{const v=await loadRadar(connectedRoot,sessions.drive.token);if(id!==radarEpoch||epoch!==generations.drive)return;radar=v;if(v)renderRadar();else{$('radar-list').replaceChildren();$('radar-status').textContent='저장된 Radar 조사 결과가 없습니다.';}}
 catch(e){if(id===radarEpoch&&epoch===generations.drive){radar=null;$('radar-list').replaceChildren();$('radar-status').textContent='Radar 조회 실패 · '+e.message;}}
 finally{if(id===radarEpoch){radarBusy=false;updateRadarControls();}}
}
$('radar-load').onclick=()=>void refreshRadar();$('radar-type').onchange=renderRadar;$('radar-fit').onchange=renderRadar;
updateAuth();loadGis();void restoreConnection();
