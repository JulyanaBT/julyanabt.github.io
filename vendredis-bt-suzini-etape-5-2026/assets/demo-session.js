export const DEMO_KEY='americano-e5-manager-demo-v1';
export const PAUSED_DEMO_KEY='americano-e5-manager-demo-paused-v1';
export function readPausedDemo(storage){try{return JSON.parse(storage.getItem(PAUSED_DEMO_KEY))||null;}catch{return null;}}
export function pauseDemo(storage,state){storage.setItem(PAUSED_DEMO_KEY,JSON.stringify(state));storage.removeItem(DEMO_KEY);}
export function readDemo(storage){try{return JSON.parse(storage.getItem(DEMO_KEY))||null;}catch{return null;}}
export function writeDemo(storage,state){storage.setItem(DEMO_KEY,JSON.stringify(state));storage.removeItem(PAUSED_DEMO_KEY);}
export function clearDemo(storage){storage.removeItem(DEMO_KEY);storage.removeItem(PAUSED_DEMO_KEY);}
// Every server mutation is blocked while this manager previews the local sandbox.
export function guardDemoApi(remote,isDemo){return {...remote,
 call:(action,...args)=>{if(isDemo()&&action!=='read')return Promise.reject(Error('Mode démo : aucune écriture sur le tournoi réel.'));return remote.call(action,...args);},
 mail:(...args)=>isDemo()?Promise.reject(Error('Les commandes réelles ne sont pas accessibles en démo.')):remote.mail(...args)
};}
