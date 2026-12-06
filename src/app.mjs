import {merge,latest} from './core.mjs';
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
