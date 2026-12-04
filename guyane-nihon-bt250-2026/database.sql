create schema nihon_2026_private;
revoke all on schema nihon_2026_private from public,anon,authenticated;
create table nihon_2026_private.tournament (
 id boolean primary key default true check(id),
 revision bigint not null default 0,
 state jsonb not null,
 updated_at timestamptz not null default now()
);
create table nihon_2026_private.history (
 revision bigint primary key, state jsonb not null, changed_by uuid, changed_at timestamptz not null default now()
);
alter table nihon_2026_private.tournament enable row level security;
alter table nihon_2026_private.history enable row level security;
insert into nihon_2026_private.tournament(state) values ('{"teams":[],"teamsPublished":false,"divisions":{"H":{"published":false,"draw":null,"results":{},"overrides":{}},"F":{"published":false,"draw":null,"results":{},"overrides":{}}},"settings":{"courtsH":[1,2,3],"courtsF":[4,5,6],"start":480,"duration":25,"transition":5,"rest":30},"announcement":""}'::jsonb);
create function public.nihon_2026_read(p_manage boolean default false) returns jsonb language plpgsql security definer set search_path='' as $f$
declare s jsonb; rev bigint; d text; v jsonb; outdiv jsonb:='{}'; teams jsonb;
begin
 if p_manage and (auth.uid() is null or not exists(select 1 from public.organizers where user_id=auth.uid())) then raise exception 'Accès réservé à l’organisation.' using errcode='42501';end if;
 select state,revision into s,rev from nihon_2026_private.tournament where id=true;
 if p_manage then return jsonb_build_object('state',s,'revision',rev);end if;
 foreach d in array array['H','F'] loop
 v:=s->'divisions'->d;
 if coalesce((v->>'published')::boolean,false) then outdiv:=outdiv||jsonb_build_object(d,v);else outdiv:=outdiv||jsonb_build_object(d,jsonb_build_object('published',false,'draw',null,'results','{}'::jsonb,'overrides','{}'::jsonb));end if;
 end loop;
 if coalesce((s->>'teamsPublished')::boolean,false) then teams:=s->'teams';else teams:='[]';end if;
 return jsonb_build_object('revision',rev,'state',jsonb_build_object('teams',teams,'teamsPublished',s->'teamsPublished','divisions',outdiv,'settings',s->'settings','announcement',s->'announcement'));
end;$f$;
create function public.nihon_2026_save(p_revision bigint,p_state jsonb) returns jsonb language plpgsql security definer set search_path='' as $f$
declare previous nihon_2026_private.tournament; t jsonb; d text; courts int[];
begin
 if auth.uid() is null or not exists(select 1 from public.organizers where user_id=auth.uid()) then raise exception 'Accès réservé à l’organisation.' using errcode='42501';end if;
 if jsonb_typeof(p_state)<>'object' or octet_length(p_state::text)>1000000 or jsonb_typeof(p_state->'teams')<>'array' or jsonb_typeof(p_state->'divisions')<>'object' or jsonb_typeof(p_state->'settings')<>'object' then raise exception 'Données invalides.';end if;
 for t in select value from jsonb_array_elements(p_state->'teams') loop
 if t->>'division' not in ('H','F') or length(coalesce(t->>'p1','')) not between 1 and 100 or length(coalesce(t->>'p2','')) not between 1 and 100 or coalesce(t->>'id','')='' then raise exception 'Équipe invalide.';end if;
 end loop;
 if (select count(*) from jsonb_array_elements(p_state->'teams'))<>(select count(distinct value->>'id') from jsonb_array_elements(p_state->'teams')) then raise exception 'Identifiant d’équipe dupliqué.';end if;
 select array_agg(value::int) into courts from jsonb_array_elements_text((p_state->'settings'->'courtsH')||(p_state->'settings'->'courtsF'));
 if cardinality(courts)<>6 or (select count(distinct x) from unnest(courts)x)<>6 or exists(select 1 from unnest(courts)x where x<1 or x>6) or jsonb_array_length(p_state->'settings'->'courtsH')<1 or jsonb_array_length(p_state->'settings'->'courtsF')<1 then raise exception 'Répartissez les six terrains sans doublon.';end if;
 if (p_state->'settings'->>'duration')::int not between 10 and 120 or (p_state->'settings'->>'rest')::int<30 or (p_state->'settings'->>'start')::int not between 0 and 1439 then raise exception 'Horaires invalides.';end if;
 select * into previous from nihon_2026_private.tournament where id=true for update;
 if previous.revision<>p_revision then raise exception 'Une autre modification a été enregistrée. Actualisez avant de réessayer.' using errcode='40001';end if;
 insert into nihon_2026_private.history(revision,state,changed_by) values(previous.revision,previous.state,auth.uid());
 update nihon_2026_private.tournament set revision=revision+1,state=p_state,updated_at=now() where id=true;
 return public.nihon_2026_read(true);
end;$f$;
revoke all on function public.nihon_2026_read(boolean) from public,anon,authenticated;
grant execute on function public.nihon_2026_read(boolean) to anon,authenticated;
revoke all on function public.nihon_2026_save(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.nihon_2026_save(bigint,jsonb) to authenticated;
notify pgrst,'reload schema';