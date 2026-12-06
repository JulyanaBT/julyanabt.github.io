insert into public.events(id,title,event_date,location,published,registration_open)
values('20261206-0000-4000-8000-000000000006','Guyane Nihon · Open BT250','2026-12-06','Don Bosco · Rémire-Montjoly',false,false) on conflict(id) do nothing;
create table if not exists nihon_2026_private.controls(id boolean primary key default true check(id),data jsonb not null default '{"pages":[],"club_blocked":false}'::jsonb);
alter table nihon_2026_private.controls enable row level security;
revoke all on nihon_2026_private.controls from public,anon,authenticated;
insert into nihon_2026_private.controls(id) values(true) on conflict do nothing;
create or replace function nihon_2026_private.is_owner() returns boolean language sql stable security definer set search_path='' as $$select auth.uid() is not null and exists(select 1 from public.organizers where user_id=auth.uid());$$;
create or replace function nihon_2026_private.is_manager() returns boolean language sql stable security definer set search_path='' as $$select nihon_2026_private.is_owner() or (auth.uid() is not null and exists(select 1 from public.event_memberships where user_id=auth.uid() and event_id='20261206-0000-4000-8000-000000000006') and exists(select 1 from public.club_accounts where (user_id=auth.uid() or linked_user_id=auth.uid()) and enabled and activated_at is not null and event_ids @> array['20261206-0000-4000-8000-000000000006'::uuid]) and not coalesce((select (data->>'club_blocked')::boolean from nihon_2026_private.controls where id=true),false));$$;
revoke all on function nihon_2026_private.is_owner(),nihon_2026_private.is_manager() from public,anon,authenticated;
create or replace function public.nihon_2026_identity() returns jsonb language sql stable security definer set search_path='' as $$select jsonb_build_object('admin',nihon_2026_private.is_owner(),'manager',nihon_2026_private.is_manager());$$;
create or replace function public.nihon_2026_status() returns jsonb language sql stable security definer set search_path='' as $$select data from nihon_2026_private.controls where id=true;$$;
create or replace function public.nihon_2026_controls(p_data jsonb default null) returns jsonb language plpgsql security definer set search_path='' as $$begin
if not nihon_2026_private.is_owner() then raise exception 'Accès réservé à l’administrateur.' using errcode='42501';end if;
if p_data is not null then
if jsonb_typeof(p_data->'pages') is distinct from 'array' or jsonb_typeof(p_data->'club_blocked') is distinct from 'boolean' or exists(select 1 from jsonb_array_elements_text(p_data->'pages') p where p not in ('accueil','equipes','matchs','restauration','infos')) then raise exception 'Réglages invalides.';end if;
update nihon_2026_private.controls set data=jsonb_build_object('pages',p_data->'pages','club_blocked',p_data->'club_blocked') where id=true;
end if;return public.nihon_2026_status();end;$$;
create or replace function public.nihon_2026_invite_password_matches(p_password text) returns boolean language sql stable security definer set search_path='' as $$select coalesce((select password_hash=extensions.crypt(p_password,password_hash) from nihon_2026_private.club_access where id=true),false);$$;
-- Initial invitation credential is provisioned server-side in Vault.
create or replace function public.nihon_2026_invite_initial_password() returns text language sql stable security definer set search_path='' as $$select decrypted_secret from vault.decrypted_secrets where name='nihon_2026_invitation_initial';$$;
revoke all on function public.nihon_2026_invite_password_matches(text),public.nihon_2026_invite_initial_password() from public,anon,authenticated;
grant execute on function public.nihon_2026_invite_password_matches(text),public.nihon_2026_invite_initial_password() to service_role;
revoke all on function public.nihon_2026_controls(jsonb) from public,anon;
grant execute on function public.nihon_2026_controls(jsonb),public.nihon_2026_identity() to authenticated;
grant execute on function public.nihon_2026_status() to anon,authenticated;
create or replace function public.nihon_2026_history() returns jsonb language plpgsql security definer set search_path='' as $$declare result jsonb;begin
if not nihon_2026_private.is_owner() then raise exception 'Accès réservé à l’administrateur.' using errcode='42501';end if;
select coalesce(jsonb_agg(jsonb_build_object('revision',revision,'at',changed_at,'teams',jsonb_array_length(state->'teams'),'scoresH',(select count(*) from jsonb_object_keys(state->'divisions'->'H'->'results')),'scoresF',(select count(*) from jsonb_object_keys(state->'divisions'->'F'->'results'))) order by revision desc),'[]') into result from (select * from nihon_2026_private.history order by revision desc limit 25) h;return result;end;$$;
create or replace function public.nihon_2026_restore(p_revision bigint,p_expected bigint) returns jsonb language plpgsql security definer set search_path='' as $$declare snapshot jsonb;begin
if not nihon_2026_private.is_owner() then raise exception 'Accès réservé à l’administrateur.' using errcode='42501';end if;
select state into snapshot from nihon_2026_private.history where revision=p_revision;if snapshot is null then raise exception 'Sauvegarde introuvable.';end if;return public.nihon_2026_save(p_expected,snapshot);end;$$;
revoke all on function public.nihon_2026_history(),public.nihon_2026_restore(bigint,bigint) from public,anon;
grant execute on function public.nihon_2026_history(),public.nihon_2026_restore(bigint,bigint) to authenticated;
create or replace function public.nihon_2026_usage_history(p_user uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$declare events jsonb;begin
if not nihon_2026_private.is_owner() then raise exception 'Accès réservé à l’administrateur.' using errcode='42501';end if;
select coalesce(jsonb_agg(jsonb_build_object('at',occurred_at,'label',label) order by occurred_at desc),'[]') into events from (select created_at occurred_at,'Compte créé' label from auth.users where id=p_user union all select last_sign_in_at,'Dernière connexion connue' from auth.users where id=p_user and last_sign_in_at is not null union all select changed_at,'Tournoi Guyane Nihon modifié' from nihon_2026_private.history where changed_by=p_user order by occurred_at desc limit 50) h;return jsonb_build_object('events',events,'limit',50);end;$$;
revoke all on function public.nihon_2026_usage_history(uuid) from public,anon;
grant execute on function public.nihon_2026_usage_history(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.nihon_2026_attach_existing_invite(p_hash text, p_user uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare invitation public.club_accounts; existing public.club_accounts; email_value text;
begin
 select * into invitation from public.club_accounts where invitation_hash=p_hash for update;
 if not found or not invitation.enabled or invitation.user_id is not null or invitation.activated_at is not null or invitation.invite_expires_at is null or invitation.invite_expires_at<=now() or invitation.event_ids<>array['20261206-0000-4000-8000-000000000006'::uuid] then raise exception 'Invitation indisponible.';end if;
 select email into email_value from auth.users where id=p_user;
 if email_value is null then raise exception 'Compte introuvable.';end if;
 select * into existing from public.club_accounts where user_id=p_user for update;
 if found then
 if not existing.enabled then raise exception 'Ce compte est suspendu. Contactez l’administrateur.';end if;
 update public.club_accounts set linked_user_id=p_user,activated_at=now(),invitation_hash=null,invite_expires_at=null,first_sign_in_at=now(),last_activity_at=now() where id=invitation.id;
 else
 update public.club_accounts set user_id=p_user,email=lower(email_value),activated_at=now(),invitation_hash=null,invite_expires_at=null,first_sign_in_at=now(),last_activity_at=now() where id=invitation.id;
 end if;
 insert into public.event_memberships(event_id,user_id) values('20261206-0000-4000-8000-000000000006',p_user) on conflict do nothing;
end;$function$
;
revoke all on function public.nihon_2026_attach_existing_invite(text,uuid) from public,anon,authenticated;
grant execute on function public.nihon_2026_attach_existing_invite(text,uuid) to service_role;

CREATE OR REPLACE FUNCTION public.nihon_2026_finalize_invite(p_user uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u auth.users; a public.club_accounts;
begin
 select * into u from auth.users where id=p_user;
 if not found then raise exception 'Compte introuvable.';end if;
 if u.raw_app_meta_data->>'club_invitation_id' is not null then
 select * into a from public.club_accounts where id=(u.raw_app_meta_data->>'club_invitation_id')::uuid for update;
 if not found or a.event_ids<>array['20261206-0000-4000-8000-000000000006'::uuid] or a.invitation_hash is null or a.invitation_hash is distinct from u.raw_app_meta_data->>'club_invitation_hash' then raise exception 'Preuve d’invitation invalide.';end if;
 perform public.nihon_2026_attach_existing_invite(a.invitation_hash,p_user);
 update auth.users set raw_app_meta_data=raw_app_meta_data-'club_invitation_id'-'club_invitation_hash' where id=p_user;
 end if;
 if not exists(select 1 from public.club_accounts where (user_id=p_user or linked_user_id=p_user) and enabled and activated_at is not null and event_ids @> array['20261206-0000-4000-8000-000000000006'::uuid]) or not exists(select 1 from public.event_memberships where user_id=p_user and event_id='20261206-0000-4000-8000-000000000006') then raise exception 'Accès Club non finalisé.';end if;
 return true;
end;$function$
;
revoke all on function public.nihon_2026_finalize_invite(uuid) from public,anon,authenticated;
grant execute on function public.nihon_2026_finalize_invite(uuid) to service_role;

CREATE OR REPLACE FUNCTION public.nihon_2026_linked_access(p_id uuid, p_enabled boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.club_accounts;
begin
 select * into a from public.club_accounts where id=p_id for update;
 if not found or a.linked_user_id is null or a.event_ids<>array['20261206-0000-4000-8000-000000000006'::uuid] then raise exception 'Compte introuvable.';end if;
 if exists(select 1 from public.organizers where user_id=a.linked_user_id) then raise exception 'Compte administrateur protégé.';end if;
 update public.club_accounts set enabled=p_enabled where id=p_id;
 if p_enabled then insert into public.event_memberships(event_id,user_id) values('20261206-0000-4000-8000-000000000006',a.linked_user_id) on conflict do nothing;
 else delete from public.event_memberships where event_id='20261206-0000-4000-8000-000000000006' and user_id=a.linked_user_id;end if;
end;$function$
;
revoke all on function public.nihon_2026_linked_access(uuid,boolean) from public,anon,authenticated;
grant execute on function public.nihon_2026_linked_access(uuid,boolean) to service_role;

CREATE OR REPLACE FUNCTION public.nihon_2026_read(p_manage boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s jsonb; rev bigint; d text; v jsonb; outdiv jsonb:='{}'; teams jsonb; info jsonb:='{}'; k text;
begin
 if p_manage and (not nihon_2026_private.is_manager()) then raise exception 'Accès réservé à l’organisation.' using errcode='42501';end if;
 select state,revision into s,rev from nihon_2026_private.tournament where id=true;
 if p_manage then return jsonb_build_object('state',s,'revision',rev);end if;
 foreach d in array array['H','F'] loop
 v:=s->'divisions'->d;
 if coalesce((v->>'published')::boolean,false) then outdiv:=outdiv||jsonb_build_object(d,v);else outdiv:=outdiv||jsonb_build_object(d,jsonb_build_object('published',false,'draw',null,'results','{}'::jsonb,'overrides','{}'::jsonb));end if;
 end loop;
 if coalesce((s->>'teamsPublished')::boolean,false) then teams:=s->'teams';else teams:='[]';end if;
 foreach k in array array['venue','address','welcome','organizer','phone','email','referee','deputy','committee','catering','refereePhone','supportName','supportPhone','supportEmail'] loop
 if jsonb_typeof(s->'info'->k)='string' then info:=info||jsonb_build_object(k,left(s->'info'->>k,3000));end if;
 end loop;
 return jsonb_build_object('revision',rev,'state',jsonb_build_object('teams',teams,'teamsPublished',s->'teamsPublished','divisions',outdiv,'settings',s->'settings','announcement',s->'announcement','info',info));
end;$function$
;
CREATE OR REPLACE FUNCTION public.nihon_2026_manager_save(p_revision bigint, p_state jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare previous nihon_2026_private.tournament;t jsonb;courts integer[];entry record;
begin
 if not nihon_2026_private.is_manager() then raise exception 'Connexion club requise.' using errcode='42501';end if;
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
;
revoke all on function public.nihon_2026_manager_save(bigint,jsonb) from public,anon;grant execute on function public.nihon_2026_manager_save(bigint,jsonb) to authenticated;
CREATE OR REPLACE FUNCTION public.nihon_2026_read(p_manage boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s jsonb; rev bigint; d text; v jsonb; outdiv jsonb:='{}'; teams jsonb; info jsonb:='{}'; k text;
begin
 if p_manage and (not nihon_2026_private.is_manager()) then raise exception 'Accès réservé à l’organisation.' using errcode='42501';end if;
 select state,revision into s,rev from nihon_2026_private.tournament where id=true;
 if p_manage then update public.club_accounts set last_activity_at=now(),first_sign_in_at=coalesce(first_sign_in_at,now()) where (user_id=auth.uid() or linked_user_id=auth.uid()) and event_ids @> array['20261206-0000-4000-8000-000000000006'::uuid] and (last_activity_at is null or last_activity_at<now()-interval '1 minute');return jsonb_build_object('state',s,'revision',rev);end if;
 foreach d in array array['H','F'] loop
 v:=s->'divisions'->d;
 if coalesce((v->>'published')::boolean,false) then outdiv:=outdiv||jsonb_build_object(d,v);else outdiv:=outdiv||jsonb_build_object(d,jsonb_build_object('published',false,'draw',null,'results','{}'::jsonb,'overrides','{}'::jsonb));end if;
 end loop;
 if coalesce((s->>'teamsPublished')::boolean,false) then teams:=s->'teams';else teams:='[]';end if;
 foreach k in array array['venue','address','welcome','organizer','phone','email','referee','deputy','committee','catering','refereePhone','supportName','supportPhone','supportEmail'] loop
 if jsonb_typeof(s->'info'->k)='string' then info:=info||jsonb_build_object(k,left(s->'info'->>k,3000));end if;
 end loop;
 return jsonb_build_object('revision',rev,'state',jsonb_build_object('teams',teams,'teamsPublished',s->'teamsPublished','divisions',outdiv,'settings',s->'settings','announcement',s->'announcement','info',info));
end;$function$
;

