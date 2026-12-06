const BUILD='20261206-culture-indoor-1';
const PREFIX='nihon-2026-install-';
const offered=document.getElementById('install-offer');
const guide=document.getElementById('install-guide');
const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const read=key=>{try{return localStorage.getItem(PREFIX+key)==='1';}catch{return false;}};
const write=key=>{try{localStorage.setItem(PREFIX+key,'1');}catch{}};
let rejected=false,installedHere=false,deferred=null;
function hide(){offered.hidden=true;}
function sync(){if(standalone()){write('installed');installedHere=true;}offered.hidden=standalone()||installedHere||rejected||read('installed')||read('declined');document.body.classList.toggle('has-install-offer',!offered.hidden);}
function refuse(){rejected=true;write('declined');sync();if(guide.open)guide.close();}
function installed(){installedHere=true;write('installed');sync();if(guide.open)guide.close();}
function openGuide(){
 const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 document.getElementById('install-steps').innerHTML=apple?
 '<li>Ouvrez ce site dans <strong>Safari</strong>.</li><li>Touchez <strong>Partager</strong>, puis <strong>Sur l’écran d’accueil</strong>.</li><li>Confirmez avec <strong>Ajouter</strong>, puis ouvrez le raccourci créé.</li>':
 '<li>Ouvrez le menu de votre navigateur.</li><li>Choisissez <strong>Installer l’application</strong> ou <strong>Ajouter à l’écran d’accueil</strong>.</li><li>Confirmez, puis ouvrez le raccourci Guyane Nihon.</li>';
 if(!guide.open)guide.showModal();
}
offered.querySelector('[data-install-add]').addEventListener('click',async()=>{
 if(!deferred){openGuide();return;}
 const prompt=deferred;deferred=null;
 try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==='accepted')installed();else refuse();}catch{openGuide();}
});
offered.querySelector('[data-install-decline]').addEventListener('click',refuse);
guide.querySelector('[data-install-done]').addEventListener('click',installed);
guide.querySelector('[data-install-decline]').addEventListener('click',refuse);
guide.querySelector('[data-install-close]').addEventListener('click',()=>guide.close());
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferred=event;sync();});
window.addEventListener('appinstalled',installed);
window.matchMedia('(display-mode: standalone)').addEventListener('change',sync);
window.addEventListener('storage',sync);
window.addEventListener('pageshow',sync);
sync();
// Always check the deployed version over the network, including browser back/forward restores.
let checking=false;
async function checkVersion(){
 if(checking||document.hidden||!navigator.onLine)return;
 checking=true;
 try{
  const response=await fetch(new URL('../version.json',import.meta.url),{cache:'no-store',signal:AbortSignal.timeout(7000)});
  if(!response.ok)return;
  const {version}=await response.json();
  if(!/^[a-zA-Z0-9._-]{1,80}$/.test(version)||version===BUILD)return;
  const key='nihon-version-reload-'+version;
  try{const attempt=Number(sessionStorage.getItem(key)||0);if(Date.now()-attempt<120000)return;sessionStorage.setItem(key,String(Date.now()));}catch{}
  const url=new URL(location.href);url.searchParams.set('v',version);url.searchParams.set('_update',String(Date.now()));location.replace(url.href);
 }catch{}finally{checking=false;}
}
window.addEventListener('pageshow',checkVersion);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){sync();checkVersion();}});
window.addEventListener('online',checkVersion);
setInterval(checkVersion,60000);
checkVersion();

