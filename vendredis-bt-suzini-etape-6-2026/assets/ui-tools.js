export const normalizeIdentity=s=>String(s||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').toLocaleLowerCase('fr');
export const cleanName=s=>String(s||'').trim().replace(/\s+/g,' ');
export function registrationAttempt(storage,payload,uuid){const fingerprint=JSON.stringify([normalizeIdentity(payload.firstName),normalizeIdentity(payload.lastName),normalizeIdentity(payload.nickname)]);let r;try{r=JSON.parse(storage.getItem('americano-e6-register-request-v2'));}catch{}if(!r||r.fingerprint!==fingerprint){r={id:uuid(),fingerprint};try{storage.setItem('americano-e6-register-request-v2',JSON.stringify(r));}catch{}}return r.id;}
export function csvCell(value){let text=String(value??'');if(typeof value!=='number'&&/^[\s\u0000-\u0020]*[=+\-@]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';}
export const csvRows=rows=>'\ufeff'+rows.map(row=>row.map(csvCell).join(';')).join('\r\n');
export const localTime=value=>value?new Date(value).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Cayenne'}):'';
export const elapsed=value=>{const secs=Math.max(0,Math.floor((Date.now()-new Date(value).getTime())/1000));return String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0');};
