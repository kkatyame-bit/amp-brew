const drinks=[['Флэт уайт',280,'180 мл','Крепкий и бархатный'],['Матча',320,'250 мл','Японский зелёный чай'],['Латте',290,'300 мл','Нежный и молочный'],['Эспрессо',180,'40 мл','Яркий двойной шот'],['Какао',260,'250 мл','На тёмном шоколаде'],['Капучино',240,'200 мл','С воздушной пенкой']];
let drink=1,qty=1,orders=[],key=uid(),queue=false;
const cup=i=>`<div class="table c${i}"><div class="cup"><i></i></div></div>`;
function paint(){
 const d=drinks[drink-1],open=orders.filter(x=>x.status!=='Выдан').length;
 root.innerHTML=intro('coffee','Кофейня у сцены',btn('toggle',queue?'К меню':'Заказы · '+open,'secondary'))+(queue?`
 <div class="pair"><h1>Выдача</h1>${orders.length?btn('report',icon('down')+'Продажи CSV','secondary'):''}</div>
 <div class="queue">${orders.map(o=>`<article class="card"><div class="pair"><h2>№ ${100+o.id}</h2><b>${o.status}</b></div><h3>${drinks[o.item-1][0]} × ${o.qty}</h3><div class="pair">${rub(o.amount)}${o.status==='У бариста'?btn('finish:'+o.id,'Выдать','primary'):''}</div></article>`).join('')||'<p class="empty">Выберите напиток в меню</p>'}</div>`:`
 <div class="eyebrow">Каждый день / 08:00 – 20:00</div><h1>Что вам приготовить?</h1>
 <div class="shop"><div class="menu">${drinks.map(([title,cost,size],i)=>btn('pick:'+(i+1),cup(i)+`<div class="caption"><div><h3>${title}</h3><small>${size}</small></div><b>${rub(cost)}</b></div>`,drink===i+1?'sel':'')).join('')}</div>
 <aside class="card basket gap"><h2>Ваш заказ</h2><h3>${d[0]} · ${d[2]}</h3><p>${d[3]}</p><div class="pair"><div class="row">${btn('minus',icon('minus'),'round','aria-label="Уменьшить" '+(qty===1?'disabled':''))}<b>${qty}</b>${btn('plus',icon('plus'),'round','aria-label="Добавить" '+(qty===6?'disabled':''))}</div><strong>${rub(qty*d[1])}</strong></div>
 ${jump('order','Заказать','primary wide')}<small>Самовывоз у стойки · без оплаты</small></aside></div>`)
}
function updateLocal(){
 const now=Date.now();const list=readDemo([]);
 for(const o of list)if(o.status==='В очереди'&&now-o.at>=1400)o.status='У бариста';
 return list
}
async function action(a,v){
 if(a==='pick'){drink=+v;qty=1;key=uid()}
 if(a==='toggle')queue=!queue;
 if(a==='minus'||a==='plus'){qty+=a==='minus'?-1:1;key=uid()}
 if(a==='order'){
  const body={item:drink,qty,key};
  await call('POST','/api/orders',body,()=>{
   const all=updateLocal(),id=all.length+1;
   all.unshift({id,item:drink,qty,at:Date.now(),amount:qty*drinks[drink-1][1],status:'В очереди'});persist(all);return {id}
  });
  key=uid();qty=1;queue=true;await refresh()
 }
 if(a==='finish'){
  await call('POST','/api/orders/'+v+'/finish',null,()=>{const all=updateLocal();all.find(o=>o.id===+v).status='Выдан';persist(all);return{id:+v}});await refresh()
 }
 if(a==='report')download('coffee.csv','source,external_id,day,category,amount\n'+orders.map(o=>'brew,'+o.id+',2027-06-20,Кофе,'+o.amount).join('\n'));
 paint()
}
async function refresh(){orders=await call('GET','/api/orders',null,updateLocal);paint()}
async function main(){
 await refresh();
 const send=data=>{if(JSON.stringify(data)===JSON.stringify(orders))return;orders=data;record('SSE','/api/stream',null,data,'data');paint()};
 if(live){const stream=new EventSource('/api/stream');stream.onmessage=e=>send(JSON.parse(e.data))}
 else setInterval(()=>send(updateLocal()),700)
}
boot()
