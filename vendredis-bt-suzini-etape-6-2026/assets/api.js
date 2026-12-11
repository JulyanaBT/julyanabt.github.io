const BASE='https://qbtjtdfpwkkgezpncdnf.supabase.co';
const KEY='sb_publishable_J4rTuIsFAn1xujndzmAobQ_c9PpqMon';
const TOKEN_KEY='suzini-e6-device';let token='',authClient=null;try{token=localStorage.getItem(TOKEN_KEY)||'';}catch{}
export async function auth(){if(!authClient){const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm');authClient=createClient(BASE,KEY);}return authClient;}
export async function call(action,data={},revision=null,rpc='americano_e6_api'){const headers={apikey:KEY,'Content-Type':'application/json'};if(authClient){const {data:{session}}=await authClient.auth.getSession();if(session)headers.Authorization='Bearer '+session.access_token;}
 let response;try{response=await fetch(BASE+'/rest/v1/rpc/'+rpc,{method:'POST',headers,body:JSON.stringify({p_action:action,p_data:data,p_token:token,...(rpc==='americano_e6_api'?{p_revision:revision}:{})}),signal:AbortSignal.timeout(15000),cache:'no-store'});}catch{throw Error('Connexion indisponible. Aucune modification n’a été confirmée. Réessayez lorsque le réseau revient.');}
 const r=await response.json();if(!response.ok||r?.error)throw Error(r?.error||r?.message||'Enregistrement impossible.');return r;}
export async function login(password){const r=await call('login',{password});token=r.token;try{localStorage.setItem(TOKEN_KEY,token);}catch{}return call('read',{manage:true});}
export async function personalLogin(email,password){const c=await auth();const {error}=await c.auth.signInWithPassword({email,password});if(error)throw Error('Connexion impossible. Vérifiez votre e-mail et votre mot de passe.');return call('read',{manage:true});}
export async function logout(){try{await call('logout');}finally{token='';try{localStorage.removeItem(TOKEN_KEY);}catch{}if(authClient)await authClient.auth.signOut({scope:'local'});}}
export const remembered=()=>!!token;
export const hasPersonal=()=>!!authClient;
export async function initPersonal(){let remembered=false;try{remembered=!!localStorage.getItem('sb-qbtjtdfpwkkgezpncdnf-auth-token');}catch{}if(remembered)await auth();}
export async function signup(email,password){const c=await auth();const {data,error}=await c.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw Error(error.message);return !!data.session;}

export const mail=(action='status',data={})=>call(action,data,null,'americano_e6_mail_manage');

let realtimeClient=null;
export async function subscribe(onChange,onStatus){const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm');realtimeClient=createClient(BASE,KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});const channel=realtimeClient.channel('americano-e6-live').on('postgres_changes',{event:'UPDATE',schema:'public',table:'americano_e6_changes'},onChange).subscribe(onStatus);return ()=>realtimeClient.removeChannel(channel);}
