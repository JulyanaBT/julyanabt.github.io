CREATE OR REPLACE FUNCTION public.nihon_2026_club_login(p_password text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cfg nihon_2026_private.club_access; device_token text; payload jsonb;
begin
 if coalesce((select (data->>'club_blocked')::boolean from nihon_2026_private.controls where id=true),false) then return jsonb_build_object('error','L’espace organisateur est suspendu.');end if;
 select * into cfg from nihon_2026_private.club_access where id=true for update;
 if cfg.id is null then return jsonb_build_object('error','Accès club indisponible.');end if;
 if cfg.blocked_until>now() then return jsonb_build_object('error','Trop de tentatives. Réessayez dans une minute.');end if;
 if length(coalesce(p_password,''))>72 or extensions.crypt(coalesce(p_password,''),cfg.password_hash)<>cfg.password_hash then
 update nihon_2026_private.club_access set failed_attempts=case when failed_attempts>=9 then 0 else failed_attempts+1 end,blocked_until=case when failed_attempts>=9 then now()+interval '1 minute' else null end where id=true;
 return jsonb_build_object('error','Mot de passe incorrect.');end if;
 update nihon_2026_private.club_access set failed_attempts=0,blocked_until=null where id=true;
 device_token:=encode(extensions.gen_random_bytes(32),'hex');
 insert into nihon_2026_private.club_devices(token_hash) values(encode(extensions.digest(device_token,'sha256'),'hex'));
 select jsonb_build_object('state',state,'revision',revision) into payload from nihon_2026_private.tournament where id=true;
 return payload||jsonb_build_object('token',device_token);
end;$function$
;
CREATE OR REPLACE FUNCTION public.nihon_2026_club_read(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not coalesce(nihon_2026_private.club_authorized(p_token),false) then raise exception 'Connexion club requise.' using errcode='42501';end if;
 if coalesce((select (data->>'club_blocked')::boolean from nihon_2026_private.controls where id=true),false) then raise exception 'L’espace organisateur est suspendu.' using errcode='42501';end if;
 return (select jsonb_build_object('state',state,'revision',revision) from nihon_2026_private.tournament where id=true);
end;$function$
;
CREATE OR REPLACE FUNCTION public.nihon_2026_club_save(p_token text, p_revision bigint, p_state jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare previous nihon_2026_private.tournament;t jsonb;courts integer[];entry record;
begin
 if not coalesce(nihon_2026_private.club_authorized(p_token),false) then raise exception 'Connexion club requise.' using errcode='42501';end if;
 if coalesce((select (data->>'club_blocked')::boolean from nihon_2026_private.controls where id=true),false) then raise exception 'L’espace organisateur est suspendu.' using errcode='42501';end if;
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
 
 if (p_state-'teams'-'licences'-'payments'-'divisions') is distinct from (previous.state-'teams'-'licences'-'payments'-'divisions') then raise exception 'Cette modification est réservée à l’administrateur.' using errcode='42501';end if;
 if (select array_agg(value->>'id' order by value->>'id') from jsonb_array_elements(p_state->'teams')) is distinct from (select array_agg(value->>'id' order by value->>'id') from jsonb_array_elements(previous.state->'teams')) or exists(select 1 from jsonb_array_elements(p_state->'teams') as new_team(value) join jsonb_array_elements(previous.state->'teams') as old_team(value) on new_team.value->>'id'=old_team.value->>'id' where new_team.value->>'division' is distinct from old_team.value->>'division') then raise exception 'La composition des épreuves est réservée à l’administrateur.' using errcode='42501';end if;
 for entry in select * from jsonb_each(p_state->'divisions') loop
 if (entry.value-'results'-'overrides'-'programme') is distinct from ((previous.state->'divisions'->entry.key)-'results'-'overrides'-'programme') then raise exception 'Le tirage et la publication sont réservés à l’administrateur.' using errcode='42501';end if;
 end loop;

 if previous.revision<>p_revision then raise exception 'Une autre modification a été enregistrée. Actualisez avant de réessayer.' using errcode='40001';end if;
 insert into nihon_2026_private.history(revision,state,changed_by) values(previous.revision,previous.state,null);
 update nihon_2026_private.tournament set revision=revision+1,state=p_state,updated_at=now() where id=true;
 return public.nihon_2026_club_read(p_token);
end;$function$
;
grant execute on function public.nihon_2026_club_login(text),public.nihon_2026_club_read(text),public.nihon_2026_club_save(text,bigint,jsonb),public.nihon_2026_club_logout(text) to anon,authenticated;
