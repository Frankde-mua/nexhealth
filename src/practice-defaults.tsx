import React,{useEffect,useState} from 'react';
type Profile={practiceName:string;practiceNumber:string;registrationNumber:string;telephone:string;email:string;website:string;physicalAddress:string;suburb:string;city:string;province:string;postalCode:string;postalAddress:string;updatedAt:string};
const groups:[string,[keyof Profile,string,string?][]][]=[
 ['Practice details',[['practiceName','Practice name'],['practiceNumber','Practice number'],['registrationNumber','HPCSA / registration number']]],
 ['Contact details',[['telephone','Telephone','tel'],['email','Email','email'],['website','Website']]],
 ['Physical address',[['physicalAddress','Street address'],['suburb','Suburb'],['city','City / town'],['province','Province'],['postalCode','Postal code']]],
 ['Postal address',[['postalAddress','Postal address (if different)']]]];
const path='/api/practice-profile';
async function api(data?:Profile){const r=await fetch(path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'});const j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j as Profile}
export function PracticeDefaults({onSaved}:{onSaved?:()=>void}){const [p,P]=useState<Profile|null>(null),[busy,B]=useState(false),[msg,M]=useState(''),[error,E]=useState('');
 useEffect(()=>{api().then(P).catch(e=>E(String(e)))},[]);
 const save=async(e:React.FormEvent)=>{e.preventDefault();if(!p)return;B(true);E('');M('');try{P(await api(p));M('Practice defaults saved');onSaved?.()}catch(e){E(String(e))}finally{B(false)}};
 return <section className="panel"><h2>Practice defaults</h2><p>These details print on new invoices and receipts. Invoices already issued keep the details that applied when they were issued.</p>{error&&<p role="alert">{error}</p>}{!p&&!error&&<p>Loading…</p>}{p&&<form onSubmit={save} aria-busy={busy}><fieldset className="patient-registration-fields" disabled={busy}>{groups.map(([title,items])=><div key={title}><h3>{title}</h3><div className="form">{items.map(([k,label,type])=><label key={k}>{label}<input name={k} type={type||'text'} value={p[k]} required={k==='practiceName'} maxLength={['physicalAddress','postalAddress'].includes(k)?300:160} onChange={e=>P({...p,[k]:e.target.value})}/></label>)}</div></div>)}<button>{busy?'Saving…':'Save practice defaults'}</button></fieldset></form>}{msg&&<p role="status">{msg}</p>}{p?.updatedAt&&<small>Last updated {p.updatedAt.slice(0,16).replace('T',' ')}</small>}</section>}
