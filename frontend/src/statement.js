import {categories,validEntry} from './domain.js';
const dateRE='(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/-]\\d{1,2}[/-]\\d{4}|\\d{1,2}[ -][A-Za-z]{3}[ -]\\d{4})';
export function parseDate(s){
 const v=String(s).trim(); if(/^\d{4}-\d{2}-\d{2}$/.test(v))return v;
 let m=/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(v);
 if(m)return [m[3],m[2].padStart(2,'0'),m[1].padStart(2,'0')].join('-');
 m=/^(\d{1,2})[ -]([a-z]{3})[ -](\d{4})$/i.exec(v);
 if(m){const i='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m[2].toLowerCase());if(i>=0)return [m[3],String(i+1).padStart(2,'0'),m[1].padStart(2,'0')].join('-');}
 return '';
}
export function parseAmount(s){
 const v=String(s??'').trim().replace(/^(?:INR|₹|Rs\.?)[\s]*/i,'').replace(/,/g,'');
 if(!/^\d+(?:\.\d{1,2})?$/.test(v))return null;
 const n=Number(v);return n>0&&n<=9999999999.99?n:null;
}
export function redact(s){return String(s??'').replace(/[\w.+-]+@[\w.-]+/g,'[identifier]').replace(/\b\d(?:[ -]?\d){5,}\b/g,'[number]').replace(/\s+/g,' ').trim().slice(0,300);}
export function merchantKey(s){if(/(?:…|\.\.\.)\s*$/.test(String(s??'')))return '';const k=redact(s).toLowerCase().replace(/\[(?:identifier|number)\]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().slice(0,180);return /^(upi|payment|pos|card|transfer|merchant|transaction|purchase|debit|credit|imps|neft|online)(?: (?:upi|payment|pos|card|transfer|merchant|transaction|purchase|debit|credit|imps|neft|online))*$/.test(k)?'':k;}
export function suggest(s,memory={}){
 const key=merchantKey(s);if(key&&Object.hasOwn(memory,key)&&categories.includes(memory[key]))return {category:memory[key],source:'Remembered'};
 const x=key;
 const rules=[
 ['Tea & Snacks',/\b(tea point|tea stall|chai point|tea shop|tea time|chai sutta)\b/],
 ['Fuel',/\b(hpcl|bpcl|iocl|indian oil|bharat petroleum|petrol pump|fuel station)\b/],
 ['Food',/\b(swiggy|zomato|restaurant|biryani|cafe|bakery|dominos|food court)\b/],
 ['Travel',/\b(irctc|uber|rapido|ola cabs|metro rail|redbus|indigo airlines)\b/],
 ['Health',/\b(apollo pharmacy|medplus|pharmacy|hospital|diagnostics)\b/],
 ['Recharge',/\b(mobile recharge|jio recharge|jio prepaid|airtel recharge|airtel prepaid)\b/],
 ['Bills',/\b(electricity bill|water bill|broadband bill)\b/],
 ['Shopping',/\b(myntra|flipkart|ajio)\b/]];
 for(const [category,re] of rules)if(re.test(x))return {category,source:'Merchant rule'};
 return {category:'',source:'Needs review'};
}
export function classifyType(s,explicit=''){
 const v=String(explicit).trim().toLowerCase();
 if(/\b(refund|reversal|cashback|payment received|payment thank you|payment towards card|credit card payment|card repayment|payment credited)\b/i.test(s))return 'nonexpense';
 if(/^(cr|credit|refund|reversal|payment|nonexpense)$/.test(v))return 'nonexpense';
 if(/^(dr|debit|purchase|expense)$/.test(v))return 'expense';
 return 'unknown';
}
function build(date,description,amount,type,index,memory){
 const d=parseDate(date),a=parseAmount(amount),raw=String(description??'').trim(),desc=redact(raw);
 if(!d||!a||!desc||!validEntry({date:d,amount:a,category:'Other',description:desc,method:'Credit card'}))return null;
 const kind=classifyType(raw,type),s=suggest(desc,memory);
 return {date:d,description:desc,amount:a,method:'Credit card',kind,category:s.category,source:s.source,key:merchantKey(desc),index,remember:false};
}
// RFC4180-style quoted cells, including escaped quotes and multiline descriptions.
export function csvRows(text){
 const result=[];let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else if(quoted||field==='')quoted=!quoted;else field+=ch;}
 else if(!quoted&&ch===','){row.push(field);field='';}
 else if(!quoted&&(ch==='\n'||ch==='\r')){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(x=>x.trim()))result.push(row);row=[];field='';}
 else field+=ch;}
 if(quoted)throw Error('CSV contains an unfinished quoted field.');
 row.push(field);if(row.some(x=>x.trim()))result.push(row);return result;
}
export function parseCSV(text,memory={}){
 const rows=csvRows(text.replace(/^\uFEFF/,''));if(rows.length<2)throw Error('CSV needs a header and transactions.');
 const headers=rows[0].map(x=>x.toLowerCase().replace(/[^a-z]/g,''));
 const col=(...names)=>headers.findIndex(h=>names.includes(h));
 const date=col('date','transactiondate','txndate','postingdate'),desc=col('description','narration','merchant','particulars','transactiondescription','details'),amt=col('amount','transactionamount','amountinr'),debit=col('debit','debitamount','withdrawal'),credit=col('credit','creditamount','deposit'),type=col('type','direction','drcr','creditdebit','debitcredit');
 if(date<0||desc<0||(amt<0&&debit<0&&credit<0))throw Error('CSV header must contain Date, Description, Amount and optional Type, or Debit and Credit columns.');
 const entries=[];let skipped=0;
 rows.slice(1).forEach((r,i)=>{
  const d=parseAmount(r[debit]),c=parseAmount(r[credit]);let a=r[amt],t=r[type]||'';
  if(d&&c){skipped++;return;}if(d){a=d;t='debit';}if(c){a=c;t='credit';}
  const marker=/(?:\s*)(CR|DR)$/i.exec(String(a??''));if(marker){a=String(a).slice(0,marker.index).trim();if(!t)t=marker[1];}
  // A bare signed amount has bank-dependent meaning. Do not infer direction.
  if(/^[-+]/.test(String(a??'').trim()))a=String(a).trim().slice(1);
  const e=build(r[date],r[desc],a,t,i,memory);if(e)entries.push(e);else skipped++;
 });
 return {entries,skipped};
}
export function parsePDFLines(lines,memory={}){
 const re=new RegExp('^('+dateRE+')\\s+(.+?)\\s+((?:(?:INR|₹|Rs\\.?)\\s*)?\\d[\\d,]*\\.\\d{2})(?:\\s*(CR|DR|Credit|Debit))?$','i');
 const entries=[];let skipped=0;
 lines.forEach((line,i)=>{if(!new RegExp('^'+dateRE+'\\s','i').test(line.trim()))return;
 const m=re.exec(line.trim());if(!m){skipped++;return;}
 // Multiple amount columns, balances, or another date require an explicit CSV export.
 if(new RegExp('(?:^|\\s)'+dateRE+'(?:\\s|$)','i').test(m[2])||/\d[\d,]*\.\d{2}(?:\s|$)/.test(m[2])){skipped++;return;}
 const e=build(m[1],m[2],m[3],m[4],i,memory);if(e)entries.push(e);else skipped++;});
 return {entries,skipped};
}
// Slice statements use section headings and merchant+amount, then a short date.
// Only explicit transaction sections are parsed. Summary, taxes and glossary are never expenses.
const sliceSections={'Spends':'spends','Bank transfers':'transfers','Refunds & repayments':'credits'};
const sliceAmount='₹\\s*(\\d[\\d,]*(?:\\s*\\.\\s*\\d{1,2})?)';
const amountLine=new RegExp('^(.+?)\\s*'+sliceAmount+'$','u');
const sliceDate=/^(\d{1,2})\s+([A-Za-z]{3})\s*['’]\s*(\d{2})(?:\s*[•·]\s*(.+))?$/u;
const normalizedLine=s=>String(s??'').replace(/\s+/g,' ').trim();
export function isSliceLayout(pages){
 const lines=pages.flat().map(normalizedLine);
 return lines.includes('Statement summary')&&lines.includes('Spends')&&
  lines.some(l=>l==='Credit card statement')&&
  lines.some(l=>sliceDate.test(l))&&
  lines.some(l=>/^Refunds & repayments\s*₹/.test(l));
}
export function parseSlicePages(pages,memory={}){
 const entries=[],totals={spends:null,transfers:null,credits:null},extracted={spends:0,transfers:0,credits:0},counts={spends:0,transfers:0,credits:0};
 let skipped=0,offset=0;
 for(const page of pages){
  const lines=page.map(normalizedLine);
  if(lines.includes('Statement summary')){
   for(const line of lines){
    const m=amountLine.exec(line);
    if(m&&Object.hasOwn(sliceSections,m[1].trim())){
     const value=m[2].replace(/\s|,/g,'');if(/^\d+(?:\.\d{1,2})?$/.test(value))totals[sliceSections[m[1].trim()]]=Math.round(Number(value)*100);
    }
   }
   offset+=lines.length;continue;
  }
  let section=null,pending=null;
  function discard(){if(pending){skipped++;pending=null;}}
  for(let i=0;i<lines.length;i++){
   const line=lines[i];
   if(Object.hasOwn(sliceSections,line)){discard();section=sliceSections[line];continue;}
   if(/^(?:Glossary|GST details|monies|Statement summary)$/i.test(line)){discard();section=null;continue;}
   if(!section)continue;
   const m=amountLine.exec(line);
   if(m){discard();pending={merchant:m[1].trim(),amount:m[2].replace(/\s/g,''),index:offset+i};continue;}
   const d=sliceDate.exec(line);
   if(d){
    if(!pending){skipped++;continue;}
    const date=d[1]+' '+d[2]+' 20'+d[3];
    const row=build(date,pending.merchant,pending.amount,section==='spends'?'DR':'CR',pending.index,memory);
    if(row){
     // Section determines accounting direction; bank transfers are not purchase expenses.
     row.kind=section==='spends'?'expense':'nonexpense';
     row.section=section;
     if(d[4]&&/^UPI$/i.test(d[4].trim()))row.method='Credit card via UPI';
     if(section!=='spends'){row.category='';row.source=section==='transfers'?'Bank transfer — excluded':'Refund / repayment — excluded';}
     entries.push(row);counts[section]++;extracted[section]+=Math.round(row.amount*100);
    }else skipped++;
    pending=null;
   }
   // Decorative merchant initials are intentionally ignored.
  }
  discard();offset+=lines.length;
 }
 const checks=Object.keys(totals).map(key=>({section:key,expected:totals[key]===null?null:totals[key]/100,actual:extracted[key]/100,count:counts[key],matched:totals[key]===null?null:totals[key]===extracted[key]}));
 return {entries,skipped,format:'Slice credit card',checks};
}
export const canSave=e=>e.kind==='expense'&&validEntry(e);
export function similar(e,rows){return !!e.key&&rows.some(r=>r.date===e.date&&Math.round(Number(r.amount)*100)===Math.round(e.amount*100)&&merchantKey(r.description)===e.key);}
