begin;
create table public.eti_acesso (
  usuario uuid references auth.users(id) on delete cascade,
  turma text not null,
  primary key(usuario,turma)
);
create table public.eti_diario (
  turma text primary key,
  versao bigint not null default 1,
  dados jsonb not null check(jsonb_typeof(dados)='array'),
  atualizado timestamptz not null default now()
);
alter table public.eti_acesso enable row level security;
alter table public.eti_diario enable row level security;
revoke all on public.eti_acesso, public.eti_diario from public, anon, authenticated;
grant select on public.eti_acesso, public.eti_diario to authenticated;
create policy proprio on public.eti_acesso for select to authenticated
using (usuario = auth.uid());
create policy turma_autorizada on public.eti_diario for select to authenticated
using (exists (select 1 from public.eti_acesso a where a.usuario=auth.uid() and a.turma=eti_diario.turma));

-- A escrita compara versões dentro da mesma transação.
create function public.eti_salvar(p_turma text,p_versao bigint,p_dados jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare nova bigint;
begin
  if not exists(select 1 from public.eti_acesso where usuario=auth.uid() and turma=p_turma)
    then raise insufficient_privilege; end if;
  if p_versao=0 then
    insert into public.eti_diario(turma,dados) values(p_turma,p_dados)
      on conflict do nothing returning versao into nova;
  else
    update public.eti_diario set dados=p_dados,versao=versao+1,atualizado=now()
      where turma=p_turma and versao=p_versao returning versao into nova;
  end if;
  return coalesce(nova,0);
end $$;
revoke all on function public.eti_salvar(text,bigint,jsonb) from public, anon;
grant execute on function public.eti_salvar(text,bigint,jsonb) to authenticated;
commit;
