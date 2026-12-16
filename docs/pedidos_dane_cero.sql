-- ---------------------------------------------------------------------------
-- Codigos DANE sin el cero inicial (5001 en vez de 05001).
--
-- Excel le quita el cero a los codigos de Antioquia (05xxx) y Atlantico (08xxx)
-- cuando abre o guarda un plano. Esos pedidos quedaron con un codigo de 4
-- digitos que no esta en el catalogo de ciudades: salen como numero en el
-- filtro de ciudad, sin nombre de ciudad y sin promesa de servicio.
--
-- La app ya completa el cero en los cargues planos. Este archivo corrige lo
-- que ya esta guardado. Correr en staging y en produccion.
-- ---------------------------------------------------------------------------

-- PASO 1: revisar. Cuantos registros tienen el codigo incompleto y a que
-- ciudad quedarian. Si "ciudad_corregida" sale vacia, ese codigo tampoco
-- existe con el cero y hay que revisarlo a mano.
select 'pedidos destino' as donde, p.ciudad_codigo as codigo_actual,
       lpad(p.ciudad_codigo, 5, '0') as codigo_corregido, c.name as ciudad_corregida,
       count(*) as registros
  from public.pedidos p
  left join public.ciudades c on c.code = lpad(p.ciudad_codigo, 5, '0')
 where p.ciudad_codigo ~ '^\d{1,4}$'
 group by 1, 2, 3, 4
union all
select 'pedidos origen', p.ciudad_origen_codigo, lpad(p.ciudad_origen_codigo, 5, '0'), c.name, count(*)
  from public.pedidos p
  left join public.ciudades c on c.code = lpad(p.ciudad_origen_codigo, 5, '0')
 where p.ciudad_origen_codigo ~ '^\d{1,4}$'
 group by 1, 2, 3, 4
union all
select 'devoluciones', d.ciudad_codigo, lpad(d.ciudad_codigo, 5, '0'), c.name, count(*)
  from public.devoluciones d
  left join public.ciudades c on c.code = lpad(d.ciudad_codigo, 5, '0')
 where d.ciudad_codigo ~ '^\d{1,4}$'
 group by 1, 2, 3, 4
union all
select 'catalogo de ciudades', c.code, lpad(c.code, 5, '0'), c.name, 1
  from public.ciudades c
 where c.code ~ '^\d{1,4}$'
order by 1, 2;

-- PASO 2: corregir. Completa el cero y llena el nombre de la ciudad desde el
-- catalogo cuando el pedido no lo tiene. Va en una transaccion: si algo falla,
-- no se cambia nada. Correr el bloque completo, desde begin hasta commit.
--
-- La mayoria de estos pedidos ya estan entregados, y el trigger
-- prevent_closed_pedido_changes no deja modificar un pedido entregado. Por eso
-- se apaga solo mientras dura la correccion y se vuelve a encender antes del
-- commit (igual que en corregir_pedido_cerrado.sql). Como todo va dentro de la
-- transaccion, si algo falla el trigger queda encendido como estaba. Solo se
-- cambia el codigo y el nombre de la ciudad; la auditoria registra el cambio.
--
-- Nota: la regla de fechas (pedidos_fechas_en_rango) revisa cada pedido que se
-- actualiza. Si un pedido de estos tuviera una fecha fuera de rango, el paso
-- fallaria; en ese caso, corrige primero esa fecha (paso 1 de
-- pedidos_fechas_rango.sql).
begin;

alter table public.pedidos disable trigger trg_prevent_closed_pedido_changes;

update public.pedidos p
   set ciudad_codigo = lpad(p.ciudad_codigo, 5, '0'),
       ciudad_nombre = coalesce(nullif(trim(p.ciudad_nombre), ''), c.name, p.ciudad_nombre)
  from public.ciudades c
 where p.ciudad_codigo ~ '^\d{1,4}$'
   and c.code = lpad(p.ciudad_codigo, 5, '0');

update public.pedidos p
   set ciudad_origen_codigo = lpad(p.ciudad_origen_codigo, 5, '0'),
       ciudad_origen_nombre = coalesce(nullif(trim(p.ciudad_origen_nombre), ''), c.name, p.ciudad_origen_nombre)
  from public.ciudades c
 where p.ciudad_origen_codigo ~ '^\d{1,4}$'
   and c.code = lpad(p.ciudad_origen_codigo, 5, '0');

alter table public.pedidos enable trigger trg_prevent_closed_pedido_changes;

update public.devoluciones d
   set ciudad_codigo = lpad(d.ciudad_codigo, 5, '0')
  from public.ciudades c
 where d.ciudad_codigo ~ '^\d{1,4}$'
   and c.code = lpad(d.ciudad_codigo, 5, '0');

commit;

-- PASO 3: comprobar. Si el paso 2 fallo a la mitad y no estas seguro, revisa
-- tambien que el trigger quedo encendido (tgenabled = 'O'):
--   select tgname, tgenabled from pg_trigger where tgname = 'trg_prevent_closed_pedido_changes';
-- Debe salir 0 en las dos columnas (o solo los codigos que
-- el paso 1 mostro sin ciudad, que hay que revisar a mano).
select
  (select count(*) from public.pedidos where ciudad_codigo ~ '^\d{1,4}$') as pedidos_destino_incompletos,
  (select count(*) from public.pedidos where ciudad_origen_codigo ~ '^\d{1,4}$') as pedidos_origen_incompletos;
