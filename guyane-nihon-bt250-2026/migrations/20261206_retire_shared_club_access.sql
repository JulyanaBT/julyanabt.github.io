-- Personal invitations and authenticated event memberships replace remembered shared-password devices.
revoke all on function public.nihon_2026_club_login(text),public.nihon_2026_club_read(text),public.nihon_2026_club_save(text,bigint,jsonb),public.nihon_2026_club_logout(text) from public,anon,authenticated;
