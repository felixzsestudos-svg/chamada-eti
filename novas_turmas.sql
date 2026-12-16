create function public.eti_criar_turma(chave text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if not public.eti_admin() then raise insufficient_privilege; end if;
  if chave is null or length(chave)>100 or chave !~ '^[0-9]{4} [|] [[:alnum:]][[:alnum:] ºª°()._/-]*$'
    then raise exception 'Nome inválido'; end if;
  perform pg_advisory_xact_lock(hashtext(lower(chave)));
  if exists(select from public.eti_acesso where lower(turma)=lower(chave))
    or exists(select from public.eti_diario where lower(turma)=lower(chave)) then return false; end if;
  insert into public.eti_acesso(usuario,turma) select usuario,chave from eti_privado.administradores;
  return true;
end $$;
revoke all on function public.eti_criar_turma(text) from public,anon;
grant execute on function public.eti_criar_turma(text) to authenticated;
