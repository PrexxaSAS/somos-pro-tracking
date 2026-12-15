-- ---------------------------------------------------------------------------
-- El cliente interno puede reabrir una PQRS suya ya cerrada (o rechazada),
-- diciendo el motivo.
--
-- Las politicas de pqrs solo le dejan editar sus PQRS mientras estan
-- 'abierta', y el hilo solo acepta mensajes en las abiertas o en gestion. Por
-- eso la reapertura va por esta funcion, que hace las dos cosas juntas:
--   1. Vuelve la PQRS a 'en_gestion' si logistica ya la habia atendido
--      (respuesta u observaciones de logistica), o a 'abierta' si no.
--   2. Deja el motivo en el hilo como observacion del cliente
--      ("PQRS reabierta. Motivo: ..."). Logistica la ve como mensaje nuevo.
--
-- El admin y el operador tambien pueden usarla. El cliente, solo con las PQRS
-- que el radico.
--
-- La guarda prevent_cliente_pqrs_gestion_changes (rls_step6b) no deja al
-- cliente cambiar el estado de una PQRS, ni siquiera dentro de esta funcion.
-- Se le agrega una unica excepcion: el cambio de estado que hace
-- reabrir_pqrs, que se marca con una variable que solo vive en su propia
-- transaccion (qtracking.reabrir_pqrs). Todo lo demas sigue bloqueado igual.
--
-- Correr en los DOS proyectos ANTES de publicar la version que lo usa.
-- Es seguro correrlo mas de una vez.
-- ---------------------------------------------------------------------------
create or replace function public.prevent_cliente_pqrs_gestion_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.current_user_role() is distinct from 'cliente' then
    return new;
  end if;

  -- Reapertura con motivo (reabrir_pqrs): solo puede cambiar el estado.
  if coalesce(current_setting('qtracking.reabrir_pqrs', true), '') = 'on'
    and old.estado in ('cerrada', 'rechazada')
    and new.estado in ('abierta', 'en_gestion')
    and new.id is not distinct from old.id
    and new.solicitado_por is not distinct from old.solicitado_por
    and new.fecha_creacion is not distinct from old.fecha_creacion
    and new.fecha_gestion is not distinct from old.fecha_gestion
    and new.respuesta is not distinct from old.respuesta
    and new.gestionado_por is not distinct from old.gestionado_por
    and new.created_at is not distinct from old.created_at
  then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.estado is distinct from old.estado
    or new.solicitado_por is distinct from old.solicitado_por
    or new.fecha_creacion is distinct from old.fecha_creacion
    or new.fecha_gestion is distinct from old.fecha_gestion
    or new.respuesta is distinct from old.respuesta
    or new.gestionado_por is distinct from old.gestionado_por
    or new.created_at is distinct from old.created_at
  then
    raise exception 'Cliente no puede modificar gestion de PQRS';
  end if;

  return new;
end;
$$;

create or replace function public.reabrir_pqrs(p_id text, p_motivo text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  rol text := public.current_user_role();
  p public.pqrs%rowtype;
  nuevo text;
begin
  if btrim(coalesce(p_motivo, '')) = '' then
    raise exception 'Escribe el motivo para reabrir la PQRS';
  end if;

  select * into p from public.pqrs where id = p_id for update;
  if not found then
    raise exception 'La PQRS no existe';
  end if;

  if rol = 'cliente' then
    if p.solicitado_por is null
      or p.solicitado_por not in (public.current_user_nombre(), public.current_username()) then
      raise exception 'Solo puedes reabrir las PQRS que radicaste';
    end if;
  elsif rol not in ('admin', 'operador') then
    raise exception 'No tienes permiso para reabrir PQRS';
  end if;

  if p.estado not in ('cerrada', 'rechazada') then
    raise exception 'La PQRS no esta cerrada';
  end if;

  nuevo := case
    when btrim(coalesce(p.respuesta, '')) <> ''
      or p.fecha_gestion is not null
      or btrim(coalesce(p.gestionado_por, '')) <> ''
      or exists (select 1 from public.pqrs_observaciones o
                  where o.pqrs_id = p.id and o.autor_rol in ('admin', 'operador'))
    then 'en_gestion' else 'abierta' end;

  perform set_config('qtracking.reabrir_pqrs', 'on', true);
  update public.pqrs set estado = nuevo where id = p.id;
  perform set_config('qtracking.reabrir_pqrs', 'off', true);

  -- Autor y fecha los pone el trigger del hilo (pqrs_observacion_autor).
  insert into public.pqrs_observaciones (pqrs_id, mensaje)
  values (p.id, 'PQRS reabierta. Motivo: ' || btrim(p_motivo));

  return nuevo;
end;
$$;

revoke execute on function public.reabrir_pqrs(text, text) from public, anon;
grant execute on function public.reabrir_pqrs(text, text) to authenticated;

-- Comprobacion: debe devolver una fila.
select proname from pg_proc
 where pronamespace = 'public'::regnamespace and proname = 'reabrir_pqrs';
