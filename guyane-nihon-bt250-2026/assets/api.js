const BASE='https://qbtjtdfpwkkgezpncdnf.supabase.co';
const KEY='sb_publishable_J4rTuIsFAn1xujndzmAobQ_c9PpqMon';
const DEVICE_KEY='nihon-2026-club-device';let deviceToken='';try{deviceToken=localStorage.getItem(DEVICE_KEY)||'';}catch{}
function remember(value){deviceToken=value;try{if(value)localStorage.setItem(DEVICE_KEY,value);else localStorage.removeItem(DEVICE_KEY);}catch{}}
async function request(name,body){const response=await fetch(BASE+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});const result=await response.json();if(!response.ok||result?.error)throw Error(result?.error||result?.message||'Connexion impossible.');return result;}
export const signedIn=()=>!!deviceToken;
export async function login(password){const r=await request('nihon_2026_club_login',{p_password:password});remember(r.token);return {state:r.state,revision:r.revision};}
export async function logout(){const old=deviceToken;remember('');if(old)await request('nihon_2026_club_logout',{p_token:old});}
export async function read(manage=false){try{return manage?await request('nihon_2026_club_read',{p_token:deviceToken}):await request('nihon_2026_read',{p_manage:false});}catch(e){if(manage&&/Connexion club requise/.test(e.message))remember('');throw e;}}
export async function save(revision,state){return request('nihon_2026_club_save',{p_token:deviceToken,p_revision:revision,p_state:state});}
