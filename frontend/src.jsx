import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {db,configured,returnUrl,getExpenses} from './src/supabase.js';
import {categories,indiaToday,money,initialEntry,validEntry,cleanEntry,rangeFor,report} from './src/domain.js';
import './style.css';
import StatementAnalyzer from './src/StatementAnalyzer.jsx';

const api=()=> (import.meta.env.VITE_API_URL||'http://localhost:3001').replace(/\/$/,'');
const langOptions=['English','Telugu','Hindi'];
const errText=e=>e?.message||'Something went wrong. Please retry.';
function Brand(){return <div className="brand"><span className="brandmark">◈</span><span>creditwise<span className="brand-ai">AI</span></span></div>}
function Auth({recovery,setRecovery}){
  const [mode,setMode]=useState('login'),[name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[language,setLanguage]=useState('English'),[show,setShow]=useState(false),[pending,setPending]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  const current=recovery?'recovery':mode;
  function switchMode(next){setMode(next);setError('');setMessage('');setPassword('');setConfirm('')}
  async function submit(ev){
    ev.preventDefault();setPending(true);setMessage('');setError('');
    try{
      if((current==='signup'||current==='recovery')&&(password!==confirm||password.length<8))throw Error('Use at least 8 characters and make sure both passwords match.');
      if(current==='signup'){
        if(!name.trim())throw Error('Enter your name.');
        const {data,error}=await db.auth.signUp({email:email.trim(),password,options:{data:{full_name:name.trim(),preferred_language:language},emailRedirectTo:returnUrl()}});
        if(error)throw error;
        if(!data.session)setMessage('Check your email to confirm your account. Then return here and sign in.');
      }else if(current==='forgot'){
        const {error}=await db.auth.resetPasswordForEmail(email.trim(),{redirectTo:returnUrl()});if(error)throw error;
        setMessage('If an account exists, a password reset link will be sent to your email.');
      }else if(current==='recovery'){
        const {error}=await db.auth.updateUser({password});if(error)throw error;
        const {error:logoutError}=await db.auth.signOut();if(logoutError)throw logoutError;
        setRecovery(false);switchMode('login');setMessage('Password updated. Sign in with your new password.');
      }else{const {error}=await db.auth.signInWithPassword({email:email.trim(),password});if(error)throw error;}
    }catch(e){setError(errText(e))}finally{setPending(false)}
  }
  return <div className="auth-layout"><div className="auth-hero"><Brand/><div className="auth-head"><span className="pill dark-pill">VOICE-FIRST FINANCE</span><h1>Make sense of<br/>your money.</h1><p>Speak your expenses. See where your money goes. Understand the terms behind card offers.</p><div className="auth-visual" aria-hidden="true"><div className="auth-mini"><span>MONTHLY VIEW</span><strong>₹12,450</strong><div className="mini-bars">{[34,59,42,88,65,98,72].map((n,i)=><i key={i} style={{height:n+'%'}}/>)}</div><div className="mini-legend"><span>Illustrative data</span><span>7 days</span></div></div><div className="auth-float"><span className="icon-circle">✓</span><div><b>Expense captured</b><small>Food · ₹250</small></div></div></div></div><small className="hero-foot">A research prototype built for everyday spending.</small></div>
  <div className="auth-right"><div className="auth-card"><div className="mobile-brand"><Brand/></div><span className="eyebrow">YOUR PRIVATE WORKSPACE</span><h2>{current==='signup'?'Create your account':current==='forgot'?'Reset your password':current==='recovery'?'Choose a new password':'Welcome back'}</h2><p className="sub">{current==='signup'?'Start tracking with your own private account.':current==='login'?'Sign in to access your saved expenses.':'Follow the steps to regain access.'}</p><form onSubmit={submit} className="auth-form">
  {current==='signup'&&<label>Full name<input autoComplete="name" maxLength={80} required value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your name"/></label>}
  {current!=='recovery'&&<label>Email address<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>}
  {current==='signup'&&<label>Preferred language<select value={language} onChange={e=>setLanguage(e.target.value)}>{langOptions.map(l=><option key={l}>{l}</option>)}</select></label>}
  {current!=='forgot'&&<label>Password<div className="password-field"><input type={show?'text':'password'} autoComplete={current==='login'?'current-password':'new-password'} required minLength={current==='login'?undefined:8} value={password} onChange={e=>setPassword(e.target.value)} placeholder={current==='login'?'Your password':'At least 8 characters'}/><button type="button" className="text-button" onClick={()=>setShow(!show)}>{show?'Hide':'Show'}</button></div></label>}
  {['signup','recovery'].includes(current)&&<label>Confirm password<input type={show?'text':'password'} autoComplete="new-password" required value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Repeat your password"/></label>}
  {current==='login'&&<button type="button" className="link-button forgot" onClick={()=>switchMode('forgot')}>Forgot password?</button>}
  {error&&<div className="alert error" role="alert">{error}</div>}{message&&<div className="alert success" role="status">{message}</div>}
  <button className="primary wide" type="submit" disabled={pending}>{pending?'Please wait…':current==='signup'?'Create account':current==='forgot'?'Send reset link':current==='recovery'?'Update password':'Sign in'} <span>→</span></button>
  </form>{current==='login'?<p className="switch">New to CreditWise? <button className="link-button" onClick={()=>switchMode('signup')}>Create account</button></p>:current!=='recovery'?<p className="switch"><button className="link-button" onClick={()=>switchMode('login')}>Back to sign in</button></p>:null}<div className="auth-privacy">No bank login, card numbers, CVV, or OTP required. Use sample data while testing.</div></div></div></div>
}
function Root(){
  const [session,setSession]=useState(null),[loading,setLoading]=useState(true),[recovery,setRecovery]=useState(false),[authError,setAuthError]=useState('');
  useEffect(()=>{if(!db){setLoading(false);return}let active=true;const {data:{subscription}}=db.auth.onAuthStateChange((event,s)=>{if(!active)return;if(event==='PASSWORD_RECOVERY')setRecovery(true);if(event==='SIGNED_OUT')setRecovery(false);setSession(s);setLoading(false)});db.auth.getSession().then(({data,error})=>{if(active){if(error)setAuthError(errText(error));setSession(data.session);setLoading(false)}}).catch(e=>{if(active){setAuthError(errText(e));setLoading(false)}});return()=>{active=false;subscription.unsubscribe()}},[]);
  if(!configured)return <div className="setup-page"><Brand/><h1>Connect your Supabase project</h1><p>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in frontend/.env, then restart Vite. See README.md.</p></div>;
  if(loading)return <div className="setup-page"><Brand/><p>Opening your workspace…</p></div>;
  if(authError&&!session)return <div className="setup-page"><Brand/><p className="alert error">{authError}</p><button onClick={()=>location.reload()}>Try again</button></div>;
  return recovery||!session?<Auth recovery={recovery} setRecovery={setRecovery}/>:<Dashboard key={session.user.id} session={session}/>;
}
function EntryFields({entry,onChange,remove}){
  return <div className="entry-grid"><label>Date<input type="date" max={indiaToday()} value={entry.date||''} onChange={e=>onChange({...entry,date:e.target.value})}/></label><label>Amount (₹)<input type="number" min=".01" step=".01" value={entry.amount??''} onChange={e=>onChange({...entry,amount:e.target.value})} placeholder="0.00"/></label><label>Category<select value={entry.category||'Other'} onChange={e=>onChange({...entry,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Description<input value={entry.description??''} maxLength={300} onChange={e=>onChange({...entry,description:e.target.value})} placeholder="e.g. Lunch"/></label><label>Payment method<input value={entry.method??''} maxLength={60} onChange={e=>onChange({...entry,method:e.target.value})} placeholder="UPI / Cash / Card"/></label>{remove&&<button className="delete-button" type="button" onClick={remove} aria-label="Remove entry">×</button>}</div>;
}
function Dashboard({session}){
  const user=session.user,name=user.user_metadata?.full_name||user.email?.split('@')[0]||'there';
  const [rows,setRows]=useState([]),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(''),[tab,setTab]=useState('expense'),[text,setText]=useState(''),[purpose,setPurpose]=useState(''),[draft,setDraft]=useState([]),[transcript,setTranscript]=useState(''),[result,setResult]=useState(null),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState(''),[recording,setRecording]=useState(false),[consent,setConsent]=useState(false),[manual,setManual]=useState(false),[entry,setEntry]=useState(initialEntry),[editing,setEditing]=useState(null),[period,setPeriod]=useState('month'),[custom,setCustom]=useState({start:indiaToday().slice(0,7)+'-01',end:indiaToday()}),[reportRange,setReportRange]=useState(null),[lang,setLang]=useState(user.user_metadata?.preferred_language||'English'),[logout,setLogout]=useState(false),[statementBusy,setStatementBusy]=useState(false);
  const recRef=useRef(null),streamRef=useRef(null),timerRef=useRef(null),alive=useRef(true),requestRef=useRef(null),saveLock=useRef(false);
  async function refresh(){setLoading(true);setLoadError('');try{const data=await getExpenses(user.id);if(alive.current)setRows(data)}catch(e){if(alive.current)setLoadError(errText(e))}finally{if(alive.current)setLoading(false)}}
  useEffect(()=>{alive.current=true;refresh();return()=>{alive.current=false;requestRef.current?.abort();clearTimeout(timerRef.current);if(recRef.current&&recRef.current.state!=='inactive'){recRef.current.onstop=null;recRef.current.stop()}streamRef.current?.getTracks().forEach(t=>t.stop());}},[user.id]);
  const range=period==='custom'?custom:rangeFor(period),overview=useMemo(()=>report(rows,range),[rows,range.start,range.end]);
  const month=useMemo(()=>report(rows,rangeFor('month')),[rows]);
  const validRange=range.start&&range.end&&range.start<=range.end;
  function changeTab(next){setTab(next);setText('');setDraft([]);setTranscript('');setResult(null);setError('');setStatus('');setConsent(false);setReportRange(null);}
  async function analyse(audio,mime){
    if(!consent){setError('Confirm you agree to send this input to Gemini.');return}
    setBusy(true);setError('');setStatus('');setDraft([]);setTranscript('');setResult(null);
    const controller=new AbortController();requestRef.current=controller;const timeout=setTimeout(()=>controller.abort(),90000);
    try{
      const {data,error}=await db.auth.getSession();if(error||!data.session)throw Error('Please sign in again.');
      const response=await fetch(api()+'/api/assist',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},signal:controller.signal,body:JSON.stringify({mode:tab,text,audio,mime,profile:tab==='card'?JSON.stringify({intended_use:purpose,monthly_categories:month.groups.map(({name,amount})=>({name,amount})),language:lang}):'Preferred explanation language: '+lang})});
      const j=await response.json();if(!response.ok)throw Error(j.error||'Request failed');
      if(tab==='expense'){
        setTranscript(typeof j.transcript==='string'?j.transcript:'');
        setDraft((j.entries||[]).slice(0,100).map(e=>({date:e.date||'',amount:e.amount??'',category:categories.includes(e.category)?e.category:'Other',description:String(e.description??'').slice(0,300),method:String(e.method??'Other').slice(0,60)})));
        setStatus(j.note||(!j.entries?.length?'No clear expenses found. Try again or use manual entry.':'Review the extracted expenses before saving.'));
      }else setResult(j);
    }catch(e){if(alive.current)setError(e.name==='AbortError'?'Request timed out. Try again.':errText(e))}finally{clearTimeout(timeout);if(alive.current)setBusy(false)}
  }
  async function toggleMic(){
    if(recording){recRef.current?.stop();return}
    if(!consent){setError('First agree to send your voice input to Gemini.');return}
    try{
      if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('Microphone unavailable on this device.');
      setError('');const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!alive.current){stream.getTracks().forEach(t=>t.stop());return}
      streamRef.current=stream;
      const mime=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t));
      const recorder=mime?new MediaRecorder(stream,{mimeType:mime}):new MediaRecorder(stream);
      const chunks=[];recRef.current=recorder;
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      recorder.onerror=()=>{stream.getTracks().forEach(t=>t.stop());clearTimeout(timerRef.current);setRecording(false);setError('Recording failed. Try text input.')};
      recorder.onstop=async()=>{clearTimeout(timerRef.current);stream.getTracks().forEach(t=>t.stop());recRef.current=null;if(!alive.current)return;setRecording(false);const blob=new Blob(chunks,{type:recorder.mimeType||mime||'audio/webm'});if(!blob.size||blob.size>7000000){setError('Empty or oversized recording. Try a shorter clip.');return}const reader=new FileReader();reader.onload=()=>{if(alive.current)analyse(String(reader.result).split(',')[1],blob.type)};reader.onerror=()=>setError('Audio could not be read.');reader.readAsDataURL(blob)};
      recorder.start();setRecording(true);reqTimer(recorder);
    }catch(e){streamRef.current?.getTracks().forEach(t=>t.stop());setError('Microphone access failed. Allow access or use text entry.')}
  }
  function reqTimer(recorder){timerRef.current=setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},60000)}
  async function saveEntries(entries){
    if(saveLock.current)return;
    setError('');setStatus('');
    if(!entries.length||!entries.every(validEntry)){setError('Check dates, positive amounts (up to two decimal places), and categories.');return}
    saveLock.current=true;setSaving(true);
    try{
      if(editing){const {error}=await db.from('expenses').update(cleanEntry(entries[0])).eq('id',editing).eq('user_id',user.id);if(error)throw error;setEditing(null)}
      else{const {error}=await db.from('expenses').insert(entries.map(e=>({...cleanEntry(e),user_id:user.id})));if(error)throw error;}
      setDraft([]);setTranscript('');setText('');setEntry(initialEntry());setManual(false);setStatus('Saved to your account.');await refresh();
    }catch(e){setError(errText(e))}finally{saveLock.current=false;setSaving(false)}
  }
  async function deleteExpense(id){if(!window.confirm('Delete this expense permanently?'))return;setError('');try{const {error}=await db.from('expenses').delete().eq('id',id).eq('user_id',user.id);if(error)throw error;await refresh()}catch(e){setError(errText(e))}}
  function editExpense(r){setEditing(r.id);setEntry({...r});setManual(true);setDraft([]);setError('');window.scrollTo({top:0,behavior:'smooth'})}
  async function signOut(){setLogout(true);const {error}=await db.auth.signOut();if(error){setError(errText(error));setLogout(false)}}
  function printReport(){setReportRange({...range});setTimeout(()=>window.print(),100)}
  const displayed=reportRange?report(rows,reportRange):overview;
  let acc=0;const arcs=overview.groups.filter(x=>x.amount>0).map(g=>{const from=acc;acc+=g.amount/overview.total*100;return g.color+' '+from+'% '+acc+'%'});
  return <div className="shell"><aside><Brand/><div className="workspace-label">WORKSPACE</div><nav><button className={'nav '+(tab==='expense'?'active':'')} disabled={busy||recording||saving||statementBusy} onClick={()=>changeTab('expense')}><span className="nav-icon">▥</span> Expense studio</button><button className={'nav '+(tab==='card'?'active':'')} disabled={busy||recording||saving||statementBusy} onClick={()=>changeTab('card')}><span className="nav-icon">◇</span> Card intelligence</button><button className={'nav '+(tab==='statement'?'active':'')} disabled={busy||recording||saving||statementBusy} onClick={()=>changeTab('statement')}><span className="nav-icon">▤</span> Statement analyzer</button></nav><div className="side-bottom"><div className="privacy"><div className="status-dot"/><div><b>Cloud account</b><small>Private expense records</small></div></div><div className="profile"><span className="avatar">{name.slice(0,1).toUpperCase()}</span><div className="profile-info"><b>{name}</b><small>{user.email}</small></div></div><button className="logout" disabled={logout||busy||recording||saving||statementBusy} onClick={signOut}>Sign out ↗</button></div></aside>
  <main><header><div className="breadcrumb">Workspace <span>/</span> {tab==='expense'?'Expense studio':tab==='statement'?'Statement analyzer':'Card intelligence'}</div><select aria-label="AI explanation language" value={lang} onChange={e=>setLang(e.target.value)}>{langOptions.map(l=><option key={l}>{l}</option>)}</select></header>
  <div className="intro"><div><div className="eyebrow">{tab==='expense'?'YOUR SPENDING, IN FOCUS':tab==='statement'?'STATEMENT IMPORT':'CREDIT CARD OFFER REVIEW'}</div><h1>{tab==='expense'?'Hello, '+String(name).split(' ')[0]+'.':tab==='statement'?'Understand every transaction.':'Look beyond the offer.'}</h1><p className="sub">{tab==='expense'?'Log an expense in seconds. Get clarity whenever you need it.':tab==='statement'?'Upload, review and categorize your monthly card statement.':'Understand the real conditions and how a card fits your spending.'}</p></div><span className="today">{new Date().toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'})}</span></div>
  {tab==='statement'?<>{loading?<p>Loading existing expenses…</p>:loadError?<div className="alert error">{loadError} <button onClick={refresh}>Retry</button></div>:<StatementAnalyzer user={user} existing={rows} onSaved={async()=>{try{setRows(await getExpenses(user.id))}catch(e){setLoadError(errText(e))}}} onBusy={setStatementBusy}/>}</>:<>
  <div className="capture panel"><div className="panel-top"><div><h2>{tab==='expense'?'Add expenses':'Review a card'}</h2><p className="sub">{tab==='expense'?'Speak or type naturally in English, Telugu or Hindi.':'Enter the card name, advertised offer and official terms.'}</p></div><span className="ai-pill">✦ Gemini AI</span></div>
  {tab==='card'&&<label className="field">What would you use the card for?<input value={purpose} onChange={e=>setPurpose(e.target.value)} maxLength={1000} placeholder="UPI, petrol, dining, flights, movies…"/></label>}
  <label className="field">{tab==='expense'?'Describe your spending':'Card name and offer details'}<textarea value={text} maxLength={18000} disabled={busy||recording} onChange={e=>setText(e.target.value)} placeholder={tab==='expense'?'Today I spent ₹250 on lunch and ₹500 on petrol through UPI…':'Card name, offer, issuer website link and official terms…'}/></label>
  <label className="consent"><input type="checkbox" checked={consent} disabled={busy||recording} onChange={e=>setConsent(e.target.checked)}/><span>I agree to send this input{tab==='card'?' and monthly category totals':''} to Google Gemini. Avoid card numbers, account details, OTPs and other private information.</span></label>
  <div className="actions"><button className="primary" disabled={busy||recording||!text.trim()||!consent} onClick={()=>analyse()}>{busy?'Analysing…':'✦ Analyse with AI'}</button><button className={recording?'record danger':'record'} disabled={busy||!consent} onClick={toggleMic}><span className="mic-dot"/>{recording?'Stop recording':'Record voice'}</button>{tab==='expense'&&<button className="link-button" disabled={busy||recording} onClick={()=>{setManual(!manual);setEditing(null);setEntry(initialEntry())}}>{manual?'Hide manual entry':'+ Manual entry'}</button>}</div>
  {recording&&<p className="recording-status" role="status">Recording… tap Stop or wait up to 60 seconds.</p>}{error&&<div className="alert error" role="alert">{error}</div>}{status&&<div className="alert success" role="status">{status}</div>}
  {tab==='expense'&&transcript&&<details className="transcript"><summary>Voice transcript</summary><p>{transcript}</p></details>}
  </div>
  {tab==='expense'?<>
  {draft.length>0&&<section className="panel review"><h2>Review extracted expenses</h2><p className="sub">Correct any dates, amounts or categories before saving.</p>{draft.map((e,i)=><EntryFields key={i} entry={e} onChange={v=>setDraft(draft.map((x,j)=>i===j?v:x))} remove={()=>setDraft(draft.filter((_,j)=>i!==j))}/>)}<button className="primary" disabled={saving||busy||recording} onClick={()=>saveEntries(draft)}>{saving?'Saving…':'Confirm and save '+draft.length+' expense(s)'}</button></section>}
  {manual&&<section className="panel review"><h2>{editing?'Edit expense':'Manual expense entry'}</h2><EntryFields entry={entry} onChange={setEntry}/><div className="actions"><button className="primary" disabled={saving||busy||recording} onClick={()=>saveEntries([entry])}>{saving?'Saving…':editing?'Save changes':'Save expense'}</button><button onClick={()=>{setManual(false);setEditing(null)}}>Cancel</button></div></section>}
  <section className="reports"><div className="section-head"><div><h2>Spending overview</h2><p className="sub">All confirmed expenses in your account.</p></div><div className="actions"><select aria-label="Report period" value={period} onChange={e=>{setPeriod(e.target.value);setReportRange(null)}}><option value="month">This month</option><option value="week">This week</option><option value="all">All time</option><option value="custom">Custom dates</option></select><button className="primary" disabled={!validRange||loading||!!loadError} onClick={printReport}>Generate report ↓</button></div></div>
  {period==='custom'&&<div className="actions dates"><label>From <input type="date" value={custom.start} max={indiaToday()} onChange={e=>setCustom({...custom,start:e.target.value})}/></label><label>To <input type="date" value={custom.end} max={indiaToday()} onChange={e=>setCustom({...custom,end:e.target.value})}/></label></div>}
  {loadError?<div className="alert error" role="alert">{loadError} <button onClick={refresh}>Retry</button></div>:loading?<p className="sub" role="status">Loading saved expenses…</p>:!validRange?<p className="alert error">Select a valid date range.</p>:<>
  <div className="metrics"><div className="metric main-metric"><small>Total spent</small><strong>{money(overview.total)}</strong><span>{range.start} — {range.end}</span></div><div className="metric"><small>Transactions</small><strong>{overview.filtered.length}</strong><span>Confirmed entries</span></div><div className="metric"><small>Top category</small><strong className="small-metric">{overview.total?overview.top.name:'—'}</strong><span>{overview.total?money(overview.top.amount):'No spending yet'}</span></div></div>
  <div className="panel breakdown"><div><h2>Where it went</h2><p className="sub">Breakdown by category</p><div className="donut" role="img" aria-label="Category spending chart" style={{background:arcs.length?'conic-gradient('+arcs.join(',')+')':'#e9eee9'}}><div><strong>{money(overview.total)}</strong><small>Total</small></div></div></div><div className="legend">{overview.groups.map(g=><div className="barrow" key={g.name}><span className="legend-name"><i style={{background:g.color}}/>{g.name}</span><div className="track"><div style={{width:(overview.total?g.amount/overview.total*100:0)+'%',background:g.color}}/></div><strong>{money(g.amount)}</strong></div>)}</div></div>
  <div className="panel transactions"><div className="panel-top"><h2>Transactions</h2><span className="muted">{overview.filtered.length} records</span></div>{!overview.filtered.length?<div className="empty"><div>＋</div><h3>No expenses in this period</h3><p>Record a voice note, type your expenses or add them manually.</p></div>:<div className="table-wrap"><table><thead><tr><th>Description</th><th>Date</th><th>Category</th><th>Amount</th><th>Actions</th></tr></thead><tbody>{overview.filtered.map(r=><tr key={r.id}><td><b>{r.description||r.category}</b><small>{r.method}</small></td><td>{r.date}</td><td><span className="category">{r.category}</span></td><td className="amount">{money(r.amount)}</td><td><button className="small-btn" onClick={()=>editExpense(r)} disabled={saving||busy||recording}>Edit</button> <button className="small-btn danger" onClick={()=>deleteExpense(r.id)} disabled={saving||busy||recording}>Delete</button></td></tr>)}</tbody></table></div>}</div></>}
  </section>
  <section className="print-report"><h1>CreditWise AI — Expense report</h1><p>{reportRange?.start||range.start} to {reportRange?.end||range.end} · {name}</p><h2>Total: {money(displayed.total)}</h2><p>{displayed.filtered.length} transactions</p><table><thead><tr><th>Category</th><th>Amount</th></tr></thead><tbody>{displayed.groups.map(g=><tr key={g.name}><td>{g.name}</td><td>{money(g.amount)}</td></tr>)}</tbody></table><h2>Transactions</h2><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Method</th><th>Amount</th></tr></thead><tbody>{displayed.filtered.map(r=><tr key={r.id}><td>{r.date}</td><td>{r.description}</td><td>{r.category}</td><td>{r.method}</td><td>{money(r.amount)}</td></tr>)}</tbody></table><p>Based on user-confirmed manual, voice and statement imports; verify against original records.</p></section>
  </>:<><div className="panel"><h2>What to look for</h2><div className="criteria">{['Annual & renewal fees','Lifetime-free terms','Reward caps & exclusions','UPI eligibility','Travel benefits','Movie offer spend rules'].map(x=><span key={x}>{x}</span>)}</div><p className="sub">This prototype interprets supplied terms; it does not automatically search current bank offers. Verify details with the official issuer before applying.</p></div>{result&&<section className="panel card-result"><div className="panel-top"><span className="eyebrow">AI REVIEW · NOT INDEPENDENTLY VERIFIED</span><button onClick={()=>window.print()}>Save PDF ↓</button></div><h2>{String(result.summary)}</h2>{[['Benefits','benefits'],['Conditions & fees','conditions'],['Questions to verify','questions'],['User-supplied sources','sources']].map(([label,k])=><div key={k} className="review-section"><h3>{label}</h3>{Array.isArray(result[k])&&result[k].length?<ul>{result[k].map((s,i)=><li key={i}>{String(s)}</li>)}</ul>:<p className="sub">Not established from the supplied information.</p>}</div>)}<div className="fit"><h3>Fit for your spending</h3><p>{String(result.fit||'Not enough verified information.')}</p></div><small>Educational interpretation. Do not spend extra simply to unlock rewards.</small></section>}</>}
  </>}
  <footer>CreditWise AI · Research prototype · No bank connection · Educational information</footer></main></div>
}
createRoot(document.getElementById('root')).render(<Root/>);
