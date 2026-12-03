-- ---------------------------------------------------------------------------
-- El cliente interno (rol cliente) puede EDITAR los asesores: codigo, nombre,
-- correo y su auxiliar responsable. Es quien reparte los asesores entre las
-- auxiliares.
--
-- Sigue sin poder borrarlos ni importarlos por CSV; eso es de admin y cartera
-- (cartera_escritura). La auxiliar que se le pone a un asesor tiene que ser un
-- usuario con rol cliente.
--
-- listar_auxiliares: el rol cliente no puede leer la tabla usuarios (solo su
-- propio perfil), asi que el selector de "Auxiliar responsable" saca de aqui
-- el id y el nombre de los usuarios cliente. Nada mas.
--
-- Se suma a asesores_cliente_insert (docs/cartera_asesores_cliente.sql): las
-- politicas permisivas se combinan con OR.
--
-- Correr en los DOS proyectos. Es seguro correrlo mas de una vez.
-- ---------------------------------------------------------------------------

create or replace function public.es_usuario_cliente(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.usuarios where id = p_id and rol = 'cliente')
$$;

drop policy if exists asesores_cliente_update on public.asesores;
create policy asesores_cliente_update on public.asesores
  for update to authenticated
  using (public.current_user_role() = 'cliente')
  with check (
    public.current_user_role() = 'cliente'
    and (auxiliar_id is null or public.es_usuario_cliente(auxiliar_id))
  );

create or replace function public.listar_auxiliares()
returns table (id uuid, nombre text)
language sql
stable
security definer
set search_path = public
as $$
  select u.id, u.nombre
    from public.usuarios u
   where u.rol = 'cliente'
     and public.current_user_role() in ('admin', 'cartera', 'cliente', 'operador')
   order by u.nombre
$$;

revoke execute on function public.listar_auxiliares() from public, anon;
grant execute on function public.listar_auxiliares() to authenticated;
revoke execute on function public.es_usuario_cliente(uuid) from public, anon;
grant execute on function public.es_usuario_cliente(uuid) to authenticated;

-- Comprobacion: deben salir la politica y las dos funciones.
select policyname, cmd from pg_policies
 where schemaname = 'public' and tablename = 'asesores' and policyname = 'asesores_cliente_update';
select proname from pg_proc
 where pronamespace = 'public'::regnamespace and proname in ('listar_auxiliares', 'es_usuario_cliente');
