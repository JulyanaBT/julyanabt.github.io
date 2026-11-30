export function requirementConflicts(rules,data){
 return rules.filter(r=>r.active!==false&&r.calendar_id===data.calendar_id&&r.first_day<data.end_day&&r.last_day>=data.first_day&&((r.kind==='unavailable'&&r.parent_id===data.custodian)||(r.kind==='required'&&r.parent_id!==data.custodian)));
}
export function requirementMessage(rule,calendar){return (calendar.custody_parents[rule.parent_id]||rule.parent_id)+(rule.kind==='unavailable'?' est indisponible':' doit assurer la garde')+' du '+rule.first_day.split('-').reverse().join('/')+' au '+rule.last_day.split('-').reverse().join('/')+' inclus.'}
export function requirementWarning(rules,data,calendar){const first=requirementConflicts(rules,data)[0];return first?'Impératif incompatible : '+requirementMessage(first,calendar):''}
export function rulesOnDay(rules,id,date){return rules.filter(r=>r.active!==false&&r.calendar_id===id&&r.first_day<=date&&r.last_day>=date)}
export function dayRequirementProblem(rules,parents,guard){
 const required=new Set(rules.filter(r=>r.kind==='required').map(r=>r.parent_id)),unavailable=new Set(rules.filter(r=>r.kind==='unavailable').map(r=>r.parent_id));
 if(required.size>1||[...required].some(p=>unavailable.has(p))||parents.every(p=>unavailable.has(p)))return 'Impératifs incompatibles entre eux.';
 if(guard&&(unavailable.has(guard.custodian)||required.size&&!required.has(guard.custodian)))return 'Garde à adapter à un impératif.';
 if(!guard&&required.size)return 'Garde à prévoir pour respecter un impératif.';
 return '';
}
