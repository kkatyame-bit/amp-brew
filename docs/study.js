(() => {
  const d=guide.study, dialog=el('studio'), appName=d.collection[d.id][1];
  const sections=['Схема','Архитектуры','Разбор кода','Паттерны','SQL и триггеры','Выбор БД','Где ошибка?'];
  const links=['architecture','compare','walk','patterns','sql','databases','errors'];
  let section=0, step=0, branch=0, figure=0, compare=0, labStep=0;
  let lab=d.lab, audit=null, labStatus='', revision=0;
  const control=(key,label,on=false)=>`<button type="button" data-study="${key}" class="${on?'on':''}" aria-pressed="${on}">${esc(label)}</button>`;
  const chips=(key,labels,active)=>`<div class="st-choices">${labels.map((v,i)=>control(key+':'+i,v,active===i)).join('')}</div>`;
  const hint=(h,text)=>`<div class="st-tip"><b>${esc(h)}</b><p>${esc(text)}</p></div>`;
  const textBox=(h,v)=>`<h4>${esc(h)}</h4><p>${esc(v)}</p>`;
  const table=rows=>{
    if(!rows.length)return '<p class="st-empty">Нет строк</p>';
    const columns=Object.keys(rows[0]);
    return `<div class="st-table"><table><thead><tr>${columns.map(x=>'<th>'+esc(x)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+columns.map(k=>'<td>'+esc(r[k]??'NULL')+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
  };
  function picture(){
    const options=['Компоненты','Последовательность'];
    if(d.id===0)options.push('Порты и адаптеры');
    const file=['architecture','sequence','hex'][figure];
    const title=appName+' · '+options[figure]+(d.id===2?' · Docker Compose':'');
    return `<div class="st-figure">${chips('fig',options,figure)}
      <figure><a href="diagrams/${file}.svg" target="_blank" rel="noopener" title="Открыть в полном размере"><img src="diagrams/${file}.svg" alt="${esc(title)}"></a>
      <figcaption>${esc(title)} <a href="diagrams/${file}.puml" download>PlantUML ↓</a></figcaption></figure></div>`
  }
  function overview(){
    const [,answer,why]=d.branches[branch];
    return `<div class="st-grid"><div>${picture()}
      <div class="st-case"><h3>Разбор исходов</h3>${chips('case',d.branches.map(b=>b[0]),branch)}
      <div class="st-result" aria-live="polite"><b>${esc(answer)}</b><p>${esc(why)}</p></div></div></div>
      <div class="st-side"><small>${esc(d.model)}</small><h2>${esc(d.task)}</h2>
      ${textBox('Почему так устроено',d.choice)}${hint('Инвариант · что нельзя нарушать',d.invariant)}
      ${textBox('Кому принадлежат данные',d.contexts)}${textBox('Цена решения',d.risk)}
      ${textBox('Проверить на экране',d.test)}
      <div class="st-choices">${control('close','К приложению',true)}${control('tab:2','Открыть код')}${control('tab:6','Где ошибка?')}</div></div></div>`
  }
  function comparison(){
    const [label,how,fail,reason,reference]=d.comparison[compare];
    const [slug,name]=d.collection[reference];
    return `<h2>Одна покупка, разные решения</h2>
      <p>Два зрителя выбирают одно кресло. Кому достанется билет? В «Партере» можно переключить первые два варианта. Остальные — разбор переноса того же условия. Ссылки открывают работающие примеры в своих предметных областях.</p>
      <div class="st-split"><div class="st-rail">${d.comparison.map(([s],i)=>control('compare:'+i,s,i===compare)).join('')}</div>
      <div class="st-panel"><small>${compare<2?'Реализовано в кассе':'Проектный вариант для кассы'}</small><h2>${esc(label)}</h2>
      ${textBox('Как пройдёт покупка',how)}${hint('Если произошёл сбой',fail)}${textBox('Когда оправдано',reason)}
      <p class="st-link"><a href="https://kkatyame-bit.github.io/${slug}/" target="_blank" rel="noopener">Открыть «${esc(name)}» ↗</a></p></div></div>
      <h3>Это разные уровни выбора</h3><p>Слои и порты определяют зависимости в коде. Микросервисы задают границы развёртывания. GraphQL и gRPC описывают обмен, CQRS разделяет чтение и запись, Outbox решает задачу доставки. Эти решения можно сочетать. Например, внутри одного микросервиса может быть гексагональное ядро.</p>`
  }
  function sample(file,anchor){
    const lines=codes[file].split('\n'),at=lines.findIndex(l=>l.includes(anchor)),start=Math.max(0,at-1);
    return `<div class="st-reference"><code>${esc(file)} · ${at+1}</code>${control('file:'+Object.keys(codes).indexOf(file)+':'+at,'Весь файл')}</div>
    <pre class="st-code">${lines.slice(start,at+12).map((line,i)=>`<span class="${start+i===at?'focus':''}"><i>${start+i+1}</i>${esc(line)}</span>`).join('')}</pre>`
  }
  function walkthrough(){
    const list=section===2?guide.layers:d.patterns, item=list[step];
    const [label,file,anchor,body,trade]=section===2?item:[item[0],item[3],item[4],item[1],item[2]];
    return `<div class="st-split"><div class="st-rail">${list.map((x,i)=>control('step:'+i,(i+1)+' · '+x[0],i===step)).join('')}</div>
      <div class="st-panel"><small>${section===2?'Слой или этап':'Паттерн'} ${step+1} из ${list.length}</small>
      <h2>${esc(label)}</h2><p>${esc(body)}</p>${trade?hint('Что учесть',trade):''}
       ${section===2&&(step===1||step===2)?control('tab:6','Сравнить три ответа сервера',true):''}
      ${sample(file,anchor)}
      <div class="st-choices">${step?control('step:'+(step-1),'Назад'):''}${step<list.length-1?control('step:'+(step+1),'Дальше',true):control('tab:4','Проверить SQL',true)}</div></div></div>`
  }
  function laboratory(){
    const state=lab[labStep],trigger=codes['schema.sql'].split('CREATE TRIGGER')[0];
    const triggerSQL=codes['schema.sql'].slice(trigger.length);
    return `<div class="st-lab-top"><div><small>SQLite · временная база</small><h2>Что изменилось в таблицах?</h2></div>
      <div class="st-choices">${control('repeat',live?'Повторить на сервере':'С начала')}${control('schema','Полная схема')}</div></div>
      <p id="lab-status" role="status">${esc(labStatus||(live?'Сначала показан прогон сборки. Можно повторить все запросы в отдельной базе сервера.':'Снимки результатов SQLite получены при сборке. Серверный запуск позволяет выполнить запросы заново.'))}</p>
      <div class="st-split"><div class="st-rail">${lab.map((x,i)=>control('lab:'+i,(i+1)+' · '+x.name,i===labStep)).join('')}</div>
      <div class="st-panel"><h3>${esc(state.name)}</h3><p>${esc(state.why)}</p>
      <pre class="st-query">${esc(state.sql)}</pre>${table(state.rows)}
      <div class="st-choices">${labStep?control('lab:'+(labStep-1),'Назад'):''}${labStep<lab.length-1?control('lab:'+(labStep+1),'Дальше',true):control('lab:0','Сначала',true)}</div>
      <details open><summary>Триггер приложения</summary>
      <p>SQLite запускает этот блок для каждой добавленной строки. NEW содержит её значения. В триггере обновления OLD показывает состояние до изменения. Ошибка внутри триггера может прервать исходную запись.</p>
      <pre class="st-query">${esc(triggerSQL)}</pre></details>
      <details><summary>Функция, представление или триггер?</summary>
      <p>Функцию указывают в выражении запроса. Представление хранит описание выборки. Триггер вызывается событием записи, даже если его не вызывали из приложения. Для ограничения одной колонки часто достаточно CHECK. Здесь аудит требует записи во вторую таблицу.</p>
      ${sample('lab.py','def marker')}</details></div></div>
      <div class="st-panel"><h3>Журнал приложения</h3>
      <p>${live?'Последние 20 изменений в рабочей базе, время UTC. Прогон лаборатории сюда не попадает.':'Демо работает в браузере. Для просмотра живого аудита запустите сервер и выполните операцию.'}</p>
      ${live?control('audit','Обновить журнал',true):control('launch','Как запустить')}
      <div id="st-audit">${audit?table(audit):''}</div></div>
      <p class="st-link">SQLite · <a target="_blank" rel="noopener" href="https://www.sqlite.org/appfunc.html">Функции</a> · <a target="_blank" rel="noopener" href="https://www.sqlite.org/windowfunctions.html">Окна</a> · <a target="_blank" rel="noopener" href="https://www.sqlite.org/eqp.html">Планы запросов</a></p>`
  }
  function databases(){
    const [name,kind,fit,trade,example,sql,link]=d.dbs[step];
    return `<h2>Где хранить данные?</h2><p>Рабочее хранилище проекта — SQLite. У остальных систем показаны области применения и примеры синтаксиса без подключения к ним.</p>
    <div class="st-split"><div class="st-rail">${d.dbs.map(([n],i)=>control('step:'+i,n,i===step)).join('')}</div>
    <div class="st-panel"><small>${esc(kind)}</small><h2>${name}</h2><p>${esc(fit)}</p>
    ${hint('Ограничения',trade)}<h4>${esc(example)}</h4><pre class="st-query">${esc(sql)}</pre>
    ${step===1?'<p>BEFORE вызывается до изменения. RETURN NEW пропускает строку дальше. Для одной проверки остатка проще CHECK. Триггер полезен, если нужно учитывать старое значение или записать аудит.</p>':''}
    <p class="st-link"><a href="${link}" target="_blank" rel="noopener">Документация ${name} ↗</a></p></div></div>`
  }
  function errors(){
    const probe=d.probes[step],reply=d.responses[step];
    const title=['Формат сообщения','Правило предметной области','Конфликт с данными'][step];
    return `<h2>Где остановился запрос?</h2>
      <p>Три запроса к одному адресу. Это ответы сервера из check.py на отдельной тестовой базе. Журнал записей до и после каждого отказа проверен на совпадение.</p>
      ${chips('step',['Формат','Домен','Конфликт'],step)}
      <div class="st-grid" style="margin-top:16px"><div class="st-panel">
      <small>Запрос · application/json</small><h3>POST ${esc(probe.route)}</h3><pre class="st-query">${pretty(probe.request)}</pre>
      <small>Ответ · ${esc(reply.contentType)}</small><h3>HTTP ${probe.status}</h3>
      <pre class="st-query">${pretty(reply.body)}</pre>
      <details><summary>Что проверено в заголовках</summary>
      <p>Content-Type сообщает формат тела. X-Request-ID присваивается сервером каждой попытке. При повторе он изменится, поэтому значение теста здесь опущено. Cache-Control со значением no-store запрещает сохранять копию ответа в кеше.</p></details>
      </div><div class="st-side"><small>Разбор отказа</small><h2>${title}</h2>
      <p>${esc(probe.why)}</p>${hint('Как исправить',probe.fix)}
      ${textBox('Граница контроллера','Контроллер связывает запрос с работой приложения. Он разбирает входной контракт, вызывает сценарий и возвращает транспортный ответ. Если проверять правило только на этой границе, другой вход, например фоновая задача, сможет пропустить его.')}
      ${textBox('Граница домена','Домен определяет допустимость действия в терминах предметной области. Спросите, останется ли запрет, если вместо HTTP придёт команда из файла. Если да, правило должно действовать и там.')}
      <div class="st-choices">${control('jump:1','Controller Layer',true)}${control('jump:2','Domain Validation')}${control('proof','Проверка в коде')}</div>
      </div></div>`
  }
  function display(top=true){
    const body=[overview,comparison,walkthrough,walkthrough,laboratory,databases,errors][section]();
    dialog.innerHTML=`<div class="st-head"><div class="st-name">${icon('book',22)} ${appName}<span> / ${esc(d.domain)}</span></div>
      <div><button type="button" data-map="open">Потоки</button>${control('exchange','Обмен')}<button type="button" data-study="close" aria-label="Закрыть раздел">${icon('close')}</button></div></div>
      <nav>${sections.map((s,i)=>control('tab:'+i,s,i===section)).join('')}</nav>
      <div class="st-main">${body}</div>`;
    if(!dialog.open)dialog.showModal();
    if(top)dialog.scrollTop=0;
    const nav=dialog.querySelector('nav');
    nav.scrollLeft=nav.querySelector('.on').offsetLeft-nav.clientWidth/3;
    const rail=dialog.querySelector('.st-rail');
    if(rail){const active=rail.querySelector('.on');rail.scrollTop=active.offsetTop-rail.clientHeight/2;rail.scrollLeft=active.offsetLeft-rail.clientWidth/3}
  }
  function manual(page,num=0,line){
    dialog.close();inspect(page,num);
    if(line!==undefined){
      const target=document.querySelectorAll('#manual .source span')[line];
      if(target){target.classList.add('lit');target.scrollIntoView({block:'center',inline:'nearest'})}
    }
  }
  document.addEventListener('click',async e=>{
    const button=e.target.closest('[data-study]');if(!button)return;
    const [what,...args]=button.dataset.study.split(':'),n=Number(args[0]);
    const token=++revision;
    if(what==='close')return dialog.close();
    if(what==='exchange')return manual('events');
    if(what==='schema')return manual('files',Object.keys(codes).indexOf('schema.sql'));
    if(what==='file')return manual('files',n,Number(args[1]));
    if(what==='launch')return manual('run');
    if(what==='start'){
      if(el('manual').open)el('manual').close();
      section=0;step=0;figure=d.id===0&&el('architecture')?.value==='hex'?2:0
    }
    if(what==='tab'){section=n;step=0}
    if(what==='step')step=n;
    if(what==='jump'){section=2;step=n}
    if(what==='proof')return manual('files',Object.keys(codes).indexOf('check.py'),codes['check.py'].split('\n').findIndex(line=>line.startsWith('def verify_boundaries')));
    if(what==='compare')compare=n;
    if(what==='fig')figure=n;
    if(what==='case')branch=n;
    if(what==='lab')labStep=n;
    if(what==='repeat'||what==='audit'){
      if(what==='repeat')labStep=0;
      if(live){
        button.disabled=true;
        try{
          const data=await call('GET',what==='audit'?'/api/insights':'/api/lab',null);
          if(token!==revision||!dialog.open)return;
          if(what==='audit'){audit=data;el('st-audit').innerHTML=table(data);return}
          lab=data;labStatus='Новый прогон SQLite завершён. База эксперимента закрыта. Данные приложения не менялись.';
        }catch(e){if(token===revision&&dialog.open)el('lab-status').textContent=e.message;return}
        finally{button.disabled=false}
      }
    }
    display(!['case','fig','lab','step','compare'].includes(what));
  });
  const deepLink=()=>{const name=location.hash.slice(1),i=links.indexOf(name);if(i>=0){section=i;step=0;display()}else if(name==='controller'||name==='domain'){section=2;step=name==='controller'?1:2;display()}};
  addEventListener('hashchange',deepLink);deepLink()
})();
