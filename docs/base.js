'use strict';
const live = document.documentElement.hasAttribute('data-live');
const el = id => document.getElementById(id);
const root = el('workspace');
const rub = n => Number(n).toLocaleString('ru-RU')+' ₽';
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const uid = () => crypto.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const storeKey='amp.amp-brew.v1';
let memory;
const copy = s => JSON.parse(JSON.stringify(s));
function readDemo(initial){
  try{return JSON.parse(localStorage.getItem(storeKey))||copy(memory??initial)}catch{return copy(memory??initial)}
}
function persist(data){
  memory=copy(data);
  try{localStorage.setItem(storeKey,JSON.stringify(data))}catch{notice('Сохранено только до закрытия страницы')}
}
const pretty=v=>esc(typeof v==='string'?v:JSON.stringify(v,null,2));
const icons={
  bag:'M4 7h16l1 14H3L4 7m4 2V6a4 4 0 0 1 8 0v3',
  box:'M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10M7 4.5l10 5',
  code:'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  right:'M3 12h17m-6-6 6 6-6 6',
  plus:'M4 12h16M12 4v16', minus:'M5 12h14', close:'M5 5l14 14M5 19 19 5',
  book:'M4 3h16v18H4zM8 3v18m3-13h6m-6 4h6',
  down:'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6',
  ticket:'M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6zM15 5v3m0 3v2m0 3v3',
  sun:'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  disk:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M5 12q0-4 4-6m6 12q4-2 4-6',
  coffee:'M3 7h14v8a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 8q10 0 3 7h-3M7 2v2m4-2v2',
  chart:'M3 3v18h18M7 16v-5m6 5V6m6 10V9',
  check:'M4 12l5 5L20 6',
  team:'M4 21v-2a6 6 0 0 1 12 0v2M6 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0m11-3q6 4 0 7m2 3q3 1 3 6'
};
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
const btn=(action,text,cls='',attrs='')=>`<button type="button" class="${cls}" data-do="${esc(action)}" ${attrs}>${text}</button>`;
const jump=(a,t,c='')=>btn(a,t+icon('right'),c||'primary');
const intro=(mark,tag,buttons='')=>`<header><div class="brand">${icon(mark,27)}Зёрна</div><span class="byline">${tag}</span><div class="actions">${buttons}<button class="flow-open" type="button" data-map="open">${icon('box',16)}Потоки</button><button class="study-open" type="button" data-study="start">${icon('book',16)}Архитектура</button>${btn('inspect',icon('code')+'Код и API','inspect')}</div></header>`;
const panel=(title,body)=>{el('inside').innerHTML=`<div class="sheet-top"><h2>${title}</h2>${btn('exit',icon('close'),'round','aria-label="Закрыть"')}</div>${body}`;if(!el('sheet').open)el('sheet').showModal();el('sheet').scrollTop=0};
let noteTimer;
function notice(message){
  (el('sheet').open?el('sheet'):document.body).append(el('note'));
  el('note').textContent=message;el('note').classList.add('visible');
  clearTimeout(noteTimer);noteTimer=setTimeout(()=>el('note').classList.remove('visible'),3400);
}
const log=[];
function record(method,route,request,reply,status='200',headers={}){
  log.unshift({method,route,request,reply,status,headers});
  log.length=Math.min(12,log.length);
}
async function call(method,path,body,simulate,headers={}){
  const sent={...(body?{'Content-Type':'application/json'}:{}),...headers};
  let result,status,returned={};
  if(!live){
    try{result=simulate();status=path==='/graphql'?200:method==='POST'?201:200}
    catch(e){record(method,path,body,{detail:e.message},'отказ модели',sent);throw e}
  }else{
    const reply=await fetch(path,{method,headers:sent,body:body?JSON.stringify(body):undefined});
    status=reply.status;
    returned=Object.fromEntries(['x-request-id','content-type','retry-after','cache-control'].filter(k=>reply.headers.has(k)).map(k=>[k,reply.headers.get(k)]));
    result=await reply.json();
  }
  record(method,path,body,result,live?String(status):'модель',{request:sent,response:returned});
  if(status>=400)throw Error(result.detail||'Запрос отклонён');
  return result;
}
function download(name,text){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
const repoUrl='https://github.com/kkatyame-bit/amp-brew';
function inspect(part='events',arg='0'){
  const entries=Object.keys(codes);
  const title={events:'Обмен',layers:'Слои',logic:'Устройство',db:'База и ключи',files:'Исходники',run:'Запуск'};
  const index=Math.max(0,Number(arg)||0);
  let page='';
  if(part==='events'){
    const item=log[index];
    page=`<p>${live?'Запросы к запущенному приложению и ответы.':'Локальная демонстрация. Состояние хранится в браузере. Ниже показан эквивалент вызова API. Для реального обмена запустите проект.'}</p>`;
    page+=item?`<select aria-label="Последние операции" id="op">${log.map((l,i)=>`<option value="${i}" ${index===i?'selected':''}>${i+1} · ${esc(l.method+' '+l.route)}</option>`).join('')}</select>
      <h3>${esc(item.method+' '+item.route)}</h3><pre>${pretty(item.request??'Без тела')}</pre>
      <h3>Результат · ${esc(item.status)}</h3><pre>${pretty(item.reply)}</pre><details><summary>Метаданные обмена</summary><pre>${pretty(item.headers)}</pre></details>`:'<p>Выполните действие на экране и откройте журнал снова.</p>';
  }
  if(part==='layers'){
    const [label,file,mark,description]=guide.layers[index];
    const lines=codes[file].split('\n'),at=lines.findIndex(l=>l.includes(mark));
    const begin=Math.max(0,at-2);
    page='<div class="steps">'+guide.layers.map(([name],i)=>btn('step:'+i,(i+1)+' · '+esc(name),i===index?'chosen':'')).join('')+'</div>'+
      '<h3>'+esc(label)+'</h3><p>'+esc(description)+'</p><div class="pair ref"><code>'+esc(file)+' · '+(at+1)+'</code>'+
      btn('openFile:'+entries.indexOf(file)+':'+at,'Весь файл '+icon('right',15))+'</div>'+
      '<pre class="source excerpt">'+lines.slice(begin,at+10).map((l,i)=>'<span class="'+(i+begin===at?'lit':'')+'"><i>'+(i+begin+1)+'</i>'+esc(l)+'</span>').join('')+'</pre>'+
      '<div class="pair">'+btn('step:'+Math.max(0,index-1),'Назад','',index===0?'disabled':'')+
      '<small>'+(index+1)+' / '+guide.layers.length+'</small>'+btn('step:'+(index+1),'Далее '+icon('right',16),'primary',index+1===guide.layers.length?'disabled':'')+'</div>';
  }
  if(part==='logic')page=guide.flow.map(([h,t])=>`<h3>${esc(h)}</h3><p>${esc(t)}</p>`).join('');
  if(part==='db')page=guide.db.map(([h,t])=>`<h3>${esc(h)}</h3><p>${esc(t)}</p>`).join('')+'<h3>schema.sql</h3><pre>'+pretty(codes['schema.sql'])+'</pre>';
  if(part==='files'){
    page=`<select aria-label="Файл проекта" id="source">${entries.map((file,i)=>`<option value="${i}" ${i===index?'selected':''}>${file}</option>`).join('')}</select>
    <pre class="source">${codes[entries[index]].split('\n').map((l,i)=>`<span><i>${i+1}</i>${esc(l)}</span>`).join('')}</pre>`;
  }
  if(part==='run')page=`<h3>В браузере</h3><p>Откройте docs/index.html. Для режима с API и SQLite запустите сервер из корня проекта в виртуальном окружении Python 3.13.</p><pre>python -m pip install -r requirements.txt
python run.py</pre><p>Откройте http://127.0.0.1:8115/ и /api/docs на этом же порту. Команда python check.py запускает проверку на временной базе.</p><h3>Docker</h3><pre>docker compose up --build</pre><p>Это учебный стенд для одного рабочего пространства. Используйте демонстрационные данные. Все ограничения и образцы запросов приведены в README.</p>`;
  el('manual-content').innerHTML=`<div class="sheet-top"><h2>${icon('code',24)} Зёрна</h2>${btn('exitManual',icon('close'),'round','aria-label="Закрыть справку"')}</div>
  <div class="mode">${live?'Сервер подключён':'Демо в браузере'} · outbox · webhook · SSE</div>
  <nav><button type="button" data-study="start">Архитектура</button>${Object.entries(title).map(([k,t])=>btn('tab:'+k,t,part===k?'is-active':'')).join('')}</nav><div class="guide">${page}</div>
  <div class="bottom">${btn('bundle',icon('down')+'Скачать ZIP','primary')}<a href="${repoUrl}" target="_blank" rel="noreferrer">GitHub ${icon('right')}</a></div>`;
  const nav=el('manual-content').querySelector('nav');
  nav.scrollLeft=Math.max(0,nav.querySelector('.is-active').offsetLeft-nav.clientWidth/2);
  if(!el('manual').open)el('manual').showModal();el('manual').scrollTop=0;
}
document.addEventListener('change',e=>{
  if(e.target.id==='source')inspect('files',e.target.value);
  if(e.target.id==='op')inspect('events',e.target.value);
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-do]');if(!b||b.disabled)return;
  const [a,...args]=b.dataset.do.split(':');
  if(a==='inspect')return inspect();
  if(a==='tab')return inspect(args[0]);
  if(a==='step')return inspect('layers',args[0]);
  if(a==='openFile'){
    inspect('files',args[0]);
    const line=document.querySelectorAll('#manual .source span')[Number(args[1])];
    if(line){line.classList.add('lit');line.scrollIntoView({block:'center',inline:'nearest'})}
    return;
  }
  if(a==='exitManual')return el('manual').close();
  if(a==='exit')return el('sheet').close();
  if(a==='bundle'){const link=document.createElement('a');link.href=typeof unpacked==='undefined'?'./project.zip':'https://kkatyame-bit.github.io/amp-brew/project.zip';link.download='amp-brew.zip';link.click();return}
  if(b.dataset.busy)return;b.dataset.busy='1';
  try{await action(a,...args)}
  catch(err){notice(err.message)}
  finally{delete b.dataset.busy}
});
function boot(){
  el('mode').textContent=live?'Сервер · SQLite':'Локальное демо · данные в браузере';
  main().catch(e=>{root.innerHTML='<h2>Не удалось загрузить данные</h2><p>'+esc(e.message)+'</p>';notice(e.message)});
}
