-- Cancelacion del resumen diario de pedidos por asesor (correo a las auxiliares).
-- Correr solo donde se haya instalado (staging). En produccion nunca se instalo:
-- si se corre alla no pasa nada.

-- 1. Quitar el envio programado (lunes a sabado 6 p. m.).
select cron.unschedule(jobid) from cron.job where jobname = 'resumen-pedidos-asesores';

-- 2. Borrar los secretos que usaba.
delete from vault.secrets where name in ('resumen_asesores_url', 'resumen_asesores_secret');

-- 3. Comprobar: las dos consultas deben devolver 0.
select count(*) as tareas from cron.job where jobname = 'resumen-pedidos-asesores';
select count(*) as secretos from vault.secrets where name in ('resumen_asesores_url', 'resumen_asesores_secret');
