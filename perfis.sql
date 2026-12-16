begin;
create schema if not exists eti_privado;
revoke all on schema eti_privado from public,anon,authenticated;
create table eti_privado.administradores(usuario uuid primary key references auth.users on delete cascade);
revoke all on eti_privado.administradores from public,anon,authenticated;
create function public.eti_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from eti_privado.administradores where usuario=auth.uid())
$$;
create function public.eti_usuarios() returns table(uid uuid,email text,nome text,pedido text,adm boolean,turmas text[]) language sql stable security definer set search_path='' as $$
 select u.id,u.email::text,left(u.raw_user_meta_data->>'nome',90),u.raw_user_meta_data->>'pedido',ad.usuario is not null,array(select turma from public.eti_acesso where usuario=u.id)
 from auth.users u left join eti_privado.administradores ad on ad.usuario=u.id
 where public.eti_admin() and u.email_confirmed_at is not null and u.deleted_at is null and u.id<>auth.uid() order by u.created_at desc
$$;
create function public.eti_autorizar(alvo uuid,perfil text,selecionadas text[]) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not public.eti_admin() or alvo=auth.uid() or perfil is null or perfil not in ('admin','professor','bloqueado') then raise insufficient_privilege; end if;
 perform 1 from auth.users where id=alvo and email_confirmed_at is not null and deleted_at is null for update;
 if not found then raise insufficient_privilege; end if;
 if perfil='professor' and (coalesce(cardinality(selecionadas),0)=0 or exists(select unnest(selecionadas) except select turma from public.eti_acesso where usuario=auth.uid())) then raise insufficient_privilege; end if;
 delete from eti_privado.administradores where usuario=alvo;
 delete from public.eti_acesso where usuario=alvo;
 if perfil='admin' then insert into eti_privado.administradores values(alvo); end if;
 if perfil<>'bloqueado' then
 insert into public.eti_acesso select alvo,turma from public.eti_acesso where usuario=auth.uid() and (perfil='admin' or turma=any(selecionadas));
 end if;
 return true;
end $$;
revoke all on function public.eti_admin(),public.eti_usuarios(),public.eti_autorizar(uuid,text,text[]) from public,anon;
grant execute on function public.eti_admin(),public.eti_usuarios(),public.eti_autorizar(uuid,text,text[]) to authenticated;
commit;
