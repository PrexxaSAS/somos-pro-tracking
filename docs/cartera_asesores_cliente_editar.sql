-- ---------------------------------------------------------------------------
-- La auxiliar (rol cliente, cliente interno) puede EDITAR los asesores a su
-- cargo: los que tienen asesores.auxiliar_id = ella. Codigo, nombre y correo.
--
-- No puede pasarlos a otra auxiliar (el with check exige que sigan siendo
-- suyos), ni editar los de otras auxiliares o los que no tienen auxiliar, ni
-- borrar. Eso sigue siendo de admin y cartera (cartera_escritura).
--
-- Se suma a asesores_cliente_insert (docs/cartera_asesores_cliente.sql): las
-- politicas permisivas se combinan con OR.
--
-- Correr en los DOS proyectos ANTES de publicar la version que lo usa.
-- Es seguro correrlo mas de una vez.
-- ---------------------------------------------------------------------------
drop policy if exists asesores_cliente_update on public.asesores;
create policy asesores_cliente_update on public.asesores
  for update to authenticated
  using (public.current_user_role() = 'cliente' and auxiliar_id = public.usuario_actual_id())
  with check (public.current_user_role() = 'cliente' and auxiliar_id = public.usuario_actual_id());

-- Comprobacion: debe salir la politica.
select policyname, cmd from pg_policies
 where schemaname = 'public' and tablename = 'asesores' and policyname = 'asesores_cliente_update';
