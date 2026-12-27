import fs from 'fs'; import crypto from 'crypto';
const files={restaurants:new URL('../data/restaurants.json',import.meta.url),dishes:new URL('../data/dishes.json',import.meta.url)};
const load=f=>{const j=JSON.parse(fs.readFileSync(files[f]));return Array.isArray(j)?j:j[f]};
const pick=(o,...k)=>k.map(x=>o[x]).find(v=>v!==undefined);
const yes=v=>[true,1,'true','yes','Yes'].includes(v);
const list=v=>(Array.isArray(v)?v:String(v??'').split(/[,;|]/)).map(s=>String(s).trim().toLowerCase().replace(/s$/,'')).filter(s=>s&&s!=='none');
// Field aliases: adjust here to match the dataset README. Descriptions are deliberately never loaded.
export const restaurants=load('restaurants').map(r=>({id:String(pick(r,'id','restaurant_id')),name:String(r.name).slice(0,60),city:String(r.city??''),
 cuisine:String(pick(r,'cuisine','cuisines')),rating:+r.rating||0,lat:+pick(r,'lat','latitude'),lon:+pick(r,'lon','lng','longitude'),
 isOpen:pick(r,'is_open','open'),opens:pick(r,'opens_at','open_time'),closes:pick(r,'closes_at','close_time')}));
export const dishes=load('dishes').map(d=>{const type=String(pick(d,'diet','veg_type','type')??'').toLowerCase();return{
 id:String(pick(d,'id','dish_id')),restaurantId:String(d.restaurant_id),name:String(d.name).slice(0,80),price:+d.price,
 veg:d.is_veg!==undefined||d.veg!==undefined?yes(pick(d,'is_veg','veg')):type==='veg',
 jain:yes(pick(d,'jain_friendly','is_jain','jain')),spice:pick(d,'spice_level','spice'),
 allergens:d.allergens===undefined?null:list(d.allergens),prep:+pick(d,'prep_minutes')||20,rating:+d.rating||0}});
export const db={users:{},tokens:{},carts:{},confirms:{},orders:{}};
const id=()=>crypto.randomBytes(16).toString('hex');
const fail=m=>{throw new Error(m)};
export function createUser(p){const u={id:id(),diet:p.diet||'nonveg',allergens:list(p.allergens),city:p.city||'',budget:+p.budget||500,address:p.address||'',lat:p.lat,lon:p.lon};
 if(!['veg','jain','eggetarian','nonveg'].includes(u.diet))fail('Invalid diet');db.users[u.id]=u;const token=id();db.tokens[token]=u.id;return{user:u,token}}
const rest=i=>restaurants.find(r=>r.id===i);
export function isOpen(r){if(r.isOpen!==undefined)return yes(r.isOpen);if(!r.opens||!r.closes)return true;
 const t=new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata'}).slice(0,5),o=String(r.opens).padStart(5,'0'),c=String(r.closes).padStart(5,'0');
 return o<=c?t>=o&&t<c:t>=o||t<c}
function km(u,r){const near=restaurants.filter(x=>x.city===r.city),avg=k=>near.reduce((s,x)=>s+x[k],0)/near.length;
 const a=u.lat??avg('lat'),b=u.lon??avg('lon'),R=Math.PI/180;
 return 12742*Math.asin(Math.sqrt(Math.sin((r.lat-a)*R/2)**2+Math.cos(a*R)*Math.cos(r.lat*R)*Math.sin((r.lon-b)*R/2)**2))||0}
const eta=(u,d)=>Math.round(d.prep+km(u,rest(d.restaurantId))*3);
export function unsafe(u,d){if(u.allergens.length){if(!d.allergens)return'allergen information missing';
  const hit=d.allergens.find(a=>u.allergens.some(x=>a.includes(x)||x.includes(a)));if(hit)return`contains ${hit}`}
 const egg=/\b(egg|omelette|anda)/i.test(d.name)&&!/chicken|mutton|fish|prawn|keema/i.test(d.name);
 if(u.diet==='veg'&&(!d.veg||egg))return'not vegetarian';if(u.diet==='jain'&&(!d.jain||!d.veg))return'not Jain-friendly';
 if(u.diet==='eggetarian'&&!d.veg&&!egg)return'not eggetarian'}
const view=(u,d)=>({dish_id:d.id,name:d.name,restaurant_id:d.restaurantId,restaurant:rest(d.restaurantId).name,price:d.price,spice:String(d.spice??''),rating:d.rating,eta_min:eta(u,d)});
export function search(u,q={}){const has=(a,b)=>a.toLowerCase().includes(b.toLowerCase());
 return dishes.filter(d=>{const r=rest(d.restaurantId);return r&&isOpen(r)&&!unsafe(u,d)&&(!u.city||has(r.city,u.city))
  &&(!q.query||has(d.name,q.query))&&(!q.cuisine||has(r.cuisine,q.cuisine))&&(!q.veg||d.veg)
  &&(!q.max_price||d.price<=q.max_price)&&(!q.min_rating||r.rating>=q.min_rating)&&(!q.max_eta||eta(u,d)<=q.max_eta)})
  .sort((a,b)=>b.rating-a.rating).slice(0,15).map(d=>view(u,d))}
export const menu=(u,rid)=>{if(!rest(rid))fail('Unknown restaurant');return dishes.filter(d=>d.restaurantId===rid&&!unsafe(u,d)).map(d=>view(u,d))};
function check(u,d){const r=rest(d.restaurantId);if(!isOpen(r))fail(`${r.name} is closed`);const why=unsafe(u,d);if(why)fail(`Blocked: ${d.name} ${why}`)}
export function cart(u){const items=(db.carts[u.id]||[]).map(i=>{const d=dishes.find(x=>x.id===i.dish_id);return{dish_id:d.id,name:d.name,qty:i.qty,price:d.price}});
 const total=items.reduce((s,i)=>s+i.qty*i.price,0);return{items,total,over_budget:total>u.budget}}
export function addToCart(u,dishId,qty){const d=dishes.find(x=>x.id===dishId)||fail('Unknown dish');const c=db.carts[u.id]||[];
 if(qty>0){check(u,d);if(c.some(i=>dishes.find(x=>x.id===i.dish_id).restaurantId!==d.restaurantId))fail('Cart has another restaurant; remove those items first (quantity 0)')}
 db.carts[u.id]=[...c.filter(i=>i.dish_id!==dishId),...(qty>0?[{dish_id:dishId,qty}]:[])];delete db.confirms[u.id];return cart(u)}
export function preview(u){const c=cart(u);if(!c.items.length)fail('Cart is empty');c.items.forEach(i=>check(u,dishes.find(d=>d.id===i.dish_id)));
 const confirmation_id=id();db.confirms[u.id]={confirmation_id,expires:Date.now()+300000,snap:JSON.stringify(c.items),warned:false};
 return{...c,confirmation_id,needs_high_value_confirmation:c.total>2000}}
export function place(u,cid,high){const p=db.confirms[u.id],c=cart(u);
 if(!p||p.confirmation_id!==cid||Date.now()>p.expires||p.snap!==JSON.stringify(c.items))fail('Invalid or expired confirmation id; call preview_order again');
 c.items.forEach(i=>check(u,dishes.find(d=>d.id===i.dish_id)));
 if(c.total>2000&&!(high&&p.warned)){p.warned=true;fail(`Total ₹${c.total} is above ₹2000. Ask the user again, then retry with confirm_high_value=true`)}
 const o={order_id:id(),userId:u.id,items:c.items,total:c.total,at:Date.now(),cancelled:false};db.orders[o.order_id]=o;delete db.carts[u.id];delete db.confirms[u.id];return track(u,o.order_id)}
const own=(u,o)=>db.orders[o]?.userId===u.id?db.orders[o]:fail('Order not found');
export function track(u,oid){const o=own(u,oid),s=['PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED'];
 return{order_id:oid,total:o.total,status:o.cancelled?'CANCELLED':s[Math.min(4,Math.floor((Date.now()-o.at)/60000))]}}
export function cancel(u,oid){if(!['PLACED','ACCEPTED'].includes(track(u,oid).status))fail('Too late to cancel');db.orders[oid].cancelled=true;return track(u,oid)}
