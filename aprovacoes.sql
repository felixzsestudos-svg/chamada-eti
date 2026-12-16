create function public.eti_professores_pendentes() returns table(uid uuid,email text,nome text) language sql stable security definer set search_path='' as $$
 select u.id,u.email::text,left(u.raw_user_meta_data->>'nome',80)
 from auth.users u where public.eti_admin() and u.deleted_at is null
 and u.email_confirmed_at is null and u.raw_user_meta_data->>'pedido'='professor'
 and u.id<>auth.uid() order by u.created_at desc
$$;
revoke all on function public.eti_professores_pendentes() from public,anon;
grant execute on function public.eti_professores_pendentes() to authenticated;

create table eti_privado.limite_cadastro(chave text primary key, inicio timestamptz not null, tentativas integer not null);
revoke all on eti_privado.limite_cadastro from public,anon,authenticated;
create function public.eti_limite(chave_ip text) returns boolean language plpgsql security definer set search_path='' as $$
declare total integer;
begin
 delete from eti_privado.limite_cadastro where inicio<now()-interval '10 minutes';
 insert into eti_privado.limite_cadastro as l values(chave_ip,now(),1)
 on conflict(chave) do update set tentativas=l.tentativas+1 returning tentativas into total;
 return total<=30;
end $$;
revoke all on function public.eti_limite(text) from public,anon,authenticated;
grant execute on function public.eti_limite(text) to service_role;
