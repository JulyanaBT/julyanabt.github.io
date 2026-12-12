// Keep the published podium aligned with any later correction by the organizers.
import {ranking} from '/vendredis-bt-suzini-etape-5-2026/assets/americano.js?v=20261212-e5-35';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function updatePodium(){
 try{
  const response=await fetch('https://qbtjtdfpwkkgezpncdnf.supabase.co/rest/v1/rpc/americano_e5_api',{method:'POST',headers:{apikey:'sb_publishable_J4rTuIsFAn1xujndzmAobQ_c9PpqMon','Content-Type':'application/json'},body:JSON.stringify({p_action:'read',p_data:{},p_token:'',p_revision:null}),cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!response.ok)return;const data=await response.json();if(!data.state?.settings.finished)return;
  const rows=ranking(data.state).filter(r=>r.matches),podium=rows.filter(r=>r.rank<=3);if(!podium.length)return;
  for(const el of document.querySelectorAll('.e5-podium-mini'))el.innerHTML=podium.map(r=>`<span class="mini-place"><b>${['🥇','🥈','🥉'][r.rank-1]}</b><strong>${esc(r.nickname)}</strong><small>${r.points} pts match</small></span>`).join('');
  for(const el of document.querySelectorAll('.closed-intro>small'))el.textContent=`${rows.length} joueurs sur le sable · ${data.state.matches.filter(m=>m.status==='completed').length} matchs · Merci à tous !`;
 }catch{/* The final podium already in the HTML remains visible if the network is unavailable. */}
}
updatePodium();
