-- ---------------------------------------------------------------------------
-- Correo a los operadores con cada devolucion nueva.
--
-- devoluciones.aviso_operativo_at: cuando se envio el aviso. La funcion
-- enviar-correo-devolucion solo envia si esta vacio, asi una devolucion no
-- puede disparar el correo dos veces. Si el envio falla, la funcion lo vuelve
-- a dejar vacio para poder reintentar.
--
-- Los destinatarios son los mismos del aviso de recogidas: los usuarios con
-- rol operador y correo registrado en Usuarios (docs/recogidas_correo_operativo.sql).
--
-- Correr en los dos proyectos ANTES de publicar la funcion.
-- Es seguro correrlo mas de una vez.
-- ---------------------------------------------------------------------------

alter table public.devoluciones add column if not exists aviso_operativo_at timestamptz;

-- Las devoluciones que ya existen no se avisan: quedan marcadas como avisadas
-- para que nadie mande por error correos de devoluciones viejas.
update public.devoluciones
   set aviso_operativo_at = coalesce(created_at, now())
 where aviso_operativo_at is null;

-- Comprobacion: debe salir la columna y 0 devoluciones sin marcar.
select
  exists (select 1 from information_schema.columns
           where table_schema = 'public' and table_name = 'devoluciones'
             and column_name = 'aviso_operativo_at') as columna_lista,
  (select count(*) from public.devoluciones where aviso_operativo_at is null) as sin_marcar;
