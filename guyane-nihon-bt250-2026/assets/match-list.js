export function orderedMatches(matches){return [...matches].sort((a,b)=>Number(!!a.result)-Number(!!b.result)||a.start-b.start||a.court-b.court||a.id.localeCompare(b.id,'fr',{numeric:true}));}
