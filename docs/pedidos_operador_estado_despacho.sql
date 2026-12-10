-- ---------------------------------------------------------------------------
-- El operador puede cambiar el ESTADO DE DESPACHO de un pedido (Despachado,
-- Bloqueado cartera, Despachado con novedad, Solo facturar, Cliente recoge),
-- igual que el admin.
--
-- Es la misma guarda de docs/rls_step9_paqueteria_guias_csv.sql con un unico
-- cambio: se quita estado_despacho de los campos que el operador no puede
-- tocar. El resto sigue protegido. El trigger sigue apuntando a esta funcion.
--
-- Correr en los DOS proyectos ANTES de publicar la version que lo usa.
-- Es seguro correrlo mas de una vez.
-- ---------------------------------------------------------------------------
create or replace function public.prevent_operator_pedido_sensitive_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.current_user_role() is distinct from 'operador' then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.guia_interna is distinct from old.guia_interna
    or new.cliente is distinct from old.cliente
    or new.empresa_transporte is distinct from old.empresa_transporte
    or new.ciudad_origen_codigo is distinct from old.ciudad_origen_codigo
    or new.ciudad_origen_nombre is distinct from old.ciudad_origen_nombre
    or new.direccion_origen is distinct from old.direccion_origen
    or new.created_at is distinct from old.created_at
  then
    raise exception 'Operador no puede modificar campos sensibles del pedido';
  end if;

  if (new.tipo is distinct from old.tipo
      or new.paqueteria is distinct from old.paqueteria
      or new.guia_paqueteria is distinct from old.guia_paqueteria)
    and lower(coalesce(new.tipo, '')) <> 'paqueteria'
  then
    raise exception 'Operador no puede modificar campos sensibles del pedido';
  end if;

  return new;
end;
$$;

-- Comprobacion: debe decir false (estado_despacho ya no esta en la guarda).
select pg_get_functiondef('public.prevent_operator_pedido_sensitive_changes'::regproc)
       like '%estado_despacho%' as estado_despacho_bloqueado;
