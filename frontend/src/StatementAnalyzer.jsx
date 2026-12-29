import React,{useState,useRef,useEffect} from 'react';
import {db} from './supabase.js';
import {categories,money,cleanEntry} from './domain.js';
import {canSave,similar,redact} from './statement.js';
import {readStatement} from './readStatement.js';
const api=()=> (import.meta.env.VITE_API_URL||'http://localhost:3001').replace(/\/$/,'');
export default function StatementAnalyzer({user,existing,onSaved,onBusy}){
 const [file,setFile]=useState(null),[password,setPassword]=useState(''),[entries,setEntries]=useState([]),[hash,setHash]=useState(''),[skipped,setSkipped]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[consent,setConsent]=useState(false),[filter,setFilter]=useState('all'),[loaded,setLoaded]=useState(false),[format,setFormat]=useState(''),[checks,setChecks]=useState([]),[ackMismatch,setAckMismatch]=useState(false);
 const lock=useRef(false),active=useRef(true),controller=useRef(null);
 useEffect(()=>{active.current=true;return()=>{active.current=false;controller.current?.abort();onBusy(false)}},[]);
 const run=async fn=>{if(lock.current)return;lock.current=true;setBusy(true);onBusy(true);setError('');setNotice('');try{await fn()}catch(e){if(active.current)setError(e.message||'Please retry.')}finally{lock.current=false;if(active.current){setBusy(false);onBusy(false)}}};
 async function read(){await run(async()=>{
  setEntries([]);setLoaded(false);setHash('');setSkipped(0);setFilter('all');setFormat('');setChecks([]);setAckMismatch(false);
  const memory=Object.create(null);
  for(let from=0;;from+=500){const {data,error}=await db.from('merchant_memory').select('merchant_key,category').eq('user_id',user.id).order('merchant_key').range(from,from+499);if(error)throw Error('Merchant memory unavailable. Run the V3 SQL migration first. '+error.message);for(const r of data)memory[r.merchant_key]=r.category;if(data.length<500)break;}
  let parsed;try{parsed=await readStatement(file,password,memory);}finally{setPassword('');}
  if(parsed.entries.length>500)throw Error('More than 500 transactions. Split into smaller statements.');
  if(!parsed.entries.length)throw Error('No supported transaction rows found. Try the CSV export with Date, Description, Amount and Type.');
  if(!active.current)return;
  setHash(parsed.hash);setSkipped(parsed.skipped);setFormat(parsed.format||'');setChecks(parsed.checks||[]);setLoaded(true);
  setEntries(parsed.entries.map(e=>{const duplicate=existing.some(r=>r.import_key===parsed.hash+':'+e.index),possible=!duplicate&&similar(e,existing);return {...e,duplicate,possible,include:!duplicate&&!possible&&e.kind==='expense'};}));
 });}
 const update=(index,patch)=>setEntries(old=>old.map(e=>e.index===index?{...e,...patch}:e));
 const selected=entries.filter(e=>e.include&&!e.duplicate&&e.kind==='expense');
 const pending=selected.filter(e=>!canSave(e)).length;
 const mismatch=checks.some(c=>c.matched!==true)||Boolean(format&&skipped);
 const totals=categories.map(category=>({category,total:selected.filter(e=>e.category===category).reduce((s,e)=>s+Math.round(e.amount*100),0)/100})).filter(x=>x.total>0);
 const total=selected.reduce((s,e)=>s+Math.round(e.amount*100),0)/100;
 async function ai(){await run(async()=>{
  if(!consent)throw Error('Consent is required.');
  const unique=[...new Set(entries.filter(e=>!e.category&&e.kind!=='nonexpense'&&!e.duplicate).map(e=>redact(e.description)).filter(Boolean))].slice(0,80);
  if(!unique.length){setNotice('No unresolved merchants to suggest.');return;}
  const {data,error}=await db.auth.getSession();if(error||!data.session)throw Error('Sign in again.');
  const abort=new AbortController();controller.current=abort;const timeout=setTimeout(()=>abort.abort(),90000);
  try{const r=await fetch(api()+'/api/statement-categories',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},signal:abort.signal,body:JSON.stringify({merchants:unique})});const j=await r.json();if(!r.ok)throw Error(j.error||'AI request failed.');
   const map=new Map((j.suggestions||[]).filter(x=>Number.isInteger(x.index)&&categories.includes(x.category)).map(x=>[unique[x.index],x.category]));
   if(active.current){setEntries(old=>old.map(e=>!e.category&&map.has(redact(e.description))?{...e,category:map.get(redact(e.description)),source:'AI suggestion — verify'}:e));setNotice('Review AI suggestions. Uncertain merchant names remain unclassified.');}
  }finally{clearTimeout(timeout);}
 });}
 async function save(){await run(async()=>{
  if(!selected.length||pending)throw Error('Select expenses and classify all selected rows before saving.');
  if(mismatch&&!ackMismatch)throw Error('Review the statement total mismatch before saving.');
  const mem=new Map();for(const e of selected.filter(x=>x.remember&&x.key)){if(mem.has(e.key)&&mem.get(e.key)!==e.category)throw Error('Conflicting categories for one remembered merchant. Uncheck one Remember box.');mem.set(e.key,e.category);}
  const records=selected.map(e=>({...cleanEntry(e),user_id:user.id,import_key:hash+':'+e.index}));
  const {data,error}=await db.from('expenses').upsert(records,{onConflict:'user_id,import_key',ignoreDuplicates:true}).select('import_key');
  if(error)throw error;
  const inserted=new Set((data||[]).map(r=>r.import_key));
  let extra='';if(mem.size){const {error:mErr}=await db.from('merchant_memory').upsert([...mem].map(([merchant_key,category])=>({user_id:user.id,merchant_key,category})),{onConflict:'user_id,merchant_key'});if(mErr)extra=' Merchant preferences could not be saved: '+mErr.message;}
  setEntries(old=>old.map(e=>selected.some(x=>x.index===e.index)?{...e,include:false,duplicate:true}:e));
  setNotice(inserted.size+' expenses saved. '+(selected.length-inserted.size)+' exact-file duplicates skipped.'+extra);await onSaved();
 });}
 const visible=entries.filter(e=>filter==='all'||(filter==='review'&&e.kind!=='nonexpense'&&(!e.category||e.kind==='unknown'||e.source.startsWith('AI'))&&!e.duplicate)||(filter==='selected'&&e.include));
 return <section className="statement-panel">
 <div className="panel"><div className="panel-top"><div><h2>Import a statement</h2><p className="sub">PDF or CSV · up to 10 MB · review before saving</p></div><span className="ai-pill">Local file processing</span></div>
 <div className="statement-upload"><label>Choose statement<input type="file" accept=".pdf,.csv,application/pdf,text/csv" disabled={busy} onChange={e=>{setFile(e.target.files?.[0]||null);setEntries([]);setLoaded(false);setError('');setNotice('');setConsent(false);setPassword('')}}/></label><label>PDF password (if required)<input type="password" autoComplete="off" disabled={busy} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Not saved"/></label></div>
 <p className="sub">The original file and password stay in your browser. Slice credit card statements and common single-line text PDF layouts are supported. Other formats may need a CSV export; scanned PDFs are not supported.</p>
 <div className="actions statement-actions"><button className="primary" disabled={busy||!file} onClick={read}>{busy?'Working…':'Read statement'}</button><a href={import.meta.env.BASE_URL+'sample-statement.csv'} download>Download sample CSV</a></div>
 {error&&<div className="alert error" role="alert">{error}</div>}{notice&&<div className="alert success" role="status">{notice}</div>}
 </div>
 {loaded&&<><div className="metrics"><div className="metric main-metric"><small>Selected expenses</small><strong>{money(total)}</strong><span>{selected.length} rows</span></div><div className="metric"><small>Imported candidates</small><strong>{entries.length}</strong><span>{skipped} transaction candidates not parsed</span></div><div className="metric"><small>Needs classification</small><strong>{pending}</strong><span>Selected expenses only</span></div></div>
 {format&&<div className="panel"><div className="panel-top"><div><h2>Statement totals</h2><p className="sub">{format} · Compare parsed rows before saving</p></div><span className="ai-pill">{mismatch?'Review required':'Totals match'}</span></div>
 <div className="table-wrap"><table><thead><tr><th>Section</th><th>Rows</th><th>Statement total</th><th>Extracted total</th><th>Check</th></tr></thead><tbody>{checks.map(c=><tr key={c.section}><td>{({spends:'Purchases',transfers:'Bank transfers',credits:'Refunds & repayments'})[c.section]}</td><td>{c.count}</td><td>{c.expected===null?'Not available':money(c.expected)}</td><td className="amount">{money(c.actual)}</td><td>{c.matched===true?'Match':c.matched===false?'Mismatch':'Unverified'}</td></tr>)}</tbody></table></div>
 <p className="sub">Only purchases are selected for the expense report. Transfers and credits are shown separately; refunds are not netted and fees, taxes, dues and glossary entries are not imported.</p>
 {mismatch&&<label className="consent"><input type="checkbox" checked={ackMismatch} disabled={busy} onChange={e=>setAckMismatch(e.target.checked)}/><span>I checked the original statement and understand the extracted rows may be incomplete.</span></label>}</div>}
 <div className="panel"><h2>Review and classify</h2><p className="sub">Compare every date, amount and direction with the original statement. Totals, refunds, repayments and skipped rows are not automatically imported. Unmarked PDF amounts need a direction choice. Possible duplicates start unchecked.</p>
 <label className="consent"><input type="checkbox" disabled={busy} checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>Optionally send masked merchant descriptions to Gemini for category suggestions. Names may still identify individuals. Dates, amounts and the original statement are not sent.</span></label>
 <div className="actions"><button disabled={busy||!consent} onClick={ai}>✦ Suggest remaining categories</button><select aria-label="Filter transactions" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All rows</option><option value="review">Needs review</option><option value="selected">Selected expenses</option></select></div>
 <div className="table-wrap"><table className="statement-table"><thead><tr><th>Import</th><th>Transaction</th><th>Amount</th><th>Direction</th><th>Category</th><th>Remember</th></tr></thead><tbody>{visible.map(e=><tr key={e.index}>
 <td><input type="checkbox" aria-label={'Import '+e.description} checked={e.include} disabled={busy||e.duplicate||e.kind!=='expense'} onChange={v=>update(e.index,{include:v.target.checked})}/></td>
 <td><b>{e.description}</b><small>{e.date}</small><small className={e.duplicate||e.possible?'statement-warning':''}>{e.duplicate?'Already imported':e.possible?'Possible duplicate — check before including':e.source}</small></td><td className="amount">{money(e.amount)}</td>
 <td><select aria-label={'Direction '+e.description} value={e.kind} disabled={busy||e.duplicate||e.section==='transfers'||e.section==='credits'} onChange={v=>update(e.index,{kind:v.target.value,include:v.target.value==='expense'&&!e.possible})}><option value="unknown">Choose</option><option value="expense">Expense</option><option value="nonexpense">Transfer / credit / repayment</option></select></td>
 <td><select aria-label={'Category '+e.description} disabled={busy||e.duplicate||e.kind==='nonexpense'} value={e.category} onChange={v=>update(e.index,{category:v.target.value,source:'User selected',remember:false})}><option value="">Choose category</option>{categories.map(c=><option key={c}>{c}</option>)}</select></td>
 <td><input type="checkbox" aria-label={'Remember '+e.description} checked={e.remember} disabled={busy||e.duplicate||!e.category||!e.key||e.kind!=='expense'} onChange={v=>update(e.index,{remember:v.target.checked})}/></td>
 </tr>)}</tbody></table></div>
 <p className="sub">Remember saves the exact normalized merchant to your private account. Use only when the merchant consistently belongs to that category. Truncated merchant names cannot be remembered safely.</p></div>
 <div className="panel"><h2>Import preview</h2><div className="legend statement-totals">{totals.map(x=><div className="barrow" key={x.category}><span>{x.category}</span><div className="track"><div style={{width:(total?x.total/total*100:0)+'%',background:'#3b8065'}}/></div><strong>{money(x.total)}</strong></div>)}</div>{pending>0&&<p className="sub">{pending} selected rows still need categories.</p>}<div className="actions statement-actions"><button className="primary" disabled={busy||!selected.length||pending>0||(mismatch&&!ackMismatch)} onClick={save}>Confirm & save {selected.length} expenses</button><span className="muted">Saved rows appear in Expense studio.</span></div></div>
 </>}
 </section>;
}
