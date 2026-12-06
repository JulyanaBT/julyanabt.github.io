CREATE OR REPLACE FUNCTION public.nihon_2026_save(p_revision bigint, p_state jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare previous nihon_2026_private.tournament;t jsonb;courts integer[];entry record;
begin
 if auth.uid() is null or not exists(select 1 from public.organizers where user_id=auth.uid()) then raise exception 'Accès réservé à l’administrateur.' using errcode='42501';end if;
 if jsonb_typeof(p_state)<>'object' or octet_length(p_state::text)>1000000 or jsonb_typeof(p_state->'teams') is distinct from 'array' or jsonb_typeof(p_state->'divisions') is distinct from 'object' or jsonb_typeof(p_state->'settings') is distinct from 'object' then raise exception 'Données invalides.';end if;
 for t in select value from jsonb_array_elements(p_state->'teams') loop
 if coalesce(t->>'division','') not in ('H','F') or length(coalesce(t->>'p1','')) not between 1 and 100 or length(coalesce(t->>'p2','')) not between 1 and 100 or coalesce(t->>'id','')='' then raise exception 'Équipe invalide.';end if;
 end loop;
 if (select count(*) from jsonb_array_elements(p_state->'teams'))<>(select count(distinct value->>'id') from jsonb_array_elements(p_state->'teams')) then raise exception 'Identifiant d’équipe dupliqué.';end if;
 select array_agg(value::int) into courts from jsonb_array_elements_text((p_state->'settings'->'courtsH')||(p_state->'settings'->'courtsF'));
 if cardinality(courts) is distinct from 4 or (select count(distinct x) from unnest(courts)x)<>4 or exists(select 1 from unnest(courts)x where x<1 or x>4) or jsonb_array_length(p_state->'settings'->'courtsH')<>2 or jsonb_array_length(p_state->'settings'->'courtsF')<>2 then raise exception 'Les quatre terrains doivent être répartis deux par épreuve.';end if;
 if (p_state->'settings'->>'duration')::int not between 10 and 120 or (p_state->'settings'->>'rest')::int<30 or (p_state->'settings'->>'start')::int not between 0 and 1439 then raise exception 'Horaires invalides.';end if;
 if p_state ? 'payments' then
 if jsonb_typeof(p_state->'payments')<>'object' then raise exception 'Paiements invalides.';end if;
 for entry in select * from jsonb_each(p_state->'payments') loop
 if entry.value<>'null'::jsonb and coalesce(entry.value->>'method','') not in ('cb','cash') then raise exception 'Mode de paiement invalide.';end if;
 end loop;end if;
 select * into previous from nihon_2026_private.tournament where id=true for update;
 if previous.revision<>p_revision then raise exception 'Une autre modification a été enregistrée. Actualisez avant de réessayer.' using errcode='40001';end if;
 insert into nihon_2026_private.history(revision,state,changed_by) values(previous.revision,previous.state,auth.uid());
 update nihon_2026_private.tournament set revision=revision+1,state=p_state,updated_at=now() where id=true;
 return public.nihon_2026_read(true);
end;$function$
