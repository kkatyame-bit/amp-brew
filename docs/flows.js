/* Подсветка исходных узлов и линий PlantUML. Схемы встроены сборкой для работы без сети. */
(() => {
  const box=el('flows'), names=Object.keys(flowMaps);
  const fragments={inside:'flows',ports:'ports',partners:'partners',exchange:'exchange'};
  const byId=id=>box.querySelector('#mf-'+id);
  const app=guide.study.collection[guide.study.id][1];
  let name='inside', map, route=0, cursor=0, path=[], timer=0, speed=1, inspected='', zoom=1, fromStudy=false;
  const ui=(action,label,title='',cls='')=>`<button type="button" class="${cls}" data-map="${esc(action)}" ${title?`title="${esc(title)}" aria-label="${esc(title)}"`:''}>${label}</button>`;
  const pair=(a,b)=>[a,b].sort().join('_');
  const current=()=>map.steps[path[cursor]];
  const pause=()=>{clearTimeout(timer);timer=0};
  const highlighted=(el,active)=>{el.classList.toggle('is-current',active);el.setAttribute('aria-pressed',String(active))};
  const token=(label,color)=>`<span class="mf-tag mf-${color}">${esc(label)}</span>`;
  function show(next='inside',choice=0,position=0){
    pause();box.classList.remove("mf-still");name=Object.hasOwn(flowMaps,next)?next:'inside';map=flowMaps[name];
    route=Number.isInteger(choice)&&map.paths[choice]?choice:0;
    path=map.paths[route][1].split(' ');
    cursor=Number.isInteger(position)?Math.min(Math.max(0,position),path.length-1):0;
    inspected='';zoom=1;
    box.innerHTML=`<div class="mf-shell">
      <div class="mf-toolbar"><div class="mf-brand">${icon('box',23)}${esc(app)} <span>/ Карта потоков</span></div>
        <div class="mf-tabs">${names.map(k=>ui('map:'+k,esc(flowMaps[k].label),'',k===name?'mf-active':'')).join('')}</div>
        <div class="mf-tools">${ui('share','Ссылка','Скопировать ссылку на шаг')}${ui('close',icon('close',21),'Закрыть карту')}</div>
      </div>
      <div class="mf-caption">
       <div><h2>${esc(map.title)}</h2><p>${esc(map.subtitle)}</p></div>
       <div class="mf-modes">${map.paths.map(([label],i)=>ui('scenario:'+i,esc(label),'',i===route?'mf-active':'')).join('')}</div>
      </div>
      <div class="mf-layout">
        <div class="mf-left">
          <div class="mf-board">
            <div class="mf-bar"><span>${name==='partners'?'Модель B2B':'Разбор сценария'}</span>
              <div class="mf-tools">${ui('smaller',icon('minus',16),'Уменьшить')}${ui('reset','100%','Вместить схему','mf-scale')}${ui('larger',icon('plus',16),'Увеличить')}</div>
            </div>
            <div class="mf-view" id="mf-view" tabindex="0" aria-label="Схема. Выберите участника или связь"><div class="mf-drawing">${map.svg}</div></div>
            <div class="mf-hint"><span>Нажмите на блок или связь</span><a download href="diagrams/${name}.puml">PlantUML ${icon('down',14)}</a></div>
          </div>
          <div class="mf-controls">
            <div id="mf-cmd"></div><div class="mf-ticks" aria-label="Выбрать шаг">${path.map((key,i)=>ui('to:'+i,String(i+1),'Шаг '+(i+1)+'. '+map.steps[key][2])).join('')}</div>
            <div class="mf-tools">${ui('back','‹','Предыдущий шаг')}${ui('forward','›','Следующий шаг')}${ui('speed',speed+'×','Сменить скорость','mf-speed')}</div>
          </div>
        </div>
        <div class="mf-aside" id="mf-aside"></div>
      </div>
      <div class="mf-foot"><span>Примеры сообщений · воспроизведение не отправляет запросов</span>${ui('log','Обмен в приложении '+icon('right',15))}</div>
      <span class="mf-status" id="mf-status" role="status"></span></div>`;
    const svg=box.querySelector('.mf-drawing svg');
    svg.removeAttribute('width');svg.removeAttribute('height');
    svg.style.cssText='display:block;width:100%;height:100%;overflow:visible';
    svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    svg.setAttribute('aria-label',map.title);
    for(const node of svg.querySelectorAll('g.entity, g.link')){
      const isNode=node.classList.contains('entity');
      const id=node.getAttribute('data-entity');
      const a=node.getAttribute('data-entity-1'),b=node.getAttribute('data-entity-2');
      for(const shape of node.querySelectorAll(isNode?'rect':'path,polygon')){
        shape.style.removeProperty('stroke');
        shape.style.removeProperty('stroke-width');
      }
      node.setAttribute('data-map',isNode?'node:'+id:'edge:'+a+':'+b);
      node.setAttribute('tabindex','0');node.setAttribute('role','button');
      node.setAttribute('aria-label',isNode?map.nodes[id][0]:map.nodes[a][0]+' и '+map.nodes[b][0]);
    }
    const selected=box.querySelector('.mf-tabs .mf-active');
    selected.setAttribute('autofocus','');
    if(!box.open)box.showModal();
    selected.scrollIntoView({block:'nearest',inline:'nearest'});
    box.scrollTop=0;update();
  }
  function controller(){
    const focusPlay=document.activeElement?.dataset.map==='play';
    byId('cmd').innerHTML=ui('play',timer?'Ⅱ Пауза':cursor===path.length-1?'↻ Сначала':'▶ Запустить','','mf-play');
    if(focusPlay)byId('cmd').firstElementChild.focus({preventScroll:true});
    box.querySelector('[data-map=back]').disabled=cursor===0;
    box.querySelector('[data-map=forward]').disabled=cursor===path.length-1;
    box.querySelector('.mf-speed').textContent=speed+'×';
    box.classList.toggle('mf-running',!!timer);
  }
  function pointDistance(elem,p){
    const b=elem.getBBox();
    return Math.hypot(p.x-b.x-b.width/2,p.y-b.y-b.height/2)
  }
  function light(a,b,tone){
    const svg=box.querySelector('.mf-drawing svg');
    const visited=new Set(path.slice(0,cursor).map(key=>pair(...map.steps[key][0].split('_'))));
    const nodes={};
    for(const el of svg.querySelectorAll('g.entity')){
      const id=el.getAttribute('data-entity');nodes[id]=el;
      el.classList.toggle('mf-from',id===a);el.classList.toggle('mf-to',id===b);
      el.classList.toggle('mf-pick',id===inspected);
      el.classList.toggle('mf-faint',!!inspected&&inspected!==id)
    }
    box.dataset.tone=tone;
    for(const el of svg.querySelectorAll('g.link')){
      const x=el.getAttribute('data-entity-1'),y=el.getAttribute('data-entity-2');
      const active=pair(a,b)===pair(x,y)&&!inspected;
      el.classList.toggle('mf-hot',active);
      el.classList.toggle('mf-past',!inspected&&visited.has(pair(x,y)));
      el.classList.toggle('mf-incident',!!inspected&&(x===inspected||y===inspected));
      if(!active)continue;
      const line=el.querySelector('path');
      if(!line)continue;
      const start=line.getPointAtLength(0);
      el.classList.toggle('mf-backwards',pointDistance(nodes[b],start)<pointDistance(nodes[a],start));
      for(const arrow of el.querySelectorAll('polygon')){
        const r=arrow.getBBox(),p={x:r.x+r.width/2,y:r.y+r.height/2};
        arrow.classList.toggle('mf-tail',pointDistance(nodes[a],p)<pointDistance(nodes[b],p));
      }
    }
  }
  function source(id){
    const ref=map.nodes[id][5];
    if(ref===undefined)return '';
    if(String(ref).startsWith('@')){
      const [slug,label]=guide.study.collection[Number(ref.slice(1))];
      return `<a class="mf-code" href="https://kkatyame-bit.github.io/${slug}/#flows" rel="noopener" target="_blank">Внутри «${esc(label)}» ↗</a>`
    }
    return ui('code:'+id,icon('code',16)+' Открыть код','','mf-code')
  }
  function inspectNode(id){
    const [label,tag,,,info]=map.nodes[id];
    let refs=[];
    for(const [which,[,seq]] of map.paths.entries()){
      for(const [at,key] of seq.split(' ').entries()){
        const [p,,title]=map.steps[key];
        if(!p.split('_').includes(id))continue;
        if(which!==route&&refs.length>0)continue;
        if(which===route)refs=refs.filter(r=>r.which===route);
        refs.push({at,which,title})
      }
    }
    return `<div class="mf-line">${token(tag,'normal')}${ui('unpick','К шагу '+(cursor+1))}</div>
      <h3>${esc(label)}</h3><p>${esc(info)}</p>${source(id)}
      <h4>Участие в потоке</h4>
      <div class="mf-ref">${refs.map(({which,at,title})=>ui('jump:'+which+':'+at,esc((which===route?'':map.paths[which][0]+' · ')+(at+1)+'. '+title))).join('')}</div>`
  }
  function update(){
    const [p,protocol,title,info,data,response,tone]=current();
    const [a,b]=p.split('_');
    box.style.setProperty('--mf-period',(0.85/speed)+'s');
    light(a,b,tone);controller();
    const aside=byId('aside');
    aside.innerHTML=inspected?inspectNode(inspected):`
      <div class="mf-line">${token(protocol,tone)}<span>Шаг ${cursor+1} из ${path.length}</span></div>
      <h3 aria-live="polite">${esc(title)}</h3>
      <dl><dt>Откуда</dt><dd>${ui('node:'+a,esc(map.nodes[a][0]))}</dd>
        <dt>Куда</dt><dd>${ui('node:'+b,esc(map.nodes[b][0]))}</dd></dl>
      <p>${esc(info)}</p>
      <h4>Входные данные</h4><pre>${pretty(data)}</pre>
      <h4>Результат шага</h4><pre>${pretty(response)}</pre>
      ${source(b)}`;
    aside.scrollTop=0;
    box.querySelectorAll('.mf-ticks button').forEach((el,i)=>{
      highlighted(el,i===cursor);el.classList.toggle('mf-was',i<cursor);
    });
  }
  function jumpTo(next){
    pause();box.classList.remove("mf-still");inspected='';cursor=Math.min(path.length-1,Math.max(0,next));update()
  }
  function schedule(){
    pause();
    box.classList.remove("mf-still");
    if(cursor<path.length-1){
      timer=setTimeout(()=>{cursor++;schedule();update()},4200/speed);
    }
    controller()
  }
  function close(){
    pause();box.close();
    if(fromStudy){el('studio').showModal();fromStudy=false}
  }
  function goToCode(id){
    const ref=map.nodes[id][5];
    const [file,mark]=typeof ref==='number'?guide.layers[ref].slice(1,3):[ref,''];
    const index=Object.keys(codes).indexOf(file);
    if(index<0)return;
    const at=codes[file].split('\n').findIndex(line=>line.includes(mark));
    pause();box.close();fromStudy=false;inspect('files',index);
    const line=document.querySelectorAll('#manual .source span')[at];
    if(line){line.classList.add('lit');line.scrollIntoView({block:'center',inline:'nearest'})}
  }
  function focusEdge(a,b){
    const order=[route,...map.paths.map((_,i)=>i).filter(i=>i!==route)];
    for(const i of order){
      const ids=map.paths[i][1].split(' ');
      const hits=ids.map((k,j)=>pair(...map.steps[k][0].split('_'))===pair(a,b)?j:-1).filter(j=>j!==-1);
      if(!hits.length)continue;
      if(i!==route)show(name,i,hits[0]);
      else jumpTo(hits.find(x=>x>cursor)??hits[0]);
      return
    }
  }
  function scale(next){
    const view=byId('view'),drawing=view.firstElementChild;
    const px=(view.scrollLeft+view.clientWidth/2)/view.scrollWidth;
    const py=(view.scrollTop+view.clientHeight/2)/view.scrollHeight;
    zoom=Math.min(3,Math.max(1,next));
    drawing.style.width=drawing.style.height=zoom*100+'%';
    view.scrollLeft=px*view.scrollWidth-view.clientWidth/2;
    view.scrollTop=py*view.scrollHeight-view.clientHeight/2;
    box.querySelector('.mf-scale').textContent=zoom*100+'%'
  }
  function open(next){
    fromStudy=!!el('studio').open;
    if(fromStudy)el('studio').close();
    if(el('manual').open)el('manual').close();
    show(next);
  }
  async function share(){
    const href='https://kkatyame-bit.github.io/'+guide.study.collection[guide.study.id][0]+'/#'+fragments[name]+'/'+(route+1)+'/'+(cursor+1);
    const out=byId('status');
    try{await navigator.clipboard.writeText(href);out.textContent='Ссылка на шаг скопирована'}
    catch{out.textContent=href}
    setTimeout(()=>{out.textContent=''},4000)
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-map]');if(!button)return;
    const [key,v,w]=button.getAttribute('data-map').split(':');
    switch(key){
      case 'open':return open(guide.study.id===0&&el('architecture')?.value==='hex'?'ports':'inside');
      case 'close':return close();
      case 'share':return share();
      case 'map':return show(v);
      case 'scenario':return show(name,Number(v));
      case 'node':pause();inspected=inspected===v?'':v;return update();
      case 'unpick':inspected='';return update();
      case 'edge':return focusEdge(v,w);
      case 'code':return goToCode(v);
      case 'jump':return show(name,Number(v),Number(w));
      case 'to':return jumpTo(Number(v));
      case 'back':return jumpTo(cursor-1);
      case 'forward':return jumpTo(cursor+1);
      case 'reset':return scale(1);
      case 'larger':return scale(zoom+.5);
      case 'smaller':return scale(zoom-.5);
      case 'speed':speed=speed===1?2:speed===2?0.5:1;if(timer)schedule();return controller();
      case 'play':
        if(timer){pause();box.classList.add('mf-still');controller();return}
        if(cursor===path.length-1)cursor=0;
        inspected='';schedule();return update();
      case 'log':pause();box.close();fromStudy=false;return inspect('events')
    }
  });
  document.addEventListener('keydown',e=>{
    if(!box.open||e.defaultPrevented)return;
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();jumpTo(cursor+(e.key==='ArrowRight'?1:-1))
    }
    if(['Enter',' '].includes(e.key)&&e.target.closest('g[data-map]')){
      e.preventDefault();e.target.closest('g[data-map]').dispatchEvent(new MouseEvent('click',{bubbles:true}))
    }
  });
  box.addEventListener('cancel',e=>{e.preventDefault();close()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&timer){pause();controller()}});
  const direct=()=>{
    const [slug,scenario,at]=location.hash.slice(1).split('/');
    const key=names.find(k=>fragments[k]===slug);
    if(key){
      if(el('studio').open)el('studio').close();
      if(el('manual').open)el('manual').close();
      fromStudy=false;show(key,Number(scenario)-1,Number(at)-1)
    }else if(box.open){pause();box.close()}
  };
  window.addEventListener('hashchange',direct);direct()
})();
