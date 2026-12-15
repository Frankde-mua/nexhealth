export async function deliverConsent(a,result,env=process.env,request=fetch){
 if(!a.channel)return undefined;
 if(env.CONSENT_DELIVERY_ENABLED!=='true')return 'disabled';
 const to=a.recipient;const text='Please review your private consent request: '+result.link+' . Contact the practice for your separate verification code.';
 let url,options;
 if(a.channel==='email'&&typeof to==='string'&&/^\S+@\S+\.\S+$/.test(to)&&env.SENDGRID_API_KEY&&env.CONSENT_EMAIL_FROM){url='https://api.sendgrid.com/v3/mail/send';options={headers:{Authorization:'Bearer '+env.SENDGRID_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({personalizations:[{to:[{email:to}]}],from:{email:env.CONSENT_EMAIL_FROM},subject:'Private consent request',content:[{type:'text/plain',value:text}]})};}
 else if(a.channel==='sms'&&typeof to==='string'&&/^\+[1-9]\d{7,14}$/.test(to)&&/^AC[0-9a-f]{32}$/i.test(env.TWILIO_ACCOUNT_SID||'')&&env.TWILIO_AUTH_TOKEN&&env.TWILIO_FROM){url=`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;options={headers:{Authorization:'Basic '+Buffer.from(env.TWILIO_ACCOUNT_SID+':'+env.TWILIO_AUTH_TOKEN).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({To:to,From:env.TWILIO_FROM,Body:text})};}else return 'invalid configuration or recipient';
 try{const r=await request(url,{...options,method:'POST',redirect:'error',signal:AbortSignal.timeout(10000)});return r.ok?'accepted':r.status>=500?'uncertain':'failed'}catch{return 'uncertain'}
}
