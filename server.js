const express=require('express'),fs=require('fs'),path=require('path');
const app=express();app.use(express.json());app.use(express.static(path.join(__dirname,'public')));
const PIN=process.env.ADMIN_PIN||'1234',KEY=process.env.FAST2SMS_KEY||'',FILE=path.join(__dirname,'orders.json');
let orders=[];try{orders=JSON.parse(fs.readFileSync(FILE))}catch(e){}
const save=()=>fs.writeFile(FILE,JSON.stringify(orders),()=>{});
const isAdmin=r=>r.headers['x-pin']===PIN;
async function sms(o){
  const msg=`SS Cafe: Token ${o.id} READY! Counter la QR code kaattunga.`;
  if(!KEY){console.log('[SMS demo]',o.phone,msg);return}
  try{const r=await fetch('https://www.fast2sms.com/dev/bulkV2',{method:'POST',headers:{authorization:KEY,'Content-Type':'application/json'},body:JSON.stringify({route:'q',message:msg,numbers:o.phone})});console.log('SMS',await r.text())}catch(e){console.log('SMS fail',e.message)}
}
app.post('/api/login',(q,s)=>s.json({ok:q.body.pin===PIN}));
app.post('/api/orders',(q,s)=>{
  const b=q.body||{};
  if(!b.name||!/^\d{10}$/.test(b.phone)||!Array.isArray(b.items)||!b.items.length)return s.json({error:'Invalid order'});
  const items=b.items.slice(0,40).map(i=>({n:String(i.n).slice(0,40),q:Math.min(20,Math.max(1,+i.q|0)),p:Math.max(0,+i.p|0)}));
  const o={id:'SS'+String(Date.now()%100000).padStart(5,'0'),name:String(b.name).slice(0,40),phone:b.phone,items,total:items.reduce((a,i)=>a+i.p*i.q,0),s:'new',t:Date.now()};
  orders.push(o);save();s.json(o);
});
app.get('/api/orders',(q,s)=>{const ids=String(q.query.ids||'').split(',');s.json(orders.filter(o=>ids.includes(o.id)).map(({phone,...r})=>({...r,phone:phone.slice(0,2)+'xxxxxx'+phone.slice(-2)})))});
app.get('/api/orders/all',(q,s)=>isAdmin(q)?s.json(orders.filter(o=>Date.now()-o.t<864e5)):s.status(401).json({error:'PIN'}));
app.post('/api/orders/:id/status',(q,s)=>{
  if(!isAdmin(q))return s.status(401).json({error:'PIN'});
  const o=orders.find(x=>x.id===q.params.id),st=q.body.s;
  if(!o||!['new','preparing','ready','done'].includes(st))return s.json({error:'bad'});
  const was=o.s;o.s=st;save();if(st==='ready'&&was!=='ready')sms(o);s.json(o);
});
app.listen(process.env.PORT||3000,()=>console.log('SS Cafe running'));
