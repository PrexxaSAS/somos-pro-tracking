import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../../supabase';
import { leerTextoCsv, filasCsv, descargarCSV } from '../../utils/files';
import { imprimirHTML } from '../../utils/imprimir';
import { P } from '../../Constants';
import { T, tarjeta } from '../../design/tokens';
import { Plus, Printer, Trash2, Upload, Check, X, RefreshCw, Mail, Clock, FolderOpen, FileX, FileCheck, AlertCircle, ArrowRight, Download, Building2, Calendar, Undo2 } from 'lucide-react';
import {
 Pagina, Encabezado, Indicadores, BarraFiltros, BarraSeleccion, Buscador, SelectFiltro,
 Segmentado, Paginador, TablaDesplazable, usePaginacion, FiltroFechas,
 PieTabla, th, td, tdCifra, mono, chipMono, botonBarra, botonFila, botonPrincipal, iconoAccion,
} from '../../components/ui/listas';
import {
 ModalForm, ModalGestion, Seccion, FranjaInfo, Resumen, Fila, Texto, Selector, AreaTexto,
 CasillaNovedad,
} from '../../components/ui/formularios';
import { hoyLocal, hoyMas, limitesFecha, limitesInstante, FECHA_MIN, FECHA_MAX } from '../../utils/fechas';
import { useEsMovil } from '../../design/responsive';

// ── Colores verdes ─────────────────────────────────────────────────────────────
// ── Helpers ────────────────────────────────────────────────────────────────────
const fCOP = n => new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',minimumFractionDigits:0}).format(n||0);
const fFecha = d => { if(!d) return '—'; const f = new Date(d); return isNaN(f)?'—':f.toLocaleDateString('es-CO'); };
// cortes_programados.fecha es una fecha sola ("2026-09-25"), y asi la lee Date
// como medianoche UTC: en Colombia eso cae el dia anterior. Se ancla al mediodia
// para que el dia mostrado sea el que dice la cadena.
const fFechaDia = d => { if(!d) return '—'; const f = new Date(String(d).slice(0,10)+'T12:00:00'); return isNaN(f)?'—':f.toLocaleDateString('es-CO'); };
const fFechaHora = d => { if(!d) return '—'; const f = new Date(d); return isNaN(f)?'—':f.toLocaleString('es-CO'); };

// Por donde va un pedido ya aprobado. El camino es siempre el mismo: se le
// asigna un corte y en logistica se imprime. (Ya no se transmite al TMS: el
// pedido pasa a Pedidos de logistica en cuanto se aprueba.) Vive
// aqui porque lo dicen dos pantallas, la de cartera y la de consultas, y antes
// cada una contaba una version distinta: consultas decia "En espera de corte"
// para todo lo aprobado, aunque el corte ya estuviera asignado.
const etapaCartera = (p) => {
  if(p.estado_impresion==='impreso') return {corto:'Impreso', label:'Impreso — En picking', color:T.color.marca};
  if(p.fecha_corte)                  return {corto:'En corte', label:'Aprobado — En corte', color:T.color.bien};
  return {corto:'Sin corte', label:'Aprobado — En espera de corte', color:T.color.ojo};
};

const ESTADOS_CARTERA = {
  pendiente:       {label:"Pendiente",       color:T.color.ojo,  bg:T.color.ojoSuave},
  preaprobado:     {label:"Preaprobado",     color:T.color.bien, bg:T.color.bienSuave},
  // Ya no se produce: la cartera vencida se elimino. Se conserva la etiqueta
  // para que los pedidos que quedaron con ese estado se sigan leyendo bien.
  cartera_vencida: {label:"Cartera vencida", color:T.color.mal,  bg:T.color.malSuave},
  aprobado:        {label:"Aprobado",        color:T.color.info, bg:T.color.infoSuave},
  rechazado:       {label:"Rechazado",       color:T.color.tinta3, bg:T.color.superficie3},
  // Logistica lo devolvio al asesor por falta de informacion; lo corrige su
  // auxiliar en Pedidos devueltos (docs/cartera_devolucion_logistica.sql).
  devuelto:        {label:"Devuelto al asesor", color:T.color.ojo, bg:T.color.ojoSuave},
};


// El DANE de municipio son 5 digitos: 2 de departamento y 3 de municipio. El
// plano puede traerlo sin el cero de la izquierda ("5380") o con el
// corregimiento pegado ("05001001"); si se guarda tal cual, no cruza contra
// ciudades ni contra promesas_servicio y el pedido se queda sin nombre de
// ciudad, sin fecha estimada y, en el origen, sin sede que le asigne corte.
const dane5 = (v) => {
  const d = String(v||'').replace(/[^0-9]/g,'');
  if(!d) return '';
  return d.length < 5 ? d.padStart(5,'0') : d.slice(0,5);
};

// ── Consolidado de un corte ─────────────────────────────────────────────────────
// Lo que se imprime de un corte: las lineas de todos sus pedidos agrupadas por
// bodega, dentro de cada bodega por linea de negocio (L_Neg_Med) y dentro de
// cada linea por referencia, con las unidades sumadas. Es la hoja de
// alistamiento: cuanto sacar de cada producto en cada bodega.
export const consolidarCorte = (pedidos) => {
  const bodegas = {};
  for (const p of pedidos || []) {
    for (const l of p.pedidos_cartera_detalle || []) {
      const bod = String(l.bodega || '').trim() || 'Sin bodega';
      const lin = String(l.linea || '').trim() || 'Sin línea';
      const ref = String(l.referencia || '').trim() || 'Sin referencia';
      const b = bodegas[bod] || (bodegas[bod] = {});
      const li = b[lin] || (b[lin] = {});
      const r = li[ref] || (li[ref] = { referencia: ref, descripcion: String(l.descripcion || '').trim(), unidades: 0 });
      r.unidades += Number(l.cantidad_pedida) || 0;
    }
  }
  const orden = (a, b) => a.localeCompare(b, 'es', { numeric: true });
  const suma = (xs) => xs.reduce((s, x) => s + x.unidades, 0);
  return Object.keys(bodegas).sort(orden).map(bodega => {
    const lineas = Object.keys(bodegas[bodega]).sort(orden).map(linea => {
      const refs = Object.values(bodegas[bodega][linea]).sort((a, b) => orden(a.referencia, b.referencia));
      return { linea, refs, unidades: suma(refs) };
    });
    return { bodega, lineas, unidades: suma(lineas) };
  });
};

const escHTML = (v) => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Numeros de pedido, de los ids de cartera dados, que al aprobarse ya existian
// en Pedidos (marca ya_en_produccion, docs/cartera_ya_en_produccion.sql). Si la
// base aun no tiene esa columna devuelve [] en vez de fallar: es solo un aviso.
export const yaEstabanEnPedidos = async (ids) => {
  const numeros = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await supabase.from('pedidos_cartera').select('numero_pedido')
      .eq('ya_en_produccion', true).in('id', ids.slice(i, i + 100));
    if (error) return [];
    (data || []).forEach(x => numeros.push(x.numero_pedido));
  }
  return numeros;
};

// ── Asignar corte ──────────────────────────────────────────────────────────────
// La regla, en un solo sitio (crearAsignadorCortes): la sede sale del DANE de
// origen; el pedido toma el primer corte que no haya pasado, este abierto y
// TENGA CUPO, buscando hoy, luego manana, y asi dia por dia. Antes, si los
// cortes de hoy estaban llenos, el pedido caia en el primer corte de manana sin
// mirar su cupo, y un corte de 23 terminaba con 125 pedidos.
//
// asignarCorte es el caso de un solo pedido (aprobar en Gestion).
export const asignarCorte = async (daneOrigen) => {
  const asignador = await crearAsignadorCortes();
  const corte = await asignador.asignar(daneOrigen);
  await asignador.guardar();
  return corte;
};

// Cuantos dias hacia adelante se busca cupo antes de rendirse. Un mes de
// cortes llenos no deberia pasar; si pasa, el pedido queda sin corte y el
// resultado del cargue lo cuenta como "sin sede", para que alguien lo mire.
const DIAS_BUSQUEDA_CORTE = 30;

// ── Asignar cortes a muchos pedidos (el cargue) ──────────────────────────────
// Las sedes se leen una vez, cada corte programado se busca (o se crea) una
// vez, y los cupos usados se cuentan en memoria y se guardan al final con
// guardar(), sumandolos a lo que el corte tenga en ese momento.
export const crearAsignadorCortes = async () => {
  const ahora = new Date();
  const {data:sedesAll} = await supabase.from('sedes').select('*, cortes_sede(*)').eq('activa',true);
  const sedes = sedesAll || [];
  const programados = {}; // "sede|corte|fecha" -> {cp, usados} o null

  const programado = async (sede, cs, fecha) => {
    const k = `${sede.id}|${cs.id}|${fecha}`;
    if (k in programados) return programados[k];
    let {data:cp} = await supabase.from('cortes_programados')
      .select('*').eq('sede_id',sede.id).eq('corte_sede_id',cs.id).eq('fecha',fecha).maybeSingle();
    if (!cp) {
      const {data:nuevo} = await supabase.from('cortes_programados').insert({
        sede_id:sede.id, corte_sede_id:cs.id, fecha,
        hora_corte:cs.hora_corte, capacidad_max:cs.capacidad_corte,
        pedidos_asignados:0, estado:'abierto'
      }).select().single();
      cp = nuevo;
    }
    programados[k] = cp ? { cp, usados:0 } : null;
    return programados[k];
  };

  const asignar = async (daneOrigen) => {
    if (!daneOrigen) return null;
    const daneNorm = daneOrigen.trim().padStart(5,'0');
    const sede = sedes.find(s => String(s.dane_code||'').trim().padStart(5,'0') === daneNorm);
    if (!sede) return null;
    // Por hora y no por la columna "orden", que digitaba una persona.
    const cortesOrdenados = (sede.cortes_sede||[]).slice()
      .sort((a,b)=>String(a.hora_corte||'').localeCompare(String(b.hora_corte||'')));
    if (cortesOrdenados.length === 0) return null;

    for (let d = 0; d < DIAS_BUSQUEDA_CORTE; d++) {
      const fecha = hoyMas(d);
      for (const cs of cortesOrdenados) {
        if (new Date(fecha+'T'+cs.hora_corte) <= ahora) continue;
        const e = await programado(sede, cs, fecha);
        if (e && e.cp.estado==='abierto' && e.cp.pedidos_asignados + e.usados < e.cp.capacidad_max) {
          e.usados++;
          return {corteId:e.cp.id, fechaCorte:new Date(fecha+'T'+cs.hora_corte).toISOString(), sedeNombre:sede.nombre, horaCorte:cs.hora_corte};
        }
      }
    }
    return null;
  };

  // Se relee el contador justo antes de sumar, por si otra persona cargo o
  // aprobo pedidos en ese corte mientras tanto.
  const guardar = async () => {
    for (const e of Object.values(programados)) {
      if (!e || !e.usados) continue;
      const {data:actual} = await supabase.from('cortes_programados').select('pedidos_asignados').eq('id',e.cp.id).maybeSingle();
      const base = actual ? (actual.pedidos_asignados||0) : e.cp.pedidos_asignados;
      await supabase.from('cortes_programados').update({pedidos_asignados: base + e.usados}).eq('id',e.cp.id);
    }
  };

  return { asignar, guardar };
};

// ── Enviar correo de rechazo ───────────────────────────────────────────────────
// Sale del servidor por el SMTP de la empresa (supabase/functions/
// enviar-correo-rechazo). Se manda solo el id: el destinatario y el texto los
// busca la funcion en la base. Devuelve el mensaje para el aviso en pantalla.
const enviarCorreoRechazo = async (pedidoId) => {
  try {
    const { data, error } = await supabase.functions.invoke('enviar-correo-rechazo', { body: { pedido_id: pedidoId } });
    if (error) {
      let detalle = error.message;
      try { const cuerpo = await error.context?.json(); if (cuerpo?.error) detalle = cuerpo.error; } catch { /* sin cuerpo */ }
      return { ok: false, texto: `no se pudo enviar el correo: ${detalle}` };
    }
    if (data?.enviado) return { ok: true, texto: `correo enviado a ${data.para}` };
    const razones = {
      sin_vendedor: 'el pedido no trae vendedor: no se envió correo',
      asesor_no_registrado: 'el vendedor no está en Asesores: no se envió correo',
      asesor_sin_correo: 'el asesor no tiene correo: no se envió',
      error_smtp: `no se pudo enviar el correo${data?.detalle ? `: ${data.detalle}` : ''}`,
    };
    return { ok: data?.razon !== 'error_smtp', texto: razones[data?.razon] || 'no se envió el correo' };
  } catch (e) {
    return { ok: false, texto: `no se pudo enviar el correo: ${e.message}` };
  }
};

// ── Componentes base ───────────────────────────────────────────────────────────
function BadgeEstado({estado}) {
  const e = ESTADOS_CARTERA[estado]||ESTADOS_CARTERA.pendiente;
  return <span style={{background:e.bg,color:e.color,border:`1px solid ${e.color}40`,borderRadius:20,padding:"3px 10px",fontSize:11,fontWeight:700,whiteSpace:"nowrap"}}>{e.label}</span>;
}

// ── Sidebar ────────────────────────────────────────────────────────────────────
// ── LOGIN ──────────────────────────────────────────────────────────────────────
// ── Límites de una sede ────────────────────────────────────────────────────────
// Cortes por dia, capacidad por dia y ultimo corte son el techo de los cortes de
// la sede: cuantos puede tener, cuantos pedidos pueden sumar entre todos y hasta
// que hora. Antes solo se guardaban y nadie los miraba, asi que una sede de 3
// cortes y 50 pedidos admitia 5 cortes de 40 despues de las 4 p.m.
const hhmm = (h) => String(h || '').slice(0, 5);

const limitesSede = (sede) => ({
  cortes: parseInt(sede?.num_cortes) || 0,
  capacidad: parseInt(sede?.capacidad_dia) || 0,
  ultimo: hhmm(sede?.hora_ultimo_corte),
});

// Por que no cabe un corte nuevo en la sede, o null si cabe.
export const razonCorteNoCabe = (sede, cortes, hora, capacidad) => {
  const lim = limitesSede(sede);
  const suma = cortes.reduce((a, c) => a + (parseInt(c.capacidad_corte) || 0), 0);
  if (lim.cortes && cortes.length >= lim.cortes)
    return `La sede admite ${lim.cortes} ${lim.cortes === 1 ? 'corte' : 'cortes'} por día y ya los tiene. Elimina uno o sube "Cortes por día" en la sede.`;
  if (cortes.some(c => hhmm(c.hora_corte) === hhmm(hora)))
    return `Ya hay un corte a las ${hhmm(hora)}.`;
  if (lim.ultimo && hhmm(hora) > lim.ultimo)
    return `El último corte de la sede es a las ${lim.ultimo}; este no puede ser más tarde.`;
  if (lim.capacidad && suma + capacidad > lim.capacidad)
    return `La capacidad por día es ${lim.capacidad} y los cortes ya suman ${suma}: a este le caben máximo ${Math.max(0, lim.capacidad - suma)}.`;
  return null;
};

// Por que la sede no puede quedar con esos limites, dados los cortes que ya tiene.
export const razonSedeNoCabe = (datos, cortes) => {
  if (!cortes.length) return null;
  const suma = cortes.reduce((a, c) => a + (parseInt(c.capacidad_corte) || 0), 0);
  const tarde = cortes.map(c => hhmm(c.hora_corte)).sort().pop();
  if (cortes.length > datos.num_cortes)
    return `La sede ya tiene ${cortes.length} cortes; "Cortes por día" no puede ser menor. Elimina cortes primero.`;
  if (suma > datos.capacidad_dia)
    return `Los cortes ya suman ${suma} pedidos; "Capacidad por día" no puede ser menor.`;
  if (datos.hora_ultimo_corte && tarde > hhmm(datos.hora_ultimo_corte))
    return `Ya hay un corte a las ${tarde}; "Último corte" no puede ser más temprano.`;
  return null;
};

// Una linea con lo usado frente al limite: "2 de 3 cortes · 40 de 50 pedidos · hasta las 16:00".
function UsoSede({ sede, cortes }) {
  const lim = limitesSede(sede);
  const suma = cortes.reduce((a, c) => a + (parseInt(c.capacidad_corte) || 0), 0);
  const lleno = (lim.cortes && cortes.length >= lim.cortes) || (lim.capacidad && suma >= lim.capacidad);
  return (
    <div style={{ fontSize: 12.5, color: lleno ? T.color.ojo : T.color.tinta3, fontWeight: lleno ? 600 : 400 }}>
      {`${cortes.length} de ${lim.cortes || '—'} cortes · ${suma} de ${lim.capacidad || '—'} pedidos por día · hasta las ${lim.ultimo || '—'}`}
    </div>
  );
}

// ── GESTIÓN SEDES ──────────────────────────────────────────────────────────────
export function GestionSedes({showToast}) {
  const esMovil = useEsMovil();
  const [sedes,     setSedes]     = useState([]);
  const [menuSede, setMenuSede] = useState(null);
  const [modSede,   setModSede]   = useState(null); // null=cerrado, {}=nueva, {id...}=editar
  const [modCortes, setModCortes] = useState(null); // sede para gestionar cortes
  const [carg,      setCarg]      = useState(false);
  const vacio = {nombre:'',municipio:'',dane_code:'',capacidad_dia:'50',hora_ultimo_corte:'16:00',num_cortes:'3',activa:true};
  const [form, setForm] = useState(vacio);
  const f = k => v => setForm(p=>({...p,[k]:v}));

  const cargar = async () => {
    const {data} = await supabase.from('sedes').select('*, cortes_sede(*)').order('nombre');
    setSedes(data||[]);
  };
  useEffect(()=>{cargar();},[]);

  const guardar = async () => {
    if(!form.nombre||!form.municipio||!form.dane_code){showToast("Completa todos los campos","error");return;}
    setCarg(true);
    const datos = {nombre:form.nombre.trim(),municipio:form.municipio.trim(),dane_code:form.dane_code.trim(),
      capacidad_dia:parseInt(form.capacidad_dia)||50,hora_ultimo_corte:form.hora_ultimo_corte,
      num_cortes:parseInt(form.num_cortes)||3,activa:form.activa};
    // Al editar, los limites no pueden quedar por debajo de los cortes que ya hay.
    if(form.id){
      const {data:actuales} = await supabase.from('cortes_sede').select('hora_corte,capacidad_corte').eq('sede_id',form.id);
      const razon = razonSedeNoCabe(datos, actuales||[]);
      if(razon){showToast(razon,"error");setCarg(false);return;}
    }
    const {error} = form.id
      ? await supabase.from('sedes').update(datos).eq('id',form.id)
      : await supabase.from('sedes').insert(datos);
    if(error){showToast("Error: "+error.message,"error");}
    else{showToast(form.id?"✓ Sede actualizada":"✓ Sede creada","success");setModSede(null);setForm(vacio);cargar();}
    setCarg(false);
  };

  const eliminar = async (id,nombre) => {
    if(!window.confirm(`¿Eliminar sede "${nombre}"? Se eliminarán también sus cortes configurados.`))return;
    const {error} = await supabase.from('sedes').delete().eq('id',id);
    if(error)showToast("Error: "+error.message,"error");
    else{showToast("Sede eliminada","info");cargar();}
  };

  return (
   <Pagina>
    {esMovil ? <header style={{display:'flex',alignItems:'flex-end',justifyContent:'space-between',gap:10}}>
     <div><div style={{fontSize:12,color:T.color.tinta3}}>{sedes.length} sedes · {sedes.filter(x=>x.activa).length} activas · {sedes.reduce((a,x)=>a+Number(x.capacidad_dia||0),0)} pedidos/día</div>
      <h1 style={{...T.texto.titulo,fontSize:23,margin:0}}>Sedes y cortes</h1></div>
     <button aria-label="Nueva sede" onClick={()=>{setForm(vacio);setModSede({});}} style={{...botonPrincipal,width:38,height:38,padding:0,display:'grid',placeItems:'center'}}><Plus size={20}/></button>
    </header> : <Encabezado
     titulo="Sedes y cortes"
     descripcion="Puntos de despacho con su capacidad y sus horarios de corte"
     acciones={
      <button onClick={()=>{setForm(vacio);setModSede({});}} style={botonPrincipal}>
       <Plus size={16}/> Nueva sede
      </button>
     }
    />}

    {!esMovil && <Indicadores items={[
     { label:"Sedes", valor:sedes.length, color:T.color.marca, destacado:true },
     { label:"Activas", valor:sedes.filter(x=>x.activa).length, color:T.color.bienPunto },
     { label:"Capacidad por dia", valor:sedes.reduce((a,x)=>a+Number(x.capacidad_dia||0),0), color:T.color.infoPunto },
    ]}/>}

    {esMovil ? <div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:8}}>
     {sedes.length===0 && <div style={{...tarjeta,padding:24,textAlign:'center',color:T.color.tinta3}}>No hay sedes registradas.</div>}
     {sedes.map(x=><article key={x.id} style={{...tarjeta,padding:'12px 13px',opacity:x.activa?1:.65}}>
      <div style={{display:'flex',alignItems:'center',gap:10}}>
       <span style={{width:36,height:36,borderRadius:10,display:'grid',placeItems:'center',background:T.color.marcaSuave,color:T.color.marca,flexShrink:0}}>▣</span>
       <div style={{minWidth:0,flex:1}}><strong style={{fontSize:13.5}}>{x.nombre}</strong><div style={{fontSize:11.5,color:T.color.tinta3}}>{x.municipio} · DANE {x.dane_code}</div></div>
       <span style={{fontSize:11,color:x.activa?T.color.bien:T.color.tinta3,whiteSpace:'nowrap'}}>● {x.activa?'Activa':'Inactiva'}</span>
      </div>
      <div style={{display:'flex',gap:5,overflowX:'auto',marginTop:11,paddingBottom:3}}>
       {(x.cortes_sede||[]).length ? x.cortes_sede.slice().sort((a,b)=>String(a.hora_corte).localeCompare(String(b.hora_corte))).map(c=><span key={c.id} style={{background:T.color.superficie2,border:`1px solid ${T.color.borde}`,borderRadius:5,padding:'3px 6px',fontSize:11.5,whiteSpace:'nowrap'}}><strong>{String(c.hora_corte).slice(0,5)}</strong> · {c.capacidad_corte}</span>) : <span style={{fontSize:11.5,color:T.color.ojo}}>⚠ Sin cortes configurados</span>}
      </div>
      <div style={{borderTop:`1px solid ${T.color.divisor}`,marginTop:8,paddingTop:9,display:'flex',alignItems:'center',gap:6}}>
       <span style={{flex:1,fontSize:11.5,color:T.color.tinta3}}>{x.capacidad_dia} pedidos/día</span>
       <div style={{position:'relative'}}><button aria-label={`Opciones de ${x.nombre}`} onClick={()=>setMenuSede(menuSede===x.id?null:x.id)} style={{...botonBarra,padding:'6px 10px'}}>···</button>
        {menuSede===x.id&&<div style={{position:'absolute',right:0,bottom:'100%',zIndex:20,...tarjeta,padding:5,minWidth:110,boxShadow:T.sombra.flotante}}>
         <button onClick={()=>{setForm({...x,capacidad_dia:String(x.capacidad_dia),num_cortes:String(x.num_cortes)});setModSede(x);setMenuSede(null);}} style={{...botonBarra,width:'100%',justifyContent:'center',border:'none'}}>Editar</button>
         <button onClick={()=>{eliminar(x.id,x.nombre);setMenuSede(null);}} style={{...botonBarra,width:'100%',justifyContent:'center',border:'none',color:T.color.mal}}>Eliminar</button>
        </div>}
       </div>
       <button onClick={()=>setModCortes(x)} style={{...botonBarra,padding:'6px 9px',background:T.color.marcaSuave,color:T.color.marca,border:'none'}}>◷ Cortes</button>
      </div>
     </article>)}
    </div> : <section style={{ ...tarjeta, overflow:"hidden" }}>
     {sedes.length === 0 ? (
      <div style={{ padding:48, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
       No hay sedes registradas. Agrega la primera para poder programar cortes.
      </div>
     ) : (
      <TablaDesplazable>
       <table style={{ width:"100%", borderCollapse:"collapse", minWidth:820 }}>
        <thead>
         <tr>
          <th style={th}>Sede</th>
          <th style={th}>DANE</th>
          <th style={{...th, textAlign:"right"}}>Capacidad/dia</th>
          <th style={{...th, textAlign:"right"}}>Cortes</th>
          <th style={th}>Ultimo corte</th>
          <th style={th}>Estado</th>
          <th style={{...th, textAlign:"right"}}>Acciones</th>
         </tr>
        </thead>
        <tbody>
         {sedes.map(x => (
          <tr key={x.id}>
           <td style={{ ...td, fontWeight:600, color:T.color.tinta }}>
            <div>{x.nombre}</div>
            <div style={{ ...T.texto.meta, color:T.color.tinta3, fontWeight:400 }}>{x.municipio}</div>
           </td>
           <td style={td}><span style={chipMono}>{x.dane_code}</span></td>
           <td style={tdCifra}>{x.capacidad_dia}</td>
           <td style={tdCifra}>{x.num_cortes}</td>
           <td style={td}>{x.hora_ultimo_corte}</td>
           <td style={td}>
            <span style={{
             display:"inline-flex", alignItems:"center", gap:6, padding:"3px 10px",
             borderRadius:T.radio.pastilla, fontSize:12, fontWeight:600,
             background: x.activa ? T.color.bienSuave : T.color.neutroSuave,
             color: x.activa ? T.color.bien : T.color.tinta3,
            }}>
             <span style={{ width:6, height:6, borderRadius:3, background: x.activa ? T.color.bienPunto : T.color.neutroPunto }}/>
             {x.activa ? "Activa" : "Inactiva"}
            </span>
           </td>
           <td style={{ ...td, textAlign:"right" }}>
            <div style={{ display:"inline-flex", gap:6, alignItems:"center" }}>
             <button style={botonFila} onClick={()=>setModCortes(x)}>Cortes</button>
             <button style={botonFila}
              onClick={()=>{setForm({...x, capacidad_dia:String(x.capacidad_dia), num_cortes:String(x.num_cortes)}); setModSede(x);}}>
              Editar
             </button>
             <button title="Eliminar sede" onClick={()=>eliminar(x.id, x.nombre)}
              style={{ ...iconoAccion, color:T.color.mal }}><Trash2 size={15}/></button>
            </div>
           </td>
          </tr>
         ))}
        </tbody>
       </table>
      </TablaDesplazable>
     )}
    </section>}

    {modSede && (
     <ModalForm
      titulo={form.id ? "Editar sede" : "Nueva sede"}
      descripcion="Punto de despacho con su capacidad diaria"
      ancho="M"
      onClose={()=>setModSede(null)}
      onPrimario={guardar}
      guardando={carg}
      textoPrimario={form.id ? "Guardar cambios" : "Crear sede"}
     >
      <Texto label="Nombre de la sede" obligatorio valor={form.nombre} onChange={f("nombre")} placeholder="CEDI La Estrella" />
      <Fila>
       <Texto label="Municipio" valor={form.municipio} onChange={f("municipio")} placeholder="La Estrella" />
       <Texto label="Codigo DANE" mono valor={form.dane_code} onChange={f("dane_code")} placeholder="05380" />
      </Fila>
      <Fila columnas={3}>
       <Texto label="Capacidad por dia" tipo="number" valor={form.capacidad_dia} onChange={f("capacidad_dia")} />
       <Texto label="Cortes por dia" tipo="number" valor={form.num_cortes} onChange={f("num_cortes")} />
       <Texto label="Ultimo corte" tipo="time" valor={form.hora_ultimo_corte} onChange={f("hora_ultimo_corte")} />
      </Fila>
      <CasillaNovedad marcada={!form.activa} onChange={v=>f("activa")(!v)}>
       Sede inactiva (no recibe pedidos nuevos)
      </CasillaNovedad>
     </ModalForm>
    )}

    {modCortes && <ModalCortes sede={modCortes} onClose={()=>{setModCortes(null);cargar();}} showToast={showToast} onCambiar={cargar}/>}
   </Pagina>
  );
}

export function ModalCortes({sede,onClose,showToast,onCambiar}) {
  const esMovil = useEsMovil();
  const [cortes, setCortes] = useState([]);
  // Sin "orden": el orden de un corte es su hora. La columna sigue en la base
  // con su valor por defecto, pero ya nadie la lee.
  const [form,   setForm]   = useState({hora_corte:'09:00',capacidad_corte:'20'});
  const f = k => v => setForm(p=>({...p,[k]:v}));
  const [carg, setCarg] = useState(false);

  const cargar = async () => {
    const {data} = await supabase.from('cortes_sede').select('*').eq('sede_id',sede.id).order('hora_corte');
    setCortes(data||[]);
  };
  useEffect(()=>{cargar();},[]);

  const agregar = async () => {
    if(!form.hora_corte||!form.capacidad_corte){showToast("Completa todos los campos","error");return;}
    const capacidad = parseInt(form.capacidad_corte)||0;
    if(capacidad<1){showToast("El máximo de pedidos del corte debe ser mayor que 0","error");return;}
    // Se revisa contra los cortes de la base, no contra la lista en pantalla,
    // por si otra persona agrego uno mientras tanto.
    setCarg(true);
    const {data:actuales} = await supabase.from('cortes_sede').select('hora_corte,capacidad_corte').eq('sede_id',sede.id);
    const razon = razonCorteNoCabe(sede, actuales||[], form.hora_corte, capacidad);
    if(razon){showToast(razon,"error");setCarg(false);return;}
    const {error} = await supabase.from('cortes_sede').insert({
      sede_id:sede.id,hora_corte:form.hora_corte,
      capacidad_corte:capacidad
    });
    if(error)showToast("Error: "+error.message,"error");
    else{showToast("✓ Corte agregado","success");setForm({hora_corte:'09:00',capacidad_corte:'20'});cargar();onCambiar?.();}
    setCarg(false);
  };

  // Sin cupo para otro corte: el boton se apaga y la linea de uso dice por que.
  const lim = limitesSede(sede);
  const sumaCortes = cortes.reduce((a,c)=>a+(parseInt(c.capacidad_corte)||0),0);
  const sinCupo = (lim.cortes && cortes.length>=lim.cortes) || (lim.capacidad && sumaCortes>=lim.capacidad);

  const eliminar = async (id) => {
    await supabase.from('cortes_sede').delete().eq('id',id);
    showToast("Corte eliminado","info");
    cargar();
    onCambiar?.();
  };

  if(esMovil) return <div style={{position:'fixed',inset:0,zIndex:150,background:'rgba(23,20,31,.45)',display:'flex',alignItems:'flex-end'}}>
   <div onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Cortes de ${sede.nombre}`} style={{width:'100%',boxSizing:'border-box',maxHeight:'85vh',overflowY:'auto',background:T.color.superficie,borderRadius:'20px 20px 0 0',padding:'9px 16px calc(16px + env(safe-area-inset-bottom, 0px))'}}>
    <div style={{width:36,height:4,background:T.color.tenue,borderRadius:4,margin:'0 auto 14px'}}/>
    <h2 style={{fontSize:17,margin:'0 0 2px'}}>Cortes · {sede.nombre}</h2>
    <p style={{fontSize:12,color:T.color.tinta3,margin:'0 0 6px'}}>Ordenados por hora. Se agregan y eliminan; no se editan.</p>
    <div style={{margin:'0 0 10px'}}><UsoSede sede={sede} cortes={cortes}/></div>
    {cortes.map(c=><div key={c.id} style={{display:'flex',alignItems:'center',gap:9,padding:'12px 0',borderBottom:`1px solid ${T.color.divisor}`,fontSize:13}}><Clock size={15} color={T.color.tinta3}/><strong style={{minWidth:54}}>{String(c.hora_corte).slice(0,5)}</strong><span style={{flex:1,color:T.color.tinta3}}>{c.capacidad_corte} pedidos máximo</span><button aria-label={`Eliminar corte ${c.hora_corte}`} onClick={()=>eliminar(c.id)} style={{border:'none',background:'transparent',color:T.color.tinta3}}><Trash2 size={16}/></button></div>)}
    {cortes.length===0&&<p style={{fontSize:13,color:T.color.tinta3}}>Esta sede aún no tiene cortes.</p>}
    <div style={{background:T.color.superficie2,borderRadius:10,padding:10,marginTop:12}}><div style={{fontSize:12,fontWeight:600,marginBottom:8}}>Agregar corte</div><div style={{display:'grid',gridTemplateColumns:'1fr 1fr auto',gap:6}}>
     <input aria-label="Hora del corte" type="time" value={form.hora_corte} onChange={e=>f('hora_corte')(e.target.value)} style={{minWidth:0,width:'100%',boxSizing:'border-box',padding:8,border:`1px solid ${T.color.borde2}`,borderRadius:8}}/>
     <input aria-label="Máximo de pedidos" type="number" min="1" value={form.capacidad_corte} onChange={e=>f('capacidad_corte')(e.target.value)} placeholder="Máx. pedidos" style={{minWidth:0,width:'100%',boxSizing:'border-box',padding:8,border:`1px solid ${T.color.borde2}`,borderRadius:8}}/>
     <button onClick={agregar} disabled={carg||sinCupo} aria-label="Agregar corte" style={{...botonPrincipal,padding:'0 11px',opacity:sinCupo?0.5:1,cursor:sinCupo?'not-allowed':'pointer'}}><Plus size={18}/></button>
    </div></div>
    <button onClick={onClose} style={{...botonBarra,width:'100%',justifyContent:'center',marginTop:12}}>Cerrar</button>
   </div>
  </div>;

  return (
   <ModalGestion
    titulo="Cortes de despacho"
    descripcion={sede.nombre}
    onClose={onClose}
    ancho="M"
    textoCancelar="Cerrar"
   >
    <UsoSede sede={sede} cortes={cortes}/>
    <Seccion titulo="Agregar corte"/>
    <div style={{
     display:"grid", gridTemplateColumns:"1fr 1fr auto", gap:10, alignItems:"end",
     background:T.color.superficie2, border:`1px solid ${T.color.borde}`,
     borderRadius:T.radio.control, padding:14,
    }}>
     <Texto label="Hora" tipo="time" valor={form.hora_corte} onChange={f("hora_corte")}/>
     <Texto label="Pedidos max." tipo="number" valor={form.capacidad_corte} onChange={f("capacidad_corte")} placeholder="20"/>
     <button onClick={agregar} disabled={carg||sinCupo} style={{ ...botonPrincipal, height:40, opacity:sinCupo?0.5:1, cursor:sinCupo?"not-allowed":"pointer" }}>
      <Plus size={15}/> Agregar
     </button>
    </div>

    <Seccion titulo={`Cortes configurados (${cortes.length})`}/>
    {cortes.length === 0 ? (
     <div style={{
      padding:28, textAlign:"center", fontSize:13, color:T.color.tinta3,
      border:`1px dashed ${T.color.borde2}`, borderRadius:T.radio.control,
     }}>Esta sede aun no tiene cortes configurados.</div>
    ) : (
     <div style={{ border:`1px solid ${T.color.borde}`, borderRadius:T.radio.tarjeta, overflow:"hidden" }}>
      <table style={{ width:"100%", borderCollapse:"collapse" }}>
       <thead>
        <tr>
         <th style={th}>Hora</th>
         <th style={{...th, textAlign:"right"}}>Pedidos max.</th>
         <th style={{...th, textAlign:"right", width:64}}></th>
        </tr>
       </thead>
       <tbody>
        {cortes.map(c => (
         <tr key={c.id}>
          <td style={td}><span style={chipMono}>{c.hora_corte}</span></td>
          <td style={tdCifra}>{c.capacidad_corte}</td>
          <td style={{ ...td, textAlign:"right" }}>
           <button title="Eliminar corte" onClick={()=>eliminar(c.id)}
            style={{ ...iconoAccion, color:T.color.mal }}><Trash2 size={15}/></button>
          </td>
         </tr>
        ))}
       </tbody>
      </table>
     </div>
    )}
   </ModalGestion>
  );
}

// ── GESTIÓN ASESORES ───────────────────────────────────────────────────────────
// soloCrear: el cliente agrega asesores pero no toca los que ya estan. La base
// tampoco se lo permite (la politica asesores_cliente_insert le da insert y nada
// mas); aqui se esconde lo que no puede hacer para que no descubra el limite
// cuando ya escribio el formulario.
export function GestionAsesores({showToast, soloCrear = false}) {
  // El cliente interno (soloCrear) crea y edita asesores, incluida su auxiliar
  // responsable (docs/cartera_asesores_cliente_editar.sql); no los borra ni
  // importa el CSV, que es un upsert masivo.
  const esMovil = useEsMovil();
  const [asesores, setAsesores] = useState([]);
  const [busq, setBusq] = useState('');
  const [menuAsesor, setMenuAsesor] = useState(null);
  const pagA = usePaginacion(asesores.length);
  const [modNuevo, setModNuevo] = useState(false);
  const [editando, setEditando] = useState(null);
  const vacio = {codigo:'',nombre:'',email:'',auxiliar_id:''};
  const [form, setForm] = useState(vacio);
  const f = k => v => setForm(p=>({...p,[k]:v}));
  const [carg, setCarg] = useState(false);
  const fileRef = useRef(null);
  // Auxiliar responsable: la usuaria cliente interno que corrige los pedidos que
  // logistica le devuelve a este asesor. Si se crea sin elegirla, quien lo crea
  // (si es cliente) queda asignada (lo hace la base).
  const [auxiliares, setAuxiliares] = useState([]);
  const nombreAuxiliar = (id) => auxiliares.find(u => u.id === id)?.nombre || '';

  const cargar = async () => {
    const {data} = await supabase.from('asesores').select('*').order('codigo');
    setAsesores(data||[]);
  };
  useEffect(()=>{
    cargar();
    // El cliente no puede leer usuarios: la lista sale de una funcion de la base
    // que solo da id y nombre. Si aun no existe, se lee la tabla (admin y cartera).
    supabase.rpc('listar_auxiliares').then(async ({data, error})=>{
      if(!error){ setAuxiliares(data||[]); return; }
      const r = await supabase.from('usuarios').select('id,nombre').eq('rol','cliente').order('nombre');
      setAuxiliares(r.data||[]);
    });
  },[]);

  const guardar = async () => {
    if(!form.codigo||!form.nombre||!form.email){showToast("Completa todos los campos","error");return;}
    setCarg(true);
    const datos = {codigo:form.codigo.trim(),nombre:form.nombre.trim(),email:form.email.trim(),
      auxiliar_id: form.auxiliar_id || null};
    // El upsert sobre un codigo existente es un update encubierto, y a quien
    // solo puede crear la base se lo rechaza: se inserta derecho y el codigo
    // repetido se avisa como lo que es.
    // Si la base no deja editar (RLS), el update no da error: solo no cambia
    // ninguna fila. Por eso se pide la fila de vuelta y se revisa.
    const {data: editada, error} = editando
      ? await supabase.from('asesores').update(datos).eq('id',editando).select('id')
      : soloCrear
        ? await supabase.from('asesores').insert(datos)
        : await supabase.from('asesores').upsert(datos,{onConflict:'codigo'});
    if(error)showToast(error.code === '23505'
      ? `Ya existe un asesor con el codigo ${datos.codigo}`
      : "Error: "+error.message, "error");
    else if(editando && !(editada||[]).length) showToast("No tienes permiso para editar este asesor","error");
    else{showToast("✓ Asesor guardado","success");setModNuevo(false);setEditando(null);setForm(vacio);cargar();}
    setCarg(false);
  };

  const eliminar = async (id,nombre) => {
    if(!window.confirm(`¿Eliminar asesor "${nombre}"?`))return;
    await supabase.from('asesores').delete().eq('id',id);
    showToast("Asesor eliminado","info");cargar();
  };

  const cargarCSV = (file) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target.result;
      const filas = filasCsv(text);
      if(filas.length<2){showToast("Archivo vacío o solo tiene encabezado","error");return;}
      const hdrs = filas[0].map(h=>h.toLowerCase());
      const iCod = hdrs.findIndex(h=>h.includes('codigo')||h.includes('código'));
      const iNom = hdrs.findIndex(h=>h.includes('nombre'));
      const iEml = hdrs.findIndex(h=>h.includes('email')||h.includes('correo'));
      if(iCod===-1||iNom===-1||iEml===-1){showToast("El CSV debe tener columnas: codigo, nombre, email","error");return;}
      const datos = filas.slice(1)
        .map(c=>({codigo:c[iCod]||'',nombre:c[iNom]||'',email:c[iEml]||''}))
        .filter(r=>r.codigo&&r.nombre&&r.email);
      let ok=0;
      for(const d of datos){
        const {error}=await supabase.from('asesores').upsert(d,{onConflict:'codigo'});
        if(!error)ok++;
      }
      showToast(`✓ ${ok} asesor(es) importados`,"success");cargar();
    };
    reader.readAsText(file,'UTF-8');
  };

  return (
   <Pagina anchoCompleto>
    {esMovil ? <header style={{display:'flex',alignItems:'flex-end',justifyContent:'space-between',gap:8}}>
     <div><div style={{fontSize:12,color:T.color.tinta3}}>{asesores.length} asesores · {asesores.filter(a=>!a.email).length} sin correo</div><h1 style={{...T.texto.titulo,fontSize:23,margin:0}}>Asesores</h1></div>
     <div style={{display:'flex',gap:7}}>{!soloCrear&&<button aria-label="Importar CSV" onClick={()=>fileRef.current?.click()} style={{...botonBarra,width:38,height:38,padding:0,display:'grid',placeItems:'center'}}><Upload size={17}/></button>}
      <button aria-label="Nuevo asesor" onClick={()=>{setForm(vacio);setEditando(null);setModNuevo(true);}} style={{...botonPrincipal,width:38,height:38,padding:0,display:'grid',placeItems:'center'}}><Plus size={19}/></button></div>
    </header> : <Encabezado
     titulo="Asesores comerciales"
     descripcion="Destinatarios del correo cuando se rechaza un pedido"
     acciones={<>
      {!soloCrear && (
       <button onClick={()=>fileRef.current?.click()} style={botonBarra}>
        <Upload size={15}/> Importar CSV
       </button>
      )}
      <button onClick={()=>{setForm(vacio);setEditando(null);setModNuevo(true);}} style={botonPrincipal}>
       <Plus size={16}/> Nuevo asesor
      </button>
     </>}
    />}

    {!esMovil && <Indicadores items={[
     { label:"Asesores", valor:asesores.length, color:T.color.marca, destacado:true },
     { label:"Con correo", valor:asesores.filter(a=>a.email).length, color:T.color.bienPunto },
     { label:"Sin correo", valor:asesores.filter(a=>!a.email).length, color:T.color.ojoPunto },
    ]}/>}

    {esMovil ? <>
     <Buscador valor={busq} onChange={setBusq} placeholder="Código, nombre o correo" ancho="100%"/>
     <section style={{...tarjeta,overflow:'hidden'}}>
      {asesores.filter(a=>`${a.codigo} ${a.nombre||''} ${a.email||''}`.toLowerCase().includes(busq.toLowerCase())).length===0 ? <div style={{padding:25,textAlign:'center',fontSize:13,color:T.color.tinta3}}>Sin asesores para mostrar.</div> :
       asesores.filter(a=>`${a.codigo} ${a.nombre||''} ${a.email||''}`.toLowerCase().includes(busq.toLowerCase())).slice().sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||'','es')).map(a=><div key={a.id} style={{display:'flex',alignItems:'center',gap:10,padding:'12px 13px',borderBottom:`1px solid ${T.color.divisor}`}}>
        <span style={{width:36,height:36,flexShrink:0,borderRadius:9,display:'grid',placeItems:'center',background:T.color.marcaSuave,color:T.color.marca,fontSize:11,fontWeight:700}}>{a.codigo}</span>
        <div style={{minWidth:0,flex:1}}><strong style={{fontSize:13}}>{a.nombre||'—'}</strong><div style={{fontSize:11.5,color:a.email?T.color.tinta3:T.color.ojo,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{a.email?<><Mail size={11} style={{verticalAlign:'middle',marginRight:3}}/>{a.email}</>:'✉ Sin correo'}</div></div>
        {<div style={{position:'relative'}}><button aria-label={`Opciones de ${a.nombre}`} onClick={()=>setMenuAsesor(menuAsesor===a.id?null:a.id)} style={{border:'none',background:'transparent',color:T.color.tinta3,fontSize:20,padding:5}}>···</button>
         {menuAsesor===a.id&&<div style={{...tarjeta,position:'absolute',right:0,top:'100%',zIndex:20,padding:5,minWidth:105,boxShadow:T.sombra.flotante}}><button onClick={()=>{setForm({codigo:a.codigo,nombre:a.nombre||'',email:a.email||'',auxiliar_id:a.auxiliar_id||''});setEditando(a.id);setModNuevo(true);setMenuAsesor(null);}} style={{...botonBarra,width:'100%',justifyContent:'center',border:'none'}}>Editar</button>{!soloCrear&&<button onClick={()=>{eliminar(a.id,a.nombre||a.codigo);setMenuAsesor(null);}} style={{...botonBarra,width:'100%',justifyContent:'center',border:'none',color:T.color.mal}}>Eliminar</button>}</div>}
        </div>}
       </div>)}
     </section>
     {asesores.filter(a=>!a.email).length>0&&<div style={{background:T.color.ojoSuave,color:T.color.ojo,borderRadius:10,padding:12,fontSize:12,lineHeight:1.5}}><Mail size={14} style={{verticalAlign:'middle',marginRight:5}}/>{asesores.filter(a=>!a.email).length} asesor(es) sin correo: si se rechaza un pedido suyo, el aviso no les llega.</div>}
    </> : <section style={{ ...tarjeta, overflow:"hidden" }}>
     {asesores.length === 0 ? (
      <div style={{ padding:48, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
       Sin asesores registrados. Sin ellos, el rechazo de un pedido no avisa a nadie.
      </div>
     ) : (
      <TablaDesplazable>
       <table style={{ width:"100%", borderCollapse:"collapse", minWidth:760 }}>
        <thead>
         <tr>
          <th style={th}>Codigo</th>
          <th style={th}>Nombre</th>
          <th style={th}>Correo</th>
          <th style={th}>Auxiliar</th>
          <th style={{...th, textAlign:"right"}}>Acciones</th>
         </tr>
        </thead>
        <tbody>
         {pagA.cortar(asesores.slice().sort((a,b)=>(a.nombre||"").localeCompare(b.nombre||"","es"))).map(a => (
          <tr key={a.id}>
           <td style={td}><span style={chipMono}>{a.codigo}</span></td>
           <td style={{ ...td, fontWeight:600, color:T.color.tinta }}>{a.nombre || "-"}</td>
           <td style={td}>
            {a.email || <span style={{ color:T.color.ojo }}>Sin correo</span>}
           </td>
           <td style={td}>{nombreAuxiliar(a.auxiliar_id) || <span style={{ color:T.color.tinta4 }}>Sin asignar</span>}</td>
           {(
            <td style={{ ...td, textAlign:"right" }}>
             <div style={{ display:"inline-flex", gap:6, alignItems:"center" }}>
              <button style={botonFila}
               onClick={()=>{setForm({codigo:a.codigo, nombre:a.nombre||"", email:a.email||"", auxiliar_id:a.auxiliar_id||""}); setEditando(a.id); setModNuevo(true);}}>
               Editar
              </button>
              {!soloCrear && (
              <button title="Eliminar asesor" onClick={()=>eliminar(a.id, a.nombre||a.codigo)}
               style={{ ...iconoAccion, color:T.color.mal }}><Trash2 size={15}/></button>
              )}
             </div>
            </td>
           )}
          </tr>
         ))}
        </tbody>
       </table>
      </TablaDesplazable>
     )}
     {asesores.length > 0 && (
      <PieTabla izquierda={`Mostrando ${pagA.desde}-${pagA.hasta} de ${asesores.length} asesores`}
       derecha={<Paginador total={asesores.length} page={pagA.page} setPage={pagA.setPage} pageSize={pagA.pageSize} setPageSize={pagA.setPageSize}/>}/>
     )}
    </section>}

    <input ref={fileRef} type="file" accept=".csv" style={{display:"none"}}
     onChange={e=>{ if(e.target.files[0]) cargarCSV(e.target.files[0]); }}/>

    {modNuevo && (
     <ModalForm
      titulo={editando ? "Editar asesor" : "Nuevo asesor"}
      descripcion="El correo recibe el aviso cuando se rechaza uno de sus pedidos"
      onClose={()=>{setModNuevo(false);setEditando(null);}}
      onPrimario={guardar}
      guardando={carg}
      textoPrimario={editando ? "Guardar cambios" : "Crear asesor"}
     >
      <Texto label="Codigo del asesor" obligatorio mono valor={form.codigo} onChange={f("codigo")} placeholder="V001" />
      <Texto label="Nombre" valor={form.nombre} onChange={f("nombre")} placeholder="Juan Perez" />
      <Texto label="Correo" tipo="email" valor={form.email} onChange={f("email")} placeholder="juan.perez@prexxa.com.co" />
      <Selector label="Auxiliar responsable" opcional valor={form.auxiliar_id} onChange={f("auxiliar_id")}
       placeholder="Sin asignar"
       opciones={auxiliares.map(u=>({ value:u.id, label:u.nombre }))} />
     </ModalForm>
    )}
   </Pagina>
  );
}

// ── GESTIÓN USUARIOS ───────────────────────────────────────────────────────────
// ── CARGAR PEDIDOS ─────────────────────────────────────────────────────────────
// Traspaso entre pantallas de cartera, que se montan y desmontan al cambiar de
// pestana. pedidoPorBuscar: el numero que Gestion debe abrir ya buscado.
// previaGuardada: la vista previa del cargue, para no perderla al ir a mirar
// un pedido repetido y volver.
let pedidoPorBuscar = null;
let previaGuardada = null;

export function CargarPedidos({user,showToast,onCargado,onPedidosCambiaron,onVerPedido}) {
  const esMovil = useEsMovil();
  const previa = previaGuardada;
  const [archivo,   setArchivo]  = useState(previa ? previa.archivo : '');
  const [filasLeidas, setFilasLeidas] = useState(previa ? previa.filasLeidas : 0);
  // Pedidos que no se cargan porque les falta un dato obligatorio (hoy, el
  // DANE origen: sin el no hay sede ni corte). Se guardan las filas tal como
  // venian en el plano, con su encabezado, para descargarlas, corregirlas y
  // volver a subirlas.
  const [rechazados, setRechazados] = useState(previa ? previa.rechazados : { encabezado: [], pedidos: [] });
  const [pedidos,   setPedidos]  = useState(previa ? previa.pedidos : []);
  // El error va en dos partes: que paso (titulo) y que hacer (detalle).
  const [errMsg,    setErrMsg]   = useState(null);
  const fallo = (titulo, detalle) => setErrMsg({ titulo, detalle });
  const [carg,      setCarg]     = useState(false);
  const [resultado, setResultado]= useState(null);
  const fileRef = useRef(null);
  useEffect(() => {
    previaGuardada = !resultado && (pedidos.length || rechazados.pedidos.length)
      ? { archivo, filasLeidas, rechazados, pedidos } : null;
  }, [archivo, filasLeidas, rechazados, pedidos, resultado]);
  // Numeros del plano que ya existen, para mostrarlos antes de cargar: en
  // cartera (no se vuelven a cargar) y en Pedidos (al aprobarse no se crea uno
  // nuevo). Pedidos se pregunta con pedidos_existentes porque el rol cartera no
  // lo puede leer; sin esa funcion en la base, esa parte queda vacia.
  const [existentes, setExistentes] = useState({ cartera: new Set(), pedidos: new Set() });
  useEffect(() => {
    const numeros = pedidos.map(p => p.numero_pedido);
    if (!numeros.length) { setExistentes({ cartera: new Set(), pedidos: new Set() }); return; }
    let vigente = true;
    (async () => {
      const cartera = new Set(), enPedidos = new Set();
      for (let i = 0; i < numeros.length; i += 150) {
        const tramo = numeros.slice(i, i + 150);
        const { data } = await supabase.from('pedidos_cartera').select('numero_pedido').in('numero_pedido', tramo);
        (data || []).forEach(x => cartera.add(x.numero_pedido));
        const { data: prod, error } = await supabase.rpc('pedidos_existentes', { numeros: tramo });
        if (!error) (prod || []).forEach(x => enPedidos.add(typeof x === 'string' ? x : Object.values(x)[0]));
      }
      if (vigente) setExistentes({ cartera, pedidos: enPedidos });
    })();
    return () => { vigente = false; };
  }, [pedidos]);
  const yaEnCartera = pedidos.filter(p => existentes.cartera.has(p.numero_pedido)).map(p => p.numero_pedido);
  const yaEnPedidosPrevia = pedidos.filter(p => !existentes.cartera.has(p.numero_pedido) && existentes.pedidos.has(p.numero_pedido)).map(p => p.numero_pedido);
  const aCargar = pedidos.length - yaEnCartera.length;

  // El pedido con plazo entra aprobado: el plazo es justamente la autorizacion
  // de credito, asi que no tiene a quien esperarle.
  const clasificar = (plazo) => parseInt(plazo||0)>0 ? 'aprobado' : 'pendiente';

  // Solo CSV. leerTextoCsv resuelve el encoding (UTF-8 y, si no, Windows-1252) y
  // filasCsv respeta las comillas, asi que un campo con comas o saltos de linea
  // adentro ya no corre las columnas.
  const leerArchivo = async (file) => {
    setArchivo(file.name); setPedidos([]); setFilasLeidas(0); setErrMsg(null); setResultado(null); setRechazados({ encabezado: [], pedidos: [] });
    if(!/\.(csv|txt)$/i.test(file.name)) {
      fallo("Solo se aceptan archivos .csv.", "Si tienes un Excel, guárdalo como CSV y vuelve a subirlo.");
      return;
    }
      try {
        const rows = filasCsv(await leerTextoCsv(file));
        if(rows.length<2){fallo("El archivo está vacío.", "Solo tiene el encabezado o no trae filas.");return;}
        setFilasLeidas(rows.length - 1);

        // Sin tildes: el plano escribe "Direccion" o "Condicion de pago" con o
        // sin ellas segun quien lo genere, y una columna que no se reconoce se
        // pierde en silencio. Comparar sin tildes evita adivinar cada variante.
        const sinTildes = x => String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
        const hdrs = rows[0].map(h=>sinTildes(h).trim().toLowerCase().replace(/\s+/g,'_'));
        const col = (...names)=>{for(const n of names){const i=hdrs.findIndex(h=>h.includes(n));if(i!==-1)return i;}return -1;};

        const iCia   = col('cia');
        const iFech  = col('fecha_pedido','fecha_del_pedido','fecha');
        const iPed   = col('pedido');
        const iNit   = col('nit');
        const iCli   = col('nombre_cliente','cliente');
        const iDir   = col('direccion','dirección');
        const iDane  = col('sector_dane');
        const iValDec= col('valor_declarado');
        const iCodMsg= col('codigo_mensaje','código_mensaje');
        // La condicion de pago es el plazo: es la que decide si el pedido entra
        // aprobado. Se busca con sus dos nombres porque el plano usa uno u otro.
        const iPlazo = col('plazo','condicion_de_pago','condicion_pago','condicion');
        const iObs   = col('observacion','observación');
        const iVend  = col('vendedor');
        const iOrig  = col('origen');
        const iDaneO = col('dane_origen');
        const iCBRef = col('cia_bod_ref');
        const iBod   = col('bodega');
        const iRef   = col('referencia');
        const iDesc  = col('descripcion_ref','descripción');
        const iPrecio= col('precio');
        const iCant  = col('cantidad_pedida','cantidad');
        const iLios  = col('lios','líos');
        const iVTotal= col('valor_total');
        // Linea de negocio del producto (L_Neg_Med). Agrupa el consolidado del
        // corte entre la bodega y la referencia. Planos viejos no la traen.
        const iLinea = col('l_neg_med','linea_negocio');

        if(iPed===-1) {fallo("Falta la columna Pedido.", 'Revisa que el encabezado del plano tenga la columna "Pedido" escrita igual.');return;}
        // La fecha y la condicion de pago van siempre en el plano. Si faltan se
        // para aqui: sin condicion de pago todo entraria como pendiente, y
        // serian cientos de pedidos sin aprobar sin que nada lo dijera.
        const faltan = [
          iFech===-1  && "Fecha del pedido",
          iPlazo===-1 && "Condición de pago (plazo)",
        ].filter(Boolean);
        if(faltan.length) {
          fallo(`Falta ${faltan.length === 1 ? "la columna" : "las columnas"} ${faltan.join(" y ")}.`, "Esas columnas siempre vienen en el plano; revisa el encabezado.");
          return;
        }

        // Group rows by pedido
        const grupos = {};
        const crudas = {}; // numero -> filas del plano tal como venian
        for(const row of rows.slice(1)) {
          const numPed = String(row[iPed]||'').trim();
          if(!numPed) continue;
          (crudas[numPed] = crudas[numPed] || []).push(row);
          if(!grupos[numPed]) {
            grupos[numPed]={
              numero_pedido:numPed,
              cia:          String(row[iCia]||'').trim(),
              fecha_pedido: isFecha(row[iFech]),
              nit:          String(row[iNit]||'').trim(),
              cliente:      String(row[iCli]||'').trim(),
              direccion:    String(row[iDir]||'').trim(),
              sector_dane:  dane5(row[iDane]),
              codigo_mensaje:String(row[iCodMsg]||'').trim(),
              // "30", "30 DIAS" o "CREDITO 30" dan 30; "CONTADO" da 0, que es
              // justo lo que significa: sin plazo, el pedido no se autoaprueba.
              plazo:        parseInt(String(row[iPlazo]||'').replace(/[^0-9]/g,''),10)||0,
              observacion:  String(row[iObs]||'').trim(),
              vendedor:     String(row[iVend]||'').trim(),
              origen:       String(row[iOrig]||'').trim(),
              dane_origen:  dane5(row[iDaneO]),
              valor_total:  0,
              lineas:[],
            };
          }
          const linea={
            cia_bod_ref:String(row[iCBRef]||'').trim(),
            bodega:     String(row[iBod]||'').trim(),
            referencia: String(row[iRef]||'').trim(),
            descripcion:String(row[iDesc]||'').trim(),
            precio:     parseFloat(String(row[iPrecio]||'0').replace(/[^0-9.-]/g,''))||0,
            cantidad_pedida:parseInt(row[iCant]||0)||0,
            lios:       parseInt(row[iLios]||0)||0,
            valor_total:parseFloat(String(row[iVTotal]||'0').replace(/[^0-9.-]/g,''))||0,
            ...(iLinea !== -1 ? { linea: String(row[iLinea]||'').trim() } : {}),
          };
          grupos[numPed].lineas.push(linea);
          grupos[numPed].valor_total += linea.valor_total;
        }

        const lista = Object.values(grupos).map(p=>({
          ...p,
          estado_cartera: clasificar(p.plazo),
        }));

        if(lista.length===0){fallo("No se encontraron pedidos.", "Ninguna fila trae número de pedido.");return;}
        // Sin DANE origen el pedido no tiene sede ni corte: no se carga. Se
        // muestra con su error y se puede descargar para corregirlo.
        const conError = lista.filter(p => !p.dane_origen);
        setPedidos(lista.filter(p => p.dane_origen));
        setRechazados({
          encabezado: rows[0],
          pedidos: conError.map(p => ({
            numero_pedido: p.numero_pedido, cliente: p.cliente, nit: p.nit,
            error: 'Sin DANE origen', filas: crudas[p.numero_pedido] || [],
          })),
        });
        if(conError.length) showToast(`${conError.length} ${conError.length === 1 ? 'pedido no tiene' : 'pedidos no tienen'} DANE origen y no se cargará${conError.length === 1 ? '' : 'n'}`, 'error');
      } catch(ex){fallo("No se pudo leer el archivo.", ex.message);}
  };

  const isFecha = (val) => {
    if(!val) return null;
    if(val instanceof Date) return val.toISOString().split('T')[0];
    if(typeof val==='number') {
      const d = new Date((val-25569)*86400*1000);
      return d.toISOString().split('T')[0];
    }
    const s = String(val).trim();
    if(s.match(/^\d{4}-\d{2}-\d{2}/)) return s.slice(0,10);
    return s;
  };

  // El cargue va por lotes. Antes iba pedido por pedido, con 6 a 8 llamadas a
  // la base cada uno (sedes, corte, contador, pedido, lineas, historial): un
  // plano de 200 pedidos eran unas 1.500 llamadas seguidas y tardaba minutos.
  // Ahora las sedes se leen una vez, los cupos de cada corte se llevan en
  // memoria y los pedidos, sus lineas y su historial se insertan de a LOTE.
  // Lo que se guarda y como se asigna el corte no cambia.
  const LOTE = 50;
  const [progreso, setProgreso] = useState(null); // {hechos, total}

  const confirmar = async () => {
    if(!pedidos.length) return;
    setCarg(true);
    setProgreso({hechos:0,total:pedidos.length});
    const trozos = (lista, n) => { const t=[]; for(let i=0;i<lista.length;i+=n) t.push(lista.slice(i,i+n)); return t; };

    // Verificar cuáles números de pedido ya existen en la base, antes de insertar
    const yaExisten = new Set();
    for(const numeros of trozos(pedidos.map(p=>p.numero_pedido), 150)){
      const {data:existentes} = await supabase.from('pedidos_cartera').select('numero_pedido').in('numero_pedido',numeros);
      (existentes||[]).forEach(e=>yaExisten.add(e.numero_pedido));
    }
    const duplicados = pedidos.filter(p=>yaExisten.has(p.numero_pedido)).map(p=>p.numero_pedido);
    const nuevos = pedidos.filter(p=>!yaExisten.has(p.numero_pedido));

    let ok=0, errores=0, sinCorte=0, aprobados=0, pendientes=0, hechos=duplicados.length;
    const idsAprobados=[];
    setProgreso({hechos,total:pedidos.length});
    const asignador = await crearAsignadorCortes();
    try {
      for(const lote of trozos(nuevos, LOTE)){
        const filas = [];
        for(const p of lote){
          const {lineas,...pedData} = p;
          // Poner el estado en 'aprobado' no basta: logistica solo ve los aprobados
          // que tienen corte, y el trigger de la base crea el pedido de produccion a
          // partir de esta fila y le saca de ahi la fecha y la hora. Por eso el
          // corte se pide ANTES de insertar: la fila tiene que nacer completa.
          if(pedData.estado_cartera==='aprobado'){
            const corte = await asignador.asignar(p.dane_origen);
            if(!corte) sinCorte++;
            pedData.fecha_aprobacion = new Date().toISOString();
            pedData.aprobado_por = user?.id||null;
            pedData.estado_impresion = 'no_impreso';
            if(corte){pedData.corte_id=corte.corteId; pedData.fecha_corte=corte.fechaCorte;}
          }
          filas.push({pedData, lineas});
        }

        // Todo el lote en una llamada. Las filas no traen las mismas columnas (los
        // pendientes no llevan corte ni aprobacion): missing=default hace que lo
        // que falta tome el valor por defecto de la columna, igual que al
        // insertar de a uno. Si el lote falla, se reintenta fila por fila para
        // que un pedido malo no tumbe a los demas.
        let insertados = [];
        const {data, error} = await supabase.from('pedidos_cartera')
          .insert(filas.map(f=>f.pedData), {defaultToNull:false}).select('id,numero_pedido,estado_cartera');
        if(!error && data){ insertados = data; }
        else {
          for(const f of filas){
            const {data:uno, error:e1} = await supabase.from('pedidos_cartera')
              .insert(f.pedData).select('id,numero_pedido,estado_cartera').single();
            if(e1||!uno) errores++; else insertados.push(uno);
          }
        }

        const idDe = Object.fromEntries(insertados.map(x=>[x.numero_pedido, x.id]));
        const lineas = filas.flatMap(f => idDe[f.pedData.numero_pedido]
          ? f.lineas.map(l=>({...l, pedido_id:idDe[f.pedData.numero_pedido]})) : []);
        for(const tramo of trozos(lineas, 500)){
          const {error:eDet} = await supabase.from('pedidos_cartera_detalle').insert(tramo);
          // Si la base todavia no tiene la columna "linea" (falta correr
          // docs/cartera_linea_negocio.sql), se guardan las lineas sin ella en
          // vez de dejar los pedidos sin productos.
          if(eDet && /linea/i.test(eDet.message||'')){
            await supabase.from('pedidos_cartera_detalle').insert(tramo.map(({linea, ...resto})=>resto));
            showToast('La base no tiene la columna de línea de negocio: se cargó sin ella','error');
          }
        }
        const historial = insertados.filter(x=>x.estado_cartera==='aprobado').map(x=>({
          pedido_id:x.id, decision:'aprobado', usuario_id:user?.id||null,
          motivo:'Aprobado en el cargue: el pedido tiene plazo',
        }));
        if(historial.length) await supabase.from('historial_cartera').insert(historial);

        ok += insertados.length;
        insertados.forEach(x=>{ if(x.estado_cartera==='aprobado'){ aprobados++; idsAprobados.push(x.id); } else pendientes++; });
        hechos += lote.length;
        setProgreso({hechos,total:pedidos.length});
      }
    } finally {
      // Los cupos usados se guardan al final, pase lo que pase con los lotes.
      await asignador.guardar();
      setCarg(false);
      setProgreso(null);
    }
    // El resultado se queda en pantalla con sus numeros; antes la pantalla
    // saltaba sola a Gestion y el aviso duraba lo que dura un toast.
    const yaEnPedidos = await yaEstabanEnPedidos(idsAprobados);
    setResultado({ok,errores,total:pedidos.length,duplicados,aprobados,pendientes,sinCorte,conError:rechazados.pedidos.length,yaEnPedidos});
    if(aprobados>0) onPedidosCambiaron?.();
  };
  const textoCargando = progreso ? `Cargando ${progreso.hechos} de ${progreso.total}...` : "Cargando...";

  const empezarDeNuevo = () => { setArchivo(''); setPedidos([]); setFilasLeidas(0); setErrMsg(null); setResultado(null); setRechazados({ encabezado: [], pedidos: [] }); };

  // El CSV de los pedidos con error: las mismas columnas y filas del plano, para
  // completar lo que falta y volver a cargarlo. Lleva BOM para que Excel lea
  // bien las tildes.
  const descargarRechazados = () => {
    if(!rechazados.pedidos.length) return;
    const esc = v => { const x = String(v ?? ''); return /[",\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
    const cabecera = '\uFEFF' + rechazados.encabezado.map(esc).join(',');
    const cuerpo = rechazados.pedidos.flatMap(p => p.filas).map(f => f.map(esc).join(',')).join('\n');
    const base = String(archivo || 'plano').replace(/\.(csv|txt)$/i, '');
    descargarCSV(`${base}_con_error.csv`, cabecera, cuerpo);
  };

  const resumen = {
    total:pedidos.length,
    aprobado:pedidos.filter(p=>p.estado_cartera==='aprobado').length,
    pendiente:pedidos.filter(p=>p.estado_cartera==='pendiente').length,
  };

  if (esMovil) return <CargarPedidosMovil
    archivo={archivo} pedidos={pedidos} filasLeidas={filasLeidas} errMsg={errMsg}
    resultado={resultado} resumen={resumen} carg={carg} fileRef={fileRef}
    leerArchivo={leerArchivo} confirmar={confirmar}
    cancelar={empezarDeNuevo} onIrGestion={onCargado} textoCargando={textoCargando}
    rechazados={rechazados.pedidos} onDescargarRechazados={descargarRechazados}
    yaEnCartera={yaEnCartera} yaEnPedidos={yaEnPedidosPrevia} aCargar={aCargar} onVerPedido={onVerPedido}
  />;

  // Clasificacion con su razon, para que se lea por que entro asi.
  const etiquetaClase = (x) => existentes.cartera.has(x.numero_pedido)
    ? { texto: 'Ya cargado · se omite', bg: T.color.superficie3, color: T.color.tinta3 }
    : x.estado_cartera === 'aprobado'
    ? { texto: 'Aprobado · con plazo', bg: T.color.infoSuave, color: T.color.info }
    : { texto: 'Pendiente · contado', bg: T.color.ojoSuave, color: T.color.ojo };

  return (
   <Pagina anchoCompleto>
    <Encabezado
     titulo="Cargar pedidos"
     descripcion="Sube el plano CSV del día. Los pedidos con plazo entran aprobados y los de contado quedan pendientes de revisión."
    />
    <input ref={fileRef} type="file" accept=".csv,.txt" style={{display:"none"}}
     onChange={e=>{ if(e.target.files[0]) leerArchivo(e.target.files[0]); e.target.value=''; }}/>

    <section style={{ ...tarjeta, width:"100%", boxSizing:"border-box", overflow:"hidden" }}>
     {resultado ? (
      <ResultadoCargue resultado={resultado} onOtro={empezarDeNuevo} onIrGestion={onCargado} onDescargarErrores={rechazados.pedidos.length ? descargarRechazados : null} onVerPedido={onVerPedido} />
     ) : errMsg ? (
      // 1. Error: el archivo que se eligio y por que no se pudo leer.
      <div style={{ padding:20, display:"flex", flexDirection:"column", gap:14 }}>
       <ArchivoFila nombre={archivo} detalle="No se pudo leer" error accion="Elegir otro archivo" onAccion={()=>fileRef.current?.click()} />
       <div role="alert" style={{
        display:"flex", gap:10, alignItems:"flex-start", padding:"14px 16px",
        background:T.color.malSuave, border:`1px solid ${T.color.malBorde}`, borderRadius:T.radio.control,
       }}>
        <AlertCircle size={16} color={T.color.mal} style={{ flexShrink:0, marginTop:1 }}/>
        <div style={{ display:"flex", flexDirection:"column", gap:3 }}>
         <strong style={{ fontSize:13.5, color:T.color.mal }}>{errMsg.titulo}</strong>
         <span style={{ fontSize:13, color:T.color.tinta2 }}>{errMsg.detalle}</span>
        </div>
       </div>
      </div>
     ) : pedidos.length > 0 || rechazados.pedidos.length > 0 ? (
      // 2. Vista previa: conteos, lista y confirmacion.
      <>
       <div style={{ padding:"16px 20px" }}>
        <ArchivoFila nombre={archivo} detalle={`${filasLeidas} ${filasLeidas === 1 ? "fila" : "filas"} · ${pedidos.length + rechazados.pedidos.length} ${pedidos.length + rechazados.pedidos.length === 1 ? "pedido" : "pedidos"}`}
         accion="Cambiar archivo" onAccion={()=>fileRef.current?.click()} />
       </div>
       <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))", borderTop:`1px solid ${T.color.borde}`, borderBottom:`1px solid ${T.color.borde}` }}>
        {[["Pedidos leídos", resumen.total + rechazados.pedidos.length, T.color.tinta], ["Aprobados", resumen.aprobado, T.color.infoPunto || T.color.info], ["Pendientes", resumen.pendiente, T.color.ojoPunto],
          ...(rechazados.pedidos.length ? [["Con error · no se cargan", rechazados.pedidos.length, T.color.malPunto]] : []),
          ...(yaEnCartera.length ? [["Ya en cartera · se omiten", yaEnCartera.length, T.color.neutroPunto]] : []),
          ...(yaEnPedidosPrevia.length ? [["Ya están en Pedidos", yaEnPedidosPrevia.length, T.color.ojoPunto]] : [])].map(([label, valor, color], i) => (
         <div key={label} style={{ padding:"14px 20px", borderLeft: i ? `1px solid ${T.color.borde}` : "none" }}>
          <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:12.5, color:T.color.tinta2 }}>
           <span style={{ width:6, height:6, borderRadius:3, background:color }}/>{label}
          </div>
          <div style={{ fontSize:24, fontWeight:800, letterSpacing:"-0.02em", color:T.color.tinta, marginTop:2 }}>{valor}</div>
         </div>
        ))}
       </div>
       {rechazados.pedidos.length > 0 && (
        <div style={{ padding:"14px 20px", borderBottom:`1px solid ${T.color.borde}` }}>
         <PedidosConError pedidos={rechazados.pedidos} onDescargar={descargarRechazados} />
        </div>
       )}
       {(yaEnCartera.length > 0 || yaEnPedidosPrevia.length > 0) && (
        <div style={{ padding:"14px 20px", borderBottom:`1px solid ${T.color.borde}`, display:"flex", flexDirection:"column", gap:12 }}>
         <ListaNumeros titulo="Ya existen en cartera: no se vuelven a cargar" numeros={yaEnCartera} onVer={onVerPedido}/>
         <ListaNumeros titulo="Ya están en Pedidos: se cargan en cartera, pero al aprobarse no se crea uno nuevo en Pedidos" numeros={yaEnPedidosPrevia}/>
        </div>
       )}
       {pedidos.length > 0 && <div style={{ maxHeight:420, overflowY:"auto" }}>
        <table style={{ width:"100%", borderCollapse:"collapse" }}>
         <thead>
          <tr>
           <th style={{ ...th, paddingLeft:20 }}>Pedido</th>
           <th style={th}>Cliente</th>
           <th style={{ ...th, textAlign:"right" }}>Valor total</th>
           <th style={{ ...th, paddingRight:20 }}>Clasificación</th>
          </tr>
         </thead>
         <tbody>
          {pedidos.slice(0, 100).map((x, i) => {
           const c = etiquetaClase(x);
           return (
            <tr key={i} style={{ borderTop:`1px solid ${T.color.divisor}` }}>
             <td style={{ ...td, paddingLeft:20, fontWeight:700, color:T.color.tinta, fontVariantNumeric:"tabular-nums" }}>
              {existentes.cartera.has(x.numero_pedido) && onVerPedido
               ? <button onClick={()=>onVerPedido(x.numero_pedido)} title="Ver en Pedidos en cartera"
                  style={{ border:"none", background:"transparent", padding:0, cursor:"pointer", fontFamily:"inherit", fontSize:"inherit", fontWeight:700, color:T.color.marca, textDecoration:"underline" }}>{x.numero_pedido}</button>
               : x.numero_pedido}
             </td>
             <td style={{ ...td, maxWidth:360 }}>
              <div style={{ color:T.color.tinta, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{x.cliente || "Sin nombre"}</div>
              <div style={{ ...mono, color:T.color.tinta3 }}>{x.nit ? `NIT ${x.nit}` : "Sin NIT"}</div>
             </td>
             <td style={{ ...tdCifra, fontWeight:700, color:T.color.tinta }}>{fCOP(x.valor_total)}</td>
             <td style={{ ...td, paddingRight:20 }}>
              <span style={{
               display:"inline-flex", alignItems:"center", gap:6, padding:"4px 10px", borderRadius:T.radio.pastilla,
               background:c.bg, color:c.color, fontSize:12, fontWeight:600, lineHeight:1.25,
              }}>
               <span style={{ width:5, height:5, borderRadius:3, background:c.color, flexShrink:0 }}/>{c.texto}
              </span>
              {!existentes.cartera.has(x.numero_pedido) && existentes.pedidos.has(x.numero_pedido) && (
               <span style={{ display:"inline-block", marginLeft:6, padding:"4px 10px", borderRadius:T.radio.pastilla, background:T.color.ojoSuave, color:T.color.ojo, fontSize:12, fontWeight:600 }}>
                Ya está en Pedidos
               </span>
              )}
             </td>
            </tr>
           );
          })}
         </tbody>
        </table>
       </div>}
       {pedidos.length > 100 && (
        <div style={{ padding:"9px 20px", borderTop:`1px solid ${T.color.divisor}`, fontSize:12.5, color:T.color.tinta3 }}>
         {`Mostrando 100 de ${pedidos.length}; se cargan todos.`}
        </div>
       )}
       <div style={{
        display:"flex", alignItems:"center", gap:10, padding:"14px 20px",
        borderTop:`1px solid ${T.color.borde}`, background:T.color.superficie2,
       }}>
        <span style={{ fontSize:12.5, color:T.color.tinta3, flex:1 }}>Se carga tal como viene; la vista previa no se puede editar.</span>
        <button onClick={empezarDeNuevo} disabled={carg} style={botonBarra}>Cancelar</button>
        <button onClick={confirmar} disabled={carg || aCargar === 0} style={{ ...botonPrincipal, display:"inline-flex", alignItems:"center", gap:7, opacity: (carg || aCargar === 0) ? 0.6 : 1, cursor: aCargar === 0 ? "not-allowed" : "pointer" }}>
         <Upload size={16}/> {carg ? textoCargando : aCargar === 0 ? "No hay pedidos nuevos para cargar" : `Cargar ${aCargar} ${aCargar === 1 ? "pedido" : "pedidos"}`}
        </button>
       </div>
      </>
     ) : (
      // Sin archivo todavia.
      <div style={{ padding:20 }}>
       <button onClick={()=>fileRef.current?.click()}
        onDragOver={e=>e.preventDefault()}
        onDrop={e=>{e.preventDefault(); if(e.dataTransfer.files[0]) leerArchivo(e.dataTransfer.files[0]);}}
        style={{
         width:"100%", padding:"36px 20px", borderRadius:T.radio.tarjeta,
         border:`1px dashed ${T.color.borde2}`, background:T.color.superficie2,
         cursor:"pointer", fontFamily:"inherit", textAlign:"center",
        }}>
        <span style={{
         width:44, height:44, borderRadius:T.radio.control, margin:"0 auto 12px",
         background:T.color.marcaSuave, color:T.color.marca, display:"grid", placeItems:"center",
        }}><Upload size={20}/></span>
        <span style={{ display:"block", fontSize:14, fontWeight:700, color:T.color.tinta }}>Arrastra el archivo CSV o haz clic para seleccionarlo</span>
        <span style={{ display:"block", fontSize:12.5, color:T.color.tinta3, marginTop:4 }}>
         Solo archivos .csv · una línea por referencia · obligatorias: Pedido, Fecha pedido y Condición de pago
        </span>
       </button>
      </div>
     )}
    </section>
   </Pagina>
  );
}

// Los pedidos que no se cargan, con su error, y la descarga del CSV para
// corregirlos y volver a subirlos.
export function PedidosConError({ pedidos, onDescargar }) {
  const n = pedidos.length;
  return (
   <div role="alert" style={{ border:`1px solid ${T.color.malBorde}`, background:T.color.malSuave, borderRadius:T.radio.control, overflow:"hidden" }}>
    <div style={{ display:"flex", alignItems:"flex-start", gap:10, padding:"12px 14px", flexWrap:"wrap" }}>
     <AlertCircle size={16} color={T.color.mal} style={{ flexShrink:0, marginTop:2 }}/>
     <div style={{ display:"flex", flexDirection:"column", gap:2, flex:"1 1 240px", minWidth:0 }}>
      <strong style={{ fontSize:13.5, color:T.color.mal }}>{`${n} ${n === 1 ? "pedido con error no se cargará" : "pedidos con error no se cargarán"}`}</strong>
      <span style={{ fontSize:12.5, color:T.color.tinta2 }}>Les falta el DANE origen: sin él no tienen sede ni corte. Descarga el archivo, completa la columna DANE_Origen y vuelve a cargarlo.</span>
     </div>
     <button onClick={onDescargar} style={{ ...botonBarra, background:T.color.superficie, display:"inline-flex", alignItems:"center", gap:6, flexShrink:0 }}>
      <Download size={15}/> {`Descargar CSV (${n})`}
     </button>
    </div>
    <div style={{ maxHeight:200, overflowY:"auto", background:T.color.superficie, borderTop:`1px solid ${T.color.malBorde}` }}>
     {pedidos.map(p => (
      <div key={p.numero_pedido} style={{ display:"flex", alignItems:"center", gap:12, padding:"8px 14px", borderBottom:`1px solid ${T.color.divisor}`, fontSize:13 }}>
       <span style={{ fontWeight:700, color:T.color.tinta, fontVariantNumeric:"tabular-nums", flexShrink:0 }}>{p.numero_pedido}</span>
       <span style={{ flex:1, minWidth:0, color:T.color.tinta2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.cliente || "Sin nombre"}</span>
       <span style={{ fontSize:12, fontWeight:600, color:T.color.mal, flexShrink:0 }}>{p.error}</span>
      </div>
     ))}
    </div>
   </div>
  );
}

// El archivo elegido: icono verde si se leyo, rojo si no, y la accion para cambiarlo.
export function ArchivoFila({ nombre, detalle, error = false, accion, onAccion }) {
  const Icono = error ? FileX : FileCheck;
  return (
   <div style={{
    display:"flex", alignItems:"center", gap:12, padding:"12px 14px",
    border:`1px solid ${T.color.borde}`, borderRadius:T.radio.control, background:T.color.superficie,
   }}>
    <span style={{
     width:36, height:36, borderRadius:9, flexShrink:0, display:"grid", placeItems:"center",
     background: error ? T.color.malSuave : T.color.bienSuave, color: error ? T.color.mal : T.color.bien,
    }}><Icono size={17}/></span>
    <div style={{ display:"flex", flexDirection:"column", minWidth:0, flex:1 }}>
     <span style={{ fontFamily:T.fuente.mono, fontSize:13.5, fontWeight:700, color:T.color.tinta, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{nombre || "Archivo sin nombre"}</span>
     <span style={{ fontSize:12, color:T.color.tinta3 }}>{detalle}</span>
    </div>
    <button onClick={onAccion} style={{
     border:"none", background:"transparent", padding:0, cursor:"pointer", flexShrink:0,
     fontFamily:"inherit", fontSize:13, fontWeight:600, color:T.color.marca,
    }}>{accion}</button>
   </div>
  );
}

// 3. Resultado del cargue. Queda en pantalla hasta que se elige que sigue.
export function ResultadoCargue({ resultado, onOtro, onIrGestion, onDescargarErrores, compacto = false, onVerPedido }) {
  const { ok, total, errores, duplicados, aprobados = 0, pendientes = 0, sinCorte = 0, conError = 0, yaEnPedidos = [] } = resultado;
  const columnas = 3 + (conError ? 1 : 0) + (yaEnPedidos.length ? 1 : 0);
  const completo = ok === total && ok > 0 && !conError;
  const conCorte = Math.max(0, aprobados - sinCorte);
  const partes = [
   aprobados ? `${aprobados} ${aprobados === 1 ? "aprobado" : "aprobados"}${sinCorte ? (conCorte ? `, ${conCorte} con corte asignado` : " sin corte") : " con corte asignado"}` : null,
   pendientes ? `${pendientes} ${pendientes === 1 ? "pendiente" : "pendientes"} de revisión` : null,
  ].filter(Boolean);
  const cifra = (label, valor, alerta) => (
   <div style={{ padding:"10px 14px", minWidth:0 }}>
    <div style={{ fontSize:12, color:T.color.tinta3 }}>{label}</div>
    <div style={{ fontSize:20, fontWeight:800, color: valor ? alerta : T.color.tenue }}>{valor}</div>
   </div>
  );
  return (
   <div style={{ padding: compacto ? "20px 14px" : "28px 20px", display:"flex", flexDirection:"column", alignItems:"center", gap:12, textAlign:"center", ...(compacto ? { ...tarjeta } : {}) }}>
    <span style={{
     width:48, height:48, borderRadius:24, display:"grid", placeItems:"center",
     background: completo ? T.color.bienSuave : T.color.ojoSuave, color: completo ? T.color.bien : T.color.ojo,
    }}>{completo ? <Check size={22}/> : <AlertCircle size={22}/>}</span>
    <div>
     <div style={{ fontSize:18, fontWeight:800, color:T.color.tinta }}>{`${ok} de ${total} ${total === 1 ? "pedido cargado" : "pedidos cargados"}`}</div>
     {partes.length > 0 && <div style={{ fontSize:13, color:T.color.tinta3, marginTop:3 }}>{partes.join(" · ")}</div>}
    </div>
    <div style={{
     display:"grid", gridTemplateColumns:`repeat(${columnas},minmax(0,1fr))`, width:"100%", maxWidth: 170 * columnas + 10, textAlign:"left",
     border:`1px solid ${T.color.borde}`, borderRadius:T.radio.control,
    }}>
     {cifra("Ya existían (omitidos)", duplicados.length, T.color.ojo)}
     <div style={{ borderLeft:`1px solid ${T.color.borde}` }}>{cifra("Fallaron", errores, T.color.mal)}</div>
     <div style={{ borderLeft:`1px solid ${T.color.borde}` }}>{cifra("Aprobados sin sede", sinCorte, T.color.ojo)}</div>
     {conError > 0 && <div style={{ borderLeft:`1px solid ${T.color.borde}` }}>{cifra("Sin DANE origen (no se subieron)", conError, T.color.mal)}</div>}
     {yaEnPedidos.length > 0 && <div style={{ borderLeft:`1px solid ${T.color.borde}` }}>{cifra("Ya estaban en Pedidos", yaEnPedidos.length, T.color.ojo)}</div>}
    </div>
    <ListaNumeros titulo="Ya existían en cartera (no se volvieron a cargar)" numeros={duplicados} onVer={onVerPedido}/>
    <ListaNumeros titulo="Aprobados que ya estaban en Pedidos (no se creó uno nuevo; revisa que el de Pedidos sea el correcto)" numeros={yaEnPedidos}/>
    {sinCorte > 0 && (
     <div style={{ fontSize:12.5, color:T.color.ojo, maxWidth:520 }}>
      Los aprobados sin sede no tienen corte: revisa que su DANE origen tenga una sede activa en Sedes y cortes.
     </div>
    )}
    <div style={{ display:"flex", gap:8, flexWrap:"wrap", justifyContent:"center", marginTop:4 }}>
     <button onClick={onOtro} style={botonBarra}>Cargar otro archivo</button>
     {conError > 0 && onDescargarErrores && (
      <button onClick={onDescargarErrores} style={{ ...botonBarra, display:"inline-flex", alignItems:"center", gap:6, color:T.color.mal }}>
       <Download size={15}/> {`Descargar los ${conError} con error`}
      </button>
     )}
     {onIrGestion && (
      <button onClick={onIrGestion} style={{ ...botonPrincipal, display:"inline-flex", alignItems:"center", gap:7 }}>
       Ir a Gestión de pedidos <ArrowRight size={15}/>
      </button>
     )}
    </div>
   </div>
  );
}

// Los numeros de pedido detras de una cifra del resultado del cargue.
// Con onVer, cada numero es un enlace que lleva al pedido en Pedidos en cartera.
function ListaNumeros({ titulo, numeros, onVer }) {
 if (!numeros || !numeros.length) return null;
 return (
  <div style={{ width:"100%", maxWidth:680, textAlign:"left" }}>
   <div style={{ fontSize:12.5, fontWeight:600, color:T.color.tinta2, marginBottom:6 }}>{titulo}</div>
   <div style={{ display:"flex", flexWrap:"wrap", gap:6, maxHeight:120, overflowY:"auto" }}>
    {numeros.map(n => onVer
     ? <button key={n} onClick={()=>onVer(n)} title="Ver en Pedidos en cartera"
        style={{ ...chipMono, cursor:"pointer", color:T.color.marca, textDecoration:"underline", border:"none", fontFamily:"inherit" }}>{n}</button>
     : <span key={n} style={chipMono}>{n}</span>)}
   </div>
  </div>
 );
}

function CargarPedidosMovil({ archivo, pedidos, filasLeidas, errMsg, resultado, resumen, carg, fileRef, leerArchivo, confirmar, cancelar, onIrGestion, textoCargando = "Cargando...", rechazados = [], onDescargarRechazados, yaEnCartera = [], yaEnPedidos = [], aCargar = pedidos.length, onVerPedido }) {
  const hayAlgo = pedidos.length > 0 || rechazados.length > 0;
  return (
   <Pagina anchoCompleto>
    <header>
     <div style={{ fontSize:12, color:T.color.tinta3 }}>{hayAlgo ? 'Revisa antes de cargar' : 'Plano CSV del día'}</div>
     <h1 style={{ ...T.texto.titulo, fontSize:23, margin:0 }}>Cargar pedidos</h1>
    </header>
    <input ref={fileRef} type="file" accept=".csv,.txt" style={{display:'none'}}
     onChange={e=>{if(e.target.files[0]) leerArchivo(e.target.files[0]);e.target.value='';}}/>

    {resultado ? null : !hayAlgo ? <>
     <section style={{ ...tarjeta, padding:20 }}>
      <button onClick={()=>fileRef.current?.click()} style={{
       width:'100%', minHeight:225, padding:'24px 20px', background:T.color.superficie,
       border:`1px dashed ${T.color.tenue}`, borderRadius:T.radio.tarjeta,
       display:'flex', flexDirection:'column', justifyContent:'center', alignItems:'center',
       gap:11, textAlign:'center', fontFamily:'inherit', cursor:'pointer',
      }}>
       <span style={{ width:48, height:48, borderRadius:12, display:'grid', placeItems:'center', background:T.color.marcaSuave, color:T.color.marca }}><Upload size={23}/></span>
       <strong style={{ fontSize:15, color:T.color.tinta }}>Elige el archivo CSV</strong>
       <span style={{ fontSize:12.5, color:T.color.tinta3, maxWidth:260 }}>Solo archivos .csv · una línea por referencia del pedido</span>
       <span style={{ ...botonPrincipal, display:'inline-flex', alignItems:'center', gap:7, marginTop:3 }}><FolderOpen size={17}/> Seleccionar archivo</span>
      </button>
     </section>
     <section style={{ ...tarjeta, padding:'14px 16px', display:'grid', gap:13, fontSize:12.5, lineHeight:1.5, color:T.color.tinta2 }}>
      <div><Check size={14} color={T.color.info} style={{verticalAlign:'middle', marginRight:7}}/>Con plazo mayor a 0 días entra Aprobado y toma el siguiente corte de su sede.</div>
      <div><Clock size={14} color={T.color.ojoPunto} style={{verticalAlign:'middle', marginRight:7}}/>De contado entra Pendiente para revisión en Gestión.</div>
      <div><span style={{color:T.color.info,marginRight:8}}>ⓘ</span>Obligatorias: Pedido, Fecha pedido y Condición de pago.</div>
     </section>
    </> : <>
     <section style={{ ...tarjeta, padding:'12px 14px', display:'flex', alignItems:'center', gap:10 }}>
      <span style={{ width:36, height:36, flexShrink:0, borderRadius:10, display:'grid', placeItems:'center', background:T.color.bienSuave, color:T.color.bien }}><Check size={18}/></span>
      <div style={{minWidth:0,flex:1}}>
       <div style={{fontWeight:700,fontSize:13.5,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{archivo}</div>
       <div style={{fontSize:11.5,color:T.color.tinta3}}>{`${filasLeidas} filas · ${pedidos.length + rechazados.length} pedidos`}</div>
      </div>
      <button onClick={()=>fileRef.current?.click()} style={{border:'none',background:'transparent',color:T.color.marca,fontWeight:700,cursor:'pointer'}}>Cambiar</button>
     </section>
     <section style={{ ...tarjeta, display:'grid', gridTemplateColumns:'repeat(3,minmax(0,1fr))' }}>
      {[["Leídos",resumen.total,T.color.tinta],["Aprobados",resumen.aprobado,T.color.info],["Pendientes",resumen.pendiente,T.color.ojoPunto]].map(([label,valor,color],i)=>(
       <div key={label} style={{padding:'11px 10px',borderLeft:i?`1px solid ${T.color.borde}`:'none'}}>
        <div style={{fontSize:11,color:T.color.tinta3}}><span style={{color}}>●</span> {label}</div>
        <strong style={{fontSize:19,color:T.color.tinta}}>{valor}</strong>
       </div>
      ))}
     </section>
     {rechazados.length > 0 && <PedidosConError pedidos={rechazados} onDescargar={onDescargarRechazados} />}
     {(yaEnCartera.length > 0 || yaEnPedidos.length > 0) && <section style={{ ...tarjeta, padding:'12px 14px', display:'flex', flexDirection:'column', gap:12 }}>
      <ListaNumeros titulo={`Ya existen en cartera (${yaEnCartera.length}): no se vuelven a cargar`} numeros={yaEnCartera} onVer={onVerPedido}/>
      <ListaNumeros titulo={`Ya están en Pedidos (${yaEnPedidos.length}): al aprobarse no se crea uno nuevo`} numeros={yaEnPedidos}/>
     </section>}
     {pedidos.length > 0 && <section style={{ ...tarjeta, padding:'2px 14px' }}>
      {pedidos.slice(0,100).map(p=>{
       const est=ESTADOS_CARTERA[p.estado_cartera]||ESTADOS_CARTERA.pendiente;
       return <div key={p.numero_pedido} style={{padding:'12px 0',borderBottom:`1px solid ${T.color.divisor}`,display:'flex',gap:12,justifyContent:'space-between'}}>
        <div style={{minWidth:0}}><strong style={{fontSize:13}}>{p.numero_pedido}</strong>
         <div style={{fontSize:12.5,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{p.cliente}</div>
         <div style={{fontSize:11.5,color:T.color.tinta3}}>NIT {p.nit}</div></div>
        <div style={{textAlign:'right',flexShrink:0}}><strong style={{fontSize:13}}>{fCOP(p.valor_total)}</strong>
         <div style={{fontSize:11.5,color:est.color,background:est.bg,borderRadius:20,padding:'2px 7px',marginTop:5}}>● {est.label}</div></div>
       </div>;
      })}
      {pedidos.length>100 && <div style={{padding:10,fontSize:12,color:T.color.tinta3}}>Mostrando 100 de {pedidos.length}; se cargan todos.</div>}
     </section>}
     <p style={{textAlign:'center',fontSize:12,color:T.color.tinta3,margin:0}}>Se carga tal como viene; no se puede editar aquí.</p>
    </>}
    {errMsg && <div role="alert" style={{background:T.color.malSuave,color:T.color.mal,padding:12,borderRadius:10,fontSize:13}}><strong>{errMsg.titulo}</strong> {errMsg.detalle}</div>}
    {resultado && <ResultadoCargue resultado={resultado} onOtro={cancelar} onIrGestion={onIrGestion} onDescargarErrores={rechazados.length ? onDescargarRechazados : null} compacto onVerPedido={onVerPedido} />}
    {hayAlgo && !resultado && <div style={{height:65}}/>}
    {hayAlgo && !resultado && <div style={{position:'fixed',left:0,right:0,bottom:0,zIndex:110,background:T.color.superficie,borderTop:`1px solid ${T.color.borde}`,padding:'10px 16px calc(12px + env(safe-area-inset-bottom, 0px))',display:'grid',gridTemplateColumns:'1fr 1.6fr',gap:8}}>
     <button onClick={cancelar} disabled={carg} style={{...botonBarra,justifyContent:'center'}}>Cancelar</button>
     <button onClick={confirmar} disabled={carg||aCargar===0} style={{...botonPrincipal,justifyContent:'center',opacity:aCargar===0?0.6:1}}><Upload size={16}/> {carg?textoCargando:aCargar===0?'Nada nuevo para cargar':`Cargar ${aCargar} pedidos`}</button>
    </div>}
   </Pagina>
  );
}

// ── GESTIÓN PEDIDOS (CARTERA) ──────────────────────────────────────────────────
// onPedidosCambiaron: al aprobar, la base crea el pedido en Pedidos; la app
// vuelve a leer esa lista para que aparezca sin recargar la pagina.
// Trae los pedidos de cartera cuya fecha de ingreso (created_at) cae en los
// limites, de a 1000: la base no entrega mas de 1000 filas por consulta, y sin
// esto los listados se quedaban cortos sin avisar.
async function traerPedidosCartera(armar, limites) {
  const { desde, antesDe } = limitesInstante(limites);
  let todos = [];
  for (let i = 0; ; i += 1000) {
    let q = armar();
    if (desde) q = q.gte('created_at', desde);
    if (antesDe) q = q.lt('created_at', antesDe);
    const { data, error } = await q.order('created_at', { ascending:false }).order('id').range(i, i + 999);
    if (error) throw error;
    todos = todos.concat(data || []);
    if (!data || data.length < 1000) break;
  }
  return todos;
}

export function GestionPedidos({user, showToast, onPedidosCambiaron}) {
  const esMovil = useEsMovil();
  const [pedidos,    setPedidos]    = useState([]);
  const [filtroEst,  setFiltroEst]  = useState('todos');
  // Si se llega desde un pedido repetido del cargue, abre ya buscado.
  const [busq,       setBusq]       = useState(() => pedidoPorBuscar || '');
  useEffect(() => { pedidoPorBuscar = null; }, []);
  const [seleccion,  setSeleccion]  = useState(new Set());
  const [modRechazar,setModRechazar]= useState(null);
  const [carg,       setCarg]       = useState(false);
  const [aprobando,  setAprobando]  = useState(false);
  // Fecha de ingreso (cuando se subio el pedido). Por defecto todas, para que
  // ningun pendiente viejo quede escondido.
  const [rango,      setRango]      = useState('todo');
  const [desdeF,     setDesdeF]     = useState('');
  const [hastaF,     setHastaF]     = useState('');
  const [pagina,     setPagina]     = useState(1);
  const [porPagina,  setPorPagina]  = useState(100);
  const limites = limitesFecha(rango, desdeF, hastaF);

  const cargar = async () => {
    setCarg(true);
    try {
      const data = await traerPedidosCartera(() => supabase.from('pedidos_cartera').select('*')
        .in('estado_cartera',['pendiente','preaprobado','cartera_vencida','aprobado','rechazado']), limites);
      setPedidos(data);
    } catch { showToast("No se pudieron cargar los pedidos","error"); }
    setSeleccion(new Set());
    setCarg(false);
  };
  useEffect(()=>{cargar();},[rango, limites.desde, limites.hasta]);
  useEffect(()=>{setPagina(1);},[busq, filtroEst, rango, desdeF, hastaF]);

  const filtrados = pedidos.filter(p=>{
    if(filtroEst!=='todos'&&p.estado_cartera!==filtroEst) return false;
    if(busq){
      const q=busq.toLowerCase();
      return p.numero_pedido?.toLowerCase().includes(q)||p.cliente?.toLowerCase().includes(q)||p.nit?.toLowerCase().includes(q)||p.vendedor?.toLowerCase().includes(q);
    }
    return true;
  });

  const paginaItems = filtrados.slice((pagina - 1) * porPagina, pagina * porPagina);
  // La casilla de arriba marca los pendientes de la pagina que se ve.
  const pendientesAprobacion = paginaItems.filter(p=>['pendiente','preaprobado','cartera_vencida'].includes(p.estado_cartera));

  const toggleSel = (id) => {
    const s=new Set(seleccion);
    s.has(id)?s.delete(id):s.add(id);
    setSeleccion(s);
  };
  const selTodos = () => {
    if(seleccion.size===pendientesAprobacion.length) setSeleccion(new Set());
    else setSeleccion(new Set(pendientesAprobacion.map(p=>p.id)));
  };

  const aprobarPedido = async (id) => {
    const pedido = pedidos.find(p=>p.id===id);
    if(!pedido) return {ok:false};
    // Solo se aprueba lo que esta por decidir. Aprobar de nuevo un aprobado le
    // asignaba otro corte y le sumaba un cupo; un rechazado se reactiva primero.
    if(!['pendiente','preaprobado','cartera_vencida'].includes(pedido.estado_cartera)) return {ok:false, yaDecidido:true};
    const ahora = new Date().toISOString();
    const corte = await asignarCorte(pedido.dane_origen);
    const upd = { estado_cartera:'aprobado', fecha_aprobacion:ahora, aprobado_por:user.id, estado_impresion:'no_impreso' };
    if(corte){upd.corte_id=corte.corteId;upd.fecha_corte=corte.fechaCorte;}
    await supabase.from('pedidos_cartera').update(upd).eq('id',id);
    await supabase.from('historial_cartera').insert({pedido_id:id,decision:'aprobado',usuario_id:user.id,motivo:'Aprobado por cartera'});
    const yaEnPedidos = (await yaEstabanEnPedidos([id])).length > 0;
    return {ok:true, sinCorte:!corte, yaEnPedidos, numero:pedido.numero_pedido};
  };

  const aprobarUno = async (id) => {
    setAprobando(true);
    const {sinCorte, yaEnPedidos, numero} = await aprobarPedido(id);
    setAprobando(false);
    if(yaEnPedidos) showToast(`Pedido aprobado, pero ${numero} ya estaba en Pedidos: no se creó uno nuevo`,"error");
    else showToast("✓ Pedido aprobado"+(sinCorte?" · Sin sede configurada (verificar DANE Origen)":""),"success");
    cargar();
    onPedidosCambiaron?.();
  };

  const aprobarSeleccionados = async () => {
    if(!seleccion.size){showToast("Selecciona al menos un pedido","error");return;}
    setAprobando(true);
    let ok=0; let sinCorte=0; let omitidos=0; const yaEnPedidos=[];
    for(const id of seleccion){
      const res = await aprobarPedido(id);
      if(res.ok){ ok++; if(res.sinCorte) sinCorte++; if(res.yaEnPedidos) yaEnPedidos.push(res.numero); }
      else if(res.yaDecidido) omitidos++;
    }
    setAprobando(false);
    let msg=`✓ ${ok} pedido(s) aprobado(s)`;
    if(sinCorte>0) msg+=` · ${sinCorte} sin sede configurada (verificar DANE Origen)`;
    if(omitidos>0) msg+=` · ${omitidos} ya estaban aprobados o rechazados`;
    if(yaEnPedidos.length) msg+=` · ya estaban en Pedidos (no se crearon de nuevo): ${yaEnPedidos.join(', ')}`;
    showToast(msg, yaEnPedidos.length ? "error" : "success");
    cargar();
    if(ok>0) onPedidosCambiaron?.();
  };

  const reactivar = async (id) => {
    if(!window.confirm("¿Reactivar este pedido? Volverá a estado Pendiente para revisión.")) return;
    await supabase.from('pedidos_cartera').update({estado_cartera:'pendiente',motivo_rechazo:null}).eq('id',id);
    await supabase.from('historial_cartera').insert({pedido_id:id,decision:'reactivado',usuario_id:user.id,motivo:'Reactivado desde rechazado'});
    showToast("↺ Pedido reactivado · Ahora está Pendiente","success");
    cargar();
  };

  const rechazar = async (pedidoId, motivo) => {
    const pedido = pedidos.find(p=>p.id===pedidoId);
    if(!pedido) return;
    await supabase.from('pedidos_cartera').update({estado_cartera:'rechazado',motivo_rechazo:motivo}).eq('id',pedidoId);
    await supabase.from('historial_cartera').insert({pedido_id:pedidoId,decision:'rechazado',usuario_id:user.id,motivo});
    // El aviso dice lo que de verdad paso con el correo: enviado, sin
    // destinatario o fallo. Antes decia "enviado" aunque fallara.
    const correo = await enviarCorreoRechazo(pedidoId);
    showToast(`Pedido rechazado · ${correo.texto}`, correo.ok ? "info" : "error");
    setModRechazar(null);
    cargar();
  };

  const tabs=[
    {k:'todos',l:'Todos'},
    {k:'preaprobado',l:'Preaprobados'},
    {k:'pendiente',l:'Pendientes'},
    {k:'aprobado',l:'Aprobados'},
    {k:'rechazado',l:'Rechazados'},
  ];

  const conteos={};
  pedidos.forEach(p=>{conteos[p.estado_cartera]=(conteos[p.estado_cartera]||0)+1;});

  const todosVisiblesMarcados = pendientesAprobacion.length > 0 && pendientesAprobacion.every(x => seleccion.has(x.id));

  const filtroFechas = <FiltroFechas rango={rango} setRango={setRango} desde={desdeF} setDesde={setDesdeF} hasta={hastaF} setHasta={setHastaF} ancho={esMovil ? '100%' : 230}/>;

  if (esMovil) return <GestionPedidosMovil filtroFechas={filtroFechas}
    pedidos={pedidos} filtrados={filtrados} tabs={tabs} conteos={conteos}
    filtroEst={filtroEst} setFiltroEst={setFiltroEst} busq={busq} setBusq={setBusq}
    seleccion={seleccion} toggleSel={toggleSel} setSeleccion={setSeleccion}
    cargar={cargar} carg={carg} aprobando={aprobando}
    aprobarUno={aprobarUno} aprobarSeleccionados={aprobarSeleccionados}
    reactivar={reactivar} setModRechazar={setModRechazar}
    modRechazar={modRechazar} rechazar={rechazar}
  />;

  return (
   <Pagina>
    <Encabezado
     titulo="Gestion de pedidos"
     descripcion="Aprobacion de pedidos segun el estado de cartera del cliente"
     acciones={
      <button onClick={cargar} style={botonBarra} disabled={carg}>
       {carg ? "Actualizando..." : "Actualizar"}
      </button>
     }
    />

    {/* Los indicadores son el filtro: tocar uno deja solo ese estado. */}
    <Indicadores items={tabs.map(x => ({
     label: x.l,
     valor: x.k === "todos" ? pedidos.length : (conteos[x.k] || 0),
     color: x.k === "todos" ? T.color.tinta : (ESTADOS_CARTERA[x.k]?.color || T.color.tinta3),
     activo: filtroEst === x.k,
     onClick: () => setFiltroEst(x.k),
    }))}/>

    <section style={{ ...tarjeta, overflow:"hidden" }}>
     {seleccion.size > 0 ? (
      <BarraSeleccion
       cantidad={seleccion.size}
       onLimpiar={()=>setSeleccion(new Set())}
       acciones={
        <button onClick={aprobarSeleccionados} disabled={aprobando}
         style={{ ...botonBarra, background:T.color.bienPunto, border:"none", color:"#fff" }}>
         {aprobando ? "Aprobando..." : `Aprobar ${seleccion.size} pedido(s)`}
        </button>
       }
      />
     ) : (
      <BarraFiltros derecha={`${filtrados.length} de ${pedidos.length}`}>
       <Buscador valor={busq} onChange={setBusq} placeholder="Buscar pedido, NIT, cliente o asesor" ancho={300}/>
       {filtroFechas}
      </BarraFiltros>
     )}

     {filtrados.length === 0 ? (
      <div style={{ padding:48, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
       {pedidos.length === 0 ? (rango === 'todo' ? "Sin pedidos cargados. Empieza por Cargar pedidos." : "No hay pedidos cargados en esas fechas.") : "Ningun pedido coincide con el filtro."}
      </div>
     ) : (
      <TablaDesplazable>
       <table style={{ width:"100%", borderCollapse:"collapse", minWidth:940 }}>
        <thead>
         <tr>
          <th style={{ ...th, width:42 }}>
           <input type="checkbox" checked={todosVisiblesMarcados} onChange={selTodos}
            disabled={pendientesAprobacion.length === 0}
            title={pendientesAprobacion.length ? "Seleccionar los pendientes visibles" : "No hay pedidos por aprobar"}
            style={{ width:15, height:15, accentColor:T.color.marca, cursor: pendientesAprobacion.length ? "pointer" : "not-allowed" }}/>
          </th>
          <th style={th}>Pedido</th>
          <th style={th}>Cliente</th>
          <th style={th}>Asesor</th>
          <th style={{...th, textAlign:"right"}}>Valor</th>
          <th style={{...th, textAlign:"right"}}>Plazo</th>
          <th style={th}>Estado</th>
          <th style={th}>Corte</th>
          <th style={{...th, textAlign:"right"}}>Acciones</th>
         </tr>
        </thead>
        <tbody>
         {paginaItems.map(x => {
          const marcado = seleccion.has(x.id);
          const est = ESTADOS_CARTERA[x.estado_cartera] || ESTADOS_CARTERA.pendiente;
          const decidible = x.estado_cartera !== "aprobado" && x.estado_cartera !== "rechazado";
          return (
           <tr key={x.id} style={{ background: marcado ? T.color.marcaSuave : "transparent" }}>
            <td style={td}>
             {decidible && (
              <input type="checkbox" checked={marcado} onChange={()=>toggleSel(x.id)}
               title="Seleccionar para aprobar"
               style={{ width:15, height:15, accentColor:T.color.marca, cursor:"pointer" }}/>
             )}
            </td>
            <td style={td}>
             <span style={chipMono}>{x.numero_pedido}</span>
             {x.fecha_pedido && <div style={{ ...T.texto.meta, color:T.color.tinta3, marginTop:3 }}>Fecha del plano: {x.fecha_pedido}</div>}
            </td>
            <td style={{ ...td, maxWidth:220 }}>
             <div style={{ fontWeight:600, color:T.color.tinta, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
              {x.cliente}
             </div>
             <div style={mono}>{x.nit}</div>
            </td>
            <td style={td}>{x.vendedor || <span style={{ color:T.color.tinta3 }}>-</span>}</td>
            <td style={tdCifra}>{fCOP(x.valor_total)}</td>
            <td style={tdCifra}>{x.plazo || 0}</td>
            <td style={td}>
             <span style={{
              display:"inline-flex", alignItems:"center", gap:6, padding:"3px 10px",
              borderRadius:T.radio.pastilla, background:est.bg, color:est.color,
              fontSize:12, fontWeight:600, whiteSpace:"nowrap",
             }}>
              <span style={{ width:6, height:6, borderRadius:3, background:est.color }}/>
              {est.label}
             </span>
             {x.motivo_rechazo && (
              <div style={{ ...T.texto.meta, color:T.color.mal, marginTop:3, whiteSpace:"pre-line" }}>{x.motivo_rechazo}</div>
             )}
            </td>
            <td style={td}>
             {x.estado_cartera !== "aprobado" ? (
              <span style={{ color:T.color.tinta3 }}>—</span>
             ) : (() => {
              const etapa = etapaCartera(x);
              return (
               <>
                <div>{x.fecha_corte ? fFechaHora(x.fecha_corte) : <span style={{ color:T.color.ojo }}>Sin corte asignado</span>}</div>
                <div style={{ ...T.texto.meta, color:etapa.color, marginTop:3 }}>{etapa.corto}</div>
               </>
              );
             })()}
            </td>
            <td style={{ ...td, textAlign:"right" }}>
             <div style={{ display:"inline-flex", gap:6 }}>
              {decidible && (
               <>
                <button style={{ ...botonFila, background:T.color.bienPunto, border:"none", color:"#fff" }}
                 onClick={()=>aprobarUno(x.id)}>Aprobar</button>
                <button style={{ ...botonFila, color:T.color.mal, borderColor:T.color.malBorde }}
                 onClick={()=>setModRechazar(x)}>Rechazar</button>
               </>
              )}
              {x.estado_cartera === "rechazado" && (
               <button style={botonFila} onClick={()=>reactivar(x.id)}>Reactivar</button>
              )}
             </div>
            </td>
           </tr>
          );
         })}
        </tbody>
       </table>
      </TablaDesplazable>
     )}

     <PieTabla izquierda={`${filtrados.length} ${filtrados.length === 1 ? "pedido" : "pedidos"}`}
      derecha={<Paginador total={filtrados.length} page={pagina} setPage={setPagina} pageSize={porPagina} setPageSize={setPorPagina}/>}/>
    </section>

    {modRechazar && (
     <ModalRechazar pedido={modRechazar} onClose={()=>setModRechazar(null)}
      onRechazar={(motivo)=>rechazar(modRechazar.id, motivo)}/>
    )}
   </Pagina>
  );
}

function GestionPedidosMovil({ filtroFechas, pedidos, filtrados, tabs, conteos, filtroEst, setFiltroEst, busq, setBusq,
 seleccion, toggleSel, setSeleccion, cargar, carg, aprobando, aprobarUno, aprobarSeleccionados,
 reactivar, setModRechazar, modRechazar, rechazar }) {
 const espera = useRef(null);
 const omitirClick = useRef(0);
 const pendientes = pedidos.filter(p=>['pendiente','preaprobado','cartera_vencida'].includes(p.estado_cartera)).length;
 const ordenados = filtrados.slice().sort((a,b)=>{
  const aPend = ['pendiente','preaprobado','cartera_vencida'].includes(a.estado_cartera);
  const bPend = ['pendiente','preaprobado','cartera_vencida'].includes(b.estado_cartera);
  return Number(bPend)-Number(aPend);
 });
 // De a 30 y "Ver mas": en el celular es mas comodo que un paginador.
 const [tope, setTope] = useState(30);
 useEffect(()=>{setTope(30);},[busq, filtroEst, pedidos]);
 const detenerPulsacion = () => { if(espera.current){clearTimeout(espera.current);espera.current=null;} };
 useEffect(()=>()=>detenerPulsacion(),[]);

 return <Pagina anchoCompleto>
  <header style={{display:'flex',alignItems:'flex-end',justifyContent:'space-between',gap:10}}>
   <div><div style={{fontSize:12,color:T.color.tinta3}}>{pedidos.length} pedidos · {pendientes} por revisar</div>
    <h1 style={{...T.texto.titulo,fontSize:23,margin:0}}>Gestión de pedidos</h1></div>
   <button onClick={cargar} disabled={carg} aria-label="Actualizar pedidos" style={{...botonBarra,width:38,height:38,padding:0,display:'grid',placeItems:'center',flexShrink:0}}><RefreshCw size={17}/></button>
  </header>

  <Buscador valor={busq} onChange={setBusq} placeholder="Pedido, NIT, cliente o asesor" ancho="100%"/>
  {filtroFechas}
  <div style={{display:'flex',gap:6,overflowX:'auto',margin:'0 -16px',padding:'0 16px 2px',scrollbarWidth:'none'}}>
   {tabs.filter(t=>t.k!=='preaprobado'||conteos.preaprobado).map(t=>{
    const activo=filtroEst===t.k;
    return <button key={t.k} onClick={()=>setFiltroEst(t.k)} style={{padding:'8px 12px',whiteSpace:'nowrap',borderRadius:99,border:`1px solid ${activo?T.color.marca:T.color.borde2}`,background:activo?T.color.marca:T.color.superficie,color:activo?'#fff':T.color.tinta2,fontFamily:'inherit',fontSize:12.5,fontWeight:600,cursor:'pointer'}}>{t.l} <span style={{marginLeft:4,opacity:.75}}>{t.k==='todos'?pedidos.length:conteos[t.k]||0}</span></button>;
   })}
  </div>

  {seleccion.size>0 && <div style={{...tarjeta,padding:'10px 12px',display:'flex',alignItems:'center',gap:8,position:'sticky',top:0,zIndex:10}}>
   <strong style={{flex:1,fontSize:13}}>{seleccion.size} seleccionado(s)</strong>
   <button onClick={()=>setSeleccion(new Set())} style={{...botonBarra,padding:'7px 9px'}}>Limpiar</button>
   <button onClick={aprobarSeleccionados} disabled={aprobando} style={{...botonPrincipal,padding:'8px 10px',background:T.color.bien}}>{aprobando?'Aprobando...':`Aprobar (${seleccion.size})`}</button>
  </div>}

  {ordenados.length===0 ? <div style={{...tarjeta,padding:30,textAlign:'center',color:T.color.tinta3,fontSize:13}}>Ningún pedido coincide con el filtro.</div> :
   <div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:8}}>{ordenados.slice(0,tope).map(x=>{
    const est=ESTADOS_CARTERA[x.estado_cartera]||ESTADOS_CARTERA.pendiente;
    const decidible=x.estado_cartera!=='aprobado'&&x.estado_cartera!=='rechazado';
    const marcado=seleccion.has(x.id);
    const etapa=x.estado_cartera==='aprobado'?etapaCartera(x):null;
    return <article key={x.id}
     onPointerDown={e=>{if(!decidible||e.pointerType!=='touch'||e.target.closest('button'))return;detenerPulsacion();espera.current=setTimeout(()=>{toggleSel(x.id);omitirClick.current=Date.now()+700;espera.current=null;},500);}}
     onPointerUp={detenerPulsacion} onPointerCancel={detenerPulsacion} onPointerLeave={detenerPulsacion}
     onContextMenu={e=>{if(decidible){e.preventDefault();detenerPulsacion();if(Date.now()>omitirClick.current){toggleSel(x.id);omitirClick.current=Date.now()+700;}}}}
     onClick={()=>{if(Date.now()<omitirClick.current)return;if(seleccion.size>0&&decidible)toggleSel(x.id);}}
     style={{...tarjeta,padding:'12px 13px',background:marcado?T.color.marcaSuave:T.color.superficie,borderColor:marcado?T.color.marca:T.color.borde,touchAction:'pan-y'}}>
     <div style={{display:'flex',justifyContent:'space-between',gap:10,alignItems:'flex-start'}}>
      <div style={{display:'flex',gap:6,alignItems:'baseline'}}><strong style={{fontSize:13.5}}>{x.numero_pedido}</strong><span style={{fontSize:11,color:T.color.tinta3}}>{x.fecha_pedido?fFechaDia(x.fecha_pedido):''}</span></div>
      <strong style={{fontSize:13.5,whiteSpace:'nowrap'}}>{fCOP(x.valor_total)}</strong>
     </div>
     <div style={{fontSize:12.5,fontWeight:600,marginTop:7,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{x.cliente}</div>
     <div style={{fontSize:11.5,color:T.color.tinta3,marginTop:2}}>NIT {x.nit} · Asesor {x.vendedor||'—'} · {x.plazo>0?`${x.plazo} días`:'Contado'}</div>
     <div style={{display:'flex',alignItems:'center',gap:6,marginTop:8,minWidth:0,fontSize:11.5}}>
      <span style={{background:est.bg,color:est.color,borderRadius:99,padding:'3px 7px',fontWeight:700,whiteSpace:'nowrap'}}>● {est.label}</span>
      <span style={{color:etapa?.color||T.color.tinta3,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{etapa?(x.fecha_corte?`${fFechaHora(x.fecha_corte)} · ${etapa.corto}`:'Sin corte asignado'):x.estado_cartera==='rechazado'?(x.motivo_rechazo||'Rechazado'):'Contado · requiere revisión'}</span>
     </div>
     {decidible && seleccion.size===0 && <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:7,borderTop:`1px solid ${T.color.divisor}`,marginTop:9,paddingTop:9}}>
      <button onClick={e=>{e.stopPropagation();setModRechazar(x);}} disabled={aprobando} style={{border:'none',borderRadius:9,padding:'10px 6px',background:T.color.malSuave,color:T.color.mal,fontWeight:700,fontFamily:'inherit'}}><X size={14} style={{verticalAlign:'middle',marginRight:4}}/> Rechazar</button>
      <button onClick={e=>{e.stopPropagation();aprobarUno(x.id);}} disabled={aprobando} style={{border:'none',borderRadius:9,padding:'10px 6px',background:T.color.bien,color:'#fff',fontWeight:700,fontFamily:'inherit'}}><Check size={14} style={{verticalAlign:'middle',marginRight:4}}/> Aprobar</button>
     </div>}
     {x.estado_cartera==='rechazado' && <button onClick={e=>{e.stopPropagation();reactivar(x.id);}} style={{...botonBarra,marginTop:9}}>Reactivar</button>}
     {decidible&&seleccion.size>0&&<div style={{fontSize:11,color:T.color.marca,marginTop:7}}>{marcado?'✓ Seleccionado':'Toca para seleccionar'}</div>}
    </article>;
   })}</div>}
  {ordenados.length>tope && <button onClick={()=>setTope(n=>n+30)} style={{...botonBarra,justifyContent:'center'}}>Ver más · {ordenados.length-tope} restantes</button>}
  {modRechazar && <ModalRechazar pedido={modRechazar} onClose={()=>setModRechazar(null)} onRechazar={motivo=>rechazar(modRechazar.id,motivo)}/>}
 </Pagina>;
}

export function ModalRechazar({pedido, onRechazar, onClose}) {
  const esMovil = useEsMovil();
  const [motivo, setMotivo] = useState('');
  const [carg,   setCarg]   = useState(false);
  const confirmar = async () => {
    if(!motivo.trim()){return;}
    setCarg(true);
    await onRechazar(motivo.trim());
    setCarg(false);
  };
  if(esMovil) return <div style={{position:'fixed',inset:0,zIndex:150,background:'rgba(23,20,31,.45)',display:'flex',alignItems:'flex-end'}}>
   <div onClick={e=>e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Rechazar pedido ${pedido.numero_pedido}`} style={{width:'100%',boxSizing:'border-box',maxHeight:'90vh',overflowY:'auto',background:T.color.superficie,borderRadius:'20px 20px 0 0',padding:'9px 16px calc(16px + env(safe-area-inset-bottom, 0px))'}}>
    <div style={{width:36,height:4,background:T.color.tenue,borderRadius:4,margin:'0 auto 14px'}}/>
    <h2 style={{fontSize:17,margin:'0 0 3px'}}>Rechazar pedido {pedido.numero_pedido}</h2>
    <p style={{margin:'0 0 15px',fontSize:12.5,color:T.color.tinta3}}>No pasa a logística. Se puede reactivar después.</p>
    <div style={{background:T.color.superficie2,borderRadius:11,padding:12,display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,fontSize:12.5}}>
     <div style={{gridColumn:'1 / -1'}}><span style={{color:T.color.tinta3}}>Cliente</span><div>{pedido.cliente}</div></div>
     <div><span style={{color:T.color.tinta3}}>NIT</span><div>{pedido.nit}</div></div><div><span style={{color:T.color.tinta3}}>Valor</span><div style={{fontWeight:700}}>{fCOP(pedido.valor_total)}</div></div>
     <div><span style={{color:T.color.tinta3}}>Asesor</span><div>{pedido.vendedor||'Sin asesor'}</div></div><div><span style={{color:T.color.tinta3}}>Plazo</span><div>{pedido.plazo>0?`${pedido.plazo} días`:'Contado'}</div></div>
    </div>
    <label style={{display:'block',fontSize:13,fontWeight:600,margin:'14px 0 5px'}}>Motivo del rechazo <span style={{color:T.color.mal}}>•</span></label>
    <textarea value={motivo} onChange={e=>setMotivo(e.target.value)} rows={4} placeholder="Explica el motivo" style={{width:'100%',boxSizing:'border-box',border:`1px solid ${T.color.marca}`,borderRadius:10,padding:12,font:'inherit',fontSize:14,resize:'vertical'}}/>
    <div style={{display:'flex',gap:8,background:T.color.ojoSuave,color:T.color.ojo,borderRadius:10,padding:11,fontSize:12,marginTop:10,lineHeight:1.4}}><Mail size={16} style={{flexShrink:0}}/>Al confirmar se envía un correo automático al asesor con el motivo del rechazo.</div>
    <div style={{display:'grid',gridTemplateColumns:'1fr 1.5fr',gap:8,marginTop:14}}>
     <button onClick={onClose} disabled={carg} style={{...botonBarra,justifyContent:'center'}}>Cancelar</button>
     <button onClick={confirmar} disabled={carg||!motivo.trim()} style={{...botonPrincipal,background:T.color.mal,justifyContent:'center',opacity:motivo.trim()?1:.55}}>{carg?'Rechazando...':'Rechazar pedido'}</button>
    </div>
   </div>
  </div>;
  return (
   <ModalGestion
    titulo="Rechazar pedido"
    descripcion={pedido.numero_pedido}
    onClose={onClose}
    onGuardar={confirmar}
    textoGuardar="Confirmar rechazo"
    guardando={carg}
    guardarDeshabilitado={!motivo.trim()}
   >
    <Resumen datos={[
     { label:"Cliente", valor:pedido.cliente },
     { label:"NIT", valor:pedido.nit, mono:true },
     { label:"Valor", valor:fCOP(pedido.valor_total) },
     { label:"Asesor", valor:pedido.vendedor || "Sin asesor" },
    ]}/>

    <AreaTexto
     label="Motivo del rechazo"
     obligatorio
     valor={motivo}
     onChange={setMotivo}
     placeholder="Explica el motivo para notificar al asesor"
     filas={4}
    />

    <FranjaInfo>
     Al confirmar se envia un correo automatico al asesor con el motivo del rechazo.
    </FranjaInfo>
   </ModalGestion>
  );
}

// ── MÓDULO LOGÍSTICA ───────────────────────────────────────────────────────────
export function ModuloLogistica({showToast}) {
  const esMovil = useEsMovil();
  // Pedido que logistica devuelve al asesor (ModalDevolverPedido).
  const [devolver, setDevolver] = useState(null);
  const [sedes,   setSedes]   = useState([]);
  const [cortes,  setCortes]  = useState([]);
  const [filtroSede, setFiltroSede] = useState('');
  const [filtroFecha,setFiltroFecha]= useState(hoyLocal());
  // La pantalla arranca en "pendientes" y no en el dia de hoy porque su trabajo
  // es imprimir lo que falte, no mirar una fecha. Cuando los cortes de hoy se
  // llenan o ya pasaron, el pedido cae en un corte de otro dia: mirando un
  // solo dia esos quedaban invisibles y nadie los imprimia.
  const [modoFecha,  setModoFecha]  = useState('pendientes');
  const [filtroImp,  setFiltroImp]  = useState('no_impreso');
  const [pedidos,    setPedidos]    = useState([]);
  const [imprimiendo,setImprimiendo]=useState(null); // id del corte que se esta imprimiendo
  const [corteSel,setCorteSel]=useState(null); // el corte cuyos pedidos se ven a la derecha
  // Pedidos recien enviados a imprimir que esperan la confirmacion de que si
  // salieron: {ids, que}. Solo al confirmar se marcan impresos.
  const [porConfirmar,setPorConfirmar]=useState(null);
  const [marcando,setMarcando]=useState(false);
  // Ancho de la tarjeta de cortes. Los cortes y sus pedidos van siempre lado a
  // lado; cuando la tarjeta es angosta la tabla se compacta en vez de bajar el
  // panel: la fecha y lo que falta por imprimir pasan debajo de la sede.
  const refCortes = useRef(null);
  const [anchoCortes, setAnchoCortes] = useState(1000);
  useEffect(() => {
    const el = refCortes.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setAnchoCortes(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [esMovil]);
  // Cuantos pedidos tiene cada corte y cuantos ya se imprimieron. Se cuenta
  // aparte de "pedidos" porque esa lista va filtrada (pendientes, por imprimir)
  // y el boton del corte tiene que saber si imprime o reimprime todo el corte.
  const [impresionCortes,setImpresionCortes]=useState({});

  useEffect(()=>{
    supabase.from('sedes').select('*').order('nombre').then(({data})=>setSedes(data||[]));
  },[]);

  const cargar = async () => {
    // En "pendientes" se arranca por los pedidos, no por la fecha: se traen
    // todos los aprobados sin imprimir y despues los cortes a los que
    // pertenecen, vengan del dia que vengan.
    if(modoFecha==='pendientes'){
      const {data:pend} = await supabase.from('pedidos_cartera')
        .select('*')
        .eq('estado_cartera','aprobado')
        .not('corte_id','is',null)
        .or('estado_impresion.eq.no_impreso,estado_impresion.is.null')
        .order('fecha_corte');
      const ids=[...new Set((pend||[]).map(x=>x.corte_id))];
      let cortesPend=[];
      if(ids.length){
        let qc=supabase.from('cortes_programados').select('*, sedes(nombre,municipio)')
          .in('id',ids).order('fecha').order('hora_corte');
        if(filtroSede) qc=qc.eq('sede_id',filtroSede);
        const res=await qc;
        cortesPend=res.data||[];
      }
      const suyos=new Set(cortesPend.map(c=>c.id));
      setCortes(cortesPend);
      setPedidos((pend||[]).filter(x=>suyos.has(x.corte_id)));
      return;
    }

    // Sin fecha (el campo limpio) salen los cortes de todas las fechas, los
    // mas recientes primero.
    let q = supabase.from('cortes_programados').select('*, sedes(nombre,municipio)')
      .order('fecha',{ascending:false}).order('hora_corte');
    if(filtroFecha) q=q.eq('fecha',filtroFecha);
    if(filtroSede) q=q.eq('sede_id',filtroSede);
    const {data:cortesData} = await q;
    setCortes(cortesData||[]);

    // Load pedidos — se filtra por los IDs de los cortes ya cargados (evita bug de huso horario
    // al comparar fecha_corte, que se guarda en UTC, contra un rango de fecha local)
    const corteIds = (cortesData||[]).map(c=>c.id);
    // La lista no trae las lineas de cada pedido: se piden solo al imprimir
    // (conDetalle), para que ver todas las fechas no descargue todo el detalle.
    let peds = [];
    for(let i=0;i<corteIds.length;i+=100){
      let qp = supabase.from('pedidos_cartera').select('*')
        .eq('estado_cartera','aprobado').in('corte_id',corteIds.slice(i,i+100)).order('fecha_corte');
      if(filtroImp==='no_impreso') qp=qp.or('estado_impresion.eq.no_impreso,estado_impresion.is.null');
      else if(filtroImp!=='todos') qp=qp.eq('estado_impresion',filtroImp);
      const res = await qp;
      peds = peds.concat(res.data||[]);
    }
    setPedidos(peds);
  };
  useEffect(()=>{cargar();},[filtroSede,filtroFecha,filtroImp,modoFecha]);

  useEffect(()=>{
    const ids=cortes.map(c=>c.id);
    if(!ids.length){ setImpresionCortes({}); return; }
    (async()=>{
      const cuenta={};
      for(let i=0;i<ids.length;i+=100){
        const {data}=await supabase.from('pedidos_cartera').select('corte_id,estado_impresion')
          .eq('estado_cartera','aprobado').in('corte_id',ids.slice(i,i+100));
        (data||[]).forEach(x=>{
          const c=cuenta[x.corte_id]||(cuenta[x.corte_id]={total:0,impresos:0});
          c.total++; if(x.estado_impresion==='impreso') c.impresos++;
        });
      }
      setImpresionCortes(cuenta);
    })();
  },[cortes]);

  // nuevos: el corte ya se habia impreso y despues, antes de su hora, le
  // entraron pedidos. Entonces solo esos se imprimen.
  const impresionDe = (c) => {
    const i=impresionCortes[c.id]||{total:0,impresos:0};
    return {...i, completo:i.total>0&&i.impresos===i.total, nuevos:i.impresos>0&&i.impresos<i.total};
  };
  const textoImprimir = (imp) => imp.completo ? "Reimprimir" : imp.nuevos ? "Imprimir nuevos" : "Imprimir";

  // Imprime los pedidos aprobados del corte. Si una parte ya estaba impresa,
  // el consolidado y las ordenes salen solo con los que faltan; si ya estaban
  // todos impresos es una reimpresion del corte completo. La lista de numeros
  // siempre trae el corte completo.
  // modo: 'consolidado' (por defecto), 'pedidos' (la orden de cada pedido en su
  // hoja) o 'lista' (solo los numeros de pedido del corte).
  const imprimirCorte = async (c, modo='consolidado') => {
    setImprimiendo(c.id);
    const {data,error}=await supabase.from('pedidos_cartera').select(modo==='lista' ? '*' : '*, pedidos_cartera_detalle(*)')
      .eq('estado_cartera','aprobado').eq('corte_id',c.id).order('numero_pedido');
    setImprimiendo(null);
    if(error){ showToast("No se pudieron leer los pedidos del corte","error"); return; }
    const todos = data||[];
    const faltan = todos.filter(x=>x.estado_impresion!=='impreso');
    const soloNuevos = modo!=='lista' && faltan.length>0 && faltan.length<todos.length;
    await imprimir(soloNuevos ? faltan : todos, soloNuevos ? {...c, soloNuevos:true, totalCorte:todos.length} : c, modo);
  };

  // Trae las lineas de los pedidos que no las tengan cargadas.
  const conDetalle = async (lista) => {
    const faltan=lista.filter(x=>!x.pedidos_cartera_detalle).map(x=>x.id);
    if(!faltan.length) return lista;
    const porPedido={};
    for(let i=0;i<faltan.length;i+=100){
      const {data,error}=await supabase.from('pedidos_cartera_detalle').select('*').in('pedido_id',faltan.slice(i,i+100));
      if(error) throw error;
      (data||[]).forEach(l=>(porPedido[l.pedido_id]=porPedido[l.pedido_id]||[]).push(l));
    }
    return lista.map(x=>x.pedidos_cartera_detalle?x:{...x,pedidos_cartera_detalle:porPedido[x.id]||[]});
  };

  // Con corte se imprime segun el modo: el consolidado, la orden de cada pedido
  // en su hoja ('pedidos') o solo la lista de numeros ('lista'). Sin corte (un
  // pedido suelto), la orden de cada pedido.
  const imprimir = async (lista, corte=null, modo='consolidado') => {
    if(!lista.length){ showToast("No hay pedidos para imprimir","error"); return; }
    const esLista = corte && modo === 'lista';
    let pedidosImprimir = lista;
    if(!esLista){
      try { pedidosImprimir = await conDetalle(lista); }
      catch { showToast("No se pudieron leer las lineas de los pedidos","error"); return; }
    }
    const html = esLista ? generarHTMLListaCorte(pedidosImprimir, corte)
      : corte && modo === 'consolidado' ? generarHTMLConsolidado(pedidosImprimir, corte)
      : pedidosImprimir.map((p,i)=>generarHTMLPedido(p,i<pedidosImprimir.length-1)).join('');
    // Nombre del PDF. Corte: sede, fecha y hora. Pedido: su numero. Varios
    // pedidos sueltos (el boton de pendientes del celular): cuantos son.
    const nombrePdf = corte
      ? `${corte.sedes?.nombre || 'Corte'} ${fFechaDia(corte.fecha).replace(/\//g,'-')} ${String(corte.hora_corte||'').slice(0,5).replace(':','-')}${corte.soloNuevos ? ' nuevos' : ''}${modo === 'pedidos' ? ' pedidos' : esLista ? ' lista' : ''}`
      : pedidosImprimir.length === 1 ? String(pedidosImprimir[0].numero_pedido || 'Pedido')
      : `Pedidos ${pedidosImprimir.length}`;
    const cerrado = imprimirHTML(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>${escHTML(nombrePdf)}</title><style>
      *{box-sizing:border-box;margin:0;padding:0;}body{font-family:Arial,sans-serif;font-size:11px;color:#000;}
      /* Los margenes no se dejan al dialogo de impresion: si esta en "Ninguno"
         o "Minimo", el navegador ignora los de @page y la hoja sale pegada
         arriba. Por eso la pagina va sin margen y el contenido va dentro de
         una tabla cuyo encabezado y pie vacios se repiten en cada hoja. */
      @page{size:A4;margin:0;}
      .marco{width:100%;border-collapse:collapse;margin:0;}
      .marco>thead>tr>td,.marco>tfoot>tr>td,.marco>tbody>tr>td{border:none;padding:0;}
      .marco>tbody>tr{page-break-inside:auto;}
      .marco .esp{height:15mm;}
      /* Fila vacia al pie de la tabla: se repite al final de cada hoja y cierra
         con una raya las columnas Bodega y Linea cuando la tabla sigue en la
         hoja siguiente. */
      .cierre td{padding:0;height:0;border:none;border-top:1px solid #000;}
      .marco .cuerpo{padding:0 14mm;}
      .pagina{width:100%;margin:0 auto;}
      thead{display:table-header-group;} tr{page-break-inside:avoid;}
      .titulo{font-size:16px;font-weight:bold;margin-bottom:4px;}
      .subtitulo{font-size:12px;font-weight:bold;margin-bottom:12px;}
      table{width:100%;border-collapse:collapse;margin-bottom:8px;}
      th,td{border:1px solid #000;padding:4px 8px;text-align:left;font-size:10px;}
      th{background:#e5e7eb;font-weight:bold;}
      .enc-tabla td{border:none;padding:3px 0;}
      .enc-tabla td:first-child{font-weight:bold;width:140px;}
      .page-break{page-break-after:always;}
      @media print{body{-webkit-print-color-adjust:exact;}}
    </style></head><body><table class="marco"><thead><tr><td class="esp"></td></tr></thead><tfoot><tr><td class="esp"></td></tr></tfoot><tbody><tr><td class="cuerpo">${html}</td></tr></tbody></table></body></html>`, nombrePdf);
    // No se marca nada hasta que la persona confirma que si se imprimio: si
    // cancelaba el dialogo, el corte quedaba como impreso y salia de Pendientes.
    // Se marcan solo los que no lo estaban: al reimprimir se conserva la fecha
    // de la primera impresion.
    // La lista de numeros no es el documento de alistamiento: no marca nada.
    if(esLista) return;
    const ids=pedidosImprimir.filter(x=>x.estado_impresion!=='impreso').map(x=>x.id);
    await cerrado;
    if(ids.length) setPorConfirmar({ ids, que: corte ? `el corte de las ${String(corte.hora_corte||'').slice(0,5)}` : ids.length===1 ? 'el pedido' : 'los pedidos' });
  };

  const confirmarImpreso = async () => {
    if(!porConfirmar) return;
    setMarcando(true);
    const {ids}=porConfirmar;
    let fallo=false;
    for(let i=0;i<ids.length;i+=100){
      const {error}=await supabase.from('pedidos_cartera')
        .update({estado_impresion:'impreso',fecha_impresion:new Date().toISOString()}).in('id',ids.slice(i,i+100));
      if(error) fallo=true;
    }
    setMarcando(false);
    setPorConfirmar(null);
    if(fallo) showToast("No se pudieron marcar todos como impresos","error");
    cargar();
  };

  const modalConfirmar = porConfirmar && (
    <ModalForm titulo="¿Se imprimió bien?" onClose={()=>setPorConfirmar(null)}
     textoPrimario="Sí, marcar como impreso" onPrimario={confirmarImpreso} guardando={marcando}
     textoCancelar="No, sigue pendiente">
     <p style={{ margin:0, fontSize:13.5, color:T.color.tinta2, lineHeight:1.5 }}>
      Confirma que {porConfirmar.que} salió impreso. Si cancelaste o la impresión salió mal, queda pendiente y lo puedes volver a imprimir.
     </p>
    </ModalForm>
  );
  const modalDevolver = devolver && (
    <ModalDevolverPedido numero={devolver.numero_pedido} cliente={devolver.cliente} showToast={showToast}
     onClose={()=>setDevolver(null)} onHecho={()=>{ setDevolver(null); cargar(); }} />
  );

  // Solo los numeros de pedido del corte, con el mismo encabezado del consolidado.
  const generarHTMLListaCorte = (lista, corte) => {
    const numeros = lista.map(p => String(p.numero_pedido || '')).filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    return `
    <div class="pagina">
      <div class="titulo">SOMOS PRO</div>
      <div class="subtitulo">LISTADO DE PEDIDOS DEL CORTE</div>
      <table class="enc-tabla" style="margin-bottom:12px">
        <tr><td>Corte</td><td><strong>${escHTML(String(corte.hora_corte||'').slice(0,5))}</strong></td><td>Fecha</td><td><strong>${fFechaDia(corte.fecha)}</strong></td></tr>
        <tr><td>Sede</td><td>${escHTML(corte.sedes?.nombre||'')}</td><td>Pedidos</td><td>${numeros.length}</td></tr>
      </table>
      <table style="width:auto;min-width:60%">
        <thead><tr><th style="width:50px;text-align:right">#</th><th>Pedido</th></tr></thead>
        <tbody>
          ${numeros.map((n, i) => `<tr><td style="text-align:right">${i + 1}</td><td>${escHTML(n)}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>`;
  };

  const generarHTMLConsolidado = (lista, corte) => {
    const grupos = consolidarCorte(lista);
    const total = grupos.reduce((s,g)=>s+g.unidades,0);
    const n = v => Number(v).toLocaleString('es-CO');
    return `
    <div class="pagina">
      <div class="titulo">SOMOS PRO</div>
      <div class="subtitulo">CONSOLIDADO DE CORTE${corte.soloNuevos ? ' — PEDIDOS NUEVOS' : ''}</div>
      <table class="enc-tabla" style="margin-bottom:12px">
        <tr><td>Corte</td><td><strong>${escHTML(String(corte.hora_corte||'').slice(0,5))}</strong></td><td>Fecha</td><td><strong>${fFechaDia(corte.fecha)}</strong></td></tr>
        <tr><td>Sede</td><td>${escHTML(corte.sedes?.nombre||'')}</td><td>Pedidos</td><td>${corte.soloNuevos ? `${lista.length} nuevos de ${corte.totalCorte} del corte` : lista.length}</td></tr>
      </table>
      <table>
        <thead><tr><th style="width:70px">Bodega</th><th style="width:120px">Línea</th><th style="width:110px">Referencia</th><th>Descripción</th><th style="width:80px;text-align:right">Unidades</th></tr></thead><tfoot class="cierre"><tr><td colspan="5"></td></tr></tfoot>
        <tbody>
          ${grupos.map(g => {
            // Sin rowspan: una celda que abarca muchas filas no se puede partir
            // entre hojas, y el navegador mandaba la bodega entera a la hoja
            // siguiente dejando la primera medio vacia. La bodega y la linea se
            // escriben en su primera fila y las de abajo quedan en blanco sin
            // borde superior, para que se vean como una sola celda.
            const tdGrupo = (texto, primera) => primera
              ? `<td style="vertical-align:top;font-weight:bold">${escHTML(texto)}</td>`
              : '<td style="border-top:hidden"></td>';
            return g.lineas.map((li,j) => li.refs.map((r,i) => `<tr>`
                + tdGrupo(g.bodega, j===0&&i===0)
                + tdGrupo(li.linea, i===0)
                + `<td>${escHTML(r.referencia)}</td><td>${escHTML(r.descripcion)}</td><td style="text-align:right">${n(r.unidades)}</td></tr>`).join('')
              + `<tr style="font-weight:bold">${tdGrupo('', false)}<td style="border-top:hidden;background:#fff"></td><td colspan="2" style="background:#f9fafb">Total línea ${escHTML(li.linea)}</td><td style="text-align:right;background:#f9fafb">${n(li.unidades)}</td></tr>`).join('')
              + `<tr style="background:#f3f4f6;font-weight:bold"><td colspan="4">Total bodega ${escHTML(g.bodega)}</td><td style="text-align:right">${n(g.unidades)}</td></tr>`;
          }).join('')}
          <tr style="font-weight:bold;background:#e5e7eb"><td colspan="4">TOTAL UNIDADES</td><td style="text-align:right">${n(total)}</td></tr>
        </tbody>
      </table>
    </div>`;
  };

  const generarHTMLPedido = (p, conSalto) => {
    const lineas=(p.pedidos_cartera_detalle||[]);
    const totalCant=lineas.reduce((a,l)=>a+l.cantidad_pedida,0);
    const totalLios=lineas.reduce((a,l)=>a+l.lios,0);
    const totalVal=lineas.reduce((a,l)=>a+l.valor_total,0);
    const fechaDoc = p.fecha_corte?fFecha(p.fecha_corte):fFecha(p.fecha_pedido);
    return `
    <div class="pagina${conSalto?' page-break':''}">
      <div class="titulo">SOMOS PRO</div>
      <div class="subtitulo">ORDEN DE PEDIDO</div>
      <table class="enc-tabla" style="margin-bottom:12px">
        <tr><td>Pedido No.</td><td><strong>${p.numero_pedido}</strong></td><td>Fecha</td><td><strong>${fechaDoc}</strong></td></tr>
        <tr><td>Compañía (Cia)</td><td>${p.cia||''}</td><td>Vendedor</td><td>${p.vendedor||''}</td></tr>
        <tr><td>Cliente</td><td colspan="3"><strong>${p.cliente||''}</strong></td></tr>
        <tr><td>Nit</td><td>${p.nit||''}</td><td>Sector Dane</td><td>${p.sector_dane||'(sin dato)'}</td></tr>
        <tr><td>Dirección</td><td colspan="3">${p.direccion||''}</td></tr>
        <tr><td>Código Mensaje</td><td>${p.codigo_mensaje||''}</td><td>Plazo (días)</td><td>${p.plazo||0}</td></tr>
        <tr><td>Valor Declarado</td><td colspan="3">${fCOP(p.valor_total)}</td></tr>
        <tr><td>Origen</td><td>${p.origen||''}</td><td>DANE Origen</td><td>${p.dane_origen||''}</td></tr>
        <tr><td>Observación</td><td colspan="3">${p.observacion||'(sin observaciones)'}</td></tr>
      </table>
      <table>
        <thead><tr><th>Referencia</th><th>Descripción</th><th>Bodega</th><th>Precio</th><th>Cant. Pedida</th><th>Líos</th><th>Valor Total</th></tr></thead>
        <tbody>
          ${lineas.map(l=>`<tr><td>${l.referencia||''}</td><td>${l.descripcion||''}</td><td>${l.bodega||''}</td><td>${fCOP(l.precio)}</td><td style="text-align:center">${l.cantidad_pedida}</td><td style="text-align:center">${l.lios}</td><td>${fCOP(l.valor_total)}</td></tr>`).join('')}
          <tr style="font-weight:bold;background:#f3f4f6"><td colspan="4">TOTALES</td><td style="text-align:center">${totalCant}</td><td style="text-align:center">${totalLios}</td><td>${fCOP(totalVal)}</td></tr>
        </tbody>
      </table>
    </div>`;
  };

  const porImprimir = pedidos.filter(x => x.estado_impresion !== "impreso");
  // En "Por fecha" el filtro de impresion aplica tambien a los cortes: con
  // "Impresos" solo los que ya salieron completos, con "Por imprimir" los que
  // tienen algun pedido pendiente. Antes solo filtraba los pedidos y la lista
  // de cortes mostraba todos.
  const cortesVistos = modoFecha === 'pendientes' || filtroImp === 'todos' ? cortes
    : cortes.filter(c => { const i = impresionDe(c); return filtroImp === 'impreso' ? i.completo : i.total > i.impresos; });

  if(esMovil) return <>{modalConfirmar}<LogisticaMovil
   sedes={sedes} cortes={cortesVistos} pedidos={pedidos} porImprimir={porImprimir}
   filtroSede={filtroSede} setFiltroSede={setFiltroSede} filtroFecha={filtroFecha} setFiltroFecha={setFiltroFecha}
   modoFecha={modoFecha} setModoFecha={setModoFecha} filtroImp={filtroImp} setFiltroImp={setFiltroImp}
   imprimiendo={imprimiendo} imprimirCorte={imprimirCorte} impresionDe={impresionDe} imprimir={imprimir}
   onDevolver={setDevolver}
  />{modalDevolver}</>;

  // El corte que se ve a la derecha. Si el elegido ya no esta en la lista
  // (cambio el filtro o se imprimio), se muestra el primero.
  const corteVisto = cortesVistos.find(c => c.id === corteSel) || cortesVistos[0] || null;
  const pedidosVistos = corteVisto ? pedidos.filter(x => x.corte_id === corteVisto.id) : [];
  const enPendientes = modoFecha === 'pendientes';
  const todasFechas = !enPendientes && !filtroFecha;
  const impVisto = corteVisto ? impresionDe(corteVisto) : null;
  const compacto = anchoCortes < 800; // sin columnas Fecha e Impresion
  const mini = anchoCortes < 560;     // el boton de imprimir queda en icono y cantidad

  return (
   <Pagina anchoCompleto>
    {modalConfirmar}
    {modalDevolver}
    <header style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:16, flexWrap:"wrap" }}>
     <div>
      <h1 style={{ margin:0, ...T.texto.titulo }}>Impresión cortes</h1>
      <p style={{ margin:"4px 0 0", color:T.color.tinta3, ...T.texto.subtitulo }}>Pedidos aprobados listos para imprimir, por corte</p>
     </div>
     <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
      <label style={cajaFiltro}>
       <Building2 size={15} color={T.color.tinta3}/>
       <select aria-label="Sede" value={filtroSede} onChange={e=>setFiltroSede(e.target.value)}
        style={{ border:"none", background:"transparent", fontFamily:"inherit", fontSize:13, fontWeight:600, color:T.color.tinta, outline:"none", cursor:"pointer", maxWidth:200 }}>
        <option value="">Todas las sedes</option>
        {sedes.map(x=><option key={x.id} value={x.id}>{x.nombre}</option>)}
       </select>
      </label>
      <SegmentoMarca valor={modoFecha} onChange={setModoFecha}
       opciones={[["pendientes","Pendientes"], ["fecha","Por fecha"]]}/>
      {!enPendientes && <SelectorFechaCorte valor={filtroFecha} onChange={setFiltroFecha}/>}
      {/* En pendientes el filtro de impresion no aplica: pendiente ya quiere
          decir sin imprimir. */}
      {!enPendientes && (
       <SegmentoMarca valor={filtroImp} onChange={setFiltroImp}
        opciones={[["no_impreso","Por imprimir"], ["impreso","Impresos"], ["todos","Todos"]]}/>
      )}
     </div>
    </header>

    <section style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))", gap:14 }}>
     {[
      { label: enPendientes ? "Pedidos sin imprimir" : todasFechas ? "Pedidos" : "Pedidos del día", valor:pedidos.length, color:T.color.tinta },
      // "Por imprimir" solo dice algo distinto de la primera cifra cuando la lista
      // trae impresos y no impresos: en Por fecha con el filtro en Todos.
      ...(!enPendientes && filtroImp === "todos" ? [{ label:"Por imprimir", valor:porImprimir.length, color:T.color.ojo }] : []),
      { label: enPendientes ? "Cortes con pendientes" : todasFechas ? "Cortes" : "Cortes del día", valor:cortesVistos.length, color:T.color.tinta },
      { label:"Cortes impresos", valor:cortesVistos.filter(c=>impresionDe(c).completo).length, color:T.color.bien },
     ].map(i => (
      <div key={i.label} style={{ ...tarjeta, padding:"16px 18px" }}>
       <div style={{ fontSize:11.5, fontWeight:600, letterSpacing:".04em", textTransform:"uppercase", color:T.color.tinta3 }}>{i.label}</div>
       <div style={{ fontSize:24, fontWeight:700, color:i.color, marginTop:6 }}>{Number(i.valor).toLocaleString("es-CO")}</div>
      </div>
     ))}
    </section>

    <div style={{ display:"grid", gridTemplateColumns:"minmax(0,1.7fr) minmax(300px,1fr)", gap:16, alignItems:"start" }}>
     <section ref={refCortes} style={{ ...tarjeta, overflow:"hidden", minWidth:0 }}>
      <div style={{ padding:"16px 18px", borderBottom:`1px solid ${T.color.borde}`, display:"flex", alignItems:"baseline", gap:10 }}>
       <span style={{ fontSize:15, fontWeight:700, color:T.color.tinta }}>Cortes</span>
       <span style={{ fontSize:12.5, color:T.color.tinta3 }}>
        {enPendientes ? "Abiertos o con pedidos sin imprimir" : todasFechas ? "Todas las fechas" : fFechaDia(filtroFecha)}
       </span>
      </div>
      {cortesVistos.length === 0 ? (
       <div style={{ padding:40, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
        {enPendientes ? "No hay pedidos aprobados por imprimir." : filtroImp === "todos" ? "No hay cortes para esa fecha y esa sede." : filtroImp === "impreso" ? "No hay cortes impresos con esos filtros." : "No hay cortes por imprimir con esos filtros."}
       </div>
      ) : (
       <TablaDesplazable>
        <table style={{ width:"100%", borderCollapse:"collapse" }}>
         <tbody>
          {cortesVistos.map(c => {
           const imp = impresionDe(c);
           const sel = corteVisto && corteVisto.id === c.id;
           const usados = Number(c.pedidos_asignados || 0), cap = Number(c.capacidad_max || 0);
           const pct = cap > 0 ? usados / cap : 0;
           const colorBarra = pct > 1 ? T.color.malPunto : pct >= 0.9 ? T.color.ojoPunto : T.color.marca;
           return (
            <tr key={c.id} onClick={()=>setCorteSel(c.id)} style={{
             cursor:"pointer", whiteSpace:"nowrap", background: sel ? T.color.marcaSuave : "transparent",
             boxShadow: sel ? `inset 3px 0 0 ${T.color.marca}` : "none",
            }}>
             <td style={{ ...td, fontSize:17, fontWeight:700, color: sel ? T.color.marca : T.color.tinta }}>{String(c.hora_corte).slice(0,5)}</td>
             <td style={td}>
              <div style={{ fontWeight:600, color:T.color.tinta }}>{c.sedes?.nombre || "—"}</div>
              {compacto && <div style={{ fontSize:11.5, marginTop:2, color:T.color.tinta3 }}>{fFechaDia(c.fecha)}</div>}
             </td>
             {!compacto && <td style={{ ...td, color:T.color.tinta3, textAlign:"right" }}>{fFechaDia(c.fecha)}</td>}
             <td style={td}>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
               <div style={{ width: mini ? 44 : 80, height:6, borderRadius:3, background:T.color.superficie3, overflow:"hidden", flexShrink:0 }}>
                <div style={{ width:`${Math.min(100, Math.round(pct*100))}%`, height:"100%", background:colorBarra, borderRadius:3 }}/>
               </div>
               <span style={{ fontSize:12.5, color:T.color.tinta3, whiteSpace:"nowrap" }}>
                <strong style={{ color:T.color.tinta }}>{usados}</strong> / {cap}
               </span>
              </div>
             </td>
             {!compacto && <td style={td}><PastillaImpresion imp={imp}/></td>}
             <td style={{ ...td, textAlign:"right" }}>
              {imp.total > 0 && (
               <button onClick={e=>{ e.stopPropagation(); imprimirCorte(c); }} disabled={imprimiendo === c.id}
                title={imp.nuevos ? "Imprime solo los pedidos que entraron despues de la ultima impresion" : `${textoImprimir(imp)} los pedidos del corte`}
                style={{
                 display:"inline-flex", alignItems:"center", justifyContent:"flex-end", gap:6, width: mini ? 36 : 136,
                 border:"none", background:"transparent", padding:"6px 0", cursor:"pointer", fontFamily:"inherit",
                 fontSize:13, fontWeight:600, color:T.color.marca,
                }}>
                <Printer size={15}/> {mini ? null : imprimiendo === c.id ? "Preparando..." : textoImprimir(imp)}
               </button>
              )}
             </td>
            </tr>
           );
          })}
         </tbody>
        </table>
       </TablaDesplazable>
      )}
     </section>

     <section style={{ ...tarjeta, overflow:"hidden", minWidth:0 }}>
      {!corteVisto ? (
       <div style={{ padding:32, textAlign:"center", color:T.color.tinta3, fontSize:13.5 }}>
        Elige un corte para ver sus pedidos.
       </div>
      ) : (
       <>
        <div style={{ padding:"14px 18px", borderBottom:`1px solid ${T.color.borde}`, display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, flexWrap:"wrap" }}>
         <div style={{ minWidth:0 }}>
          <div style={{ fontSize:15, fontWeight:700, color:T.color.tinta }}>
           Corte {String(corteVisto.hora_corte).slice(0,5)} · {corteVisto.sedes?.nombre || "—"}
          </div>
          <div style={{ fontSize:12.5, color:T.color.tinta3, marginTop:2 }}>{fFechaDia(corteVisto.fecha)}</div>
         </div>
         {impVisto.total > 0 && (
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
           <button style={botonFila} onClick={()=>imprimirCorte(corteVisto, 'lista')} disabled={imprimiendo === corteVisto.id}
            title="Imprime solo la lista de numeros de pedido del corte">
            <Printer size={14}/> Lista
           </button>
           <button style={botonFila} onClick={()=>imprimirCorte(corteVisto, 'pedidos')} disabled={imprimiendo === corteVisto.id}
            title={impVisto.nuevos ? "Imprime la orden de los pedidos nuevos del corte, una por hoja" : "Imprime la orden de cada pedido del corte, una por hoja"}>
            <Printer size={14}/> {imprimiendo === corteVisto.id ? "Preparando..." : impVisto.nuevos ? "Imprimir pedidos nuevos" : `${textoImprimir(impVisto)} pedidos`}
           </button>
          </div>
         )}
        </div>
        {pedidosVistos.length === 0 ? (
         <div style={{ padding:28, textAlign:"center", color:T.color.tinta3, fontSize:13 }}>
          {filtroImp === 'impreso' && !enPendientes ? "Ningún pedido de este corte está impreso."
           : filtroImp === 'no_impreso' || enPendientes ? "Este corte no tiene pedidos por imprimir."
           : "Este corte no tiene pedidos."}
         </div>
        ) : pedidosVistos.map((x, n) => (
         <div key={x.id} style={{ padding:"12px 18px", borderTop: n ? `1px solid ${T.color.divisor}` : "none", display:"flex", alignItems:"center", gap:12 }}>
          <div style={{ flex:1, minWidth:0 }}>
           <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <span style={{ fontSize:12, fontWeight:700, color:T.color.tinta }}>{x.numero_pedido}</span>
            <span style={{
             display:"inline-flex", alignItems:"center", gap:4, fontSize:11, padding:"1px 7px", borderRadius:T.radio.pastilla,
             background: x.estado_impresion === "impreso" ? T.color.bienSuave : T.color.superficie3,
             color: x.estado_impresion === "impreso" ? T.color.bien : T.color.tinta2,
            }}>
             {x.estado_impresion === "impreso" ? <Check size={11}/> : <Clock size={11}/>}
             {x.estado_impresion === "impreso" ? "Impreso" : "Sin imprimir"}
            </span>
           </div>
           <div style={{ fontSize:13, fontWeight:700, color:T.color.tinta, marginTop:3, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{x.cliente}</div>
           <div style={{ fontSize:11.5, color:T.color.tinta3, marginTop:2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
            {x.direccion || "—"}{x.sector_dane ? ` · ${x.sector_dane}` : ""}
           </div>
          </div>
          <span style={{ fontSize:13, fontWeight:700, color:T.color.tinta, whiteSpace:"nowrap" }}>{fCOP(x.valor_total)}</span>
          <button aria-label={`Imprimir pedido ${x.numero_pedido}`} title="Imprimir pedido" onClick={()=>imprimir([x])}
           style={{ ...botonFila, width:32, height:32, padding:0, justifyContent:"center", flexShrink:0 }}>
           <Printer size={15}/>
          </button>
          <button aria-label={`Devolver pedido ${x.numero_pedido} al asesor`} title="Devolver al asesor por falta de informacion" onClick={()=>setDevolver(x)}
           style={{ ...botonFila, width:32, height:32, padding:0, justifyContent:"center", flexShrink:0, color:T.color.ojo }}>
           <Undo2 size={15}/>
          </button>
         </div>
        ))}
       </>
      )}
     </section>
    </div>
   </Pagina>
  );
}

// Caja de los filtros de la cabecera de Impresion cortes.
const cajaFiltro = {
 display:"inline-flex", alignItems:"center", gap:8, height:38, padding:"0 12px",
 border:`1px solid ${T.color.borde2}`, borderRadius:T.radio.control, background:T.color.superficie,
 fontSize:13, fontWeight:600, color:T.color.tinta, boxSizing:"border-box",
};

// Segmento con la opcion activa rellena del color de la marca.
function SegmentoMarca({ valor, onChange, opciones }) {
 return (
  <div style={{ ...cajaFiltro, padding:3, gap:2 }}>
   {opciones.map(([id, label]) => (
    <button key={id} onClick={()=>onChange(id)} style={{
     border:"none", cursor:"pointer", fontFamily:"inherit", height:"100%", padding:"0 12px",
     borderRadius:8, fontSize:13, fontWeight:600,
     background: valor === id ? T.color.marca : "transparent",
     color: valor === id ? "#fff" : T.color.tinta2,
    }}>{label}</button>
   ))}
  </div>
 );
}

// Fecha del corte. Vacia = todas las fechas; la X la limpia. Al pulsar la caja
// se abre el calendario del navegador.
function SelectorFechaCorte({ valor, onChange }) {
 const ref = useRef(null);
 const abrir = () => { const el = ref.current; if (!el) return; try { el.showPicker(); } catch { el.focus(); } };
 return (
  <div style={{ ...cajaFiltro, position:"relative", cursor:"pointer" }} onClick={abrir}>
   <Calendar size={15} color={T.color.tinta3}/>
   <span>{valor ? fFechaDia(valor) : "Todas las fechas"}</span>
   {valor && (
    <button aria-label="Ver todas las fechas" title="Ver todas las fechas" onClick={e=>{ e.stopPropagation(); onChange(""); }}
     style={{ border:"none", background:"transparent", cursor:"pointer", padding:0, display:"grid", placeItems:"center", color:T.color.tinta3 }}>
     <X size={14}/>
    </button>
   )}
   <input ref={ref} type="date" min={FECHA_MIN} max={FECHA_MAX} aria-label="Fecha del corte" value={valor} onChange={e=>onChange(e.target.value)}
    style={{ position:"absolute", left:0, bottom:0, width:"100%", height:0, opacity:0, border:"none", padding:0, pointerEvents:"none" }}/>
  </div>
 );
}

function PastillaImpresion({ imp }) {
 const [fondo, color, punto, texto] = imp.total === 0
  ? [T.color.superficie3, T.color.tinta3, T.color.neutroPunto, "Sin pedidos"]
  : imp.completo
   ? [T.color.bienSuave, T.color.bien, T.color.bienPunto, "Impreso"]
   : [T.color.ojoSuave, T.color.ojo, T.color.ojoPunto, imp.nuevos ? `${imp.total - imp.impresos} nuevos` : "Sin imprimir"];
 return (
  <span style={{ display:"inline-flex", alignItems:"center", gap:6, padding:"3px 10px", borderRadius:T.radio.pastilla, fontSize:12, fontWeight:600, background:fondo, color, whiteSpace:"nowrap" }}>
   <span style={{ width:6, height:6, borderRadius:3, background:punto }}/>{texto}
  </span>
 );
}

function LogisticaMovil({sedes,cortes,pedidos,porImprimir,filtroSede,setFiltroSede,filtroFecha,setFiltroFecha,
 modoFecha,setModoFecha,filtroImp,setFiltroImp,imprimiendo,imprimirCorte,impresionDe,imprimir,onDevolver}) {
 return <Pagina anchoCompleto>
  <header><div style={{fontSize:12,color:T.color.tinta3}}>{porImprimir.length} sin imprimir · {cortes.filter(c=>!impresionDe(c).completo).length} cortes por imprimir</div><h1 style={{...T.texto.titulo,fontSize:23,margin:0}}>Impresión cortes</h1></header>
  <div style={{display:'flex',gap:7}}>
   <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:2,background:T.color.superficie,border:`1px solid ${T.color.borde2}`,borderRadius:9,padding:3,flex:1}}>
    {[["pendientes","Pendientes"],["fecha","Por fecha"]].map(([valor,label])=><button key={valor} onClick={()=>setModoFecha(valor)} style={{border:'none',borderRadius:7,padding:'8px 5px',background:modoFecha===valor?T.color.marca:'transparent',color:modoFecha===valor?'#fff':T.color.tinta2,fontFamily:'inherit',fontWeight:600,fontSize:12}}>{label}</button>)}
   </div>
   <select aria-label="Filtrar sede" value={filtroSede} onChange={e=>setFiltroSede(e.target.value)} style={{maxWidth:105,minWidth:0,border:`1px solid ${T.color.borde2}`,borderRadius:9,background:T.color.superficie,fontSize:12,color:T.color.tinta2}}><option value="">Todas</option>{sedes.map(s=><option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
  </div>
  {modoFecha==='fecha'&&<div style={{display:'flex',gap:7}}>{filtroFecha?<input aria-label="Fecha del corte" type="date" min={FECHA_MIN} max={FECHA_MAX} value={filtroFecha} onChange={e=>setFiltroFecha(e.target.value)} style={{flex:1,minWidth:0,padding:8,border:`1px solid ${T.color.borde2}`,borderRadius:9}}/>:<button onClick={()=>setFiltroFecha(hoyLocal())} style={{flex:1,minWidth:0,padding:8,border:`1px solid ${T.color.borde2}`,borderRadius:9,background:T.color.superficie,fontFamily:'inherit',fontSize:12,color:T.color.tinta2,textAlign:'left'}}>Todas las fechas</button>}<button aria-label={filtroFecha?'Ver todas las fechas':'Elegir una fecha'} onClick={()=>setFiltroFecha(filtroFecha?'':hoyLocal())} style={{border:`1px solid ${T.color.borde2}`,borderRadius:9,background:filtroFecha?T.color.superficie:T.color.marca,color:filtroFecha?T.color.tinta2:'#fff',fontFamily:'inherit',fontSize:11.5,fontWeight:600,padding:'0 9px',whiteSpace:'nowrap'}}>Todas</button><select aria-label="Estado de impresión" value={filtroImp} onChange={e=>setFiltroImp(e.target.value)} style={{flex:1,minWidth:0,border:`1px solid ${T.color.borde2}`,borderRadius:9}}><option value="no_impreso">Por imprimir</option><option value="impreso">Impresos</option><option value="todos">Todos</option></select></div>}
  <section><h2 style={{...T.texto.seccion,color:T.color.placeholder,margin:'0 0 7px'}}>Cortes programados</h2>
   {cortes.length===0?<div style={{...tarjeta,padding:18,fontSize:12.5,color:T.color.tinta3}}>No hay cortes para mostrar.</div>:<div style={{display:'flex',gap:7,overflowX:'auto',margin:'0 -16px',padding:'0 16px 3px',scrollbarWidth:'none'}}>{cortes.map(c=>{const imp=impresionDe(c);return <article key={c.id} style={{...tarjeta,minWidth:188,padding:10,flexShrink:0}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:7}}><strong style={{fontSize:17}}>{String(c.hora_corte).slice(0,5)}</strong><span style={{fontSize:10.5,color:imp.completo?T.color.bien:T.color.ojo,background:imp.completo?T.color.bienSuave:T.color.ojoSuave,padding:'3px 6px',borderRadius:20}}>{imp.completo?'● Impreso':'● Sin imprimir'}</span></div>
    <div style={{fontSize:11,color:T.color.tinta3,marginTop:5}}>{fFechaDia(c.fecha)} · {c.sedes?.nombre||'Sin sede'}</div>
    <div style={{height:4,background:T.color.superficie3,borderRadius:4,marginTop:10}}><div style={{height:'100%',width:`${Math.min(100,Math.round(100*Number(c.pedidos_asignados||0)/Math.max(1,Number(c.capacidad_max||1))))}%`,background:T.color.marca,borderRadius:4}}/></div>
    <div style={{fontSize:11,color:T.color.tinta3,textAlign:'right',margin:'3px 0 7px'}}>{c.pedidos_asignados}/{c.capacidad_max}</div>
    {imp.total>0?<button onClick={()=>imprimirCorte(c)} disabled={imprimiendo===c.id} style={imp.completo?{...botonBarra,width:'100%',justifyContent:'center',padding:'7px 5px',fontSize:11.5}:{...botonPrincipal,width:'100%',justifyContent:'center',padding:'7px 5px',fontSize:11.5}}><Printer size={13}/> {imprimiendo===c.id?'Preparando...':`${imp.completo?'Reimprimir':imp.nuevos?'Imprimir nuevos':'Imprimir'} (${imp.nuevos?imp.total-imp.impresos:imp.total})`}</button>:<div style={{height:30,textAlign:'center',fontSize:11,color:T.color.tinta3}}>Sin pedidos</div>}
   </article>;})}</div>}
  </section>
  <section><h2 style={{...T.texto.seccion,color:T.color.placeholder,margin:'0 0 7px'}}>{modoFecha==='pendientes'?'Pedidos sin imprimir':'Pedidos del corte'}</h2>
   {pedidos.length===0?<div style={{...tarjeta,padding:18,fontSize:12.5,color:T.color.tinta3}}>No hay pedidos para mostrar.</div>:<div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:7}}>{pedidos.map(p=><article key={p.id} style={{...tarjeta,padding:'10px 12px',display:'flex',alignItems:'center',gap:9}}>
    <div style={{minWidth:0,flex:1}}><div style={{display:'flex',justifyContent:'space-between',gap:6,fontSize:13}}><strong>{p.numero_pedido}</strong><strong>{fCOP(p.valor_total)}</strong></div><div style={{fontSize:12,marginTop:3,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{p.cliente}</div><div style={{fontSize:11,color:T.color.tinta3,marginTop:2,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{p.direccion||'—'} · {p.sector_dane||'—'} · {p.fecha_corte?fFechaHora(p.fecha_corte):'Sin corte'}</div></div>
    <button aria-label={`Imprimir pedido ${p.numero_pedido}`} onClick={()=>imprimir([p])} style={{...botonBarra,width:40,height:40,padding:0,display:'grid',placeItems:'center',flexShrink:0}}><Printer size={17}/></button>
    {onDevolver&&<button aria-label={`Devolver pedido ${p.numero_pedido} al asesor`} title="Devolver al asesor" onClick={()=>onDevolver(p)} style={{...botonBarra,width:40,height:40,padding:0,display:'grid',placeItems:'center',flexShrink:0,color:T.color.ojo}}><Undo2 size={17}/></button>}
   </article>)}</div>}
  </section>
  {porImprimir.length>0&&<><div style={{height:58}}/><div style={{position:'fixed',left:0,right:0,bottom:'calc(62px + env(safe-area-inset-bottom, 0px))',zIndex:60,background:T.color.superficie,borderTop:`1px solid ${T.color.borde}`,padding:'9px 16px'}}><button onClick={()=>imprimir(porImprimir)} style={{...botonPrincipal,width:'100%',justifyContent:'center'}}><Printer size={16}/> Imprimir ({porImprimir.length})</button></div></>}
 </Pagina>;
}

// ── MÓDULO CONSULTAS ───────────────────────────────────────────────────────────
// ── Devolucion de pedidos desde logistica (docs/cartera_devolucion_logistica.sql) ──
// Los campos que logistica puede pedir corregir. Son datos del plano; el DANE
// origen, el valor y el plazo no: cambian la sede, el corte o la aprobacion.
export const CAMPOS_DEVOLUCION = [
  ["cliente", "Cliente"],
  ["nit", "NIT"],
  ["direccion", "Direccion de entrega"],
  ["sector_dane", "Ciudad destino (DANE)"],
  ["codigo_mensaje", "Codigo de mensaje"],
  ["observacion", "Observacion"],
  // Las cantidades de cada referencia del pedido. El valor de la linea y el
  // total se recalculan en proporcion, con el precio que trajo el plano.
  ["cantidades", "Cantidades de las referencias"],
];
const nombreCampo = (c) => (CAMPOS_DEVOLUCION.find(x => x[0] === c) || [c, c])[1];

// Logistica devuelve un pedido que aun no salio. numero: el numero del pedido.
export function ModalDevolverPedido({ numero, cliente, onClose, onHecho, showToast }) {
  const [motivo, setMotivo] = useState('');
  const [campos, setCampos] = useState([]);
  const [carg, setCarg] = useState(false);
  const alternar = (c) => setCampos(v => v.includes(c) ? v.filter(x => x !== c) : [...v, c]);
  const listo = motivo.trim() && campos.length > 0;
  const confirmar = async () => {
    if (!listo) return;
    setCarg(true);
    const { data: id, error } = await supabase.rpc('devolver_pedido_logistica', { p_numero: numero, p_motivo: motivo.trim(), p_campos: campos });
    if (error) { setCarg(false); showToast(error.message || 'No se pudo devolver el pedido', 'error'); return; }
    const correo = await enviarCorreoRechazo(id);
    setCarg(false);
    showToast(`Pedido devuelto al asesor · ${correo.texto}`, correo.ok ? 'success' : 'error');
    onHecho?.();
  };
  return (
   <ModalForm titulo={`Devolver pedido ${numero}`} descripcion={cliente || 'Devolver al asesor por falta de informacion'}
    onClose={onClose} onPrimario={confirmar} guardando={carg} primarioDeshabilitado={!listo}
    textoPrimario={carg ? 'Devolviendo...' : 'Devolver al asesor'}>
    <FranjaInfo>El pedido sale de Pedidos y libera su cupo en el corte. Si ya se imprimió, sepáralo en bodega.</FranjaInfo>
    <AreaTexto label="Motivo" obligatorio filas={3} valor={motivo} onChange={setMotivo}
     placeholder="Qué falta o qué está mal en el pedido" />
    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
     <span style={{ fontSize:13, fontWeight:600, color:T.color.tinta2 }}>Campos que la auxiliar podrá corregir <span style={{ color:T.color.mal }}>*</span></span>
     <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))', gap:6 }}>
      {CAMPOS_DEVOLUCION.map(([c, l]) => (
       <label key={c} style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 10px', borderRadius:T.radio.control, cursor:'pointer', fontSize:13,
        border:`1px solid ${campos.includes(c) ? T.color.marca : T.color.borde2}`, background: campos.includes(c) ? T.color.marcaSuave : T.color.superficie }}>
        <input type="checkbox" checked={campos.includes(c)} onChange={() => alternar(c)} style={{ accentColor:T.color.marca }}/>
        {l}
       </label>
      ))}
     </div>
    </div>
    <div style={{ display:'flex', gap:8, background:T.color.ojoSuave, color:T.color.ojo, borderRadius:10, padding:11, fontSize:12, lineHeight:1.4 }}>
     <Mail size={16} style={{ flexShrink:0 }}/>Se envía un correo al correo registrado del asesor (su auxiliar) con el motivo y los campos a corregir.
    </div>
   </ModalForm>
  );
}

// La auxiliar (cliente interno) ve los pedidos devueltos de los asesores a su
// cargo, corrige los campos marcados y lo reenvia. Admin y operador ven todos.
export function PedidosDevueltos({ user, showToast, onPedidosCambiaron }) {
  const esMovil = useEsMovil();
  const [lista, setLista] = useState([]);
  const [carg, setCarg] = useState(true);
  const [abierto, setAbierto] = useState(null);
  const [form, setForm] = useState({});
  const [guardando, setGuardando] = useState(false);

  const cargar = async () => {
    setCarg(true);
    const { data, error } = await supabase.rpc('mis_pedidos_devueltos');
    if (error) showToast('No se pudieron cargar los pedidos devueltos', 'error');
    setLista(data || []);
    setCarg(false);
  };
  useEffect(() => { cargar(); }, []);

  // Cantidad nueva de cada linea, por id de la linea.
  const [cantidades, setCantidades] = useState({});
  const abrir = (x) => {
    setAbierto(x);
    setForm(Object.fromEntries(CAMPOS_DEVOLUCION.filter(([c]) => c !== 'cantidades').map(([c]) => [c, x[c] || ''])));
    setCantidades(Object.fromEntries((x.lineas || []).map(l => [l.id, String(l.cantidad_pedida ?? 0)])));
  };
  const reenviar = async () => {
    const editables = abierto.campos_corregir || [];
    const datos = editables.filter(c => c !== 'cantidades');
    if (datos.some(c => !String(form[c] || '').trim())) { showToast('Completa los campos marcados', 'error'); return; }
    const conCantidades = editables.includes('cantidades');
    if (conCantidades && Object.values(cantidades).some(v => !/^\d+$/.test(String(v).trim()))) {
      showToast('Las cantidades deben ser números enteros (0 o más)', 'error'); return;
    }
    setGuardando(true);
    const cambios = Object.fromEntries(datos.map(c => [c, form[c]]));
    if (conCantidades) cambios.lineas = Object.entries(cantidades).map(([id, v]) => ({ id, cantidad_pedida: Number(v) }));
    const { data, error } = await supabase.rpc('reenviar_pedido_devuelto', { p_id: abierto.id, p_cambios: cambios });
    setGuardando(false);
    if (error) { showToast(error.message || 'No se pudo reenviar', 'error'); return; }
    showToast(data?.estado === 'aprobado'
      ? (data.sin_corte ? 'Reenviado y aprobado, pero sin corte: revisar la sede del DANE origen' : `Reenviado: aprobado en el corte del ${fFechaHora(data.fecha_corte)}`)
      : 'Reenviado: queda pendiente de revisión de cartera', data?.sin_corte ? 'error' : 'success');
    setAbierto(null);
    cargar();
    if (data?.estado === 'aprobado') onPedidosCambiaron?.();
  };

  const tarjetaPedido = (x) => (
   <article key={x.id} style={{ ...tarjeta, padding:'14px 16px', display:'flex', flexDirection:'column', gap:8 }}>
    <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
     <span style={chipMono}>{x.numero_pedido}</span>
     <strong style={{ fontSize:14, color:T.color.tinta, minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', flex:1 }}>{x.cliente}</strong>
     <span style={{ fontSize:12, color:T.color.tinta3 }}>Devuelto {fFechaHora(x.fecha_devolucion)}</span>
    </div>
    <div style={{ fontSize:12.5, color:T.color.tinta3 }}>Asesor {x.asesor_nombre || x.vendedor || '—'} · {x.plazo > 0 ? `${x.plazo} días` : 'Contado'} · {fCOP(x.valor_total)}</div>
    <div style={{ background:T.color.ojoSuave, color:T.color.ojo, borderRadius:10, padding:'9px 11px', fontSize:13, lineHeight:1.45, whiteSpace:'pre-line' }}>
     <strong>Motivo:</strong> {x.motivo_rechazo || '—'}
     <div style={{ marginTop:4 }}><strong>Corregir:</strong> {(x.campos_corregir || []).map(nombreCampo).join(', ')}</div>
    </div>
    <div><button onClick={() => abrir(x)} style={{ ...botonPrincipal, padding:'8px 14px' }}>Corregir y reenviar</button></div>
   </article>
  );

  return (
   <Pagina>
    <Encabezado titulo="Pedidos devueltos"
     descripcion={['admin', 'operador'].includes(user?.rol) ? 'Pedidos que logística devolvió al asesor, de todos los asesores' : 'Pedidos de tus asesores que logística devolvió por falta de información'}
     acciones={<button onClick={cargar} style={botonBarra} disabled={carg}><RefreshCw size={15}/> {carg ? 'Actualizando...' : 'Actualizar'}</button>} />
    {carg ? <div style={{ ...tarjeta, padding:28, textAlign:'center', color:T.color.tinta3 }}>Cargando...</div>
     : lista.length === 0 ? <div style={{ ...tarjeta, padding:36, textAlign:'center', color:T.color.tinta3, fontSize:14 }}>
        No hay pedidos devueltos.{user?.rol === 'cliente' ? ' Si esperabas alguno, revisa en Asesores que seas la auxiliar responsable de ese asesor.' : ''}
       </div>
     : <div style={{ display:'grid', gridTemplateColumns: esMovil ? 'minmax(0,1fr)' : 'repeat(auto-fill,minmax(420px,1fr))', gap:12 }}>{lista.map(tarjetaPedido)}</div>}

    {abierto && (
     <ModalForm titulo={`Corregir pedido ${abierto.numero_pedido}`} descripcion="Solo puedes cambiar los campos que marcó logística"
      onClose={() => setAbierto(null)} onPrimario={reenviar} guardando={guardando}
      textoPrimario={guardando ? 'Reenviando...' : 'Reenviar'}>
      <FranjaInfo>{abierto.motivo_rechazo}</FranjaInfo>
      {CAMPOS_DEVOLUCION.filter(([c]) => c !== 'cantidades').map(([c, l]) => {
       const editable = (abierto.campos_corregir || []).includes(c);
       return c === 'observacion'
        ? (editable
           ? <AreaTexto key={c} label={l} obligatorio filas={3} valor={form[c]} onChange={v => setForm(f => ({ ...f, [c]: v }))} />
           : <Texto key={c} label={l} valor={form[c]} onChange={() => {}} deshabilitado />)
        : <Texto key={c} label={l} obligatorio={editable} mono={c === 'nit' || c === 'sector_dane'} valor={form[c]}
           onChange={v => setForm(f => ({ ...f, [c]: v }))} deshabilitado={!editable} />;
      })}
      {(abierto.lineas || []).length > 0 && (() => {
       const editable = (abierto.campos_corregir || []).includes('cantidades');
       return (
        <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
         <span style={{ fontSize:13, fontWeight:600, color:T.color.tinta2 }}>
          Referencias {editable ? <span style={{ color:T.color.mal }}>*</span> : <span style={{ color:T.color.tinta4, fontWeight:400 }}>· no se pueden cambiar</span>}
         </span>
         <div style={{ border:`1px solid ${T.color.borde}`, borderRadius:T.radio.control, overflow:'hidden' }}>
          {abierto.lineas.map((l, i) => (
           <div key={l.id} style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 10px', borderTop: i ? `1px solid ${T.color.divisor}` : 'none' }}>
            <div style={{ flex:1, minWidth:0 }}>
             <div style={{ fontSize:12.5, fontWeight:600, fontFamily:T.fuente.mono }}>{l.referencia || '—'}</div>
             <div style={{ fontSize:12, color:T.color.tinta3, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{l.descripcion || ''}</div>
            </div>
            {editable ? (
             <input type="number" min="0" step="1" inputMode="numeric" aria-label={`Cantidad de ${l.referencia || 'la referencia'}`}
              value={cantidades[l.id] ?? ''} onChange={e => setCantidades(c => ({ ...c, [l.id]: e.target.value }))}
              style={{ width:80, padding:'7px 8px', border:`1px solid ${T.color.borde2}`, borderRadius:8, fontSize:14, fontFamily:'inherit', textAlign:'right' }}/>
            ) : (
             <span style={{ fontSize:13, fontWeight:700, minWidth:40, textAlign:'right' }}>{l.cantidad_pedida ?? 0}</span>
            )}
           </div>
          ))}
         </div>
        </div>
       );
      })()}
      <div style={{ fontSize:12, color:T.color.tinta3, lineHeight:1.45 }}>
       Al reenviar sigue el mismo camino que un pedido recién subido en el plano: {abierto.plazo > 0 ? 'como tiene plazo, queda aprobado y toma el siguiente corte con cupo.' : 'como es de contado, queda pendiente de revisión de cartera.'}
      </div>
     </ModalForm>
    )}
   </Pagina>
  );
}

export function ModuloConsultas({showToast}) {
  const esMovil = useEsMovil();
  const [pedidos, setPedidos] = useState([]);
  const [busq,    setBusq]    = useState('');
  const [filtroEst,setFiltroEst]=useState('todos');
  // Por fecha de ingreso. Antes traia solo los ultimos 500; ahora los del
  // periodo elegido, por defecto los ultimos 30 dias.
  const [rango,  setRango]  = useState('30');
  const [desdeF, setDesdeF] = useState('');
  const [hastaF, setHastaF] = useState('');
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(100);
  const [tope,   setTope]   = useState(30);
  const limites = limitesFecha(rango, desdeF, hastaF);

  const cargar = async () => {
    try { setPedidos(await traerPedidosCartera(() => supabase.from('pedidos_cartera').select('*'), limites)); }
    catch { showToast("No se pudieron cargar los pedidos","error"); }
  };
  useEffect(()=>{cargar();},[rango, limites.desde, limites.hasta]);
  useEffect(()=>{setPagina(1);setTope(30);},[busq, filtroEst, rango, desdeF, hastaF]);

  const filtrados=pedidos.filter(p=>{
    if(filtroEst!=='todos'){
      if(filtroEst==='en_corte'&&!(p.estado_cartera==='aprobado'&&p.fecha_corte&&p.estado_impresion!=='impreso'))return false;
      else if(filtroEst==='impreso'&&!(p.estado_cartera==='aprobado'&&p.estado_impresion==='impreso'))return false;
      else if(!['en_corte','impreso'].includes(filtroEst)&&p.estado_cartera!==filtroEst)return false;
    }
    if(busq){const q=busq.toLowerCase();return p.numero_pedido?.toLowerCase().includes(q)||p.cliente?.toLowerCase().includes(q)||p.nit?.toLowerCase().includes(q);}
    return true;
  });

  const paginaItems = filtrados.slice((pagina - 1) * porPagina, pagina * porPagina);
  const filtroFechas = <FiltroFechas rango={rango} setRango={setRango} desde={desdeF} setDesde={setDesdeF} hasta={hastaF} setHasta={setHastaF} ancho={esMovil ? '100%' : 230}/>;

  const getEstadoTexto = (p) => {
    if(p.estado_cartera==='rechazado') return {label:'Rechazado',color:T.color.mal};
    if(p.estado_cartera==='aprobado') return etapaCartera(p);
    return ESTADOS_CARTERA[p.estado_cartera]||{label:p.estado_cartera,color:T.color.tinta3};
  };

  if(esMovil) return <Pagina anchoCompleto>
   <header><div style={{fontSize:12,color:T.color.tinta3}}>{pedidos.length} pedidos · solo lectura</div><h1 style={{...T.texto.titulo,fontSize:23,margin:0}}>Consultas de cartera</h1></header>
   <Buscador valor={busq} onChange={setBusq} placeholder="Pedido, cliente o NIT" ancho="100%"/>
   {filtroFechas}
   <div style={{display:'flex',gap:6,overflowX:'auto',margin:'0 -16px',padding:'0 16px 2px',scrollbarWidth:'none'}}>{[
    ['todos','Todos',pedidos.length],['pendiente','Pendiente',pedidos.filter(p=>p.estado_cartera==='pendiente').length],
    ['aprobado','Aprobado',pedidos.filter(p=>p.estado_cartera==='aprobado').length],
    ['en_corte','En corte',pedidos.filter(p=>p.estado_cartera==='aprobado'&&p.fecha_corte&&p.estado_impresion!=='impreso').length],
    ['impreso','Impreso',pedidos.filter(p=>p.estado_impresion==='impreso').length],
    ['rechazado','Rechazado',pedidos.filter(p=>p.estado_cartera==='rechazado').length],
   ].map(([clave,label,conteo])=><button key={clave} onClick={()=>setFiltroEst(clave)} style={{whiteSpace:'nowrap',borderRadius:99,border:`1px solid ${filtroEst===clave?T.color.marca:T.color.borde2}`,background:filtroEst===clave?T.color.marca:T.color.superficie,color:filtroEst===clave?'#fff':T.color.tinta2,padding:'8px 11px',fontFamily:'inherit',fontSize:12,fontWeight:600}}>{label} <span style={{opacity:.75}}>{conteo}</span></button>)}</div>
   {filtrados.length===0?<div style={{...tarjeta,padding:24,textAlign:'center',fontSize:13,color:T.color.tinta3}}>Ningún pedido coincide con el filtro.</div>:<div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr)',gap:8}}>{filtrados.slice(0,tope).map(p=>{
    const info=getEstadoTexto(p);
    const bg=p.estado_cartera==='rechazado'?T.color.neutroSuave:p.estado_cartera==='aprobado'?p.estado_impresion==='impreso'?T.color.bienSuave:T.color.infoSuave:T.color.ojoSuave;
    return <article key={p.id} style={{...tarjeta,padding:'12px 13px'}}>
     <div style={{display:'flex',justifyContent:'space-between',gap:8,fontSize:13}}><strong>{p.numero_pedido}</strong><strong>{fCOP(p.valor_total)}</strong></div>
     <div style={{fontSize:12.5,fontWeight:600,marginTop:7,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{p.cliente}</div>
     <div style={{fontSize:11.5,color:T.color.tinta3,marginTop:2}}>NIT {p.nit}</div>
     <div style={{borderTop:`1px solid ${T.color.divisor}`,marginTop:9,paddingTop:9,display:'flex',justifyContent:'space-between',gap:6,alignItems:'center'}}>
      <span style={{background:bg,color:info.color,borderRadius:99,padding:'4px 8px',fontSize:11,fontWeight:700,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>● {info.label}</span>
      <span style={{fontSize:11,color:T.color.tinta3,whiteSpace:'nowrap'}}><Clock size={11} style={{verticalAlign:'middle',marginRight:3}}/>{p.fecha_corte?fFechaHora(p.fecha_corte):'Sin corte'}</span>
     </div>
    </article>;
   })}</div>}
  {filtrados.length>tope && <button onClick={()=>setTope(n=>n+30)} style={{...botonBarra,justifyContent:'center'}}>Ver más · {filtrados.length-tope} restantes</button>}
  </Pagina>;

  return (
   <Pagina anchoCompleto>
    <Encabezado
     titulo="Consultas de cartera"
     descripcion="Estado de aprobacion de los pedidos, solo lectura"
    />

    <section style={{ ...tarjeta, overflow:"hidden" }}>
     <BarraFiltros derecha={`${filtrados.length} de ${pedidos.length}`}>
      <Buscador valor={busq} onChange={setBusq} placeholder="Buscar pedido, cliente o NIT" ancho={280}/>
      {filtroFechas}
      <SelectFiltro valor={filtroEst} onChange={setFiltroEst} ancho={200}>
       <option value="todos">Todos los estados</option>
       {Object.entries(ESTADOS_CARTERA).map(([k,v])=>(
        <option key={k} value={k}>{v.label}</option>
       ))}
      </SelectFiltro>
     </BarraFiltros>

     {filtrados.length === 0 ? (
      <div style={{ padding:48, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
       {pedidos.length === 0 ? (rango === 'todo' ? "Sin pedidos cargados." : "No hay pedidos cargados en esas fechas.") : "Ningun pedido coincide con el filtro."}
      </div>
     ) : (
      <TablaDesplazable>
       <table style={{ width:"100%", borderCollapse:"collapse", minWidth:860 }}>
        <thead>
         <tr>
          <th style={th}>Pedido</th>
          <th style={th}>Cliente</th>
          <th style={th}>NIT</th>
          <th style={{...th, textAlign:"right"}}>Valor</th>
          <th style={th}>Estado</th>
          <th style={th}>Corte</th>
         </tr>
        </thead>
        <tbody>
         {paginaItems.map(x => {
          const info = getEstadoTexto(x);
          return (
           <tr key={x.id}>
            <td style={td}><span style={chipMono}>{x.numero_pedido}</span></td>
            <td style={{ ...td, fontWeight:600, color:T.color.tinta, maxWidth:220, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
             {x.cliente}
            </td>
            <td style={td}><span style={mono}>{x.nit}</span></td>
            <td style={tdCifra}>{fCOP(x.valor_total)}</td>
            <td style={td}>
             <span style={{
              display:"inline-flex", alignItems:"center", gap:6, padding:"3px 10px",
              borderRadius:T.radio.pastilla, background:T.color.neutroSuave,
              fontSize:12, fontWeight:600, color:T.color.tinta2, whiteSpace:"nowrap",
             }}>
              <span style={{ width:6, height:6, borderRadius:3, background:info.color }}/>
              {info.label}
             </span>
            </td>
            <td style={td}>
             {x.fecha_corte ? fFechaHora(x.fecha_corte) : <span style={{ color:T.color.tinta3 }}>Sin corte</span>}
            </td>
           </tr>
          );
         })}
        </tbody>
       </table>
      </TablaDesplazable>
     )}

     <PieTabla izquierda={`${filtrados.length} ${filtrados.length === 1 ? "pedido" : "pedidos"}`}
      derecha={<Paginador total={filtrados.length} page={pagina} setPage={setPagina} pageSize={porPagina} setPageSize={setPorPagina}/>}/>
    </section>
   </Pagina>
  );
}

// ── Despachador de vistas ──────────────────────────────────
// QTracking decide que pestana mostrar; aqui solo se traduce el nombre de la
// pestana a la vista correspondiente. Las pestanas llevan prefijo "cartera_"
// para no chocar con las que ya existen (por ejemplo "consultas", que el rol
// cliente usa para ver sus pedidos).
export function ModuloCartera({ tab, user, showToast, setTab, onPedidosCambiaron }) {
 switch (tab) {
  case "cartera_sedes":     return <GestionSedes showToast={showToast}/>;
  case "cartera_asesores":  return <GestionAsesores showToast={showToast} soloCrear={user?.rol === "cliente"}/>;
  case "cartera_cargar":    return <CargarPedidos user={user} showToast={showToast} onCargado={()=>setTab("cartera_pedidos")} onPedidosCambiaron={onPedidosCambiaron}
                              onVerPedido={(n)=>{ pedidoPorBuscar = n; setTab("cartera_pedidos"); }}/>;
  case "cartera_pedidos":   return <GestionPedidos user={user} showToast={showToast} onPedidosCambiaron={onPedidosCambiaron}/>;
  case "cartera_logistica": return <ModuloLogistica showToast={showToast}/>;
  case "cartera_consultas": return <ModuloConsultas showToast={showToast}/>;
  case "cartera_devueltos": return <PedidosDevueltos user={user} showToast={showToast} onPedidosCambiaron={onPedidosCambiaron}/>;
  default: return null;
 }
}
