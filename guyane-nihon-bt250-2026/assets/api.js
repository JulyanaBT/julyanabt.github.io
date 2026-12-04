const BASE='https://qbtjtdfpwkkgezpncdnf.supabase.co';
const KEY='sb_publishable_J4rTuIsFAn1xujndzmAobQ_c9PpqMon';
const SESSION_KEY='nihon-2026-organizer-session';let session;try{session=JSON.parse(sessionStorage.getItem(SESSION_KEY)||'null');}catch{session=null;}
function persist(value){session=value;if(value)sessionStorage.setItem(SESSION_KEY,JSON.stringify(value));else sessionStorage.removeItem(SESSION_KEY);}
async function request(path,body,token){const response=await fetch(BASE+path,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});const result=await response.json();if(!response.ok)throw Error(result.message||result.error_description||result.msg||'Connexion impossible.');return result;}
async function token(){if(!session)throw Error('Connectez-vous à l’espace organisateur.');if(session.expires_at<Date.now()/1000+60){const next=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token});persist({...next,expires_at:Date.now()/1000+next.expires_in});}return session.access_token;}
export const signedIn=()=>!!session;
export async function login(email,password){const r=await request('/auth/v1/token?grant_type=password',{email,password});persist({...r,expires_at:Date.now()/1000+r.expires_in});try{return await read(true);}catch(e){persist(null);throw e;}}
export async function logout(){try{if(session)await request('/auth/v1/logout',{},await token());}finally{persist(null);}}
export async function read(manage=false){return request('/rest/v1/rpc/nihon_2026_read',{p_manage:manage},manage?await token():null);}
export async function save(revision,state){return request('/rest/v1/rpc/nihon_2026_save',{p_revision:revision,p_state:state},await token());}
