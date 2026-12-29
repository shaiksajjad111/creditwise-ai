export const categories=['Food','Travel','Shopping','Recharge','Bills','Health','Tea & Snacks','Fuel','Other'];
export const colors=['#3b8065','#d69c56','#7686cf','#ad7ba4','#6b9dab','#d17b68','#bea456','#53969a','#9a9c91'];
export const indiaToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
export const initialEntry=()=>({date:indiaToday(),amount:'',category:'Food',description:'',method:'UPI'});
export function validEntry(e){
  const amount=Number(e.amount);
  if(!Number.isFinite(amount)||amount<=0||amount>9999999999.99||Math.abs(amount*100-Math.round(amount*100))>0.00001)return false;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||e.date<'1900-01-01'||e.date>indiaToday())return false;
  const date=new Date(e.date+'T00:00:00Z');
  return !isNaN(date)&&date.toISOString().slice(0,10)===e.date&&categories.includes(e.category)&&String(e.description??'').length<=300&&String(e.method??'').length<=60;
}
export function cleanEntry(e){return {date:e.date,amount:Math.round(Number(e.amount)*100)/100,category:e.category,description:String(e.description??'').trim(),method:String(e.method??'Other').trim()||'Other'};}
export function rangeFor(period,now=indiaToday()){
  const dt=new Date(now+'T12:00:00Z');
  dt.setUTCDate(dt.getUTCDate()-((dt.getUTCDay()+6)%7));
  return {start:period==='month'?now.slice(0,7)+'-01':period==='week'?dt.toISOString().slice(0,10):'1900-01-01',end:now};
}
export function report(rows,{start,end}){
  const filtered=rows.filter(e=>e.date>=start&&e.date<=end).sort((a,b)=>b.date.localeCompare(a.date)||String(b.created_at||'').localeCompare(String(a.created_at||'')));
  const paise=filtered.reduce((s,e)=>s+Math.round(Number(e.amount)*100),0);
  const groups=categories.map((name,i)=>({name,color:colors[i],amount:filtered.filter(e=>e.category===name).reduce((s,e)=>s+Math.round(Number(e.amount)*100),0)/100}));
  return {filtered,total:paise/100,groups,top:[...groups].sort((a,b)=>b.amount-a.amount)[0]};
}
