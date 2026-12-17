-- ---------------------------------------------------------------------------
-- Observaciones del pedido (aparte de "notas").
--
-- Aqui llega, desde el plano de guias de paqueteria, el enlace al soporte de
-- entrega. Tambien lo escriben admin y operador desde la ventana del pedido.
-- El conductor, el transportista y el cliente interno lo leen, pero no lo cambian.
--
-- Correr en los DOS proyectos ANTES de usar la version que lo trae: sin esta
-- columna la aplicacion no puede cargar los pedidos.
-- Es seguro correrlo mas de una vez.
-- ---------------------------------------------------------------------------

alter table public.pedidos
  add column if not exists observaciones text;

comment on column public.pedidos.observaciones is
  'Observaciones de logistica. Incluye el enlace al soporte que llega en el plano de guias.';

-- Solo admin y operador las escriben. Sin sesion de la aplicacion (editor SQL)
-- el rol es nulo y no se bloquea.
create or replace function public.prevent_pedido_observaciones_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.observaciones is distinct from old.observaciones
    and public.current_user_role() in ('conductor', 'transportista', 'cliente')
  then
    raise exception 'Solo logistica puede modificar las observaciones del pedido';
  end if;
  return new;
end;
$$;

revoke execute on function public.prevent_pedido_observaciones_changes() from public, anon, authenticated;

drop trigger if exists trg_pedido_observaciones on public.pedidos;
create trigger trg_pedido_observaciones
before update on public.pedidos
for each row
execute function public.prevent_pedido_observaciones_changes();

-- Que la API reconozca la columna de inmediato.
notify pgrst, 'reload schema';

-- Comprobacion: las dos deben decir true.
select
  exists (select 1 from information_schema.columns
           where table_schema = 'public' and table_name = 'pedidos'
             and column_name = 'observaciones') as columna_lista,
  exists (select 1 from pg_trigger
           where tgname = 'trg_pedido_observaciones' and tgenabled = 'O') as proteccion_lista;
