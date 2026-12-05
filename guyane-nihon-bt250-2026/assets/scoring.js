// Point-by-point score, with the same set validation/correction flow as Suzini.
export const freshScore=()=>({sets:[],games:[0,0],points:[0,0],pending:null,undo:[]});
export const setTitle=i=>i===2?'Super tie-break':'Set '+(i+1);
export function validSet(pair,index,format=3){if(!Array.isArray(pair)||pair.length!==2||pair.some(x=>!Number.isInteger(x)||x<0))return false;const hi=Math.max(...pair),lo=Math.min(...pair),k=format===4?6:4;return index===2?(hi===10&&lo<=8||hi>10&&hi-lo===2):(hi===k&&lo<=k-2||hi===k+1&&[k-1,k].includes(lo));}
export function completeScore(p){const w=[0,0];for(const s of p.sets)w[s[0]>s[1]?0:1]++;return Math.max(...w)>=2;}
export function pointMode(p,format=3){return p.sets.length===2?'super':p.games.every(x=>x===(format===4?6:4))?'tie':'game';}
export function displayPoints(p,format=3){return pointMode(p,format)==='game'?p.points.map(x=>['0','15','30','40'][x]):p.points.map(String);}
export function addPoint(progress,side,format=3){if(![0,1].includes(side)||progress.pending||completeScore(progress))throw Error('Validez le set avant de poursuivre.');const p=structuredClone(progress),{undo,...snapshot}=p;p.undo=[...undo,structuredClone(snapshot)];p.points[side]++;const mode=pointMode(p,format),other=1-side;
 if(mode!=='game'){const target=mode==='super'?10:7;if(p.points[side]>=target&&p.points[side]-p.points[other]>=2){p.pending=mode==='super'?[...p.points]:p.games.map((x,i)=>x+(i===side?1:0));}}
 else if(p.points[side]===4){p.games[side]++;p.points=[0,0];if(validSet(p.games,p.sets.length,format))p.pending=[...p.games];}
 return p;
}
export function undoPoint(progress){const p=structuredClone(progress),snapshot=p.undo.pop();return snapshot?{...snapshot,undo:p.undo}:p;}
export function acceptSet(progress,pair=progress.pending,index=progress.sets.length,format=3){if(!validSet(pair,index,format))throw Error(index===2?'Super tie-break : 10 points minimum, avec 2 points d’écart.':'Score de set incompatible avec le format '+format+'.');if(index<0||index>progress.sets.length||index>2)throw Error('Ordre des sets invalide.');const p=freshScore();p.sets=[...progress.sets.slice(0,index),[...pair]];return p;}
export function resultFromProgress(p){if(!completeScore(p))throw Error('Le match n’est pas terminé.');return {sets:p.sets.slice(0,2),super:p.sets[2]||null,winner:(p.sets[2]||p.sets[1])[0]>(p.sets[2]||p.sets[1])[1]?'a':'b',wo:false};}

export function mountScoreEditor(root,{match,labels,progress,result,editable=true,key,save,scoreResult,onSaved}){
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let p=progress?structuredClone(progress):{...freshScore(),sets:result&&!result.wo?[...result.sets,...(result.super?[result.super]:[])]:[]},saving=false,failed=false,error='',edit=null,confirmation=null,wo=false;
 const fingerprint=JSON.stringify([match.teamA,match.teamB,result]);
 try{const draft=JSON.parse(sessionStorage.getItem(key)||'null');if(draft?.fingerprint===fingerprint){p=draft.progress;failed=true;error='Saisie locale récupérée : enregistrez-la pour reprendre.';}}catch{}
 function draft(){try{sessionStorage.setItem(key,JSON.stringify({fingerprint,progress:p}));}catch{}}
 async function persist(next,resultValue=undefined){if(saving)return false;p=next;draft();saving=true;error='';render();let ok=false;try{ok=await save(p,resultValue);if(!ok)throw Error('Enregistrement impossible. Réessayez avant de poursuivre.');failed=false;sessionStorage.removeItem(key);if(resultValue!==undefined){result=resultValue;onSaved?.();}}catch(e){failed=true;error=e.message;}finally{saving=false;render();}return ok;}
 function render(){const done=completeScore(p),mode=pointMode(p,match.format),i=p.sets.length,points=displayPoints(p,match.format),disabled=saving||failed||!editable;
 root.innerHTML='<h2>'+escape(match.label)+' · '+escape(match.id)+'</h2><p class="small-text">Format '+match.format+' · 2 sets de '+(match.format===4?6:4)+' jeux · point décisif à 40–40</p><div class="score-set-history">'+p.sets.map((s,j)=>'<div><span>'+setTitle(j)+'</span><strong>'+s.join(' – ')+'</strong><button type="button" class="button light" data-score-edit="'+j+'" '+(disabled?'disabled':'')+'>Modifier</button></div>').join('')+'</div>';
 if(confirmation){root.innerHTML+='<section class="score-confirm"><h3>Confirmer le résultat</h3><p>Vainqueur : <strong>'+escape(labels[confirmation.winner==='a'?0:1])+'</strong></p><p>'+confirmation.sets.map(s=>s.join(' – ')).join(' / ')+(confirmation.super?' · STB '+confirmation.super.join(' – '):'')+(confirmation.wo?' · WO':'')+'</p><p>Vérifiez le gagnant et le score avant de confirmer la fin du match.</p><div class="form-actions"><button class="button" data-score-confirm '+(saving?'disabled':'')+'>Valider le résultat</button><button class="button light" data-score-cancel '+(saving?'disabled':'')+'>Corriger le score</button></div></section>';}
 else if(edit!==null){root.innerHTML+='<form id="set-edit-form"><h3>'+setTitle(edit)+' · saisie du score</h3><p class="small-text">Comme sur Suzini : ajustez avec + / −, puis validez le set.'+(edit<p.sets.length?' Les sets suivants devront être revalidés.':'')+'</p>'+labels.map((label,j)=>'<label class="score-step-label">'+escape(label)+'<span class="score-stepper"><button type="button" data-score-step="'+j+'" data-delta="-1" aria-label="Retirer un point · '+escape(label)+'" '+(disabled?'disabled':'')+'>−</button><input name="side'+j+'" type="number" min="0" step="1" inputmode="numeric" value="'+(p.sets[edit]?.[j]??p.pending?.[j]??(edit===2?p.points[j]:p.games[j]))+'" aria-label="'+escape(label)+' · '+setTitle(edit)+'" required '+(disabled?'disabled':'')+'><button type="button" data-score-step="'+j+'" data-delta="1" aria-label="Ajouter un point · '+escape(label)+'" '+(disabled?'disabled':'')+'>+</button></span></label>').join('')+'<div class="form-actions"><button class="button" type="submit" '+(disabled?'disabled':'')+'>Valider '+(edit===2?'le super tie-break':'le set '+(edit+1))+'</button><button class="button light" data-score-cancel type="button">Annuler</button></div></form>';}
 else if(wo){root.innerHTML+='<h3>Forfait</h3>'+labels.map((label,j)=>'<button class="button light score-wo" data-score-wo="'+j+'" '+(disabled?'disabled':'')+'>'+escape(label)+' gagne par WO</button>').join('')+'<button class="button light" data-score-cancel>Annuler</button>';}
 else if(done||result?.wo){root.innerHTML+='<p class="score-complete">'+(result?'✓ Match validé':'Sets terminés · résultat à confirmer')+'</p>'+(!result?'<button class="button" data-score-final '+(disabled?'disabled':'')+'>Confirmer le résultat</button>':'');}
 else{root.innerHTML+='<h3>'+setTitle(i)+(mode==='tie'?' · tie-break':'')+'</h3><div class="rally-score">'+labels.map((label,j)=>'<div class="rally-team"><strong>'+escape(label)+'</strong><span class="rally-games">'+(i===2?'Super TB':p.games[j]+' jeu'+(p.games[j]>1?'x':''))+'</span><b class="rally-points">'+points[j]+'</b><button type="button" class="button" data-score-point="'+j+'" '+(disabled||p.pending?'disabled':'')+'>+ Point</button></div>').join('')+'</div>'+(p.pending?'<div class="notice">'+setTitle(i)+' terminé : <strong>'+p.pending.join(' – ')+'</strong><button class="button" data-score-accept '+(disabled?'disabled':'')+'>Valider '+(i===2?'le super tie-break':'le set '+(i+1))+'</button></div>':'')+'<div class="form-actions"><button class="button light" data-score-undo '+(disabled||!p.undo.length?'disabled':'')+'>Annuler le dernier point</button><button class="button light" data-score-edit="'+i+'" '+(disabled?'disabled':'')+'>Saisir le score du set</button><button class="button light" data-score-forfeit '+(disabled?'disabled':'')+'>Forfait</button></div>';}
 root.innerHTML+='<p class="score-save-status" role="status" aria-live="polite">'+escape(saving?'Enregistrement…':error||'Saisie enregistrée')+'</p>'+(failed?'<button class="button" data-score-retry>Réessayer l’enregistrement</button>':'')+(!editable?'<p class="notice">Un match suivant a commencé. La correction est verrouillée.</p>':'');
 }
 async function validate(pair,index){try{const next=acceptSet(p,pair,index,match.format);if(completeScore(next)){p=next;edit=null;confirmation=scoreResult(next.sets.slice(0,2),next.sets[2]||null,match.format);render();}else if(await persist(next,result?null:undefined)){edit=null;render();}}catch(e){error=e.message;root.querySelector('[role=status]').textContent=error;}}
 root.onclick=async e=>{const el=e.target.closest('button');if(!el||saving)return;
 if(el.hasAttribute('data-score-cancel')){confirmation=null;edit=null;wo=false;render();return;}
 if(el.hasAttribute('data-score-step')){const input=root.querySelector('[name=side'+el.dataset.scoreStep+']');input.value=Math.max(0,Number(input.value)+Number(el.dataset.delta));return;}
 if(el.hasAttribute('data-score-retry')){await persist(p);return;}
 if(failed||!editable)return;
 if(el.hasAttribute('data-score-point'))await persist(addPoint(p,Number(el.dataset.scorePoint),match.format));
 if(el.hasAttribute('data-score-undo'))await persist(undoPoint(p));
 if(el.hasAttribute('data-score-edit')){edit=Number(el.dataset.scoreEdit);confirmation=null;render();}
 if(el.hasAttribute('data-score-accept'))await validate(p.pending,p.sets.length);
 if(el.hasAttribute('data-score-final')){confirmation=resultFromProgress(p);render();}
 if(el.hasAttribute('data-score-forfeit')){wo=true;render();}
 if(el.hasAttribute('data-score-wo')){confirmation=scoreResult([],null,match.format,Number(el.dataset.scoreWo)===0?'a':'b');render();}
 if(el.hasAttribute('data-score-confirm')){const value=confirmation;if(await persist(p,value)){confirmation=null;edit=null;wo=false;render();}}
 };
 root.onsubmit=async e=>{if(e.target.id!=='set-edit-form')return;e.preventDefault();if(!saving&&!failed&&editable)await validate([Number(e.target.elements.side0.value),Number(e.target.elements.side1.value)],edit);};
 render();
}
