create or replace function public.nihon_2026_read(p_manage boolean default false) returns jsonb language plpgsql security definer set search_path='' as $f$
declare s jsonb; rev bigint; d text; v jsonb; outdiv jsonb:='{}'; teams jsonb; info jsonb:='{}'; k text;
begin
 if p_manage and (auth.uid() is null or not exists(select 1 from public.organizers where user_id=auth.uid())) then raise exception 'Accès réservé à l’organisation.' using errcode='42501';end if;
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
end;$f$;
notify pgrst,'reload schema';