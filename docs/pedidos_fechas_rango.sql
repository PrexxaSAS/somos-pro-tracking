-- ---------------------------------------------------------------------------
-- Fechas de pedidos solo con anio de 4 digitos entre 2000 y 2999.
--
-- El campo de fecha del navegador dejaba escribir anios de 6 digitos y asi
-- entro PX000122002 con fecha estimada 122026-08-17. La aplicacion ya limita
-- los campos y revisa al guardar (utils/fechas.js, FECHA_MIN y FECHA_MAX); esta
-- regla en la base frena la fecha entre por donde entre (aplicacion, SQL a
-- mano, funciones).
--
-- PASO 1: ver si hay pedidos con fechas fuera de rango y corregirlos.
-- PASO 2: crear las reglas. Se crean NOT VALID: no revisan las filas viejas,
--         solo lo que se inserte o se modifique desde ahora. OJO: un pedido
--         que siga con una fecha mala no se va a poder modificar (ni asignar,
--         ni entregar) hasta corregirle esa fecha. Por eso conviene el paso 1.
-- PASO 3 (opcional): validar las reglas contra todas las filas, cuando el
--         paso 1 ya no devuelva nada.
--
-- Correr en los DOS proyectos. Es seguro correrlo mas de una vez.
-- ---------------------------------------------------------------------------

-- PASO 1 ---------------------------------------------------------------------
select id, fecha_creacion, fecha_pedido, fecha_estimada, fecha_despacho, fecha_real
from public.pedidos
where fecha_creacion not between '2000-01-01' and '2999-12-31'
   or fecha_pedido   not between '2000-01-01' and '2999-12-31'
   or fecha_estimada not between '2000-01-01' and '2999-12-31'
   or fecha_despacho not between '2000-01-01' and '2999-12-31'
   or fecha_real     not between '2000-01-01' and '2999-12-31';

-- Ejemplo de correccion (la nota del pedido dice "cita Jueves 17 de Diciembre"):
-- update public.pedidos set fecha_estimada = '2026-12-17' where id = 'PX000122002';

-- PASO 2 ---------------------------------------------------------------------
alter table public.pedidos drop constraint if exists pedidos_fechas_en_rango;
alter table public.pedidos add constraint pedidos_fechas_en_rango check (
      (fecha_creacion is null or fecha_creacion between '2000-01-01' and '2999-12-31')
  and (fecha_pedido   is null or fecha_pedido   between '2000-01-01' and '2999-12-31')
  and (fecha_estimada is null or fecha_estimada between '2000-01-01' and '2999-12-31')
  and (fecha_despacho is null or fecha_despacho between '2000-01-01' and '2999-12-31')
  and (fecha_real     is null or fecha_real     between '2000-01-01' and '2999-12-31')
) not valid;

-- Comprobacion: debe salir pedidos_fechas_en_rango.
select conname, convalidated from pg_constraint
where conrelid = 'public.pedidos'::regclass and conname = 'pedidos_fechas_en_rango';

-- PASO 3 (opcional, cuando el paso 1 ya no devuelva filas) -------------------
-- alter table public.pedidos validate constraint pedidos_fechas_en_rango;
