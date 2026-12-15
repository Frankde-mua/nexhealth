import {runRenewalNotifications} from './renewal-notifications.mjs';
// Explicit operator-approved contacts only. Never infer a mobile number from patient or practice records.
export function deliveryConfig(env=process.env){
 if(env.RENEWAL_EXTERNAL_ENABLED!=='true')return null;
 const contacts=JSON.parse(env.RENEWAL_CONTACTS_JSON||'{}');
 const since=Date.parse(env.RENEWAL_EXTERNAL_SINCE||'');
 if(!Number.isFinite(since)||!contacts||typeof contacts!=='object'||Array.isArray(contacts))throw Error('Invalid renewal delivery configuration');
 return {contacts,since,env};
}
export function reserveDelivery(s,c,now=new Date()){
 if(!c)return null;
 const current={users:s.users,licenceFinance:s.licenceFinance,renewalNotifications:[]};
 runRenewalNotifications(current,now.toISOString().slice(0,10));
 const keys=new Set(current.renewalNotifications.map(r=>r.key));
 for(const r of s.renewalNotifications||[]){
  if(!keys.has(r.key)||!(Date.parse(r.createdAt)>=c.since))continue;
  const contact=Object.hasOwn(c.contacts,r.providerId)?c.contacts[r.providerId]:null;
  if(!contact)continue;
  for(const channel of ['email','sms']){
   const to=contact[channel];const e=c.env;
   if(channel==='email'&&(!e.SENDGRID_API_KEY||!e.RENEWAL_EMAIL_FROM||typeof to!=='string'||!/^\S+@\S+\.\S+$/.test(to)))continue;
   if(channel==='sms'&&(!e.TWILIO_ACCOUNT_SID||!e.TWILIO_AUTH_TOKEN||!e.TWILIO_FROM||typeof to!=='string'||!/^\+[1-9]\d{7,14}$/.test(to)))continue;
   r.delivery??={};if(r.delivery[channel])continue;
   r.delivery[channel]={status:'attempting',at:now.toISOString()};
   return {id:r.id,channel,to};
  }
 }
 return null;
}
export async function sendDelivery(job,c,request=fetch){
 const e=c.env;const text='NexHealth: A licence or payment reminder is available. Sign in to your usual NexHealth portal to review it.';
 let url,options;
 if(job.channel==='email'){
 url='https://api.sendgrid.com/v3/mail/send';options={headers:{Authorization:`Bearer ${e.SENDGRID_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify({personalizations:[{to:[{email:job.to}]}],from:{email:e.RENEWAL_EMAIL_FROM},subject:'NexHealth account reminder',content:[{type:'text/plain',value:text}]})};
 }else{
 if(!/^AC[0-9a-f]{32}$/i.test(e.TWILIO_ACCOUNT_SID))return 'failed';
 url=`https://api.twilio.com/2010-04-01/Accounts/${e.TWILIO_ACCOUNT_SID}/Messages.json`;options={headers:{Authorization:'Basic '+Buffer.from(`${e.TWILIO_ACCOUNT_SID}:${e.TWILIO_AUTH_TOKEN}`).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({To:job.to,From:e.TWILIO_FROM,Body:text})};
 }
 try{const res=await request(url,{...options,method:'POST',redirect:'error',signal:AbortSignal.timeout(10000)});return res.ok?'accepted':res.status>=500?'uncertain':'failed';}catch{return 'uncertain';}
}
export async function dispatchRenewal(tx,c){
 if(!c)return;
 for(let i=0;i<10;i++){
 const job=await tx(s=>reserveDelivery(s,c));if(!job)return;
 const status=await sendDelivery(job,c);
 await tx(s=>{const d=s.renewalNotifications?.find(r=>r.id===job.id)?.delivery?.[job.channel];if(d?.status==='attempting'){d.status=status;d.finishedAt=new Date().toISOString();}});
 }
}
