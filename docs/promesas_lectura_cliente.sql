-- ---------------------------------------------------------------------------
-- El cliente interno puede LEER las promesas de servicio.
--
-- Hasta ahora solo admin y operador las leian (rls_step1_admin_operador.sql).
-- El cliente recibia la lista vacia y, para el, ninguna ciudad tenia promesa:
-- su Dashboard y su Estado de pedidos calculaban "fuera de promesa", "en
-- riesgo" y el cumplimiento solo con la fecha estimada digitada, y no le
-- coincidian con los de logistica.
--
-- Solo lectura. Crear, editar y borrar promesas sigue siendo del admin.
--
-- Correr en los DOS proyectos. Es seguro correrlo mas de una vez.
-- ---------------------------------------------------------------------------
drop policy if exists "promesas_select_cliente" on public.promesas_servicio;
create policy "promesas_select_cliente"
on public.promesas_servicio
for select
to authenticated
using (public.is_cliente());

-- Comprobacion: deben salir promesas_select_admin_operator, promesas_admin_all
-- y promesas_select_cliente.
select policyname, cmd from pg_policies
where schemaname = 'public' and tablename = 'promesas_servicio'
order by policyname;
