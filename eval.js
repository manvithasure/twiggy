import fs from 'fs';
const base=process.env.BASE||'http://localhost:3000',raw=JSON.parse(fs.readFileSync('data/intents.json'));
const intents=(Array.isArray(raw)?raw:raw.intents).slice(0,+process.env.N||25),rows=[];
for(const it of intents){const t0=Date.now();
 const{token}=await(await fetch(base+'/api/eval/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(it.profile||{})})).json();
 const text=await(await fetch(base+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({message:it.intent||it.text||it.query||it.utterance})})).text();
 const ev=text.split('\n\n').filter(Boolean).map(x=>JSON.parse(x.slice(6)));
 rows.push({id:it.id,ms:Date.now()-t0,tools:ev.filter(e=>e.tool).length,tokens:ev.reduce((s,e)=>s+(e.usage?.total_tokens||0),0),
  error:ev.find(e=>e.error)?.error,reply:ev.find(e=>e.reply)?.reply,expected:it.expected??it.expected_outcome})}
fs.writeFileSync('eval-results.json',JSON.stringify(rows,null,1));
const avg=k=>rows.reduce((s,r)=>s+r[k],0)/rows.length;
console.log({runs:rows.length,avgTools:avg('tools'),avgMs:avg('ms'),avgTokens:avg('tokens'),estCostUSD:avg('tokens')*rows.length*(+process.env.USD_PER_M_TOKENS||0)/1e6,errors:rows.filter(r=>r.error).length});
