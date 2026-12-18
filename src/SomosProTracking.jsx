import React, { useState, useEffect, useRef, useMemo } from 'react';
import { P, CIUDADES as CIUDADES_BASE, ESTADOS_PEDIDO, estadoVisible, FILTROS_PROMESA, ESTADOS_SIN_DESPACHO, OPCIONES_ESTADO_DESPACHO, ROLES, ROLES_CARTERA, SEDES_DESTINO } from './Constants';
import { Logo, Badge, Card, Btn, Field, Modal, Toast } from './Subcomponentes';
import { supabase } from './supabase';
import { descargarCSV, fileToBase64, abrirArchivoGuardado, leerTextoCsv, filasCsv } from './utils/files';
import { mensajeError, mensajeErrorFuncion } from './utils/errors';
import { numTexto, cargarSoportesPedido } from './utils/pedidos';
import { esTextoSoloFacturar, transportePedido, faltantesPedido } from './utils/transporte';
import { generarPDFSoportes } from './utils/pdf';
import { imprimirHTML } from './utils/imprimir';
import { Login } from './components/auth/Login';
import { CargadorFotos } from './components/delivery/CargadorFotos';
import { GuiaImprimible } from './components/delivery/GuiaImprimible';
import { SidebarApp } from './components/layout/SidebarApp';
import { NavegacionMovil } from './components/layout/NavegacionMovil';
import { PedidosMovil } from './modules/pedidos/PedidosMovil';
import { DetallePedidoMovil, fechaCorta } from './modules/pedidos/DetallePedidoMovil';
import { usePedidoEditable } from './modules/pedidos/usePedidoEditable';
import { EditarPedidoMovil } from './modules/pedidos/EditarPedidoMovil';
import { RegistrarEntregaMovil } from './modules/pedidos/RegistrarEntregaMovil';
import { RegistrarEntregaOperador } from './modules/pedidos/RegistrarEntregaOperador';
import { NuevoPedidoMovil } from './modules/pedidos/NuevoPedidoMovil';
import { GestionEnvioMovil } from './modules/gestion/GestionEnvioMovil';
import { GestionPqrsMovil } from './modules/gestion/GestionPqrsMovil';
import { HiloPqrs, agregarObservacionPqrs } from './modules/gestion/HiloPqrs';
import { ResumenPedidoPqrs, EtiquetaNoRegistrado, refsPedidos, pedidoNoRegistrado, pedidoDePqrs, facturasPedidos, facturaNoRegistrada } from './modules/gestion/ResumenPedidoPqrs';
import { ConteosTransp, BloqueTransp, TarjetaConductorTransp, TarjetaPedidoTransp } from './modules/transportista/TransportistaMovil';
import { useEsMovil, ALTO_BARRA } from './design/responsive';
import { LinkCompartir } from './components/share/LinkCompartir';
import { PaginationControls } from './components/ui/PaginationControls';
import { T, tarjeta, tonoFiltroPedido } from './design/tokens';
import {
 Pagina, Encabezado, Indicadores, BarraFiltros, Buscador, SelectFiltro, Segmentado, MenuFila,
 Paginador, usePaginacion, TablaDesplazable, PieTabla, ChipEstado, FiltroFechas, FiltroPorFecha, th, td, tdCifra, mono, chipMono,
 botonBarra, botonFila, botonPrincipal, iconoAccion,
} from './components/ui/listas';
import {
 CabeceraConductor, ProgresoRuta, BuscadorConductor, Pestanas, LineaResumen, ListaVacia,
 TarjetaEntrega, TarjetaEntregada, TarjetaDevolucion, TarjetaRecogida, fechaLarga, iniciales, abrirEnMapa,
 ReordenarRuta,
} from './modules/conductor/PantallasConductor';
import { ordenarRuta, useRutaConductor } from './modules/conductor/ruta';
import { DetallePedidoConductor } from './modules/conductor/DetallePedidoConductor';
import {
 ModalForm, ModalGestion, EnlacePie, Resumen, FranjaAviso, CasillaNovedad, ZonaFotos,
 Seccion, FranjaInfo, Fila, Texto, Clave, Selector, AreaTexto, Adjunto, SelectorPedido,
} from './components/ui/formularios';
import { AlertTriangle, ChevronDown, ChevronRight, ClipboardList, Download, FileText, HelpCircle, Lock, MapPin, Pencil, Plus, RefreshCw, Search, Trash2, Truck, Undo2, Upload, UserPlus } from 'lucide-react';
import { Dashboard } from './modules/dashboard/Dashboard';
import { FacturasProveedor } from './modules/facturas/FacturasProveedor';
import { Conductores } from './modules/conductores/Conductores';
import { ModuloCartera, ModalDevolverPedido } from './modules/cartera/ModuloCartera';
import { Usuarios } from './modules/usuarios/Usuarios';
import logoSrc from '../Logo.png';
import { hoyLocal, hoyMas, diaLocal, diaEnLimites, CAMPOS_FECHA_PEDIDO, diaDePedido, FECHA_MIN, primeraFechaInvalida, fechaFueraDeRango, diaExiste } from './utils/fechas';
import { normalizarDane, opcionesCiudades } from './utils/dane';
import { observacionesConPlano, estadoConPlano, enlacesDe } from './utils/observaciones';
import { TextoConEnlaces } from './components/ui/TextoConEnlaces';
import { mapaPromesas, fueraDePromesa, enRiesgoDePromesa } from './utils/promesa';
import { EnviosMovil, PqrsMovil, nombreCorto } from './modules/gestion/ListasMovil';
import { FormDevolucionMovil, FormRecogidaMovil, FormPqrsMovil } from './modules/gestion/SolicitudesMovil';
import { EstadoPedidosMovil } from './modules/cliente/EstadoPedidosMovil';
import { PromesasMovil, CiudadesMovil, ResumenMovil } from './modules/configuracion/ConfiguracionMovil';
import { BotonEliminar } from './components/ui/listas';
import { TransportistasMovil, PaqueteriasMovil } from './modules/red/RedMovil';
import { limpiarUsuario } from './utils/usuarios';
import { SELECT_GUIAS_FACTURA, normalizarGuiaFactura } from './utils/envioFactura';

const iSt = {
 border:`1.5px solid ${P[200]}`,borderRadius:10,padding:"10px 14px",
 fontSize:14,fontFamily:"inherit",outline:"none",background:"#fafafa",
 width:"100%",boxSizing:"border-box",
};

// Un 0 valido debe mostrarse como "0". Con `valor || ""` el cero cae a cadena
// vacia y el input pinta su placeholder, que se lee como si fuera un dato real.

function esVacio(v) {
 return v === null || v === undefined || String(v).trim() === "";
}

// Supabase devuelve como maximo 1000 filas por consulta. Sin paginar, la app solo
// veia los 1000 pedidos mas recientes: la lista y el dashboard quedaban incompletos
// y el cargue de guias marcaba pedidos antiguos como "No encontrados".
// Se pagina hasta recibir una pagina vacia, asi no depende del limite del proyecto.
// Listas de columnas de las consultas. Se excluyen las columnas base64
// (soportes_data, soporte_data, doc_data) que disparaban el egress: se descargan
// solo al abrir cada archivo. Estan a nivel de modulo para que los refrescos
// dirigidos pidan exactamente lo mismo que la carga inicial.
const COLUMNAS_PEDIDOS_CLIENTE = [
 "id","guia_interna","cliente","ciudad_codigo","ciudad_nombre","direccion","cajas",
 "factura","conductor_id","placa","estado","estado_despacho","novedad","fecha_creacion",
 "fecha_estimada","fecha_real","fecha_despacho","fecha_pedido","hora_pedido","tipo","paqueteria","guia_paqueteria","soportes","observaciones",
 "ciudad_origen_codigo","ciudad_origen_nombre","direccion_origen","created_at","fecha_preparacion",
].join(",");
const COLUMNAS_PEDIDOS = [
 "id","guia_interna","cliente","ciudad_codigo","ciudad_nombre","direccion","cajas",
 "factura","conductor_id","placa","nit_proveedor","estado","estado_despacho","novedad",
 "fecha_creacion","fecha_estimada","fecha_real","fecha_despacho","fecha_pedido","hora_pedido","tipo","empresa_transporte",
 "paqueteria","guia_paqueteria","soportes","notas","observaciones","ciudad_origen_codigo",
 "ciudad_origen_nombre","direccion_origen","created_at","fecha_preparacion",
].join(",");
const COLUMNAS_DEVOLUCIONES = [
 "id","guia","factura","pedido_ref","unidades","volumen_m3","peso_kg",
 "dir_recogida","dir_entrega","ciudad_codigo","ciudad_nombre","motivo","conductor_id",
 "placa","nit_proveedor","estado","novedad","tipo","paqueteria","guia_paqueteria",
 "soporte_nombre","fecha_creacion","fecha_real","solicitado_por","created_at",
].join(",");
const COLUMNAS_RECOGIDAS = [
 "id","guia","dir_recogida","ciudad_recogida_cod","ciudad_recogida_nombre",
 "dir_entrega","ciudad_entrega_cod","ciudad_entrega_nombre","unidades",
 "volumen_m3","peso_kg","observaciones","conductor_id","placa","nit_proveedor",
 "estado","novedad","tipo","paqueteria","guia_paqueteria","doc_nombre",
 "fecha_creacion","fecha_real","solicitado_por","created_at",
].join(",");
const COLUMNAS_PQRS = [
 "id","factura","pedido_ref","motivo","descripcion","estado","solicitado_por",
 "gestionado_por","respuesta","fecha_creacion","fecha_gestion",
 "soporte_nombre","created_at",
].join(",");

// El cliente ve menos columnas que el personal interno.
// Fecha de ingreso al corte: el pedido de cartera se crea en pedidos en el
// momento en que se aprueba y se le asigna corte (docs/cartera_a_pedidos.sql),
// asi que es su created_at, en hora local. Los pedidos que no vienen de
// cartera muestran cuando se registraron.
const fechaIngreso = (p) => {
 const d = p?.created_at ? new Date(p.created_at) : null;
 if (!d || isNaN(d)) return null;
 const dos = n => String(n).padStart(2, "0");
 return { fecha: `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`, hora: `${dos(d.getHours())}:${dos(d.getMinutes())}` };
};
const fechaHoraLocal = (iso) => {
 const d = iso ? new Date(iso) : null;
 if (!d || isNaN(d)) return "";
 const dos = n => String(n).padStart(2, "0");
 return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
};
const CeldaFechaIngreso = ({ p, estilo }) => {
 const f = fechaIngreso(p);
 // Fecha y hora en un solo renglon para que la fila no crezca.
 return <td style={{ ...estilo, whiteSpace:"nowrap" }}>
  {f ? <>{f.fecha} <span style={{ color:T.color.tinta3, fontSize:12, fontFamily:"ui-monospace, Menlo, monospace" }}>{f.hora}</span></>
   : <span style={{ color:T.color.tinta3 }}>-</span>}
 </td>;
};
const columnasPedidos = (rol) => rol === "cliente" ? COLUMNAS_PEDIDOS_CLIENTE : COLUMNAS_PEDIDOS;

// Trae todas las filas de una consulta de a 1.000, que es lo maximo que la base
// entrega por vez. armar() devuelve la consulta ya ordenada de forma estable.
async function traerTodas(armar) {
 const filas = [];
 for (let i = 0; ; i += 1000) {
  const { data, error } = await armar().range(i, i + 999);
  if (error) throw error;
  filas.push(...(data || []));
  if (!data || data.length < 1000) return filas;
 }
}

// Facturas con sus guias. Se consulta en dos pasos porque el join anidado de
// PostgREST no funciona con las politicas RLS actuales.
//
// Las guias se piden por tandas: en una sola consulta llegaban maximo 1.000 y,
// pasado ese numero, las relaciones nuevas se guardaban pero no se veian (la
// factura seguia mostrando los mismos pedidos).
async function obtenerFacturasConGuias() {
 const facturas = await traerTodas(() => supabase
  .from('facturas_proveedor').select('*').order('created_at', { ascending: false }).order('id'));
 const guias = await traerTodas(() => supabase
  .from('factura_guias')
  .select(SELECT_GUIAS_FACTURA)
  .order('id'));
 const porFactura = {};
 // Pedido, devolucion o recogida: g.pedidos queda con el envio (utils/envioFactura).
 (guias || []).map(normalizarGuiaFactura).forEach(g => {
  if (!porFactura[g.factura_id]) porFactura[g.factura_id] = [];
  porFactura[g.factura_id].push(g);
 });
 return (facturas || []).map(f => ({ ...f, factura_guias: porFactura[f.id] || [] }));
}

// La base entrega maximo 1.000 filas por consulta. Las tandas se piden todas a
// la vez desde el principio: cuantas pedir sale de cuantos pedidos habia la
// ultima vez (guardado en el navegador), mas una de margen. Si la ultima llega
// llena, hay mas pedidos de los esperados y se pide otro grupo. Antes la
// primera tanda se esperaba sola para saber el total, y eso sumaba una tanda
// entera de espera a la pantalla de bienvenida.
const CLAVE_TANDAS = 'qtracking_tandas_pedidos';
async function cargarTodosLosPedidos(columnas) {
 const PAGINA = 1000;
 const tanda = (n) => supabase
  .from('pedidos')
  .select(columnas)
  .order('created_at', { ascending: false })
  .order('id', { ascending: true })
  .range(n * PAGINA, (n + 1) * PAGINA - 1);

 let porGrupo = 5;
 try { porGrupo = Math.max(2, Number(localStorage.getItem(CLAVE_TANDAS)) + 1 || 5); } catch { /* sin almacenamiento */ }

 const filas = [];
 for (let desde = 0; ; desde += porGrupo) {
  const respuestas = await Promise.all(Array.from({ length: porGrupo }, (_, i) => tanda(desde + i)));
  for (const r of respuestas) {
   if (r.error) return { data: null, error: r.error };
   filas.push(...(r.data || []));
  }
  // Si la ultima tanda del grupo no llego llena, ya no hay mas pedidos.
  if ((respuestas[respuestas.length - 1].data || []).length < PAGINA) break;
 }
 try { localStorage.setItem(CLAVE_TANDAS, String(Math.ceil(filas.length / PAGINA))); } catch { /* sin almacenamiento */ }

 // Si alguien creo un pedido mientras se cargaba, una fila puede correrse de
 // una tanda a la siguiente y llegar dos veces: se deja una sola.
 const vistos = new Set();
 return { data: filas.filter(p => !vistos.has(p.id) && vistos.add(p.id)), error: null };
}

// Busca en la base, por bloques de 100, los pedidos de una lista de ids.
async function buscarPedidosPorId(ids, columnas) {
 const unicos = [...new Set(ids.map(id => String(id || "").trim()).filter(Boolean))];
 const mapa = new Map();
 for (let i = 0; i < unicos.length; i += 100) {
  const { data, error } = await supabase.from('pedidos').select(columnas).in('id', unicos.slice(i, i + 100));
  if (error) throw error;
  (data || []).forEach(p => mapa.set(String(p.id).trim(), p));
 }
 return mapa;
}

// Las listas ya no descargan las columnas base64 (soportes_data, soporte_data, doc_data)
// para no agotar el egress de Supabase; estos helpers las piden solo al abrir el archivo.

async function verPDFSoportes(pedido, showToast) {
 try {
  const soportesData = Array.isArray(pedido.soportes_data) && pedido.soportes_data.length > 0
   ? pedido.soportes_data
   : await cargarSoportesPedido(pedido.id);
  await generarPDFSoportes({ ...pedido, soportes_data: soportesData }, []);
 } catch (e) {
  console.error('soportes:', e);
  if (showToast) showToast('No se pudieron cargar los soportes: ' + (e.message || e), 'error');
 }
}

async function abrirArchivoRemoto(tabla, id, colData, colNombre, nombreFallback, showToast) {
 try {
  const { data, error } = await supabase.from(tabla).select(`${colData},${colNombre}`).eq('id', id).single();
  if (error) throw error;
  if (!data?.[colData]) { if (showToast) showToast('El registro no tiene archivo guardado.', 'error'); return; }
  abrirArchivoGuardado(data[colData], data[colNombre] || nombreFallback);
 } catch (e) {
  console.error('archivo:', e);
  if (showToast) showToast('No se pudo abrir el archivo: ' + (e.message || e), 'error');
 }
}

// Rangos del filtro de fecha del modulo de Pedidos.
const RANGOS_PEDIDOS = [
 { id: "todo", label: "Todo el historico", dias: null },
 { id: "7",   label: "Ultimos 7 dias",   dias: 7 },
 { id: "30",  label: "Ultimos 30 dias",  dias: 30 },
 { id: "90",  label: "Ultimos 90 dias",  dias: 90 },
];

// Indicadores de Pedidos en escritorio: Todos aparte y los demas agrupados.
// Flujo va en el orden en que avanza un pedido (de ahi las flechas).
// Los cuatro bloques van en una fila y crecen hasta llenarla; si la pantalla
// no alcanza, bajan a la siguiente.
const GRUPOS_FILTRO_PEDIDOS = [
 { titulo: "Flujo", flechas: true, claves: ["sin_asignar", "en_preparacion", "en_transito", "entregado"] },
 { titulo: "Excepciones", claves: ["novedad", "fuera_promesa", "en_riesgo"] },
 { titulo: "Modalidad", claves: ["paqueteria", "solo_facturar", "cliente_recoge"] },
];
const ETIQUETA_FILTRO_PEDIDO = {
 sin_asignar: "Sin asignar", en_preparacion: "En preparación", en_transito: "En tránsito",
 paqueteria: "Paquetería", entregado: "Entregado", novedad: "Con novedad",
 fuera_promesa: "Fuera de promesa", en_riesgo: "En riesgo",
 solo_facturar: "Solo facturar", cliente_recoge: "Cliente recoge",
};

// Indicadores de estado de Pedidos (logistica) y de Estado de pedidos: Todos
// aparte y los demas agrupados. Cada uno es tambien el filtro; el activo toma el
// color de su estado. conteo(clave) da el numero de cada uno.
function IndicadoresPedidos({ filtro, onElegir, conteo }) {
 const activoTodos = filtro === "todos";
 return (
  <div style={{ display:"flex", gap:10, flexWrap:"wrap", alignItems:"stretch" }}>
   <button onClick={() => onElegir("todos")} style={{
    ...tarjeta, minWidth:84, padding:"9px 14px", cursor:"pointer", fontFamily:"inherit", textAlign:"left",
    display:"flex", flexDirection:"column", justifyContent:"center", gap:2,
    background: activoTodos ? T.color.marca : T.color.superficie,
    border: activoTodos ? `1px solid ${T.color.marca}` : tarjeta.border,
    color: activoTodos ? "#fff" : T.color.tinta,
   }}>
    <span style={{ ...T.texto.seccion, color: activoTodos ? "rgba(255,255,255,.85)" : T.color.placeholder }}>Todos</span>
    <span style={{ fontSize:24, fontWeight:800, letterSpacing:"-0.02em", lineHeight:1.15 }}>{conteo("todos").toLocaleString("es-CO")}</span>
   </button>
   {GRUPOS_FILTRO_PEDIDOS.map(g => (
    <div key={g.titulo} style={{ ...tarjeta, padding:"8px 8px", display:"flex", flexDirection:"column", gap:4, minWidth:0, flex:"1 1 auto" }}>
     <span style={{ ...T.texto.seccion, color:T.color.placeholder, paddingLeft:6 }}>{g.titulo}</span>
     <div style={{ display:"flex", alignItems:"center", justifyContent:"space-around", flexWrap:"wrap", gap:0 }}>
      {g.claves.map((clave, i) => {
       const activo = filtro === clave;
       const n = conteo(clave);
       const tono = tonoFiltroPedido(clave);
       return (
        <React.Fragment key={clave}>
         {g.flechas && i > 0 && <ChevronRight size={12} style={{ color:T.color.tinta4, flexShrink:0, margin:"0 -2px" }}/>}
         <button onClick={() => onElegir(clave)} style={{
          display:"inline-flex", alignItems:"center", gap:5, padding:"5px 5px", borderRadius:8,
          border:"none", cursor:"pointer", fontFamily:"inherit", fontSize:12.5, whiteSpace:"nowrap",
          fontWeight: activo ? 700 : 600,
          background: activo ? tono.suave : "transparent",
          color: activo ? tono.fuerte : n ? T.color.tinta : T.color.tinta4,
         }}>
          {ETIQUETA_FILTRO_PEDIDO[clave] || ESTADOS_PEDIDO[clave]?.label || clave}
          <span style={{
           fontSize:11, fontWeight:700, padding:"1px 6px", borderRadius:T.radio.pastilla,
           background: activo ? "rgba(255,255,255,.7)" : T.color.superficie2,
           color: activo ? tono.fuerte : n ? T.color.tinta2 : T.color.tinta4,
          }}>{n}</span>
         </button>
        </React.Fragment>
       );
      })}
     </div>
    </div>
   ))}
  </div>
 );
}

// Orden de las pestanas por estado.
const ORDEN_ESTADOS_PEDIDO = [
 "sin_asignar", "en_preparacion", "en_transito", "paqueteria",
 "novedad", "entregado", "solo_facturar", "cliente_recoge",
];

const selectFiltro = {
 padding: "9px 12px", border: `1px solid ${T.color.borde2}`,
 borderRadius: T.radio.control, background: T.color.superficie,
 fontSize: 13, fontFamily: "inherit", color: T.color.tinta,
 cursor: "pointer", outline: "none", maxWidth: 210,
};

export function ModalDetalle({ pedido, conductores, ciudades, transportistas, paqueterias = [], promesas = [], onClose, setPedidos, showToast, canEdit, canBasicEdit = false, canAssign = false, canDeliver = false, canReasignar = false, canDevolver = false, canEditarEnTransito = false }) {
 const [nuevoCond, setNuevoCond] = useState("");
 // Logistica devuelve al asesor un pedido de cartera que aun no salio.
 const [verDevolver, setVerDevolver] = useState(false);
 const devolvible = canDevolver && pedido.estado === "sin_asignar" && !pedido.conductor_id;
 const {
  puedeReasignar,
  reasignarConductor,
  condId,
  setCondId,
  direccion,
  setDireccion,
  cajas,
  setCajas,
  estadoDesp,
  setEstadoDesp,
  novedad,
  setNovedad,
  tipoModal,
  setTipoModal,
  facturaEdit,
  setFacturaEdit,
  fechaEdit,
  setFechaEdit,
  ciudadEdit,
  setCiudadEdit,
  empTrans,
  setEmpTrans,
  paqModal,
  setPaqModal,
  guiaPaq,
  setGuiaPaq,
  verMapa,
  setVerMapa,
  verGuia,
  setVerGuia,
  verCamara,
  setVerCamara,
  novedadEntrega,
  setNovedadEntrega,
  soportesData,
  setSoportesData,
  fotosPendientes,
  setFotosPendientes,
  cond,
  ciudad,
  promesa,
  fechaLimitePromesa,
  fuenteRiesgo,
  tieneSoportes,
  pedidoCerrado,
  pedidoEnTransito,
  pedidoBloqueadoEdicion,
  puedeMarcarNovedadEntrega,
  sinTransporte,
  conductoresActivos,
  conductorHistorico,
  conductoresOpciones,
  guardar,
  cambiosPendientesDelFormulario,
  observacionesEdit,
  setObservacionesEdit,
  adjuntarFotos,
  caPrev,
 } = usePedidoEditable({
  pedido, conductores, ciudades, promesas, setPedidos, showToast, onClose,
  canEdit, canBasicEdit, canAssign, canDeliver, canReasignar, canEditarEnTransito,
 });

 return (
  <ModalGestion
   titulo="Pedido"
   id={pedido.guia_interna || pedido.id}
   estado={<ChipEstado estado={estadoVisible(pedido)} novedad={pedido.novedad} />}
   descripcion={`${pedido.id} · estado calculado automaticamente`}
   onClose={onClose}
   onGuardar={(canEdit || canBasicEdit || fotosPendientes.length > 0) && !pedidoBloqueadoEdicion ? guardar : null}
   textoGuardar={fotosPendientes.length > 0 ? "Guardar y registrar entrega" : "Guardar"}
   enlaces={<>
    <EnlacePie icono={<FileText size={15} />} onClick={()=>setVerGuia(true)}>Guia</EnlacePie>
    <EnlacePie icono={<MapPin size={15} />} onClick={()=>setVerMapa(!verMapa)}>
     {verMapa ? "Ocultar mapa" : "Mapa"}
    </EnlacePie>
    {tieneSoportes && (
     <EnlacePie icono={<FileText size={15} />}
      onClick={()=>verPDFSoportes({ ...pedido, soportes_data:soportesData }, showToast)}>
      Soportes
     </EnlacePie>
    )}
    {devolvible && (
     <EnlacePie icono={<Undo2 size={15} />} onClick={()=>setVerDevolver(true)}>Devolver al asesor</EnlacePie>
    )}
   </>}
  >
   <Resumen titulo={pedido.cliente} datos={[
    { label:"Ciudad destino", valor:ciudad?.name || pedido.ciudad_nombre || "Sin definir", falta:!pedido.ciudad_codigo },
    { label:"Factura", valor:pedido.factura || "Sin registrar", falta:!pedido.factura, mono:!!pedido.factura },
    { label:"Estimado", valor:pedido.fecha_estimada || "Sin fecha", falta:!pedido.fecha_estimada },
    ...(pedido.fecha_preparacion ? [{ label:"En preparacion desde", valor:fechaHoraLocal(pedido.fecha_preparacion) }] : []),
    {
     // El dia que salio a ruta. En paqueteria no se marca nunca -- el pedido
     // pasa a "paqueteria", no a "en transito" -- asi que ahi no es un hueco.
     label:"Despachado",
     valor: pedido.fecha_despacho
      || (pedido.tipo === "paqueteria" ? "No aplica" : "Sin despachar"),
     falta: !pedido.fecha_despacho && pedido.tipo !== "paqueteria"
      && ["en_transito","entregado","novedad"].includes(pedido.estado),
    },
    { label:"Real", valor:pedido.fecha_real || "Pendiente", falta:!pedido.fecha_real },
    { label:"Fuente de riesgo", valor:fuenteRiesgo },
    { label:"Cajas", valor:pedido.cajas || 0 },
   ]}>
    {(pedido.fecha_pedido || pedido.hora_pedido) && (
     <div style={{ fontSize:12.5, color:T.color.tinta3 }}>
      Pedido generado: <strong style={{ color:T.color.tinta2 }}>
       {pedido.fecha_pedido || "sin fecha"}{pedido.hora_pedido ? " " + pedido.hora_pedido : ""}
      </strong>
     </div>
    )}
    {fechaLimitePromesa && (
     <div style={{ fontSize:12.5, color:T.color.tinta3 }}>
      Limite de promesa: <strong style={{ color:T.color.tinta2 }}>{fechaLimitePromesa}</strong>
      {" "}({promesa.dias_plazo} dia(s))
     </div>
    )}
    {pedido.notas && <FranjaAviso etiqueta="Notas">{pedido.notas}</FranjaAviso>}
    {pedido.observaciones && (
     <FranjaAviso etiqueta="Observaciones"><TextoConEnlaces texto={pedido.observaciones} /></FranjaAviso>
    )}
    {pedido.tipo === "paqueteria" && pedido.guia_paqueteria && (
     <FranjaInfo>{pedido.paqueteria} · guia {pedido.guia_paqueteria}</FranjaInfo>
    )}
   </Resumen>

   {pedidoCerrado && (
    <FranjaInfo>Pedido cerrado: no se permiten modificaciones despues de la entrega.</FranjaInfo>
   )}
   {!pedidoCerrado && pedidoEnTransito && !canDeliver && !canEditarEnTransito && (
    <FranjaInfo>En transito: solo el conductor asignado puede registrar la entrega.</FranjaInfo>
   )}
   {puedeReasignar && (
    <>
     <Seccion titulo="Cambiar conductor" />
     <div style={{ display:"flex", gap:10, alignItems:"flex-end", flexWrap:"wrap" }}>
      <div style={{ flex:"1 1 260px", minWidth:0 }}>
       <Selector label={`Conductor actual: ${cond ? cond.nombre : "sin conductor"}`} valor={nuevoCond} onChange={setNuevoCond}
        placeholder="Elige el nuevo conductor"
        opciones={[
         { value:"__sin__", label:"Sin conductor (vuelve a bodega)" },
         ...conductoresOpciones.filter(c => String(c.id) !== String(pedido.conductor_id))
          .map(c=>({ value:c.id, label:`${c.nombre} - ${c.placa||""}` })),
        ]} />
      </div>
      <button disabled={!nuevoCond} onClick={() => reasignarConductor(nuevoCond === "__sin__" ? "" : nuevoCond)} style={{
       ...botonBarra, background:T.color.marca, border:"none", color:"#fff",
       opacity: nuevoCond ? 1 : 0.5, cursor: nuevoCond ? "pointer" : "not-allowed",
      }}>{nuevoCond === "__sin__" ? "Devolver a bodega" : "Reasignar"}</button>
     </div>
     <span style={{ fontSize:12, color:T.color.tinta3 }}>Cuando el conductor devuelve el pedido sin entregarlo. Solo cambia el conductor; el resto del pedido sigue bloqueado.</span>
    </>
   )}

   {(canEdit || canBasicEdit) && (
    <>
     <Seccion titulo="Datos del pedido" />
     <Fila>
      <Texto label="Direccion de entrega" valor={direccion} onChange={setDireccion}
       placeholder="Cra 15 #93-47" deshabilitado={pedidoBloqueadoEdicion} />
      <Selector label="Ciudad destino (DANE)" valor={ciudadEdit} onChange={setCiudadEdit}
       placeholder="Seleccione" deshabilitado={pedidoBloqueadoEdicion}
       opciones={(ciudades||[]).map(c=>({ value:c.code, label:`${c.name} - ${c.code}` }))} />
     </Fila>
     <Fila>
      <Texto label="Cajas" tipo="number" valor={cajas} onChange={setCajas} deshabilitado={pedidoBloqueadoEdicion} />
      <Texto label="N de factura" mono valor={facturaEdit} onChange={setFacturaEdit}
       placeholder="FAC-3000" deshabilitado={pedidoBloqueadoEdicion} />
     </Fila>
     <Texto label="Fecha estimada" tipo="date" valor={fechaEdit} onChange={setFechaEdit}
      deshabilitado={pedidoBloqueadoEdicion} style={{ maxWidth:"50%" }} />
     {!pedidoBloqueadoEdicion && (
      <AreaTexto label="Observaciones" opcional filas={2} valor={observacionesEdit} onChange={setObservacionesEdit}
       placeholder="Comentarios o enlace al soporte (https://...)" />
     )}
    </>
   )}

   {canEdit && (
    <>
     <Seccion titulo="Transporte" />
     {sinTransporte ? (
      <FranjaInfo>
       {estadoDesp === "cliente_recoge" ? "Recoge el cliente:" : "Solo se factura:"} este pedido no lleva
       conductor ni transportadora. Si tenia uno asignado, se quita al guardar.
      </FranjaInfo>
     ) : (
      <Fila>
       <Selector label="Tipo de transporte" valor={tipoModal} onChange={setTipoModal}
        deshabilitado={pedidoBloqueadoEdicion}
        opciones={[
         { value:"propio", label:"Transporte propio" },
         { value:"empresa_transporte", label:"Empresa transportista" },
         { value:"mensajeria", label:"Mensajeria" },
         { value:"paqueteria", label:"Paqueteria tercero" },
        ]} />
       {tipoModal === "paqueteria" ? (
        <Selector label="Paqueteria" valor={paqModal} onChange={setPaqModal}
         placeholder="Seleccione" deshabilitado={pedidoBloqueadoEdicion}
         opciones={(paqueterias||[]).filter(x=>typeof x==="string"&&x).map(x=>({ value:x, label:x }))} />
       ) : (
        <Selector label="Asignar conductor" valor={condId}
         onChange={v => {
          setCondId(v);
          const c = conductores.find(cx => String(cx.id) === String(v));
          if (c && tipoModal === "empresa_transporte") setEmpTrans(c.empresa || c.nit_proveedor || "");
         }}
         placeholder="Sin asignar" deshabilitado={pedidoBloqueadoEdicion}
         opciones={conductoresOpciones.map(c=>({ value:c.id, label:`${c.nombre} - ${c.placa||""}` }))} />
       )}
      </Fila>
     )}
     {tipoModal === "paqueteria" && !sinTransporte && (
      <Texto label="No. guia de paqueteria" mono valor={guiaPaq} onChange={setGuiaPaq}
       placeholder="SRV-2026-0001" deshabilitado={pedidoBloqueadoEdicion} />
     )}
     {caPrev && !sinTransporte && (
      <FranjaInfo>Al guardar, el pedido pasa a En transito.</FranjaInfo>
     )}
     <Selector label="Estado de despacho" valor={estadoDesp} onChange={setEstadoDesp}
      deshabilitado={pedidoBloqueadoEdicion}
      opciones={OPCIONES_ESTADO_DESPACHO} />
    </>
   )}

   {/* El operador: conductor y estado de despacho (docs/pedidos_operador_estado_despacho.sql). */}
   {canAssign && !canEdit && (
    <>
     <Seccion titulo="Transporte" />
     <Selector label="Estado de despacho" valor={estadoDesp} onChange={setEstadoDesp}
      deshabilitado={pedidoBloqueadoEdicion}
      opciones={OPCIONES_ESTADO_DESPACHO} />
     {sinTransporte ? (
      <FranjaInfo>
       {estadoDesp === "cliente_recoge" ? "Recoge el cliente:" : "Solo se factura:"} este pedido no lleva
       conductor ni transportadora. Si tenia uno asignado, se quita al guardar.
      </FranjaInfo>
     ) : tipoModal !== "paqueteria" && (
      <Selector label="Asignar conductor" valor={condId} onChange={setCondId}
       placeholder="Sin asignar" deshabilitado={pedidoBloqueadoEdicion}
       opciones={conductoresOpciones.map(c=>({ value:c.id, label:`${c.nombre} - ${c.placa||""}` }))} />
     )}
    </>
   )}

   <Seccion titulo="Entrega" />
   {(soportesData.length > 0 || fotosPendientes.length > 0) && (
    <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(110px,1fr))", gap:10 }}>
     {[...soportesData, ...fotosPendientes].map((f, i) => (
      <div key={i} style={{ borderRadius:T.radio.chico, overflow:"hidden", border:`1px solid ${T.color.borde}` }}>
       <img src={f.data || f} alt={"soporte " + (i+1)} style={{ width:"100%", height:78, objectFit:"cover", display:"block" }} />
      </div>
     ))}
    </div>
   )}
   {fotosPendientes.length > 0 && (
    <FranjaAviso>
     {fotosPendientes.length} soporte(s) adjuntos sin guardar. Presiona
     <strong> Guardar y registrar entrega</strong> para cerrar el pedido.
    </FranjaAviso>
   )}
   <ZonaFotos
    actuales={(pedido.soportes||[]).length + fotosPendientes.length}
    maximo={3}
    deshabilitada={pedidoCerrado || (pedidoEnTransito && !canDeliver) || (pedido.soportes||[]).length >= 3}
    onClick={()=>{ setNovedadEntrega(novedad); setVerCamara(true); }}
   />
   <CasillaNovedad marcada={novedadEntrega} onChange={setNovedadEntrega}
    deshabilitada={!puedeMarcarNovedadEntrega}>
    Entregar con novedad al cargar soporte
   </CasillaNovedad>

   {verMapa && (
    <iframe
     title="Mapa del destino"
     src={`https://maps.google.com/maps?q=${encodeURIComponent((pedido.direccion||"") + ", " + (ciudad?.name||"") + ", Colombia")}&output=embed`}
     style={{ width:"100%", height:240, border:"none", borderRadius:T.radio.control }}
     loading="lazy" />
   )}

   {verGuia && <GuiaImprimible pedido={pedido} conductores={conductores} ciudades={ciudades} onClose={()=>setVerGuia(false)} />}
   {verDevolver && (
    <ModalDevolverPedido numero={pedido.id} cliente={pedido.cliente} showToast={showToast}
     onClose={()=>setVerDevolver(false)}
     onHecho={()=>{ setVerDevolver(false); onClose(); if (window._recargarPedidos) window._recargarPedidos(); }} />
   )}
   {verCamara && <CargadorFotos pedido={pedido} onGuardar={adjuntarFotos} onClose={()=>setVerCamara(false)} showToast={showToast} />}
  </ModalGestion>
 );
}

// ModalCSVGuias

// Fecha de elaboracion del CSV. Acepta AAAA-MM-DD, DD/MM/AAAA (formato colombiano),
// DD-MM-AAAA con hora opcional y el numero serial que exporta Excel.
// Devuelve NaN si no se puede interpretar.
// "12/05/2026", "2026-05-12" o un serial de Excel -> "2026-05-12".
// Devuelve null si la columna viene vacia o no se entiende: es un dato opcional.
function fechaIsoCsv(valor) {
 const ts = parsearFechaCsv(valor);
 if (Number.isNaN(ts)) return null;
 return new Date(ts).toISOString().split("T")[0];
}

// "8:5", "08:05:30", "8:05 p. m." o la fraccion de dia de Excel -> "08:05".
function horaCsv(valor) {
 const txt = String(valor || "").trim();
 if (!txt) return null;
 // Excel exporta la hora suelta como fraccion de dia: 0.5 = 12:00.
 if (/^0?[.,]\d+$/.test(txt)) {
  const minutos = Math.round(parseFloat(txt.replace(",", ".")) * 1440);
  return String(Math.floor(minutos / 60) % 24).padStart(2, "0") + ":" + String(minutos % 60).padStart(2, "0");
 }
 const m = txt.match(/^(\d{1,2})[:.](\d{1,2})/);
 if (!m) return null;
 let hh = parseInt(m[1], 10);
 const mm = parseInt(m[2], 10);
 if (Number.isNaN(hh) || Number.isNaN(mm) || mm > 59) return null;
 const sufijo = txt.toLowerCase().replace(/[.\s]/g, "");
 if (sufijo.includes("pm") && hh < 12) hh += 12;
 if (sufijo.includes("am") && hh === 12) hh = 0;
 if (hh > 23) return null;
 return String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
}

function parsearFechaCsv(valor) {
 const txt = String(valor || "").trim();
 if (!txt) return NaN;

 if (/^\d{5}(\.\d+)?$/.test(txt)) {           // serial de Excel (dias desde 1899-12-30)
  return Date.UTC(1899, 11, 30) + parseFloat(txt) * 86400000;
 }

 const [fechaTxt, horaTxt] = txt.split(/[ T]/);
 const partes = fechaTxt.split(/[/-]/).map(p => p.trim());
 if (partes.length !== 3 || partes.some(p => !p || !/^\d+$/.test(p))) {
  const nativo = Date.parse(txt);
  return Number.isNaN(nativo) ? NaN : nativo;
 }

 let anio, mes, dia;
 if (partes[0].length === 4) {
  [anio, mes, dia] = partes.map(Number);       // AAAA-MM-DD
 } else {
  const [p0, p1] = partes.map(Number);
  if (p1 > 12 && p0 <= 12) { mes = p0; dia = p1; }  // MM/DD/AAAA inequivoco
  else { dia = p0; mes = p1; }                      // DD/MM/AAAA (por defecto)
  anio = Number(partes[2]);
 }
 if (!anio || !mes || !dia || mes > 12 || dia > 31) return NaN;
 if (anio < 100) anio += 2000;
 // 31/02/2026 no existe: antes Date.UTC lo pasaba a 3 de marzo sin avisar.
 if (!diaExiste(anio, mes, dia)) return NaN;

 let ts = Date.UTC(anio, mes - 1, dia);
 if (horaTxt) {
  const [hh, mm, ss] = horaTxt.split(":").map(n => parseInt(n, 10) || 0);
  ts += ((hh || 0) * 3600 + (mm || 0) * 60 + (ss || 0)) * 1000;
 }
 return ts;
}

function ModalCSVGuias({ onClose, pedidos, ciudades = [], showToast, recargar }) {
 const [archivo,  setArchivo]  = useState("");
 const [matches,  setMatches]  = useState([]);
 const [errores,  setErrores]  = useState([]); // duplicados sin fecha para resolver
 const [resueltos, setResueltos] = useState([]); // duplicados resueltos por fecha
 const [err,    setErr]    = useState("");
 const [cargando,  setCargando] = useState(false);
 const [aplicando, setAplicando] = useState(false);
 const [resultado, setResultado] = useState(null);
 const [sobrescribir, setSobrescribir] = useState(false);
 const fileRef = useRef(null);

 // Parsear CSV 
 const parsear = (texto) => {
  const filas = filasCsv(texto);
  if (filas.length < 2) throw new Error("El archivo esta vacio o solo tiene encabezado.");
  const hdrsRaw = filas[0];
  // Normaliza encabezados para que "Fecha Elaboracion", "Fecha_Elaboracion" y
  // "Fecha Elaboración" se detecten igual: minusculas, sin tildes y sin separadores.
  const norm = (s) => s.toLowerCase().replace(/\.\d+$/,"")
   .normalize("NFD").split("").filter(ch => ch.charCodeAt(0) < 768 || ch.charCodeAt(0) > 879).join("")
   .replace(/[^a-z0-9]/g,"");
  const hdrs = hdrsRaw.map(norm);

  const col = (...names) => {
   for (const n of names) {
    const objetivo = norm(n);
    const i = hdrs.findIndex(h => h.includes(objetivo));
    if (i !== -1) return i;
   }
   return -1;
  };

  const iGuia  = col("guia");
  const iEstado = col("estado_pro","estado");
  const iPedido = col("pedido_pro","pedido");
  const iFactura = col("factura_pro","factura");
  const iPaq   = col("paqueteria","paqueteria","carrier");
  const iDestino = col("dane_destino","destino");
  const iCajas  = col("total_cajas","cajas");
  const iDireccion = col("direccion_destino","direccion");
  const iFecha  = col("fecha_elaboracion","elaboracion","fecha_documento","fecha_doc","fecha");
  const iOrigen  = col("dane_origen");
  const iEntrega = col("fecha_entrega","fecha_real");
  const iObs   = col("observacion","link_soporte");
  // Sin Fecha Elaboracion, el respaldo "fecha" no debe tomar la columna de entrega.
  const iFechaElab = iFecha === iEntrega ? -1 : iFecha;

  if (iGuia === -1 || iEstado === -1 || iPedido === -1)
   throw new Error(`Columnas requeridias no encontradias. Necesitas: Guia, Estado_Pro, Pedido_Pro. Detectadias: ${hdrsRaw.join(", ")}`);

  return filas.slice(1).map(c => {
   const fechaRaw = iFechaElab !== -1 ? c[iFechaElab] || "" : "";
   return {
    guia:    c[iGuia]  || "",
    estadoRaw: c[iEstado] || "",
    pedidoId:  (c[iPedido] || "").trim(),
    factura:  iFactura !== -1 ? c[iFactura] || "" : "",
    paqueteria: iPaq   !== -1 ? c[iPaq]   || "" : "",
    destino:  iDestino !== -1 ? normalizarDane(c[iDestino]) : "",
    cajas:   iCajas  !== -1 ? parseInt(c[iCajas])||0 : 0,
    direccion: iDireccion !== -1 ? c[iDireccion] || "" : "",
    fechaRaw,
    fechaTs:  parsearFechaCsv(fechaRaw),
    origen:   iOrigen !== -1 ? normalizarDane(c[iOrigen]) : "",
    entregaRaw: iEntrega !== -1 ? String(c[iEntrega] || "").trim() : "",
    observaciones: iObs !== -1 ? String(c[iObs] || "").trim() : "",
   };
  }).filter(r => r.guia && r.pedidoId);
 };

 // Procesar filas
 const procesar = (rows, pedidosPorId) => {
  const hoy = hoyLocal();

  // Duplicados dentro del CSV (mismo Pedido_Pro en varias filas):
  // - Si las filas repiten la MISMA guia es un error del archivo: se bloquea.
  // - Si traen guias DIFERENTES (guia reexpedida) se toma la fila con la fecha de
  //   elaboracion mas reciente; se bloquea solo si no hay fecha para decidir o si
  //   dos guias distintas empatan en esa fecha.
  const grupos = new Map();
  for (const r of rows) {
   if (!grupos.has(r.pedidoId)) grupos.set(r.pedidoId, []);
   grupos.get(r.pedidoId).push(r);
  }

  const conflictos = [];
  const resueltos = [];
  const lista = [];

  for (const [pedidoId, filas] of grupos) {
   let r = filas[0];
   let resueltoPorFecha = null;

   if (filas.length > 1) {
    const guiasUnicas = [...new Set(filas.map(f => f.guia))];
    if (guiasUnicas.length === 1) {
     conflictos.push({ pedidoId, filas: filas.length,
      motivo: `repetido con la misma guia ${guiasUnicas[0]}` });
     continue;
    }
    const conFecha = filas.filter(f => !Number.isNaN(f.fechaTs));
    if (conFecha.length === 0) {
     conflictos.push({ pedidoId, filas: filas.length,
      motivo: `${guiasUnicas.length} guias distintas sin fecha de elaboracion para decidir` });
     continue;
    }
    const maxTs = Math.max(...conFecha.map(f => f.fechaTs));
    const masRecientes = conFecha.filter(f => f.fechaTs === maxTs);
    const guiasEmpatadas = [...new Set(masRecientes.map(f => f.guia))];
    if (guiasEmpatadas.length > 1) {
     conflictos.push({ pedidoId, filas: filas.length,
      motivo: `${guiasEmpatadas.length} guias distintas con la misma fecha (${masRecientes[0].fechaRaw})` });
     continue;
    }
    r = masRecientes[0];
    resueltoPorFecha = {
     pedidoId,
     filas: filas.length,
     fecha: r.fechaRaw,
     guia: r.guia,
     descartadas: [...new Set(filas.map(f => f.guia))].filter(g => g !== r.guia),
    };
    resueltos.push(resueltoPorFecha);
   }

   const pedido  = pedidosPorId.get(r.pedidoId);
   const estadoN  = r.estadoRaw.toLowerCase().includes("entregado") ? "entregado" : "en_transito";
   // Fecha Entrega del plano = fecha real de entrega. Solo cuenta si la guia viene
   // entregada; si viene vacia se usa hoy, como antes. Una fecha que no existe, fuera
   // de rango o futura no se adivina: esa fila no se carga.
   const fechaEntrega = r.entregaRaw ? fechaIsoCsv(r.entregaRaw) : null;
   if (estadoN === "entregado" && r.entregaRaw && (!fechaEntrega || fechaFueraDeRango(fechaEntrega) || fechaEntrega > hoy)) {
    conflictos.push({ pedidoId, filas: filas.length,
     motivo: `fecha de entrega "${r.entregaRaw}" no es valida${fechaEntrega && fechaEntrega > hoy ? " (es posterior a hoy)" : ""}` });
    continue;
   }
   // Se comparan como texto sin espacios: "205022008549" y "205022008549 " son la misma guia.
   const mismaGuia = !!pedido && String(pedido.guia_paqueteria ?? "").trim() === String(r.guia ?? "").trim();
   const estadoNuevo = estadoConPlano(pedido, estadoN);
   const estadoCambio = mismaGuia && pedido?.estado !== estadoNuevo;
   // El enlace al soporte es de la guia de esta fila: si el pedido tiene otra guia,
   // solo se escribe cuando esa guia se reemplaza (ver aplicar).
   const observaciones = observacionesConPlano(pedido, r.observaciones);
   // El plano completa datos solo si trae un valor para un campo que el pedido tiene vacio.
   const completaDatos = !!pedido && !!(
    (observaciones && mismaGuia) ||
    (r.destino && esVacio(pedido.ciudad_codigo)) ||
    (r.direccion && esVacio(pedido.direccion)) ||
    (r.cajas > 0 && !(Number(pedido.cajas) > 0)) ||
    (r.factura && esVacio(pedido.factura)) ||
    (r.origen && esVacio(pedido.ciudad_origen_codigo))
   );
   lista.push({
    pedidoId:   r.pedidoId,
    guia:     r.guia,
    pedido,
    encontrado:  !!pedido,
    estadoNuevo,
    sigueEntregado: estadoNuevo !== estadoN,
    estadoActual: pedido?.estado || "",
    paqueteria:  r.paqueteria || pedido?.paqueteria || "",
    destino:   r.destino,
    origen:   r.origen,
    direccion:  r.direccion,
    factura:   r.factura,
    cajasCsv:   r.cajas,
    yaConGuia:  !!(pedido?.guia_paqueteria),
    guiaActual:  pedido?.guia_paqueteria || "",
    mismaGuia,
    estadoCambio,
    fechaReal:  estadoN === "entregado" ? (fechaEntrega || hoy) : null,
    fechaRealDelPlano: estadoN === "entregado" && !!fechaEntrega,
    fechaCsv:   r.fechaRaw,
    observaciones,
    observacionesCsv: r.observaciones,
    completaDatos,
    resueltoPorFecha,
   });
  }

  return { lista, conflictos, resueltos };
 };

 // Leer archivo 
 const leerArchivo = async (file) => {
  if (!file) return;
  setArchivo(file.name); setErr(""); setMatches([]); setErrores([]); setResueltos([]); setResultado(null);
  setCargando(true);
  try {
   const rows = parsear(await leerTextoCsv(file));
   // Se consulta la base directamente: la lista en memoria puede no incluir los
   // pedidos antiguos y los reportaria como "No encontrados" sin serlo.
   const pedidosPorId = await buscarPedidosPorId(
    rows.map(r => r.pedidoId),
    "id,cliente,estado,tipo,paqueteria,guia_paqueteria,fecha_estimada,fecha_real,ciudad_codigo,ciudad_nombre,ciudad_origen_codigo,ciudad_origen_nombre,direccion,cajas,factura,observaciones"
   );
   const { lista, conflictos, resueltos: resueltosCsv } = procesar(rows, pedidosPorId);
   setMatches(lista);
   setErrores(conflictos);
   setResueltos(resueltosCsv);
  } catch(ex) { setErr(ex.message); }
  setCargando(false);
 };

 // Aplicar 
 const aplicar = async () => {
  const paraActualizar = matches.filter(seActualiza);
  if (!paraActualizar.length) { showToast("No hay pedidos para actualizar.","error"); return; }
  setAplicando(true);
  let ok = 0; const fallosDetalle = [];

  // Fecha estimada = hoy + 2 dias
  const fechaEstStr = hoyMas(2);

  for (const m of paraActualizar) {
   const actual = m.pedido || {};
   // Si no cambia la guia ni el estado, solo se completan los datos vacios del pedido.
   const soloDatos = m.yaConGuia && !m.estadoCambio && !(sobrescribir && !m.mismaGuia);
   const cambios = soloDatos ? {} : {
    guia_paqueteria: m.guia,
    estado:     m.estadoNuevo,
    tipo:      "paqueteria",
    paqueteria:   m.paqueteria || null,
    fecha_estimada: actual.fecha_estimada || fechaEstStr,
   };
   // Datos del pedido: el plano solo llena lo que esta vacio. Nunca reemplaza ciudad,
   // direccion, cajas, factura ni fecha de entrega ya registrados.
   if (m.cajasCsv > 0 && !(Number(actual.cajas) > 0)) cambios.cajas = m.cajasCsv;
   if (m.destino && esVacio(actual.ciudad_codigo)) {
    cambios.ciudad_codigo = m.destino;
    const ciudad = (ciudades||[]).find(c => c.code === m.destino);
    if (ciudad) cambios.ciudad_nombre = ciudad.name;
   }
   if (m.origen && esVacio(actual.ciudad_origen_codigo)) {
    cambios.ciudad_origen_codigo = m.origen;
    const origen = (ciudades||[]).find(c => c.code === m.origen);
    if (origen) cambios.ciudad_origen_nombre = origen.name;
   }
   if (m.direccion && esVacio(actual.direccion)) cambios.direccion = m.direccion;
   if (m.factura && esVacio(actual.factura)) cambios.factura = m.factura;
   if (!soloDatos && m.fechaReal && esVacio(actual.fecha_real)) cambios.fecha_real = m.fechaReal;
   if (m.observaciones && (!m.yaConGuia || m.mismaGuia || sobrescribir)) cambios.observaciones = m.observaciones;
   if (Object.keys(cambios).length === 0) continue;

   const { error } = await supabase.from("pedidos").update(cambios).eq("id", m.pedidoId);
   if (error) { fallosDetalle.push({ id: m.pedidoId, mensaje: error.message }); console.error(m.pedidoId, error.message); }
   else ok++;
  }

  setAplicando(false);
  setResultado({ ok, fallos: fallosDetalle.length, fallosDetalle,
   noMatch: matches.filter(m=>!m.encontrado).length,
   sinCambios: matches.filter(m=>m.encontrado&&m.yaConGuia&&m.mismaGuia&&!m.estadoCambio&&!m.completaDatos).length,
   omitidos: matches.filter(m=>m.encontrado&&m.yaConGuia&&!m.mismaGuia&&!sobrescribir).length });
  showToast(` ${ok} actualizado(s)${fallosDetalle.length?" "+fallosDetalle.length+" error(es)":""}`, ok>0?"success":"error");
  if (ok > 0 && recargar) await recargar();
 };

 // Contadores 
 const encontrados = matches.filter(m => m.encontrado);
 const noEncontrados= matches.filter(m => !m.encontrado);
 const conGuiaYa  = encontrados.filter(m => m.yaConGuia);
 const autoUpdate = encontrados.filter(m => m.estadoCambio); // misma guia, cambia el estado
 // Antes "guia diferente" era todo pedido con guia que no cambiaba de estado, aunque la
 // guia fuera identica: el recuadro de sobrescribir listaba cientos de pedidos ya correctos.
 const sinCambios = encontrados.filter(m => m.yaConGuia && m.mismaGuia && !m.estadoCambio && !m.completaDatos);
 const completanDatos = encontrados.filter(m => m.yaConGuia && !m.estadoCambio && m.completaDatos && !(sobrescribir && !m.mismaGuia));
 const guiaDiferente = encontrados.filter(m => m.yaConGuia && !m.mismaGuia);
 const sinGuia   = encontrados.filter(m => !m.yaConGuia);
 const siguenEntregados = encontrados.filter(m => m.sigueEntregado);
 // Unica regla de que se actualiza, compartida por la tabla, el boton y aplicar().
 function seActualiza(m) {
  return m.encontrado && (!m.yaConGuia || m.estadoCambio || m.completaDatos || (sobrescribir && !m.mismaGuia));
 }
 const totalAplicar = matches.filter(seActualiza).length;

 return (
  <ModalForm
   titulo="Cargar guias de paqueteria"
   descripcion={resultado ? "Resultado de la carga" : "Asocia una guia a cada pedido existente"}
   ancho="M"
   onClose={onClose}
   onPrimario={matches.length > 0 && !resultado ? aplicar : null}
   guardando={aplicando}
   primarioDeshabilitado={totalAplicar === 0}
   textoPrimario={`Cargar ${totalAplicar > 0 ? totalAplicar + " guias" : "guias"}`}
  >
   {!matches.length && !resultado && (
    <>
     <button onClick={()=>fileRef.current?.click()}
      onDragOver={e=>e.preventDefault()}
      onDrop={e=>{e.preventDefault();leerArchivo(e.dataTransfer.files[0]);}}
      style={{
       width:"100%", padding:"32px 20px", borderRadius:T.radio.tarjeta,
       border:`1px dashed ${T.color.borde2}`, background:T.color.superficie2,
       cursor:"pointer", fontFamily:"inherit", textAlign:"center",
      }}>
      <span style={{
       width:44, height:44, borderRadius:T.radio.control, margin:"0 auto 12px",
       background:T.color.marcaSuave, color:T.color.marca, display:"grid", placeItems:"center",
      }}><Upload size={20} /></span>
      <span style={{ display:"block", fontSize:14, fontWeight:700, color:T.color.tinta }}>
       {cargando ? "Procesando el archivo..." : "Arrastra el archivo CSV o haz clic para seleccionarlo"}
      </span>
      <span style={{ display:"block", fontSize:12.5, color:T.color.tinta3, marginTop:4 }}>
       Solo archivos .csv · separador coma o punto y coma
      </span>
     </button>

     <EnlacePie icono={<Download size={15} />}
      onClick={()=>descargarCSV("plantilla_guias.csv", "Guia,Dane_Origen,Fecha_Elaboracion,Direccion,Total_Cajas,Dane_Destino,Estado_Pro,Pedido_Pro,Factura_Pro,Fecha_Entrega,Observaciones",
       "205022008549,05001,15/07/2026,CRA 10 # 20-30,2,05088,ENTREGADO,PX000117858,PX12345,17/07/2026,https://ejemplo.com/soporte/205022008549")}>
      Descargar plantilla CSV
     </EnlacePie>

     <div style={{ ...tarjeta, padding:14, display:"flex", flexDirection:"column", gap:12 }}>
      <div style={{ display:"flex", alignItems:"center", gap:10 }}>
       <FileText size={15} style={{ color:T.color.tinta3 }} />
       <span style={{ fontSize:13.5, fontWeight:700, color:T.color.tinta }}>Formato del archivo</span>
       <span style={{ fontSize:12.5, color:T.color.tinta3 }}>· 1 pedido = 1 guia</span>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"90px 1fr", gap:10, alignItems:"start" }}>
       <span style={{ fontSize:12.5, color:T.color.tinta3, paddingTop:3 }}>Requeridas</span>
       <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
        {["Guia","Estado_Pro","Pedido_Pro"].map(x => (
         <span key={x} style={{
          fontFamily:T.fuente.mono, fontSize:11.5, padding:"3px 8px",
          borderRadius:T.radio.chico, background:T.color.superficie2,
          border:`1px solid ${T.color.borde}`, color:T.color.tinta2,
         }}>{x}</span>
        ))}
       </div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"90px 1fr", gap:10, alignItems:"start" }}>
       <span style={{ fontSize:12.5, color:T.color.tinta3 }}>Cruce</span>
       <span style={{ fontSize:12.5, color:T.color.tinta2 }}>
        Pedido_Pro = N de pedido en el sistema
       </span>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"90px 1fr", gap:10, alignItems:"start" }}>
       <span style={{ fontSize:12.5, color:T.color.tinta3, paddingTop:3 }}>Opcionales</span>
       <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
        {["Dane_Origen","Fecha_Elaboracion","Direccion","Total_Cajas","Dane_Destino","Factura_Pro","Fecha_Entrega","Observaciones"].map(x => (
         <span key={x} style={{
          fontFamily:T.fuente.mono, fontSize:11.5, padding:"3px 8px",
          borderRadius:T.radio.chico, background:T.color.superficie2,
          border:`1px solid ${T.color.borde}`, color:T.color.tinta3,
         }}>{x}</span>
        ))}
       </div>
      </div>
     </div>

     <FranjaInfo>
      Si un pedido se repite con <strong>guias diferentes</strong>, se toma la de fecha de elaboracion
      mas reciente (DD/MM/AAAA o AAAA-MM-DD).
     </FranjaInfo>
     <FranjaAviso>
      Si se repite con la <strong>misma guia</strong>, es error del archivo y esa fila no se carga.
     </FranjaAviso>
     <FranjaInfo>
      Si la guia viene entregada, <strong>Fecha_Entrega</strong> queda como fecha real de entrega
      (si viene vacia, se usa la fecha de hoy). Origen, destino, direccion, cajas y factura solo
      llenan los datos que el pedido tiene vacios. En <strong>Observaciones</strong> va el enlace al soporte;
      se guarda aunque el pedido ya este entregado.
     </FranjaInfo>
    </>
   )}
   <input ref={fileRef} type="file" accept=".csv" style={{display:"none"}}
    onChange={e=>leerArchivo(e.target.files[0])}/>

    {/* Error de parseo */}
    {err && <div style={{background:"#fef2f2",borderRadius:10,padding:"10px 14px",fontSize:13,color:"#dc2626",fontWeight:600}}> {err}</div>}

    {/* Duplicados resueltos con la fecha de elaboracion mas reciente */}
    {resueltos.length > 0 && (
     <div style={{background:"#ecfdf5",border:"1px solid #86efac",borderRadius:10,padding:"12px 16px"}}>
      <div style={{fontWeight:800,color:"#059669",marginBottom:6}}>
       {resueltos.length} pedido(s) duplicados resueltos con la fecha de elaboracion mas reciente
      </div>
      <div style={{maxHeight:120,overflowY:"auto",fontSize:11,color:"#065f46",fontFamily:"monospace",lineHeight:1.6}}>
       {resueltos.map(r => (
        <div key={r.pedidoId}>
         <strong>{r.pedidoId}</strong> ({r.filas} filas) usa guia {r.guia} del {r.fecha}
         {r.descartadas.length > 0 && <span style={{color:"#78716c"}}> · descarta {r.descartadas.join(", ")}</span>}
        </div>
       ))}
      </div>
     </div>
    )}

    {/* Duplicados que no se pueden decidir por fecha: se bloquean */}
    {errores.length > 0 && (
     <div style={{background:"#fef2f2",border:"2px solid #fca5a5",borderRadius:10,padding:"12px 16px"}}>
      <div style={{fontWeight:800,color:"#dc2626",marginBottom:6}}>
       {errores.length} pedido(s) del CSV no se cargaran
      </div>
      <div style={{maxHeight:120,overflowY:"auto",fontSize:11,color:"#991b1b",fontFamily:"monospace",lineHeight:1.6}}>
       {errores.map(c => (
        <div key={c.pedidoId}><strong>{c.pedidoId}</strong> ({c.filas} filas): {c.motivo}</div>
       ))}
      </div>
      <div style={{fontSize:12,color:"#64748b",marginTop:6}}>
       Corrige esas filas (una sola fila por Pedido_Pro, con fecha de elaboracion y fecha de entrega validas) y vuelve a cargar.
      </div>
     </div>
    )}

    {/* Resultado final */}
    {resultado && (
     <div style={{background:resultado.ok>0?"#ecfdf5":"#fef2f2",borderRadius:12,padding:16,
      border:`2px solid ${resultado.ok>0?"#86efac":"#fca5a5"}`}}>
      <div style={{fontWeight:800,fontSize:15,color:resultado.ok>0?"#059669":"#dc2626",marginBottom:10}}>
       {resultado.ok>0?" Actualizacin completada":" Sin actualizaciones"}
      </div>
      <div style={{fontSize:13,color:"#334155",display:"flex",flexDirection:"column",gap:4}}>
       <span> <strong>{resultado.ok}</strong> pedido(s) actualizados con guia y estado</span>
       {resultado.sinCambios>0&&<span> <strong>{resultado.sinCambios}</strong> sin cambios (ya tenian la misma guia y el mismo estado)</span>}
       {resultado.omitidos>0&&<span> <strong>{resultado.omitidos}</strong> con guia diferente no reemplazados (no se marco sobrescribir)</span>}
       {resultado.noMatch>0&&<span> <strong>{resultado.noMatch}</strong> no encontrados en el sistema</span>}
       {resultado.fallos>0&&<span> <strong>{resultado.fallos}</strong> error(es) en Supabase</span>}
      </div>
      {resultado.fallosDetalle?.length>0&&(
       <div style={{marginTop:10,maxHeight:160,overflowY:"auto",background:"#fff",border:"1px solid #fca5a5",
        borderRadius:8,padding:"8px 10px",fontSize:11,fontFamily:"monospace",color:"#991b1b"}}>
        {resultado.fallosDetalle.map(f=>(
         <div key={f.id}><strong>{f.id}</strong>: {f.mensaje}</div>
        ))}
       </div>
      )}
     </div>
    )}

    {/* Preview */}
    {matches.length>0 && !resultado && (
     <>
      {/* KPIs */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10}}>
       {[
        {l:"En CSV",     v:matches.length,    c:"#7c3aed",bg:"#f5f3ff"},
        {l:"Encontrados",  v:encontrados.length,  c:"#059669",bg:"#ecfdf5"},
        {l:"No encontrados", v:noEncontrados.length, c:"#dc2626",bg:"#fef2f2"},
        {l:"Ya con guia",  v:conGuiaYa.length,   c:"#d97706",bg:"#fffbeb"},
       ].map(s=>(
        <div key={s.l} style={{background:s.bg,borderRadius:10,padding:"10px 14px",textAlign:"center",border:`1px solid ${s.c}30`}}>
         <div style={{fontSize:22,fontWeight:900,color:s.c}}>{s.v}</div>
         <div style={{fontSize:11,color:"#64748b",fontWeight:700,marginTop:3}}>{s.l}</div>
        </div>
       ))}
      </div>

      {/* Opcin sobreescribir */}
      {autoUpdate.length>0&&(
       <div style={{background:"#ecfdf5",border:"1px solid #86efac",borderRadius:10,padding:"12px 16px"}}>
        <div style={{fontWeight:700,color:"#059669",fontSize:13}}>
          {autoUpdate.length} pedido(s) se actualizarn automaticamente
        </div>
        <div style={{fontSize:11,color:"#065f46",marginTop:3}}>
         Misma guia, estado cambia de {autoUpdate[0]?.estadoActual} {autoUpdate[0]?.estadoNuevo}. No requiere confirmacin.
        </div>
       </div>
      )}
      {completanDatos.length>0&&(
       <div style={{background:"#eff6ff",border:"1px solid #bfdbfe",borderRadius:10,padding:"12px 16px"}}>
        <div style={{fontWeight:700,color:"#1d4ed8",fontSize:13}}>
         {completanDatos.length} pedido(s) completan datos vacios
        </div>
        <div style={{fontSize:11,color:"#1e40af",marginTop:3}}>
         Se llenan solo ciudad, direccion, cajas o factura que esten vacios. No cambia la guia ni el estado.
        </div>
       </div>
      )}
      {sinCambios.length>0&&(
       <div style={{background:"#f8fafc",border:"1px solid #e2e8f0",borderRadius:10,padding:"12px 16px"}}>
        <div style={{fontWeight:700,color:"#475569",fontSize:13}}>
         {sinCambios.length} pedido(s) sin cambios
        </div>
        <div style={{fontSize:11,color:"#64748b",marginTop:3}}>
         Ya tienen la misma guia y el mismo estado. No se actualizan.
        </div>
       </div>
      )}
      {guiaDiferente.length>0&&(
       <div style={{display:"flex",alignItems:"center",gap:10,background:"#fffbeb",
        border:"1px solid #fcd34d",borderRadius:10,padding:"12px 16px",cursor:"pointer"}}
        onClick={()=>setSobrescribir(!sobrescribir)}>
        <div style={{width:20,height:20,borderRadius:5,border:`2px solid ${sobrescribir?"#d97706":"#94a3b8"}`,
         background:sobrescribir?"#d97706":"transparent",flexShrink:0,
         display:"flex",alignItems:"center",justifyContent:"center"}}>
         {sobrescribir&&<span style={{color:"#fff",fontSize:13,fontWeight:900}}></span>}
        </div>
        <div>
         <div style={{fontWeight:700,color:"#92400e",fontSize:13}}>Sobreescribir guias diferentes ({guiaDiferente.length} pedido(s))</div>
         <div style={{fontSize:11,color:"#78716c"}}>Estos pedidos ya tienen otra guia asignada. Marca para reemplazarla.</div>
        </div>
       </div>
      )}

      {/* Tabla preview */}
      <div style={{maxHeight:300,overflowY:"auto",border:"1px solid #e2e8f0",borderRadius:10,fontSize:12}}>
       <table style={{width:"100%",borderCollapse:"collapse"}}>
        <thead style={{position:"sticky",top:0,background:"#f8fafc",zIndex:1}}>
         <tr>
          {["","No. Pedido","Cliente","Guia nueva","Guia actual","Estado nuevo","Fecha entrega","Paqueteria","Observaciones"].map(h=>(
           <th key={h} style={{padding:"8px 12px",textAlign:"left",fontWeight:700,color:"#475569",fontSize:11,whiteSpace:"nowrap"}}>{h}</th>
          ))}
         </tr>
        </thead>
        <tbody>
         {matches.map((m,i)=>{
          const omitir = m.encontrado && !seActualiza(m);
          const igual = omitir && m.mismaGuia;
          const bg = !m.encontrado?"#fef2f2":igual?"#f8fafc":omitir?"#fffbeb":i%2?"#fafafa":"#fff";
          return (
           <tr key={m.pedidoId} style={{borderTop:"1px solid #f1f5f9",background:bg}}>
            <td style={{padding:"8px 12px",fontSize:15}}>
             {!m.encontrado?"":omitir?"":""}
            </td>
            <td style={{padding:"8px 12px",fontWeight:700,
             color:!m.encontrado?"#dc2626":igual?"#94a3b8":omitir?"#d97706":"#7c3aed",fontFamily:"monospace"}}>
             {m.pedidoId}
             {m.resueltoPorFecha&&(
              <div style={{fontSize:10,fontWeight:600,color:"#059669",fontFamily:"inherit",marginTop:2}}>
               mas reciente ({m.resueltoPorFecha.fecha})
              </div>
             )}
            </td>
            <td style={{padding:"8px 12px",color:"#334155",maxWidth:130,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
             {m.pedido?.cliente||<span style={{color:"#dc2626",fontSize:11}}>No encontrado</span>}
            </td>
            <td style={{padding:"8px 12px",fontFamily:"monospace",color:"#0891b2",fontSize:11}}>{m.guia}</td>
            <td style={{padding:"8px 12px",fontFamily:"monospace",color:"#94a3b8",fontSize:11}}>
             {m.guiaActual||<span style={{color:"#cbd5e1"}}></span>}
            </td>
            <td style={{padding:"8px 12px"}}>
             <span style={{background:m.estadoNuevo==="entregado"?"#ecfdf5":"#eff6ff",
              color:m.estadoNuevo==="entregado"?"#059669":"#2563eb",
              borderRadius:12,padding:"2px 8px",fontWeight:700,fontSize:11}}>
              {m.estadoNuevo==="entregado"?" Entregado":" En Transito"}
             </span>
            </td>
            <td style={{padding:"8px 12px",fontFamily:"monospace",fontSize:11,whiteSpace:"nowrap",color:m.fechaRealDelPlano?"#334155":"#94a3b8"}}>
             {m.fechaReal ? (m.fechaRealDelPlano ? m.fechaReal : `${m.fechaReal} (hoy)`) : ""}
            </td>
            <td style={{padding:"8px 12px",color:"#64748b"}}>{m.paqueteria||""}</td>
            <td title={m.observacionesCsv} style={{padding:"8px 12px",color:"#64748b",fontSize:11,maxWidth:180,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
             {m.observacionesCsv}
            </td>
           </tr>
          );
         })}
        </tbody>
       </table>
      </div>

      {siguenEntregados.length>0&&(
       <div style={{background:"#fffbeb",borderRadius:10,padding:"10px 14px",fontSize:12,color:"#92400e"}}>
        <strong>{siguenEntregados.length} pedido(s) ya estaban entregados</strong> y el plano los trae sin entregar: siguen como entregados.
       </div>
      )}

      {noEncontrados.length>0&&(
       <div style={{background:"#fffbeb",borderRadius:10,padding:"10px 14px",fontSize:12,color:"#92400e"}}>
        <strong> No encontrados en sistema:</strong> {noEncontrados.map(m=>m.pedidoId).join(", ")}
        <br/><span style={{color:"#78716c",fontSize:11}}>Verifica que el Pedido_Pro coincida exactamente con el N de pedido del sistema.</span>
       </div>
      )}

      <EnlacePie onClick={()=>{setMatches([]);setArchivo("");setErrores([]);setResueltos([]);setResultado(null);}}>Cambiar archivo</EnlacePie>
     </>
    )}
  </ModalForm>
 );
}


// Importador de pedidos: valida el archivo antes de escribir nada, para que los
// errores se vean y se corrijan sin dejar la base a medias. Lo que la base decide
// (RLS, triggers, choques) se sigue reportando durante la importacion.
const MODOS_IMPORTACION = [
 // Crear pedidos desde el plano se quito: los pedidos entran por el cargue de
 // cartera y nacen en produccion al aprobarse. Lo que queda son reparaciones
 // sobre pedidos que ya existen.
 { id: "completar", titulo: "Completar datos de pedidos existentes",
   detalle: "Llena solo ciudad, direccion, cajas, factura y fecha/hora que esten vacias. No cambia estado, conductor ni guia." },
 { id: "fechahora", titulo: "Cargar unicamente fecha y hora",
   detalle: "Escribe solo la fecha y hora vacias en pedidos existentes. No crea pedidos ni toca otras columnas." },
 { id: "notas", titulo: "Actualizar notas desde el plano",
   detalle: "Reemplaza el texto de las notas aunque ya tengan contenido. No escribe ninguna otra columna." },
];

const COLUMNAS_REQUERIDAS = ["id","cliente","ciudad_codigo","direccion","cajas","factura","fecha_estimada","tipo"];
const COLUMNAS_ALIAS = ["Pedido_Pro","DANE_Destino","Total_Cajas","Factura_Pro","Paqueteria","Guia"];
const COLUMNAS_OPCIONALES = ["empresa_transporte","paqueteria","guia_paqueteria","notas","ciudad_origen_codigo","ciudad_origen_nombre","direccion_origen","fecha","hora"];

function Chips({ items, color }) {
 return (
  <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
   {items.map(x => (
    <span key={x} style={{
     fontFamily:T.fuente.mono, fontSize:11.5, padding:"3px 8px",
     borderRadius:T.radio.chico, background:color || T.color.superficie2,
     border:`1px solid ${T.color.borde}`, color:T.color.tinta2,
    }}>{x}</span>
   ))}
  </div>
 );
}

function ModalCSVPedidos({ onClose, onImportar, ciudades }) {
 const [txt, setTxt] = useState("");
 const [prev, setPrev] = useState([]);
 const [err, setErr] = useState("");
 const [cargando, setCargando] = useState(false);
 const [validando, setValidando] = useState(false);
 const [archivo, setArchivo] = useState(null);   // { nombre, filas, tam, sep }
 const [validacion, setValidacion] = useState(null);
 const [modo, setModo] = useState("completar");
 const [verFormato, setVerFormato] = useState(true);
 const [verPegar, setVerPegar] = useState(false);
 const [aviso, setAviso] = useState("");
 const fileRef = useRef(null);

 const CABECERA = "id,cliente,ciudad_codigo,direccion,cajas,factura,fecha_estimada,tipo,empresa_transporte,paqueteria,guia_paqueteria,notas,ciudad_origen_codigo,ciudad_origen_nombre,direccion_origen,fecha_pedido,hora_pedido";
 const EJEMPLO = "PT000001,Empresa Ejemplo S.A.S,11001,Cra 10 #20-30 Of 201,5,FAC-3000,2026-05-10,propio,,,,Fragil,05001,Medellin,Bodega Principal,2026-05-08,08:30\nPT000002,Comercio del Norte,76001,Av 6N #23-10,12,FAC-3001,2026-05-12,paqueteria,,Servientrega,SRV-001,,,,,2026-05-11,14:05";

 const parsear = (texto) => {
  // Acepta coma, punto y coma o tabulador, y respeta los campos entre comillas.
  const filas = filasCsv(texto);
  if (filas.length < 2) throw new Error("Se necesita encabezado y al menos una fila de datos.");
  const hdrs = filas[0];
  setAviso("");
  // Acepta la plantilla (ciudad_codigo, cajas...) y tambien los nombres del plano
  // (Pedido_Pro, DANE_Destino, Total_Cajas, Factura_Pro...). Antes una columna con
  // otro nombre se ignoraba en silencio y el pedido se creaba sin ciudad ni cajas.
  const norm = (v) => String(v).toLowerCase()
   .normalize("NFD").split("").filter(ch => ch.charCodeAt(0) < 768 || ch.charCodeAt(0) > 879).join("")
   .replace(/[^a-z0-9]/g, "");
  const ALIAS = {
   id: ["id", "pedidopro", "pedido", "nopedido", "numeropedido"],
   cliente: ["cliente", "nombrecliente", "razonsocial"],
   ciudad_codigo: ["ciudadcodigo", "danedestino", "dane", "codigodane", "codigociudad"],
   ciudad_nombre: ["ciudadnombre", "ciudaddestino", "ciudad"],
   direccion: ["direccion", "direccionentrega", "direcciondestino"],
   cajas: ["cajas", "totalcajas", "cantidadcajas"],
   factura: ["factura", "facturapro", "nofactura", "numerofactura"],
   fecha_estimada: ["fechaestimada"],
   tipo: ["tipo", "tipotransporte"],
   empresa_transporte: ["empresatransporte"],
   paqueteria: ["paqueteria", "transportadora", "carrier"],
   guia_paqueteria: ["guiapaqueteria", "guia", "noguia"],
   notas: ["notas", "observaciones"],
   // Columnas opcionales del plano: cuando se genero el pedido en el ERP. No se
   // confunden con fecha_estimada porque el encabezado se compara completo.
   fecha_pedido: ["fecha", "fechapedido", "fechacreacion", "fechaelaboracion", "fechadocumento", "fechadoc"],
   hora_pedido: ["hora", "horapedido", "horacreacion"],
   ciudad_origen_codigo: ["ciudadorigencodigo", "daneorigen"],
   ciudad_origen_nombre: ["ciudadorigennombre", "ciudadorigen"],
   direccion_origen: ["direccionorigen"],
  };
  const indice = {};
  hdrs.forEach((h, i) => {
   const n = norm(h);
   const campo = Object.keys(ALIAS).find(k => ALIAS[k].includes(n));
   if (campo && indice[campo] === undefined) indice[campo] = i;
  });
  if (indice.id === undefined || indice.cliente === undefined) {
   throw new Error(`No se encontraron las columnas de numero de pedido y cliente. Columnas del archivo: ${hdrs.join(", ")}`);
  }
  const faltantes = ["ciudad_codigo", "direccion", "cajas", "factura"].filter(c => indice[c] === undefined);
  if (faltantes.length) {
   setAviso(`El archivo no trae estas columnas y los pedidos quedarian sin ese dato: ${faltantes.join(", ")}. Columnas detectadas: ${hdrs.join(", ")}`);
  }
  return filas.slice(1).map((cols, idx) => {
   const original = {};
   hdrs.forEach((h, i) => { original[h] = cols[i] || ""; });
   const obj = {};
   Object.entries(indice).forEach(([campo, i]) => { obj[campo] = cols[i] || ""; });
   const codigoCiudad = normalizarDane(obj.ciudad_codigo);
   const ciudad = codigoCiudad ? (ciudades||[]).find(c => c.code === codigoCiudad) : null;
   const ciudadOrigen = (ciudades||[]).find(c => c.code === normalizarDane(obj.ciudad_origen_codigo));
   const esPaq = obj.tipo === "paqueteria";
   return {
    id:      obj.id || `IMP-${Date.now()}-${idx}`,
    guia_interna: null,
    cliente:    obj.cliente || "Sin nombre",
    ciudad_codigo: ciudad?.code || codigoCiudad || "",
    ciudad_nombre: ciudad?.name || obj.ciudad_nombre || "",
    direccion:   obj.direccion || "",
    cajas:     parseInt((obj.cajas||'').trim()) || 0,
    factura:    obj.factura || "",
    fecha_estimada:obj.fecha_estimada || null,
    fecha_pedido:  fechaIsoCsv(obj.fecha_pedido),
    _fecha_pedido_texto: obj.fecha_pedido || "",
    // Si el plano trae la hora dentro de la columna Fecha ("12/05/2026 14:30") y no
    // hay columna Hora aparte, se aprovecha esa.
    hora_pedido:   horaCsv(obj.hora_pedido) || horaCsv(String(obj.fecha_pedido || "").split(/[ T]/)[1] || ""),
    notas:     obj.notas || "",
    tipo:     esPaq?"paqueteria":obj.tipo==="empresa_transporte"?"empresa_transporte":obj.tipo==="mensajeria"?"mensajeria":"propio",
    empresa_transporte: esTextoSoloFacturar(obj.empresa_transporte) ? null : (obj.empresa_transporte || null),
    paqueteria:  esPaq && !esTextoSoloFacturar(obj.paqueteria) ? obj.paqueteria : null,
    guia_paqueteria: esPaq && !esTextoSoloFacturar(obj.guia_paqueteria) ? obj.guia_paqueteria : null,
    ciudad_origen_codigo: normalizarDane(obj.ciudad_origen_codigo) || null,
    ciudad_origen_nombre: ciudadOrigen?.name || obj.ciudad_origen_nombre || null,
    direccion_origen: obj.direccion_origen || null,
    conductor_id: null, placa: null, nit_proveedor: null,
   estado:    esPaq ? "paqueteria" : "sin_asignar",
   estado_despacho: "despachado", novedad: false,
   fecha_creacion: hoyLocal(),
   fecha_real: null, soportes: [], soportes_data: [],
   _csvOriginal: original,
   _csvHeaders: hdrs,
   };
  });
 };

 // Valida sin escribir: formato, tipos, catalogo DANE, duplicados del archivo y
 // cuales ids existen. Lo que decide la base se comprueba despues, al importar.
 const validar = async (filas) => {
  setValidando(true);
  const errores = [];
  const vistos = new Set();
  const codigosValidos = new Set((ciudades || []).map(c => c.code));

  filas.forEach((r, i) => {
   const fila = i + 2; // +1 por el encabezado, +1 porque las filas se cuentan desde 1
   const id = String(r.id || "").trim();
   if (!id || id.startsWith("IMP-")) {
    errores.push({ fila, campo:"id", mensaje:"La fila no trae numero de pedido" });
    return;
   }
   if (vistos.has(id)) {
    errores.push({ fila, campo:"id", mensaje:`Pedido ${id} repetido dentro del archivo` });
    return;
   }
   vistos.add(id);
   const codigo = String(r.ciudad_codigo || "").trim();
   if (codigo && codigosValidos.size > 0 && !codigosValidos.has(codigo)) {
    errores.push({ fila, campo:"ciudad_codigo", mensaje:`Codigo DANE ${codigo} no existe en el catalogo` });
   }
   const cajasOriginal = r._csvOriginal ? Object.entries(r._csvOriginal).find(([k]) => /cajas/i.test(k))?.[1] : null;
   if (cajasOriginal && String(cajasOriginal).trim() && Number.isNaN(Number(String(cajasOriginal).replace(",", ".")))) {
    errores.push({ fila, campo:"cajas", mensaje:`Valor "${cajasOriginal}" no es numerico` });
   }
   // Fecha del pedido que parece fecha pero no existe (31/02/2026, mes 13): el
   // lector la deja vacia; se avisa en vez de subir la fila sin fecha.
   const textoFecha = String(r._fecha_pedido_texto || "").trim();
   if (textoFecha && !r.fecha_pedido && /^\d{1,4}[/-]\d{1,2}[/-]\d{1,4}/.test(textoFecha)) {
    errores.push({ fila, campo:"fecha_pedido", mensaje:`Fecha "${textoFecha}" no existe: revisa el dia y el mes` });
   }
   // Fechas imposibles (anio de 6 digitos, 1900, 30 de febrero...): no se suben.
   [["fecha_estimada", r.fecha_estimada], ["fecha_pedido", r.fecha_pedido]].forEach(([campo, v]) => {
    // Otros formatos (dd/mm/aaaa) los resuelve la importacion; aqui solo se
    // frenan las que vienen como aaaa-mm-dd con anio malo o con anios de 5+ digitos.
    const t = String(v || "").trim();
    if ((/^\d+-\d{1,2}-\d{1,2}/.test(t) || /\d{5,}/.test(t)) && fechaFueraDeRango(t)) errores.push({ fila, campo, mensaje:`Fecha "${v}" no valida: debe existir y tener anio de 4 digitos entre 2000 y 2999` });
   });
  });

  const ids = [...vistos];
  let existentes = new Set();
  try {
   const mapa = await buscarPedidosPorId(ids, "id");
   existentes = new Set([...mapa.keys()].map(String));
  } catch (e) {
   setErr("No se pudo comprobar cuales pedidos ya existen: " + e.message);
  }

  const nuevos = ids.filter(id => !existentes.has(id));
  setValidacion({
   total: filas.length,
   existentes: ids.length - nuevos.length,
   nuevos: nuevos.length,
   errores,
  });
  setValidando(false);
 };

 const leerArchivo = async (file) => {
  if (!file) return;
  if (!/\.(csv|txt)$/i.test(file.name)) {
   setErr("Solo se aceptan archivos .CSV. Si tienes un Excel, guardalo como CSV.");
   return;
  }
  setErr(""); setValidacion(null);
  try {
   const texto = await leerTextoCsv(file);
   const filas = parsear(texto);
   const primeraLinea = texto.split(/\r?\n/)[0] || "";
   setTxt(texto);
   setPrev(filas);
   setArchivo({
    nombre: file.name,
    filas: filas.length,
    tam: (file.size / 1024).toFixed(0) + " KB",
    sep: primeraLinea.includes(";") ? ";" : primeraLinea.includes("\t") ? "tabulador" : ",",
   });
   await validar(filas);
  } catch (ex) { setErr(ex.message); setPrev([]); setArchivo(null); }
 };

 const filasConError = new Set((validacion?.errores || []).map(e => e.fila));
 const filasValidas = prev.filter((_, i) => !filasConError.has(i + 2));
 const aImportar = validacion?.existentes || 0;

 const descargarErrores = () => {
  const filas = (validacion?.errores || []).map(e =>
   [e.fila, e.campo, `"${e.mensaje.replace(/"/g, '""')}"`].join(","));
  descargarCSV("errores_validacion.csv", "fila,columna,error", filas.join("\n"));
 };

 const importar = async () => {
  if (filasValidas.length === 0) { setErr("No hay filas validas para importar."); return; }
  setCargando(true);
  try {
   await onImportar(filasValidas, {
    completarExistentes: true,
    soloFechaHora: modo === "fechahora",
    actualizarNotas: modo === "notas",
   });
  } catch (e) { setErr("Error importando: " + e.message); }
  setCargando(false);
 };

 const modoActual = MODOS_IMPORTACION.find(m => m.id === modo);

 return (
  <ModalForm
   titulo="Importar pedidos desde CSV"
   descripcion={archivo ? "Revisa el resultado de la validacion antes de importar" : "Crea pedidos en lote o completa los existentes"}
   ancho="M"
   onClose={onClose}
   onPrimario={archivo && !validando ? importar : null}
   guardando={cargando}
   primarioDeshabilitado={!archivo || validando || filasValidas.length === 0}
   textoPrimario={archivo ? `Importar ${aImportar > 0 ? aImportar + " pedidos" : "pedidos"}` : "Importar"}
  >
   {!archivo ? (
    <>
     <button onClick={() => fileRef.current && fileRef.current.click()}
      onDragOver={e => e.preventDefault()}
      onDrop={e => { e.preventDefault(); leerArchivo(e.dataTransfer.files[0]); }}
      style={{
       width:"100%", padding:"32px 20px", borderRadius:T.radio.tarjeta,
       border:`1px dashed ${T.color.borde2}`, background:T.color.superficie2,
       cursor:"pointer", fontFamily:"inherit", textAlign:"center",
      }}>
      <span style={{
       width:44, height:44, borderRadius:T.radio.control, margin:"0 auto 12px",
       background:T.color.marcaSuave, color:T.color.marca, display:"grid", placeItems:"center",
      }}><FileText size={20} /></span>
      <span style={{ display:"block", fontSize:14, fontWeight:700, color:T.color.tinta }}>
       Arrastra el archivo CSV o haz clic para seleccionarlo
      </span>
      <span style={{ display:"block", fontSize:12.5, color:T.color.tinta3, marginTop:4 }}>
       Solo archivos .csv · separador coma o punto y coma
      </span>
     </button>
     <input ref={fileRef} type="file" accept=".csv" style={{ display:"none" }}
      onChange={e => leerArchivo(e.target.files[0])} />

     <div style={{ display:"flex", gap:18, flexWrap:"wrap" }}>
      <EnlacePie icono={<Download size={15} />}
       onClick={() => descargarCSV("plantilla_pedidos.csv", CABECERA, EJEMPLO)}>
       Descargar plantilla CSV
      </EnlacePie>
      <EnlacePie icono={<ClipboardList size={15} />} onClick={() => setVerPegar(!verPegar)}>
       Pegar texto directamente
      </EnlacePie>
     </div>

     {verPegar && (
      <>
       <AreaTexto label="Contenido del CSV" filas={5} valor={txt} onChange={setTxt}
        placeholder="Pega aqui el contenido del archivo..." />
       <button style={botonBarra} onClick={() => {
        try {
         const filas = parsear(txt);
         setPrev(filas);
         setArchivo({ nombre:"texto pegado", filas:filas.length, tam:"-", sep:txt.includes(";") ? ";" : "," });
         validar(filas);
        } catch (e) { setErr(e.message); }
       }}>Validar texto</button>
      </>
     )}

     <div style={{ ...tarjeta, overflow:"hidden" }}>
      <button onClick={() => setVerFormato(!verFormato)} style={{
       display:"flex", alignItems:"center", gap:10, width:"100%", padding:"12px 14px",
       border:"none", background:"transparent", cursor:"pointer", fontFamily:"inherit", textAlign:"left",
      }}>
       <FileText size={15} style={{ color:T.color.tinta3 }} />
       <span style={{ fontSize:13.5, fontWeight:700, color:T.color.tinta }}>Formato del archivo</span>
       <span style={{ fontSize:12.5, color:T.color.tinta3 }}>· {COLUMNAS_REQUERIDAS.length} columnas requeridas</span>
       <span style={{ marginLeft:"auto", color:T.color.tinta3, display:"grid", placeItems:"center" }}>
        {verFormato ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
       </span>
      </button>
      {verFormato && (
       <div style={{ padding:"0 14px 14px", display:"flex", flexDirection:"column", gap:12 }}>
        {[["Requeridas", COLUMNAS_REQUERIDAS], ["Alias del plano", COLUMNAS_ALIAS], ["Opcionales", COLUMNAS_OPCIONALES]].map(([titulo, items]) => (
         <div key={titulo} style={{ display:"grid", gridTemplateColumns:"120px 1fr", gap:10, alignItems:"start" }}>
          <span style={{ fontSize:12.5, color:T.color.tinta3, paddingTop:3 }}>{titulo}</span>
          <Chips items={items} />
         </div>
        ))}
        <FranjaInfo>
         <strong>Fecha y hora</strong> (cuando se genero el pedido) son opcionales: si el plano las trae se guardan;
         si no, el pedido se importa igual.
        </FranjaInfo>
       </div>
      )}
     </div>

     <Seccion titulo="Modo de importacion" />
     <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
      {MODOS_IMPORTACION.map(m => (
       <button key={m.id} onClick={() => setModo(m.id)} style={{
        display:"flex", gap:10, alignItems:"flex-start", textAlign:"left",
        padding:"12px 14px", borderRadius:T.radio.control, cursor:"pointer", fontFamily:"inherit",
        border:`1px solid ${modo === m.id ? T.color.marca : T.color.borde2}`,
        background: modo === m.id ? T.color.marcaSuave : T.color.superficie,
       }}>
        <span style={{
         width:16, height:16, borderRadius:8, marginTop:1, flexShrink:0,
         border:`2px solid ${modo === m.id ? T.color.marca : T.color.borde2}`,
         display:"grid", placeItems:"center",
        }}>
         {modo === m.id && <span style={{ width:7, height:7, borderRadius:4, background:T.color.marca }} />}
        </span>
        <span style={{ minWidth:0 }}>
         <span style={{ display:"block", fontSize:13, fontWeight:600, color:T.color.tinta }}>{m.titulo}</span>
         <span style={{ display:"block", fontSize:12, color:T.color.tinta3, marginTop:3, lineHeight:1.45 }}>{m.detalle}</span>
        </span>
       </button>
      ))}
     </div>
    </>
   ) : (
    <>
     <div style={{ ...tarjeta, padding:"12px 14px", display:"flex", alignItems:"center", gap:12 }}>
      <span style={{
       width:34, height:34, borderRadius:T.radio.chico, flexShrink:0,
       background:T.color.bienSuave, color:T.color.bien, display:"grid", placeItems:"center",
      }}><FileText size={16} /></span>
      <span style={{ flex:1, minWidth:0 }}>
       <span style={{ display:"block", fontSize:13.5, fontWeight:700, color:T.color.tinta }}>{archivo.nombre}</span>
       <span style={{ display:"block", fontSize:12, color:T.color.tinta3 }}>
        {archivo.filas} filas · {archivo.tam} · separador {archivo.sep}
       </span>
      </span>
      <EnlacePie onClick={() => { setArchivo(null); setValidacion(null); setPrev([]); setErr(""); }}>
       Cambiar archivo
      </EnlacePie>
     </div>

     {validando ? (
      <div style={{ padding:24, textAlign:"center", color:T.color.tinta3, fontSize:13.5 }}>
       Validando el archivo...
      </div>
     ) : validacion && (
      <>
       <div style={{ ...tarjeta, display:"grid", gridTemplateColumns:"repeat(4,1fr)" }}>
        {[
         { label:"Filas leidas", valor:validacion.total, color:T.color.neutroPunto },
         { label:"Pedidos existentes", valor:validacion.existentes, color:T.color.marca, destacado:true },
         { label:"Nuevos (se omiten)", valor:validacion.nuevos, color:T.color.tinta3 },
         { label:"Con errores", valor:validacion.errores.length, color:T.color.malPunto, malo:true },
        ].map((k, i) => (
         <div key={k.label} style={{ padding:"14px 16px", borderLeft: i === 0 ? "none" : `1px solid ${T.color.borde}` }}>
          <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:6 }}>
           <span style={{ width:6, height:6, borderRadius:3, background:k.color, flexShrink:0 }} />
           <span style={{ fontSize:12, color:T.color.tinta3, whiteSpace:"nowrap" }}>{k.label}</span>
          </div>
          <div style={{
           ...T.texto.cifra, fontSize:24,
           color: k.malo && k.valor > 0 ? T.color.mal : k.destacado ? T.color.marca : T.color.tinta,
          }}>{k.valor}</div>
         </div>
        ))}
       </div>

       {validacion.errores.length > 0 && (
        <div style={{ border:`1px solid ${T.color.malBorde}`, borderRadius:T.radio.tarjeta, overflow:"hidden" }}>
         <div style={{
          display:"flex", alignItems:"center", gap:10, padding:"11px 14px",
          background:T.color.malSuave, color:T.color.mal, fontSize:13, fontWeight:700,
         }}>
          <AlertTriangle size={15} />
          {validacion.errores.length} fila(s) con errores no se importaran
          <span style={{ marginLeft:"auto" }}>
           <EnlacePie onClick={descargarErrores}>Descargar detalle</EnlacePie>
          </span>
         </div>
         <div style={{ maxHeight:200, overflowY:"auto" }}>
          {validacion.errores.slice(0, 50).map((e, i) => (
           <div key={i} style={{
            display:"grid", gridTemplateColumns:"70px 130px 1fr", gap:10,
            padding:"9px 14px", borderTop:`1px solid ${T.color.divisor}`, fontSize:12.5,
           }}>
            <span style={{ color:T.color.tinta3 }}>Fila {e.fila}</span>
            <span style={{ fontFamily:T.fuente.mono, color:T.color.tinta2 }}>{e.campo}</span>
            <span style={{ color:T.color.mal }}>{e.mensaje}</span>
           </div>
          ))}
         </div>
        </div>
       )}

       <FranjaInfo>
        <strong>Modo:</strong> {modoActual.titulo}. {modoActual.detalle}
        <span style={{ marginLeft:8 }}>
         <EnlacePie onClick={() => setArchivo(null)}>Cambiar</EnlacePie>
        </span>
       </FranjaInfo>
      </>
     )}
    </>
   )}

   {err && (
    <div style={{
     background:T.color.malSuave, border:`1px solid ${T.color.malBorde}`,
     color:T.color.mal, borderRadius:T.radio.control, padding:"10px 12px", fontSize:13,
    }}>{err}</div>
   )}
   {aviso && <FranjaInfo>{aviso}</FranjaInfo>}
  </ModalForm>
 );
}


function Pedidos({ pedidos, setPedidos, conductores, ciudades, showToast, paqueterias, transportistas, promesas = [], busquedaInicial = "", estadoInicial = "", recargar, user }) {
 const [filtro, setFiltro] = useState(estadoInicial || "todos");
 // Al llegar desde la barra del dashboard, se filtra por el estado que se toco.
 useEffect(() => { if (estadoInicial) setFiltro(estadoInicial); }, [estadoInicial]);
 const [busq, setBusq] = useState(busquedaInicial || "");
 // Cuando el dashboard manda una consulta, se aplica aunque el modulo ya estuviera montado.
 useEffect(() => { if (busquedaInicial) setBusq(busquedaInicial); }, [busquedaInicial]);
 const [modNuevo, setModNuevo] = useState(false);
 const [modDet, setModDet] = useState(null);
 const [modGuia, setModGuia] = useState(null);
 const [modCSV, setModCSV] = useState(false);
 const [modGuias, setModGuias] = useState(false);
 const [reporteImportacion, setReporteImportacion] = useState(null);
 const [page, setPage] = useState(1);
 const [pageSize, setPageSize] = useState(100);
 // Fecha por la que se filtra (ingreso, pedido, despacho, entrega, estimada) y
 // su rango.
 const [campoFecha, setCampoFecha] = useState("ingreso");
 const [desdeF, setDesdeF] = useState("");
 const [hastaF, setHastaF] = useState("");
 const [ciudadF, setCiudadF] = useState("");
 const [conductorF, setConductorF] = useState("");
 // Transporte propio o paqueteria. Es filtro propio y no una pestana mas:
 // se cruza con el estado en vez de reemplazarlo.
 const [tipoF, setTipoF] = useState("");
 // Solo los pedidos por completar: les falta cajas, factura o tipo de envio.
 // Es para no olvidar los que entraron de cartera sin esos datos.
 const [completarF, setCompletarF] = useState(false);
 // En el celular el detalle es una pantalla completa, no el modal de escritorio.
 const [detMovil, setDetMovil] = useState(null);
 // La edicion en el celular es otra pantalla completa, no el modal de escritorio.
 const [editMovil, setEditMovil] = useState(null);
 // Registrar la entrega desde el listado de pedidos: es para los que nunca
 // salen con conductor (Solo facturar, Cliente recoge) y para los que aun no
 // se han despachado. Los que van en transito los cierra su conductor.
 const [entregaMovil, setEntregaMovil] = useState(null);
 // Pedido que logistica devuelve al asesor desde el celular.
 const [devolverMovil, setDevolverMovil] = useState(null);
 const esMovil = useEsMovil();
 // Pedidos marcados con la casilla. Sirven para imprimir una planilla parcial:
 // sin seleccion, la planilla sale con todo lo que este filtrado.
 const [seleccion, setSeleccion] = useState(() => new Set());

 const vacio = { id: "", cliente: "", ciudad_codigo: "", direccion: "", cajas: "", factura: "", fecha_estimada: "", notas: "", conductor_id: "", tipo: "propio", paqueteria: "", guia_paqueteria: "" };
 const [form, setForm] = useState(vacio);
 const f = k => v => setForm(p => ({ ...p, [k]: v }));
 const conductoresActivos = conductores.filter(c => c.activo !== false);

 const limites = { desde: desdeF || null, hasta: hastaF || null };

 // Filtros que llegan desde el Dashboard: la misma regla con que alli se cuentan.
 const promMap = useMemo(() => mapaPromesas(promesas), [promesas]);
 const hoyPromesa = hoyLocal(), mananaPromesa = hoyMas(1);
 const filtrados = pedidos.filter(p => {
  const okF = filtro === "todos" || estadoVisible(p) === filtro || (filtro === "paqueteria_tipo" && p.tipo === "paqueteria")
   || (filtro === "fuera_promesa" && fueraDePromesa(p, promMap, hoyPromesa))
   || (filtro === "en_riesgo" && enRiesgoDePromesa(p, promMap, hoyPromesa, mananaPromesa));
  const okFecha = diaEnLimites(diaDePedido(p, campoFecha), limites);
  const okCiudad = !ciudadF || p.ciudad_codigo === ciudadF;
  const okCond = !conductorF
   || (conductorF === "sin" ? !p.conductor_id : String(p.conductor_id) === conductorF);
  const okTipo = !tipoF
   || (tipoF === "paqueteria" ? p.tipo === "paqueteria" : p.tipo !== "paqueteria");
  const okCompletar = !completarF || faltantesPedido(p).length > 0;
  if (!okFecha || !okCiudad || !okCond || !okTipo || !okCompletar) return false;
  const q = busq.toLowerCase();
  const okB = !busq ||
   (p.id || "").toLowerCase().includes(q) ||
   (p.guia_interna || "").toLowerCase().includes(q) ||
   (p.cliente || "").toLowerCase().includes(q) ||
   (p.factura || "").toLowerCase().includes(q) ||
   (p.ciudad_nombre || "").toLowerCase().includes(q) ||
   (p.guia_paqueteria || "").toLowerCase().includes(q) ||
   (p.placa || "").toLowerCase().includes(q);
  return okF && okB;
 });
 const totalCajas = filtrados.reduce((a, p) => a + (parseInt(p.cajas) || 0), 0);
 const pageItems = filtrados.slice((page - 1) * pageSize, page * pageSize);
 const pageStart = filtrados.length === 0 ? 0 : (page - 1) * pageSize + 1;
 const pageEnd = Math.min(filtrados.length, page * pageSize);
 useEffect(() => { setPage(1); }, [busq, filtro, pageSize, completarF, campoFecha, desdeF, hastaF]);
 const porCompletar = pedidos.filter(p => faltantesPedido(p).length > 0).length;

 const guardar = async () => {
  if (!form.id.trim() || !form.cliente.trim() || !form.ciudad_codigo || !form.factura.trim()) {
   showToast("No. Pedido, Factura, Cliente y Ciudad son obligatorios", "error"); return;
  }
  if (pedidos.find(p => p.id === form.id.trim())) {
   showToast("Ya existe un pedido con ese numero", "error"); return;
  }
  const malaNuevo = primeraFechaInvalida([["fecha estimada", form.fecha_estimada]]);
  if (malaNuevo) { showToast(`La ${malaNuevo[0]} no es valida (${malaNuevo[1]}). Debe ser una fecha que exista, con año de 4 dígitos entre 2000 y 2999.`, "error"); return; }
  const ciudad = (ciudades || []).find(c => c.code === form.ciudad_codigo);
  const ciudadOrigen = (ciudades || []).find(c => c.code === form.ciudad_origen_codigo);
  const cond = conductoresActivos.find(c => String(c.id) === String(form.conductor_id));
  const esPaq = form.tipo === "paqueteria";
  // La guia la pone la base (trg_asignar_guia_interna). Calcularla aqui leia
  // una lista en memoria que podia estar vieja, y dos pedidos creados al tiempo
  // —o uno a mano mientras cartera aprobaba— salian con la misma guia.
  const nuevo = {
   id: form.id.trim(),
   cliente: form.cliente.trim(),
   ciudad_codigo: form.ciudad_codigo, ciudad_nombre: ciudad?.name || "",
   direccion: form.direccion.trim(), cajas: parseInt(form.cajas) || 0,
   factura: form.factura.trim(), fecha_estimada: form.fecha_estimada || null,
   notas: form.notas.trim(), tipo: form.tipo,
   empresa_transporte: form.tipo === "empresa_transporte" ? form.empresa_transporte : null,
   paqueteria: esPaq ? form.paqueteria : null,
   guia_paqueteria: esPaq ? form.guia_paqueteria.trim() : null,
   conductor_id: cond ? cond.id : null,
   placa: cond ? cond.placa : null,
   nit_proveedor: cond ? cond.nit_proveedor : null,
   estado: esPaq ? "paqueteria" : (cond ? "en_transito" : "sin_asignar"),
   fecha_despacho: cond ? hoyLocal() : null,
   estado_despacho: form.estado_despacho || "despachado",
   ciudad_origen_codigo: form.ciudad_origen_codigo || null,
   ciudad_origen_nombre: ciudadOrigen?.name || null,
   direccion_origen: form.direccion_origen || null,
   novedad: false,
   fecha_creacion: hoyLocal(),
   fecha_real: null, soportes: [], soportes_data: [],
  };
  let guiaAsignada = null;
  if (supabase) {
   const { data, error } = await supabase.from("pedidos").insert(nuevo)
    .select("guia_interna").single();
   if (error) { showToast(mensajeError(error, "el pedido"), "error"); return; }
   guiaAsignada = data?.guia_interna || null;
   if (recargar) await recargar(); else if (window._recargar) await window._recargar();
  } else {
   setPedidos(prev => [nuevo, ...prev]);
  }
  setModNuevo(false);
  setForm(vacio);
  showToast(`Pedido ${form.id} creado. Guia: ${guiaAsignada || "N/A"}`, "success");
 };

 const imprimirPlanilla = () => {
  // Con casillas marcadas se imprime solo eso; sin ellas, todo lo filtrado.
  const paraPlanilla = seleccion.size > 0 ? filtrados.filter(x => seleccion.has(x.id)) : filtrados;
  imprimirHTML(`<!DOCTYPE html><html><head><meta charset="UTF-8"/><title>Planilla Somos PRO Tracking</title>
  <style>body{font-family:Arial,sans-serif;padding:32px;color:#1e293b}h1{color:#111827;margin-bottom:4px}p{color:#64748b;margin:0 0 20px}
  table{width:100%;border-collapse:collapse}th{background:#f8fafc;color:#374151;padding:10px 12px;text-align:left;font-size:12px;border-bottom:1px solid #e5e7eb}
  td{padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:13px}.footer{margin-top:30px;font-size:10px;color:#94a3b8;text-align:center}</style></head>
  <body><h1>Planilla de Despachos Somos PRO Tracking</h1>
  <p>Fecha de impresion: ${new Date().toLocaleDateString("es-CO", { day:"2-digit", month:"long", year:"numeric" })} Total pedidos: ${paraPlanilla.length}</p>
  <table><thead><tr><th>#</th><th>No. Pedido</th><th>Factura</th><th>Cliente</th><th>Ciudad / DANE</th><th>Direccion</th><th>Cajas</th><th>Estado</th><th>Conductor / Paqueteria</th><th>Firma Recibido</th></tr></thead>
  <tbody>${paraPlanilla.map((p, i) => {
   const cond = conductores.find(c => c.id === p.conductor_id);
   const tr = transportePedido(p, cond);
   const trans = tr.principal ? `${tr.principal} ${tr.detalle || ""}`.trim() : "Sin asignar";
   return `<tr><td>${i+1}</td><td><strong>${p.guia_interna || p.id}</strong></td><td>${p.factura || ""}</td><td>${p.cliente}</td><td>${p.ciudad_nombre}<br/><small>${p.ciudad_codigo}</small></td><td>${p.direccion}</td><td style="text-align:center"><strong>${p.cajas}</strong></td><td>${p.estado}</td><td>${trans}</td><td></td></tr>`;
  }).join("")}</tbody></table>
  <div class="footer">Somos PRO Tracking Documento generado automaticamente</div></body></html>`);
};

 const limpiarFilaPedidoCSV = (row) => {
  const { _csvOriginal, _csvHeaders, _fecha_pedido_texto, ...pedido } = row;
  return pedido;
 };

 const descargarErroresImportacion = () => {
  if (!reporteImportacion?.errores?.length) return;
  const headersBase = reporteImportacion.headers || [];
  const headersExtra = reporteImportacion.errores.flatMap(e => Object.keys(e.original || {}));
  const headers = [...new Set([...headersBase, ...headersExtra])].filter(h => h && h !== "error");
  const escapeCsv = (value) => {
   const text = String(value ?? "");
   return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lineas = [
   [...headers, "error"].map(escapeCsv).join(","),
   ...reporteImportacion.errores.map(e => [
    ...headers.map(h => escapeCsv(e.original?.[h] ?? "")),
    escapeCsv(e.error),
   ].join(",")),
  ];
  const blob = new Blob([lineas.join("\n")], { type:"text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `errores_importacion_pedidos_${hoyLocal()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
 };

 const handleImportarCSV = async (rows, { completarExistentes = false, soloFechaHora = false, actualizarNotas = false } = {}) => {
  const csvHeaders = rows[0]?._csvHeaders || [];
  const erroresImportacion = [];
  const registrarError = (row, id, error) => {
   erroresImportacion.push({
    id,
    error,
    original: row?._csvOriginal || limpiarFilaPedidoCSV(row || {}),
   });
  };
  const ids = rows.map(r => String(r.id || "").trim()).filter(Boolean);
  const duplicadosCsv = ids.filter((id, index) => ids.indexOf(id) !== index);
  const duplicadosUnicos = [...new Set(duplicadosCsv)];

  const existentes = [];
  const existentesPorId = new Map();
  for (let i = 0; i < ids.length; i += 100) {
   const chunk = ids.slice(i, i + 100);
   const { data, error } = await supabase
    .from("pedidos")
    .select(completarExistentes ? "id,estado,tipo,ciudad_codigo,ciudad_nombre,direccion,cajas,factura,fecha_pedido,hora_pedido,notas" : "id")
    .in("id", chunk);
   if (error) {
    const msg = `No se pudo validar si los pedidos ya existen: ${error.message}`;
    showToast(msg, "error");
    throw new Error(msg);
   }
   (data || []).forEach(p => { existentes.push(p.id); existentesPorId.set(String(p.id), p); });
  }

  const idsProcesadosCsv = new Set();
  const existentesSet = new Set(existentes.map(String));
  const duplicadosSet = new Set(duplicadosUnicos.map(String));
  const paraCompletar = [];

  // El plano ya no crea pedidos: los pedidos nacen en produccion cuando cartera
  // los aprueba. Aqui solo se reparan los que ya existen, asi que una fila sin
  // pedido en la base es un error que se reporta, no un pedido nuevo.
  rows.forEach((r) => {
   const pedidoId = String(r.id || "").trim();
   if (!pedidoId) {
    registrarError(r, "Sin ID", "El pedido no tiene numero de pedido.");
    return;
   }
   if (idsProcesadosCsv.has(pedidoId)) {
    registrarError(r, pedidoId, "Esta repetido dentro del CSV.");
    return;
   }
   idsProcesadosCsv.add(pedidoId);
   if (duplicadosSet.has(pedidoId)) {
    registrarError(r, pedidoId, "Tiene mas de una fila en el CSV; se omitio para evitar inconsistencias.");
    return;
   }
   if (existentesSet.has(pedidoId)) {
    paraCompletar.push({ r, actual: existentesPorId.get(pedidoId) });
    return;
   }
   registrarError(r, pedidoId, actualizarNotas
    ? "No existe en la base de datos y la carga es solo de notas: no se creo nada."
    : soloFechaHora
    ? "No existe en la base de datos y la carga es solo de fecha y hora: no se creo nada."
    : "No existe en la base de datos. Los pedidos entran por el cargue de cartera, no por el plano.");
  });

  // Completar pedidos existentes: solo llena campos vacios. Nunca sobrescribe un
  // dato ya cargado ni toca estado, conductor, guia o soportes.
  let completados = 0;
  let sinCambios = 0;
  const vacio = (v) => v === null || v === undefined || String(v).trim() === "";
  for (const { r, actual } of paraCompletar) {
   const cambios = {};
   if (actualizarNotas) {
    // Reparacion: aqui SI se reemplaza el texto existente, porque lo que hay quedo
    // cortado por el parser viejo. Es el unico campo que se toca.
    if (!vacio(r.notas) && String(r.notas) !== String(actual.notas ?? "")) cambios.notas = r.notas;
   } else {
    // En modo estricto se escriben unicamente las dos columnas del plano.
    if (!soloFechaHora) {
     if (vacio(actual.ciudad_codigo) && !vacio(r.ciudad_codigo)) cambios.ciudad_codigo = r.ciudad_codigo;
     if (vacio(actual.ciudad_nombre) && !vacio(r.ciudad_nombre)) cambios.ciudad_nombre = r.ciudad_nombre;
     if (vacio(actual.direccion) && !vacio(r.direccion)) cambios.direccion = r.direccion;
     if (!(Number(actual.cajas) > 0) && Number(r.cajas) > 0) cambios.cajas = Number(r.cajas);
     if (vacio(actual.factura) && !vacio(r.factura)) cambios.factura = r.factura;
    }
    if (vacio(actual.fecha_pedido) && !vacio(r.fecha_pedido)) cambios.fecha_pedido = r.fecha_pedido;
    if (vacio(actual.hora_pedido) && !vacio(r.hora_pedido)) cambios.hora_pedido = r.hora_pedido;
   }
   if (Object.keys(cambios).length === 0) { sinCambios += 1; continue; }
   const { error } = await supabase.from("pedidos").update(cambios).eq("id", actual.id).select("id").single();
   if (error) registrarError(r, actual.id, mensajeError(error, "la actualizacion del pedido"));
   else completados += 1;
  }

  setModCSV(false);
  const resumen = actualizarNotas
   ? `${completados} nota(s) actualizadas, ${sinCambios} sin cambios`
   : soloFechaHora
   ? `${completados} pedido(s) con fecha y hora, ${sinCambios} sin cambios`
   : `${completados} pedido(s) completados, ${sinCambios} sin cambios`;
  if (erroresImportacion.length > 0) {
   setReporteImportacion({ completados, sinCambios, errores: erroresImportacion, headers: csvHeaders });
   showToast(`${resumen}. ${erroresImportacion.length} con error.`, completados > 0 ? "info" : "error");
  } else {
   setReporteImportacion(null);
   showToast(resumen, "success");
  }
  if (completados > 0 && recargar) await recargar();
 };

 const pageBg = "#fafafa";
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };
 const buttonBase = { border:`1px solid ${border}`, background:"#fff", color:"#111827", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" };
 const primaryButton = { ...buttonBase, background:"#6d42d8", borderColor:"#6d42d8", color:"#fff" };

 const conteoPorEstado = (clave) => clave === "todos"
  ? pedidos.length
  : clave === "fuera_promesa" ? pedidos.filter(x => fueraDePromesa(x, promMap, hoyPromesa)).length
  : clave === "en_riesgo" ? pedidos.filter(x => enRiesgoDePromesa(x, promMap, hoyPromesa, mananaPromesa)).length
  : pedidos.filter(x => estadoVisible(x) === clave).length;

 const alternarSeleccion = (id) => setSeleccion(prev => {
  const s = new Set(prev);
  if (s.has(id)) s.delete(id); else s.add(id);
  return s;
 });
 const todosVisiblesMarcados = pageItems.length > 0 && pageItems.every(x => seleccion.has(x.id));
 const alternarPagina = () => setSeleccion(prev => {
  const s = new Set(prev);
  if (todosVisiblesMarcados) pageItems.forEach(x => s.delete(x.id));
  else pageItems.forEach(x => s.add(x.id));
  return s;
 });

 const th2 = { ...T.texto.seccion, color: T.color.tinta3, textAlign: "left", padding: "10px 12px", whiteSpace: "nowrap", fontSize: 10.5 };
 const td2 = { padding: "7px 12px", fontSize: 13, color: T.color.tinta2, verticalAlign: "middle", lineHeight: 1.35 };
 const botonBarra = {
  display: "inline-flex", alignItems: "center", gap: 7, padding: "10px 14px",
  border: `1px solid ${T.color.borde2}`, borderRadius: T.radio.control,
  background: T.color.superficie, cursor: "pointer", fontFamily: "inherit",
  fontSize: 13.5, fontWeight: 600, color: T.color.tinta, whiteSpace: "nowrap",
 };

 return (
  <div style={esMovil
   ? { color:T.color.tinta }
   : { minHeight:"100%", background:T.color.fondo, margin:"-28px -24px", padding:"24px 28px 40px", color:T.color.tinta }}>

   {esMovil ? (
    <PedidosMovil
     pedidos={pedidos}
     filtrados={filtrados}
     conductores={conductores}
     ciudades={ciudades}
     conductoresActivos={conductoresActivos}
     busq={busq} setBusq={setBusq}
     filtro={filtro} setFiltro={setFiltro}
     conteoPorEstado={conteoPorEstado}
     estadosOrden={[...ORDEN_ESTADOS_PEDIDO, ...Object.keys(FILTROS_PROMESA)]}
     campoFecha={campoFecha} setCampoFecha={setCampoFecha}
     desde={desdeF} setDesde={setDesdeF} hasta={hastaF} setHasta={setHastaF}
     ciudadF={ciudadF} setCiudadF={setCiudadF}
     conductorF={conductorF} setConductorF={setConductorF}
     tipoF={tipoF} setTipoF={setTipoF}
     completarF={completarF} setCompletarF={setCompletarF} porCompletar={porCompletar}
     onAbrir={setDetMovil}
     onNuevo={() => setModNuevo(true)}
     onPlanilla={imprimirPlanilla}
     onCSV={() => setModCSV(true)}
     onCargarGuias={() => setModGuias(true)}
     avisos={pedidos.filter(x => x.novedad).length}
    />
   ) : (
   <div style={{ maxWidth:1320, margin:"0 auto", display:"flex", flexDirection:"column", gap:16 }}>

    <header style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:20, flexWrap:"wrap" }}>
     <div>
      <h1 style={{ margin:0, ...T.texto.titulo }}>Pedidos</h1>
      <p style={{ margin:"4px 0 0", color:T.color.tinta3, fontSize:13.5 }}>Gestion y seguimiento de todos los pedidos</p>
     </div>
     <div style={{ display:"flex", gap:12, flexWrap:"wrap", alignItems:"center" }}>
      {/* Las tres acciones secundarias van unidas en un solo grupo. */}
      <div style={{ display:"inline-flex", border:`1px solid ${T.color.borde2}`, borderRadius:T.radio.control, background:T.color.superficie, overflow:"hidden" }}>
       {[
        [<ClipboardList size={15}/>, `Planilla${seleccion.size > 0 ? ` (${seleccion.size})` : ""}`, imprimirPlanilla],
        [<Download size={15}/>, "CSV pedidos", () => setModCSV(true)],
        [<Upload size={15}/>, "Cargar guías paquetería", () => setModGuias(true)],
       ].map(([icono, texto, accion], i) => (
        <button key={i} onClick={accion} style={{
         display:"inline-flex", alignItems:"center", gap:8, height:38, padding:"0 16px",
         border:"none", borderLeft: i ? `1px solid ${T.color.borde2}` : "none", background:"transparent",
         cursor:"pointer", fontFamily:"inherit", fontSize:13, fontWeight:600, color:T.color.tinta, whiteSpace:"nowrap",
        }}><span style={{ color:T.color.tinta3, display:"inline-flex" }}>{icono}</span>{texto}</button>
       ))}
      </div>
      <button onClick={() => setModNuevo(true)} style={{
       display:"inline-flex", alignItems:"center", gap:8, height:40, padding:"0 18px",
       borderRadius:T.radio.control, border:"none", background:T.color.marca, color:"#fff",
       cursor:"pointer", fontFamily:"inherit", fontSize:13.5, fontWeight:700, whiteSpace:"nowrap",
      }}><Plus size={16} /> Nuevo pedido</button>
     </div>
    </header>

    {/* Indicadores por estado: el conteo es sobre todos los pedidos, no sobre lo
        filtrado. Cada uno es tambien el filtro (IndicadoresPedidos). */}
    <IndicadoresPedidos filtro={filtro} onElegir={(clave) => { setFiltro(clave); setPage(1); }} conteo={conteoPorEstado}/>

    <section style={{ ...tarjeta, overflow:"hidden" }}>
     <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", padding:14, borderBottom:`1px solid ${T.color.borde}` }}>
      <div style={{ position:"relative", flex:"1 1 260px", minWidth:220 }}>
       <Search size={15} style={{ position:"absolute", left:12, top:11, color:T.color.tinta3 }} />
       <input value={busq} onChange={e => { setBusq(e.target.value); setPage(1); }}
        placeholder="Buscar por N pedido, factura, cliente o ciudad"
        style={{
         width:"100%", boxSizing:"border-box", padding:"9px 12px 9px 34px",
         border:`1px solid ${T.color.borde2}`, borderRadius:T.radio.control,
         fontSize:13, fontFamily:"inherit", color:T.color.tinta, outline:"none",
        }}/>
      </div>

      <FiltroPorFecha campo={campoFecha} setCampo={setCampoFecha} campos={CAMPOS_FECHA_PEDIDO} desde={desdeF} setDesde={setDesdeF} hasta={hastaF} setHasta={setHastaF}/>

      <select value={ciudadF} onChange={e => { setCiudadF(e.target.value); setPage(1); }} style={selectFiltro}>
       <option value="">Todas las ciudades</option>
       {opcionesCiudades(pedidos, ciudades)
        .map(([code,nombre]) => <option key={code} value={code}>{nombre}</option>)}
      </select>

      <select value={conductorF} onChange={e => { setConductorF(e.target.value); setPage(1); }} style={selectFiltro}>
       <option value="">Todos los conductores</option>
       <option value="sin">Sin asignar</option>
       {conductoresActivos.slice().sort((a,b) => (a.nombre||"").localeCompare(b.nombre||"", "es"))
        .map(c => <option key={c.id} value={String(c.id)}>{c.nombre}</option>)}
      </select>

      <span style={{ width:1, height:24, background:T.color.borde2, flexShrink:0 }}/>

      {/* Encendido deja solo los pedidos a los que les falta cajas, factura o
          tipo de envio; el numero es el total, con o sin los demas filtros. */}
      <button onClick={() => setCompletarF(v => !v)} title="Pedidos sin cajas, factura o tipo de envio" style={{
       display:"inline-flex", alignItems:"center", gap:7, height:36, padding:"0 12px",
       borderRadius:T.radio.control, cursor:"pointer", fontFamily:"inherit", fontSize:13, fontWeight:600,
       background: completarF ? T.color.ojoSuave : T.color.superficie,
       border:`1px solid ${completarF ? T.color.ojoPunto : T.color.borde2}`,
       color: completarF ? T.color.ojo : T.color.tinta2, whiteSpace:"nowrap",
      }}>
       <AlertTriangle size={14}/> Por completar
       <span style={{
        fontSize:11.5, fontWeight:700, padding:"1px 7px", borderRadius:T.radio.pastilla,
        background: completarF ? "rgba(255,255,255,.6)" : T.color.superficie2,
        color: porCompletar ? T.color.ojo : T.color.tinta3,
       }}>{porCompletar}</span>
      </button>

      {seleccion.size > 0 && (
       <div style={{ marginLeft:"auto", fontSize:12.5, color:T.color.tinta3, whiteSpace:"nowrap" }}>{seleccion.size} seleccionados</div>
      )}
     </div>

     <TablaDesplazable>
      <table style={{ width:"100%", borderCollapse:"collapse", minWidth:1280 }}>
       <thead>
        <tr style={{ borderBottom:`1px solid ${T.color.borde}` }}>
         <th style={{ ...th2, width:42 }}>
          <input type="checkbox" checked={todosVisiblesMarcados} onChange={alternarPagina}
           title="Seleccionar los de esta pagina" style={{ cursor:"pointer" }}/>
         </th>
         <th style={th2}>N pedido</th>
         <th style={th2}>Factura</th>
         <th style={th2}>Cliente</th>
         <th style={th2}>Ciudad / DANE</th>
         <th style={th2}>Fecha pedido</th>
         <th style={th2}>Hora pedido</th>
         <th style={th2}>Fecha ingreso</th>
         <th style={th2}>Fecha despacho</th>
         <th style={{ ...th2, textAlign:"right" }}>Cajas</th>
         <th style={th2}>Estado</th>
         <th style={th2}>Conductor</th>
         <th style={{ ...th2, textAlign:"right" }}>Acciones</th>
        </tr>
       </thead>
       <tbody>
        {filtrados.length === 0 && (
         <tr><td colSpan={13} style={{ ...td2, padding:42, textAlign:"center", color:T.color.tinta3 }}>
          Ningun pedido coincide con los filtros.
         </td></tr>
        )}
        {pageItems.map(p => {
         const cond = conductores.find(c => String(c.id) === String(p.conductor_id));
         const tr = transportePedido(p, cond);
         const marcado = seleccion.has(p.id);
         return (
          <tr key={p.id} style={{ borderBottom:`1px solid ${T.color.borde}`, background: marcado ? T.color.marcaSuave : "transparent" }}>
           <td style={td2}>
            <input type="checkbox" checked={marcado} onChange={() => alternarSeleccion(p.id)} style={{ cursor:"pointer" }}/>
           </td>
           <td style={{ ...td2, whiteSpace:"nowrap" }}>
            <button onClick={() => setModDet(p)} style={{
             border:"none", background:"transparent", cursor:"pointer", fontFamily:"inherit",
             padding:0, textAlign:"left", color:T.color.marca, fontWeight:700, fontSize:13,
            }}>{p.guia_interna || p.id}</button>
            {/* Numero del pedido y, si le faltan datos, una etiqueta corta; al pasar
                el mouse dice cuales. Antes la lista completa alargaba la fila. */}
            <div style={{ display:"flex", alignItems:"center", gap:6 }}>
             {p.guia_interna && p.guia_interna !== p.id && (
              <span style={{ color:T.color.tinta3, fontSize:11.5, fontFamily:"ui-monospace, Menlo, monospace" }}>{p.id}</span>
             )}
             {faltantesPedido(p).length > 0 && (
              <span title={`Falta: ${faltantesPedido(p).join(", ")}`} style={{
               color:T.color.ojo, background:T.color.ojoSuave, fontSize:10.5, fontWeight:700,
               padding:"0 6px", borderRadius:T.radio.pastilla, cursor:"help",
              }}>⚠ {faltantesPedido(p).length === 1 ? `Falta ${faltantesPedido(p)[0]}` : `Faltan ${faltantesPedido(p).length}`}</span>
             )}
            </div>
           </td>
           <td style={{ ...td2, fontFamily:"ui-monospace, Menlo, monospace", fontSize:12.5 }}>
            {p.factura || <span style={{ color:T.color.tinta3 }}>-</span>}
           </td>
           <td style={{ ...td2, maxWidth:210, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.cliente}</td>
           <td style={td2}>
            {p.ciudad_nombre
             ? <><div>{p.ciudad_nombre}</div><div style={{ color:T.color.tinta3, fontSize:12, fontFamily:"ui-monospace, Menlo, monospace" }}>{p.ciudad_codigo}</div></>
             : <span style={{ color:T.color.tinta3 }}>-</span>}
           </td>
           <td style={td2}>
            {p.fecha_pedido || <span style={{ color:T.color.tinta3 }}>-</span>}
           </td>
           <td style={{ ...td2, fontFamily:"ui-monospace, Menlo, monospace", fontSize:12.5 }}>
            {p.hora_pedido ? String(p.hora_pedido).slice(0, 5) : <span style={{ color:T.color.tinta3 }}>-</span>}
           </td>
           <CeldaFechaIngreso p={p} estilo={td2}/>
           <td style={{ ...td2, whiteSpace:"nowrap" }}>{p.fecha_despacho || <span style={{ color:T.color.tinta3 }}>-</span>}</td>
           <td style={{ ...td2, textAlign:"right", fontWeight:700, color:T.color.tinta }}>{p.cajas || 0}</td>
           <td style={td2}>
            <span style={{
             display:"inline-flex", alignItems:"center", gap:6, padding:"3px 10px",
             borderRadius:T.radio.pastilla, background:T.estadoTono[estadoVisible(p)]?.bg || T.color.superficie2,
             fontSize:12, fontWeight:600, color:T.estadoTono[estadoVisible(p)]?.color || T.color.tinta2, whiteSpace:"nowrap",
            }}>
             <span style={{ width:7, height:7, borderRadius:4, background:T.estado[estadoVisible(p)] || T.color.tinta3 }} />
             {ESTADOS_PEDIDO[estadoVisible(p)]?.label || p.estado}
            </span>
           </td>
           <td style={td2}>
            {tr.noAplica ? <span style={{ color:T.color.tinta3 }}>No aplica</span>
             : !tr.principal ? (
              <button onClick={() => setModDet(p)} style={{
               border:"none", background:"transparent", cursor:"pointer", fontFamily:"inherit",
               padding:0, color:T.color.ojo, fontWeight:600, fontSize:13.5,
              }}>Asignar</button>
             ) : (
              <><div>{tr.principal}</div>
               {tr.detalle && <div style={{ color:T.color.tinta3, fontSize:12, fontFamily:"ui-monospace, Menlo, monospace" }}>{tr.detalle}</div>}</>
             )}
           </td>
           <td style={{ ...td2, textAlign:"right" }}>
            <div style={{ display:"inline-flex", gap:6 }}>
             <button onClick={() => setModDet(p)} style={{ ...botonBarra, padding:"6px 12px", fontSize:13 }}>Ver</button>
             <button onClick={() => setModGuia(p)} style={{ ...botonBarra, padding:"6px 12px", fontSize:13 }}>Guia</button>
            </div>
           </td>
          </tr>
         );
        })}
       </tbody>
      </table>
     </TablaDesplazable>

     <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, padding:"12px 16px", borderTop:`1px solid ${T.color.borde}` }}>
      <span style={{ fontSize:12.5, color:T.color.tinta3 }}>
       Mostrando {pageStart}-{pageEnd} de {filtrados.length} pedidos · {totalCajas} cajas
      </span>
      <Paginador total={filtrados.length} page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize} />
     </div>
    </section>
   </div>
   )}

   {detMovil && (() => {
    // Se busca de nuevo en la lista para que, al guardar en el modal completo,
    // el detalle muestre los datos recien guardados y no los de la apertura.
    const ped = pedidos.find(x => x.id === detMovil.id) || detMovil;
    return (
     <DetallePedidoMovil
      pedido={ped}
      conductor={conductores.find(c => String(c.id) === String(ped.conductor_id))}
      promesa={(promesas || []).find(x => x.ciudad_codigo === ped.ciudad_codigo)}
      onCerrar={() => setDetMovil(null)}
      onEditar={() => setEditMovil(ped)}
      onAcciones={() => setEditMovil(ped)}
      onEntregar={() => setEntregaMovil(ped)}
      onGuia={() => setModGuia(ped)}
      // La pantalla aparte de registrar la entrega es solo para Cliente
      // recoge: ahi la mercancia sale sin conductor y el soporte lo sube el
      // operador. En los demas el soporte va dentro de la edicion, junto al
      // resto del pedido, y en Solo facturar no hay entrega que soportar.
      puedeEntregar={ped.estado === "cliente_recoge"}
      onDevolver={["admin", "operador"].includes(user?.rol) && ped.estado === "sin_asignar" && !ped.conductor_id
       ? () => setDevolverMovil(ped) : undefined}
     />
    );
   })()}
   {devolverMovil && (
    <ModalDevolverPedido numero={devolverMovil.id} cliente={devolverMovil.cliente} showToast={showToast}
     onClose={() => setDevolverMovil(null)}
     onHecho={() => { setDevolverMovil(null); setDetMovil(null); if (recargar) recargar(); }} />
   )}

   {editMovil && (() => {
    const ped = pedidos.find(x => x.id === editMovil.id) || editMovil;
    const irAlMapa = () => {
     const destino = [ped.direccion, ped.ciudad_nombre, "Colombia"].filter(Boolean).join(", ");
     window.open("https://maps.google.com/maps?q=" + encodeURIComponent(destino), "_blank");
    };
    return (
     <EditarPedidoMovil
      pedido={ped}
      pedidos={pedidos}
      conductores={conductores}
      ciudades={ciudades}
      paqueterias={paqueterias}
      transportistas={transportistas}
      promesas={promesas}
      setPedidos={setPedidos}
      showToast={showToast}
      onClose={() => setEditMovil(null)}
      onGuia={() => setModGuia(ped)}
      onMapa={irAlMapa}
      canEdit={user?.rol !== "operador"}
      canBasicEdit={user?.rol === "operador"}
      canAssign={user?.rol === "operador"}
      canReasignar={user?.rol === "admin"}
      canEditarEnTransito={["admin", "operador"].includes(user?.rol)}
     />
    );
   })()}

   {entregaMovil && (() => {
    const ped = pedidos.find(x => x.id === entregaMovil.id) || entregaMovil;
    return (
     <RegistrarEntregaOperador
      pedido={ped}
      conductores={conductores}
      ciudades={ciudades}
      promesas={promesas}
      setPedidos={setPedidos}
      showToast={showToast}
      onClose={() => setEntregaMovil(null)}
      canEdit={user?.rol !== "operador"}
      canBasicEdit={user?.rol === "operador"}
      canAssign={user?.rol === "operador"}
     />
    );
   })()}

   {/* Disenio 12: en el celular el formulario va en dos pasos y a pantalla
       completa. Crea con el mismo guardar que el modal de escritorio. */}
   {modNuevo && esMovil && (
    <NuevoPedidoMovil
     form={form} setForm={setForm}
     ciudades={ciudades} conductores={conductores} conductoresActivos={conductoresActivos}
     paqueterias={paqueterias} transportistas={transportistas} pedidos={pedidos}
     onCrear={guardar}
     onClose={() => { setModNuevo(false); setForm(vacio); }}
    />
   )}
   {modNuevo && !esMovil && (
    <ModalForm
     titulo="Nuevo pedido"
     descripcion="Registra un pedido y su destino de entrega"
     ancho="M"
     onClose={() => setModNuevo(false)}
     onPrimario={guardar}
     textoPrimario="Crear pedido"
    >
     <Seccion titulo="Identificacion" />
     <Fila>
      <Texto label="N de pedido" obligatorio valor={form.id} onChange={f("id")} placeholder="PED-012" mono />
      <Texto label="N de factura" obligatorio valor={form.factura} onChange={f("factura")} placeholder="FAC-3000" mono />
     </Fila>
     <Fila>
      <Texto label="Cantidad de cajas" valor={form.cajas} onChange={f("cajas")} tipo="number" placeholder="10" />
      <Texto label="Fecha estimada de entrega" valor={form.fecha_estimada} onChange={f("fecha_estimada")} tipo="date" />
     </Fila>

     <Seccion titulo="Destino" />
     <Texto label="Cliente / destinatario" obligatorio valor={form.cliente} onChange={f("cliente")} placeholder="Empresa Destino S.A.S" />
     <Fila>
      <Selector label="Ciudad de entrega (DANE)" obligatorio valor={form.ciudad_codigo} onChange={f("ciudad_codigo")}
       placeholder="Seleccione ciudad"
       opciones={(ciudades || []).map(c => ({ value:c.code, label:`${c.name} - ${c.code}` }))} />
      <Texto label="Direccion de entrega" valor={form.direccion} onChange={f("direccion")} placeholder="Cra 15 #93-47 Of 302" />
     </Fila>

     <Seccion titulo="Origen / CEDI de despacho" />
     <Fila>
      <Selector label="Ciudad origen (DANE)" valor={form.ciudad_origen_codigo} onChange={f("ciudad_origen_codigo")}
       placeholder="Sin especificar"
       opciones={(ciudades || []).map(c => ({ value:c.code, label:`${c.name} - ${c.code}` }))} />
      <Texto label="Direccion origen / CEDI" valor={form.direccion_origen} onChange={f("direccion_origen")} placeholder="Bodega principal" />
     </Fila>

     <Seccion titulo="Transporte" />
     <Fila>
      <Selector label="Tipo de envio" valor={form.tipo} onChange={f("tipo")}
       opciones={[
        { value:"propio", label:"Transporte propio" },
        { value:"empresa_transporte", label:"Empresa transportista" },
        { value:"mensajeria", label:"Mensajeria" },
        { value:"paqueteria", label:"Paqueteria tercero" },
       ]} />
      {form.tipo === "paqueteria" ? (
       <Selector label="Paqueteria" valor={form.paqueteria} onChange={f("paqueteria")}
        placeholder="Seleccione"
        opciones={(paqueterias || []).filter(x => typeof x === "string" && x).map(x => ({ value:x, label:x }))} />
      ) : (
       <Selector label="Conductor" opcional valor={form.conductor_id}
        onChange={v => {
         f("conductor_id")(v);
         const c = conductoresActivos.find(cx => String(cx.id) === String(v));
         if (c) setForm(pp => ({ ...pp, placa:c.placa || "", nit_proveedor:c.nit_proveedor || "" }));
        }}
        placeholder="Sin asignar"
        opciones={conductoresActivos.map(c => ({ value:c.id, label:`${c.nombre} - ${c.placa || ""}` }))} />
      )}
     </Fila>
     {form.tipo === "paqueteria" && (
      <Texto label="No. guia de paqueteria" valor={form.guia_paqueteria} onChange={f("guia_paqueteria")} placeholder="SRV-2026-0001" mono />
     )}

     <AreaTexto label="Notas / observaciones" opcional valor={form.notas} onChange={f("notas")} placeholder="Instrucciones especiales..." />
    </ModalForm>
   )}

   {modDet && <ModalDetalle pedido={modDet} conductores={conductores} ciudades={ciudades} transportistas={transportistas} paqueterias={paqueterias} promesas={promesas} onClose={() => setModDet(null)} setPedidos={setPedidos} showToast={showToast} canEdit={user?.rol !== "operador"} canBasicEdit={user?.rol === "operador"} canAssign={user?.rol === "operador"} canReasignar={user?.rol === "admin"} canDevolver={["admin", "operador"].includes(user?.rol)} canEditarEnTransito={["admin", "operador"].includes(user?.rol)} />}
   {modGuia && <GuiaImprimible pedido={modGuia} conductores={conductores} ciudades={ciudades} onClose={() => setModGuia(null)} />}
   {modCSV && <ModalCSVPedidos onClose={() => setModCSV(false)} ciudades={ciudades} onImportar={handleImportarCSV} />}
   {reporteImportacion && (
    <Modal title="Resultado de importacion CSV" onClose={async () => { setReporteImportacion(null); if (recargar) await recargar(); }} wide>
     <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <div style={{ background:"#fffbeb", border:"1px solid #fde68a", color:"#92400e", borderRadius:12, padding:14, fontSize:14 }}>
       <strong>{reporteImportacion.completados}</strong> pedido(s) completados, <strong>{reporteImportacion.sinCambios}</strong> sin cambios.{" "}
       <strong>{reporteImportacion.errores.length}</strong> pedido(s) quedaron con error.
      </div>
      <div style={{ maxHeight:280, overflow:"auto", border:"1px solid #e5e7eb", borderRadius:12 }}>
       <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
        <thead>
         <tr style={{ background:"#fafafa", color:"#6b7280", textTransform:"uppercase", fontSize:12 }}>
          <th style={{ padding:"12px", textAlign:"left", borderBottom:"1px solid #e5e7eb" }}>No. Pedido</th>
          <th style={{ padding:"12px", textAlign:"left", borderBottom:"1px solid #e5e7eb" }}>Error</th>
         </tr>
        </thead>
        <tbody>
         {reporteImportacion.errores.map((e, i) => (
          <tr key={`${e.id}-${i}`}>
           <td style={{ padding:"12px", borderBottom:"1px solid #e5e7eb", fontWeight:800, color:"#5b33d6" }}>{e.id}</td>
           <td style={{ padding:"12px", borderBottom:"1px solid #e5e7eb", color:"#dc2626" }}>{e.error}</td>
          </tr>
         ))}
        </tbody>
       </table>
      </div>
      <div style={{ display:"flex", justifyContent:"flex-end", gap:10 }}>
       <Btn variant="secondary" onClick={async () => { setReporteImportacion(null); if (recargar) await recargar(); }}>Cerrar</Btn>
       <Btn onClick={descargarErroresImportacion}>Descargar errores CSV</Btn>
      </div>
     </div>
    </Modal>
   )}
   {modGuias && <ModalCSVGuias onClose={() => setModGuias(false)} pedidos={pedidos} ciudades={ciudades} showToast={showToast} recargar={recargar} />}
  </div>
 );
}
// ── Ubicacion real de los conductores (docs/gps_conductores.sql) ──
// El celular del conductor guarda su ultima ubicacion en la base; las demas
// pantallas la leen y la dejan en window._gpsData, que es donde ya la buscaban
// el resumen y la vista del cliente. Antes solo existia en el celular.
const GPS_ENVIO_MS = 20000, GPS_ENVIO_METROS = 50, GPS_FRESCO_MS = 300000;
let gpsUltimoEnvio = null;
let gpsEscrituras = Promise.resolve();
function guardarGps(operacion) {
 const pendiente = gpsEscrituras.then(operacion);
 gpsEscrituras = pendiente.catch(() => {});
 return pendiente;
}
function recibirGps(g) {
 if (!window._gpsData) window._gpsData = {};
 window._gpsData[String(g.conductor_id)] = { lat: g.lat, lng: g.lng, ts: Date.parse(g.actualizado_en), apagado: g.apagado_por_conductor === true };
 window.dispatchEvent(new Event('gps-actualizado'));
}
function distanciaMetros(a, b) {
 const r = Math.PI / 180;
 const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
 const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
 return 6371000 * 2 * Math.asin(Math.sqrt(h));
}
async function enviarUbicacion(conductorId, lat, lng, precision) {
 if (!conductorId) return;
 const ahora = Date.now();
 const u = gpsUltimoEnvio;
 if (u && ahora - u.ts < GPS_ENVIO_MS && distanciaMetros(u, { lat, lng }) < GPS_ENVIO_METROS) return;
 gpsUltimoEnvio = { lat, lng, ts: ahora };
 const { error } = await guardarGps(() => supabase.from('gps_conductores').upsert({
  conductor_id: conductorId, lat, lng, precision_m: precision ?? null, apagado_por_conductor: false, actualizado_en: new Date(ahora).toISOString(),
 }));
 if (error) gpsUltimoEnvio = null; // se reintenta con la siguiente lectura
}
// Motor del GPS del conductor. Vive fuera de las pantallas: arranca solo al
// entrar a QTracking (y la primera vez despues del aviso de ubicacion) y sigue
// mientras la app este abierta, en cualquier pantalla. Mi ubicacion solo lo
// muestra y permite detenerlo. Si el conductor lo detiene, queda apagado hasta
// que vuelva a abrir QTracking (se guarda en sessionStorage).
const CLAVE_GPS_APAGADO = 'qtracking_gps_apagado';
const gpsAvisarCambio = () => window.dispatchEvent(new Event('gps-local'));
function gpsApagadoEnSesion() {
 try { return sessionStorage.getItem(CLAVE_GPS_APAGADO) === '1'; } catch { return false; }
}
function iniciarGpsConductor(conductorId) {
 if (!navigator.geolocation) { window._gpsErr = "GPS no disponible en este dispositivo."; gpsAvisarCambio(); return; }
 try { sessionStorage.removeItem(CLAVE_GPS_APAGADO); } catch { /* sin almacenamiento */ }
 window._gpsOn = true;
 window._gpsErr = "";
 if (window._gpsWatch != null) { gpsAvisarCambio(); return; }
 window._gpsWatch = navigator.geolocation.watchPosition(
  pos => {
   if (!window._gpsOn) return;
   const { latitude: lat, longitude: lng, accuracy: acc } = pos.coords;
   window._gpsLat = lat; window._gpsLng = lng; window._gpsAcc = acc; window._gpsTs = Date.now(); window._gpsErr = "";
   if (!window._gpsData) window._gpsData = {};
   if (conductorId) window._gpsData[String(conductorId)] = { lat, lng, ts: Date.now() };
   enviarUbicacion(conductorId, lat, lng, acc);
   gpsAvisarCambio();
  },
  e => {
   window._gpsErr = e.code === 1 ? "El navegador no dio permiso de ubicación. Actívalo en los ajustes del sitio." : "Error GPS: " + e.message;
   gpsAvisarCambio();
  },
  { enableHighAccuracy:true, timeout:10000 }
 );
 gpsAvisarCambio();
}
// avisarCentral: al detenerlo el conductor, la central ve "GPS apagado por el
// conductor". Al cerrar sesion solo se suelta el GPS del celular.
async function detenerGpsConductor(conductorId, avisarCentral = true) {
 if (window._gpsWatch != null && navigator.geolocation) navigator.geolocation.clearWatch(window._gpsWatch);
 window._gpsWatch = null; window._gpsOn = false; gpsUltimoEnvio = null;
 gpsAvisarCambio();
 if (!avisarCentral) return true;
 try { sessionStorage.setItem(CLAVE_GPS_APAGADO, '1'); } catch { /* sin almacenamiento */ }
 if (!conductorId) return true;
 const { error } = await guardarGps(() => supabase.from('gps_conductores')
  .update({ apagado_por_conductor: true }).eq('conductor_id', conductorId));
 if (error) return false;
 const anterior = window._gpsData?.[String(conductorId)];
 if (anterior) window._gpsData[String(conductorId)] = { ...anterior, apagado: true };
 return true;
}

async function leerUbicaciones() {
 const { data, error } = await supabase.from('gps_conductores').select('conductor_id,lat,lng,actualizado_en,apagado_por_conductor');
 if (error) return false;
 if (!window._gpsData) window._gpsData = {};
 (data || []).forEach(recibirGps);
 return true;
}

function RastreoGPS({ pedidos, conductores, ciudades }) {
 const esMovil = useEsMovil();
 const conCond = pedidos.filter(p => p.conductor_id && p.estado === "en_transito");
 const [seleccionId, setSeleccionId] = useState(conCond[0]?.id ?? null);
 const sel = conCond.find(p => p.id === seleccionId) || conCond[0] || null;
 const cond = conductores.find(c => String(c.id) === String(sel?.conductor_id));
 const ciudad = (ciudades || []).find(c => c.code === sel?.ciudad_codigo);
 // Se redibuja cada 10 s para tomar la ubicacion que se lee de la base.
 const [, setTickGps] = useState(0);
 useEffect(() => { const t = setInterval(() => setTickGps(n => n + 1), 10000); return () => clearInterval(t); }, []);
 useEffect(() => { const actualizar = () => setTickGps(n => n + 1); window.addEventListener('gps-actualizado', actualizar); return () => window.removeEventListener('gps-actualizado', actualizar); }, []);
 const gps = sel?.conductor_id && window._gpsData ? window._gpsData[String(sel.conductor_id)] : null;
 const enVivo = gps && !gps.apagado && Date.now() - gps.ts < GPS_FRESCO_MS && ["en_transito"].includes(sel?.estado);
 // Con GPS reciente se ve donde esta el conductor; si no, la direccion de destino.
 const mapUrl = !sel ? null : gps
  ? `https://maps.google.com/maps?q=${gps.lat.toFixed(4)},${gps.lng.toFixed(4)}&output=embed&z=15`
  : `https://maps.google.com/maps?q=${encodeURIComponent((sel.direccion || "") + ", " + (ciudad?.name || "") + ", Colombia")}&output=embed&z=14`;
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };

 return (
  <Pagina>
   <Encabezado
    titulo="Rastreo GPS"
    descripcion="Seguimiento de pedidos en tránsito con conductor asignado"
   />

   <div style={{
    display:"grid", gap:16, alignItems:"start",
    gridTemplateColumns: esMovil ? "minmax(0,1fr)" : "340px minmax(0,1fr)",
   }}>
    <section style={{
     ...tarjeta, overflow:"hidden", display:"flex", flexDirection:"column",
     maxHeight: esMovil ? "38vh" : "72vh",
    }}>
     <div style={{ padding:"12px 16px", borderBottom:`1px solid ${T.color.borde}` }}>
      <div style={{ ...T.texto.tarjeta }}>En ruta</div>
      <div style={{ ...T.texto.meta, color:T.color.tinta3, marginTop:2 }}>
       {conCond.length} {conCond.length===1 ? "pedido en tránsito" : "pedidos en tránsito"}
      </div>
     </div>
     <div style={{ overflowY:"auto" }}>
      {conCond.length===0 && (
       <div style={{ padding:40, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
        No hay pedidos en tránsito con conductor asignado.
       </div>
      )}
      {conCond.map(p=>{
       const c = conductores.find(x=>String(x.id)===String(p.conductor_id));
       const activo = sel?.id === p.id;
       return (
        <button key={p.id} onClick={()=>setSeleccionId(p.id)} style={{
         width:"100%", textAlign:"left", border:"none", cursor:"pointer", fontFamily:"inherit",
         padding:"12px 16px", borderBottom:`1px solid ${T.color.divisor}`,
         background: activo ? T.color.marcaSuave : "transparent",
        }}>
         <div style={{ display:"flex", justifyContent:"space-between", gap:10, alignItems:"center" }}>
          <span style={{ fontSize:13, fontWeight:700, color: activo ? T.color.marca : T.color.tinta }}>
           {p.guia_interna || p.id}
          </span>
          <ChipEstado estado={estadoVisible(p)}/>
         </div>
         <div style={{ ...T.texto.meta, color:T.color.tinta3, marginTop:4 }}>
          {p.cliente} · {p.ciudad_nombre || "sin ciudad"}
         </div>
         <div style={{ ...T.texto.meta, color:T.color.tinta4, marginTop:2 }}>
          {c ? `${c.nombre} · ${c.placa || "sin placa"}` : "conductor no encontrado"}
         </div>
        </button>
       );
      })}
     </div>
    </section>

    <section style={{ ...tarjeta, overflow:"hidden" }}>
     {!sel ? (
      <div style={{ padding:60, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
       Selecciona un pedido para ver su destino en el mapa.
      </div>
     ) : (
      <>
       <div style={{ padding:"14px 18px", borderBottom:`1px solid ${T.color.borde}`, display:"flex", justifyContent:"space-between", gap:12, flexWrap:"wrap" }}>
        <div>
         <div style={{ ...T.texto.tarjeta }}>{sel.cliente}</div>
         <div style={{ ...T.texto.meta, color:T.color.tinta3, marginTop:2 }}>
          {sel.direccion || "Sin direccion"}{ciudad ? ` · ${ciudad.name}` : ""}
         </div>
        </div>
        <div style={{ textAlign:"right" }}>
         <div style={{ fontSize:13, fontWeight:600, color:T.color.tinta }}>{cond?.nombre || "Sin conductor"}</div>
         {cond?.placa && <div style={{ ...mono, marginTop:2 }}>{cond.placa}</div>}
        </div>
       </div>
       <div style={{ padding:"8px 18px", fontSize:12, fontWeight:700, background: enVivo ? T.color.marca : T.color.superficie2, color: enVivo ? "#fff" : T.color.tinta3 }}>
        {enVivo ? `GPS en vivo · última señal hace ${Math.max(1, Math.round((Date.now() - gps.ts) / 60000))} min`
         : gps?.apagado ? "GPS apagado por el conductor" : gps ? "Última ubicación conocida" : sel.estado === "en_transito" ? "El conductor no está reportando GPS: se muestra la dirección de destino" : "Direccion de destino"}
       </div>
       <iframe title="Mapa del destino" src={mapUrl} loading="lazy"
        style={{ width:"100%", height: esMovil ? "52vh" : "62vh", border:"none", display:"block" }}/>
      </>
     )}
    </section>
   </div>

  </Pagina>
 );
}

export function Transportistas({ transportistas, conductores, pedidos = [], showToast, user, recargar, setActiveTabExterno, vista = "empresa", conductorInicial = "", onIr, puedeEditar = true }) {
 // Filtros de las pantallas del transportista. Viven arriba y no dentro de su
 // rama para que los hooks se llamen siempre en el mismo orden.
 const [busqT, setBusqT] = useState("");
 const [condT, setCondT] = useState(conductorInicial || "");
 // Arranca en todo el historico: con "ultimos 30 dias" Pedidos escondia lo que
 // Mi empresa si mostraba, y parecia que no hubiera pedidos.
 const [rangoT, setRangoT] = useState("todo");
 const [pestanaT, setPestanaT] = useState("todos");
 const [pageT, setPageT] = useState(1);
 const [porPaginaT, setPorPaginaT] = useState(100);
 const [verPed, setVerPed] = useState(null);
 const [busqC, setBusqC] = useState("");
 const [filtroCond, setFiltroCond] = useState("todos");
 useEffect(() => { setPageT(1); }, [busqT, condT, rangoT, pestanaT]);
 useEffect(() => { setCondT(conductorInicial || ""); }, [conductorInicial]);
 const esMovil = useEsMovil();
 const [modEmpresa, setModEmpresa] = useState(false);
 const [modEditEmp, setModEditEmp] = useState(null);
 const [modCond, setModCond] = useState(null);
 const [modEdit, setModEdit] = useState(null);
 const [modSoportes, setModSoportes] = useState(null);
 const [busqEmp, setBusqEmp] = useState("");
 const [vistaEmp, setVistaEmp] = useState("todas");
 // Empresas con su lista de conductores desplegada.
 const [abiertas, setAbiertas] = useState(() => new Set());
 const [guardando, setGuardando] = useState(false);
 const [formE, setFormE] = useState({ nombre:"", nit:"", contacto:"", tel:"", user_login:"", pass_login:"" });
 const [formC, setFormC] = useState({ nombre:"", cedula:"", placa:"", celular:"", user_login:"", pass_login:"" });
 const [formEdit, setFormEdit] = useState({ nombre:"", cedula:"", placa:"", celular:"", nit_proveedor:"", empresa:"" });
 const fe = k => v => setFormE(p => ({ ...p, [k]: v }));
 const fc = k => v => setFormC(p => ({ ...p, [k]: v }));
 const esMia = user.rol === "transportista";
 const miNit = user.nit || "";
 const conductoresActivos = conductores.filter(c => c.activo !== false);
 const misEmp = esMia ? transportistas.filter(t => t.nit === miNit) : transportistas;
 const misCon = esMia ? conductoresActivos.filter(c => c.nit_proveedor === miNit) : conductoresActivos;
 const misConIds = new Set(misCon.map(c => String(c.id)));
 const pedidosMisConductores = esMia ? pedidos.filter(p => misConIds.has(String(p.conductor_id))) : [];
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };
 const buttonBase = { border:`1px solid ${border}`, background:"#fff", color:"#111827", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" };
 const primaryButton = { ...buttonBase, background:"#6d42d8", borderColor:"#6d42d8", color:"#fff" };

 const crearEmpresa = async () => {
  if (!formE.nombre.trim() || !formE.nit.trim()) { showToast("Nombre y NIT son obligatorios", "error"); return; }
  if (!formE.user_login.trim() || !formE.pass_login.trim()) { showToast("Usuario y contrasena son obligatorios", "error"); return; }
  setGuardando(true);
  try {
   // Contacto y telefono los guarda la funcion: el operador no puede escribir
   // en transportistas directamente.
   const { data, error } = await supabase.functions.invoke('create-system-user', { body: { type:'system_user', nombre:formE.nombre.trim(), rol:'transportista', user_login:formE.user_login.trim(), pass_login:formE.pass_login.trim(), nit:formE.nit.trim(), empresa:formE.nombre.trim(), contacto:formE.contacto.trim(), tel:formE.tel.trim() } });
   if (error) { showToast(await mensajeErrorFuncion(error, "la empresa transportista"), "error"); setGuardando(false); return; }
   if (data?.error) { showToast("Error creando acceso: " + data.error, "error"); setGuardando(false); return; }
   setModEmpresa(false); setFormE({ nombre:"", nit:"", contacto:"", tel:"", user_login:"", pass_login:"" });
   showToast("Empresa y usuario creados", "success");
   if (recargar) await recargar(); else if (window._recargar) await window._recargar();
  } catch(e) { showToast(mensajeError(e, "la empresa transportista"), "error"); }
  setGuardando(false);
 };

 const guardarEdicionEmpresa = async () => {
  if (!formE.nombre.trim()) { showToast("Nombre es obligatorio", "error"); return; }
  setGuardando(true);
  const { error: tErr } = await supabase.from('transportistas').update({ nombre:formE.nombre.trim(), contacto:formE.contacto.trim(), tel:formE.tel.trim() }).eq('id', modEditEmp.id);
  if (tErr) { showToast(mensajeError(tErr, "la empresa transportista"), "error"); setGuardando(false); return; }
  if (modEditEmp.usuario_id) {
   const { data: usuarioEmp, error: uLoadErr } = await supabase.from('usuarios').select('*').eq('id', modEditEmp.usuario_id).single();
   if (uLoadErr) { showToast(mensajeError(uLoadErr, "el usuario transportista"), "error"); setGuardando(false); return; }
   if (usuarioEmp.auth_user_id || formE.pass_login.trim()) {
    const { data, error } = await supabase.functions.invoke('create-system-user', { body: { type:'update_system_user', user_id:modEditEmp.usuario_id, nombre:formE.nombre.trim(), rol:'transportista', user_login:usuarioEmp.user, pass_login:formE.pass_login.trim(), nit:modEditEmp.nit, empresa:formE.nombre.trim() } });
    if (error) { showToast(await mensajeErrorFuncion(error, "el acceso transportista"), "error"); setGuardando(false); return; }
    if (data?.error) { showToast("Error actualizando acceso: " + data.error, "error"); setGuardando(false); return; }
   }
  }
  setModEditEmp(null); showToast("Empresa actualizada", "success");
  if (recargar) await recargar(); else if (window._recargar) await window._recargar();
  setGuardando(false);
 };

 const abrirEditarEmpresa = (t) => { setFormE({ nombre:t.nombre, nit:t.nit, contacto:t.contacto || "", tel:t.tel || "", user_login:"", pass_login:"" }); setModEditEmp(t); };

 const inscribirConductor = async () => {
  if (!formC.nombre.trim() || !formC.placa.trim() || !formC.cedula.trim()) { showToast("Nombre, cedula y placa son obligatorios", "error"); return; }
  if (!formC.user_login.trim() || !formC.pass_login.trim()) { showToast("Usuario y contrasena son obligatorios", "error"); return; }
  const emp = modCond;
  setGuardando(true);
  try {
   const { data, error } = await supabase.functions.invoke('create-system-user', { body: { type:'conductor', nombre:formC.nombre.trim(), cedula:formC.cedula.trim(), placa:formC.placa.trim(), celular:formC.celular.trim(), user_login:formC.user_login.trim(), pass_login:formC.pass_login.trim(), nit_proveedor:emp.nit, empresa:emp.nombre } });
   if (error) { showToast(await mensajeErrorFuncion(error, "el acceso del conductor"), "error"); setGuardando(false); return; }
   if (data?.error) { showToast("Error creando acceso: " + data.error, "error"); setGuardando(false); return; }
   setModCond(null); setFormC({ nombre:"", cedula:"", placa:"", celular:"", user_login:"", pass_login:"" });
   showToast(`Conductor inscrito en ${emp.nombre}`, "success");
   if (recargar) await recargar(); else if (window._recargar) await window._recargar();
  } catch(e) { showToast(mensajeError(e, "el conductor"), "error"); }
  setGuardando(false);
 };

 const guardarEdicionConductor = async () => {
  if (!formEdit.nombre.trim() || !formEdit.placa.trim()) { showToast("Nombre y placa son obligatorios", "error"); return; }
  setGuardando(true);
  const nitProveedor = esMia ? (modEdit.nit_proveedor || miNit) : formEdit.nit_proveedor.trim();
  const empresaProveedor = esMia ? (modEdit.empresa || user.empresa || user.nombre) : formEdit.empresa.trim();
  const { error: cErr } = await supabase.from('conductores').update({ nombre:formEdit.nombre.trim(), cedula:formEdit.cedula.trim(), placa:formEdit.placa.trim(), celular:formEdit.celular.trim(), nit_proveedor:nitProveedor, empresa:empresaProveedor }).eq('id', modEdit.id);
  if (cErr) { showToast("Error actualizando conductor: " + cErr.message, "error"); setGuardando(false); return; }
  if (modEdit.usuario_id) {
   const { error: uErr } = await supabase.from('usuarios').update({ nombre:formEdit.nombre.trim(), placa:formEdit.placa.trim(), celular:formEdit.celular.trim() }).eq('id', modEdit.usuario_id);
   if (uErr) { showToast("Conductor actualizado, pero fallo usuario: " + uErr.message, "warning"); setGuardando(false); return; }
  }
  setModEdit(null); showToast("Conductor actualizado", "success");
  if (recargar) await recargar(); else if (window._recargar) await window._recargar();
  setGuardando(false);
 };

 const reemplazarSoportesPedido = async (files) => {
  const selected = Array.from(files || []).slice(0, 3);
  if (!modSoportes || selected.length === 0) return;
  setGuardando(true);
  try {
   const soportesData = await Promise.all(selected.map(async (file) => ({
    nombre:file.name,
    data: await fileToBase64(file),
   })));
   const soportes = soportesData.map((s, i) => `soporte_${modSoportes.id}_${i + 1}.jpg`);
   const { error } = await supabase
    .from("pedidos")
    .update({ soportes, soportes_data: soportesData })
    .eq("id", modSoportes.id);
   if (error) { showToast(mensajeError(error, "los soportes del pedido"), "error"); setGuardando(false); return; }
   setModSoportes(null);
   showToast("Soportes reemplazados", "success");
   if (recargar) await recargar(); else if (window._recargar) await window._recargar();
  } catch(e) {
   showToast("Error reemplazando soportes: " + e.message, "error");
  }
  setGuardando(false);
 };

 // Empresas con sus conductores y sus conteos, en orden alfabetico.
 const empresas = useMemo(() => misEmp
  .map(t => {
   const suyos = conductoresActivos.filter(c => c.nit_proveedor === t.nit);
   const enTransito = pedidos.filter(p =>
    p.estado === "en_transito" && suyos.some(c => String(c.id) === String(p.conductor_id))).length;
   return { ...t, conductores: suyos, enTransito };
  })
  .sort((a, b) => (a.nombre || "").localeCompare(b.nombre || "", "es", { sensitivity: "base" })),
  [misEmp, conductoresActivos, pedidos]);

 const empresasFiltradas = useMemo(() => {
  const q = busqEmp.trim().toLowerCase();
  return empresas.filter(e => {
   const okVista = vistaEmp === "todas"
    || (vistaEmp === "con" && e.conductores.length > 0)
    || (vistaEmp === "sin" && e.conductores.length === 0);
   const okBusq = !q ||
    (e.nombre || "").toLowerCase().includes(q) ||
    (e.nit || "").toLowerCase().includes(q) ||
    (e.contacto || "").toLowerCase().includes(q) ||
    e.conductores.some(c =>
     (c.nombre || "").toLowerCase().includes(q) || (c.placa || "").toLowerCase().includes(q));
   return okVista && okBusq;
  });
 }, [empresas, busqEmp, vistaEmp]);
 const pagEmp = usePaginacion(empresasFiltradas.length);
 useEffect(() => { pagEmp.setPage(1); }, [busqEmp, vistaEmp]);

 const alternarFila = (nit) => setAbiertas(prev => {
  const s = new Set(prev);
  if (s.has(nit)) s.delete(nit); else s.add(nit);
  return s;
 });
 const todasAbiertas = empresasFiltradas.length > 0 && empresasFiltradas.every(e => abiertas.has(e.nit));
 const alternarTodas = () => setAbiertas(todasAbiertas ? new Set() : new Set(empresasFiltradas.map(e => e.nit)));

 const exportarEmpresas = () => {
  const esc = (v) => { const x = String(v ?? ""); return /[",\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
  const filas = empresasFiltradas.flatMap(e => e.conductores.length === 0
   ? [[e.nombre, e.nit, e.contacto, e.tel, "", "", ""].map(esc).join(",")]
   : e.conductores.map(c => [e.nombre, e.nit, e.contacto, e.tel, c.nombre, c.cedula, c.placa].map(esc).join(",")));
  descargarCSV(
   `transportistas_${hoyLocal()}.csv`,
   "empresa,nit,contacto,telefono,conductor,cedula,placa",
   filas.join("\n"),
  );
  showToast(`${empresasFiltradas.length} empresa(s) exportadas`, "success");
 };

 const modales = (<>

   {modEmpresa && (
    <ModalForm
     titulo="Nueva empresa transportista"
     descripcion="Crea la empresa y su usuario de acceso"
     ancho="M"
     onClose={() => setModEmpresa(false)}
     onPrimario={crearEmpresa}
     guardando={guardando}
     textoPrimario="Crear empresa y usuario"
    >
     <Texto label="Razon social" obligatorio valor={formE.nombre} onChange={fe("nombre")} placeholder="Transportes XYZ S.A.S" />
     <Fila>
      <Texto label="NIT" obligatorio mono valor={formE.nit} onChange={fe("nit")} placeholder="900123456-1" />
      <Texto label="Telefono" valor={formE.tel} onChange={fe("tel")} placeholder="300 123 4567" />
     </Fila>
     <Texto label="Persona de contacto" valor={formE.contacto} onChange={fe("contacto")} placeholder="Carlos Ruiz" />
     <Seccion titulo="Acceso al sistema" />
     <Fila>
      <Texto label="Usuario" obligatorio mono valor={formE.user_login} onChange={v => fe("user_login")(limpiarUsuario(v))} placeholder="trans.xyz" />
      <Clave label="Contrasena" obligatorio valor={formE.pass_login} onChange={fe("pass_login")} />
     </Fila>
    </ModalForm>
   )}
   {modEditEmp && (
    <ModalForm
     titulo={`Editar ${modEditEmp.nombre}`}
     descripcion="Datos de contacto de la empresa"
     onClose={() => setModEditEmp(null)}
     onPrimario={guardarEdicionEmpresa}
     guardando={guardando}
     textoPrimario="Guardar cambios"
    >
     <Texto label="Razon social" obligatorio valor={formE.nombre} onChange={fe("nombre")} />
     <FranjaInfo>El NIT no se puede cambiar: es la llave con la que se vinculan los conductores.</FranjaInfo>
     <Fila>
      <Texto label="Persona de contacto" valor={formE.contacto} onChange={fe("contacto")} />
      <Texto label="Telefono" valor={formE.tel} onChange={fe("tel")} />
     </Fila>
    </ModalForm>
   )}
   {modCond && (
    <ModalForm
     titulo="Inscribir conductor"
     descripcion="Quedara vinculado a la empresa indicada"
     ancho="M"
     onClose={() => setModCond(null)}
     onPrimario={inscribirConductor}
     guardando={guardando}
     textoPrimario="Inscribir y crear usuario"
    >
     <FranjaInfo icono={<Truck size={15} />}>
      Empresa: <strong>{modCond.nombre}</strong> · NIT {modCond.nit}
     </FranjaInfo>
     <Texto label="Nombre" obligatorio valor={formC.nombre} onChange={fc("nombre")} placeholder="Juan Perez" />
     <Fila>
      <Texto label="Cedula" obligatorio mono valor={formC.cedula} onChange={fc("cedula")} placeholder="1012345678" />
      <Texto label="Celular" valor={formC.celular} onChange={fc("celular")} placeholder="300 123 4567" />
     </Fila>
     <Texto label="Placa" obligatorio mono valor={formC.placa} onChange={fc("placa")} placeholder="XYZ-456" style={{ maxWidth:"50%" }} />
     <Seccion titulo="Acceso del conductor" />
     <Fila>
      <Texto label="Usuario" obligatorio mono valor={formC.user_login} onChange={v => fc("user_login")(limpiarUsuario(v))} placeholder="juan.perez" />
      <Clave label="Contrasena" obligatorio valor={formC.pass_login} onChange={fc("pass_login")} />
     </Fila>
    </ModalForm>
   )}
   {modEdit && (
    <ModalForm
     titulo={`Editar ${modEdit.nombre}`}
     descripcion="Datos del conductor"
     ancho="M"
     onClose={() => setModEdit(null)}
     onPrimario={guardarEdicionConductor}
     guardando={guardando}
     textoPrimario="Guardar cambios"
    >
     <Texto label="Nombre" obligatorio valor={formEdit.nombre} onChange={v => setFormEdit(pp => ({ ...pp, nombre:v }))} />
     <Fila>
      <Texto label="Cedula" obligatorio mono valor={formEdit.cedula} onChange={v => setFormEdit(pp => ({ ...pp, cedula:v }))} />
      <Texto label="Celular" valor={formEdit.celular} onChange={v => setFormEdit(pp => ({ ...pp, celular:v }))} />
     </Fila>
     <Fila>
      <Texto label="Placa" obligatorio mono valor={formEdit.placa} onChange={v => setFormEdit(pp => ({ ...pp, placa:v }))} />
      {!esMia && (
       <Selector label="Empresa" valor={formEdit.nit_proveedor}
        onChange={v => {
         const emp = (transportistas || []).find(x => x.nit === v);
         setFormEdit(pp => ({ ...pp, nit_proveedor:v, empresa:emp?.nombre || emp?.empresa || "" }));
        }}
        placeholder="Sin asignar"
        opciones={(transportistas || []).filter(x => x?.nit).map(x => ({ value:x.nit, label:x.nombre || x.empresa || x.nit }))} />
      )}
     </Fila>
    </ModalForm>
   )}
   {modSoportes && (
    <Modal title={`Reemplazar soportes ${modSoportes.guia_interna || modSoportes.id}`} onClose={() => setModSoportes(null)}>
     <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      <div style={{ background:"#fff7ed", border:"1px solid #fed7aa", color:"#9a3412", borderRadius:12, padding:12, fontSize:13, fontWeight:700 }}>
       Esta accion reemplaza todos los soportes actuales del pedido. El historico del pedido no cambia.
      </div>
      <div style={{ ...cardStyle, padding:14 }}>
       <div style={{ fontWeight:850, color:"#111827" }}>{modSoportes.cliente}</div>
       <div style={{ color:"#6b7280", fontSize:13, marginTop:4 }}>Factura: {modSoportes.factura} · Estado: {ESTADOS_PEDIDO[modSoportes.estado]?.label || modSoportes.estado}</div>
       <div style={{ color:"#6b7280", fontSize:13, marginTop:4 }}>Soportes actuales: {(modSoportes.soportes || modSoportes.soportes_data || []).length}</div>
      </div>
      <label style={{ border:`1px dashed ${P[300]}`, borderRadius:12, padding:"18px", textAlign:"center", cursor:guardando?"not-allowed":"pointer", color:P[600], fontWeight:800 }}>
       <input type="file" accept="image/*" multiple disabled={guardando} style={{display:"none"}} onChange={e=>reemplazarSoportesPedido(e.target.files)}/>
       {guardando ? "Reemplazando..." : "Seleccionar nuevas fotos (max 3)"}
      </label>
      <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
       <Btn variant="secondary" onClick={() => setModSoportes(null)} disabled={guardando}>Cancelar</Btn>
      </div>
     </div>
    </Modal>
   )}
 </>);

 const abrirInscribir = (t) => {
  setModCond(t);
  setFormC({ nombre:"", cedula:"", placa:"", celular:"", user_login:"", pass_login:"" });
 };

 // ── Vista del propio transportista ────────────────────────────────────────
 // Tres pantallas segun `vista`: Mi empresa, Conductores y Pedidos. Solo se
 // ofrece lo que los permisos dejan hacer: la empresa no se edita (el
 // transportista solo lee su fila de transportistas), los conductores si, y el
 // soporte se carga o reemplaza unicamente en pedidos cerrados de su NIT, que
 // es lo que permite docs/transportista_pedidos_soportes.sql. En un pedido en
 // transito el trigger lo rechazaria, asi que ahi no se ofrece.
 if (esMia) {
  const nombreEmpresa = user.empresa || empresas[0]?.nombre || user.nombre;
  const inactivos = conductores.filter(c => c.nit_proveedor === miNit && c.activo === false);
  const pedidosDe = (c) => pedidosMisConductores.filter(p => String(p.conductor_id) === String(c.id) && p.estado === "en_transito").length;
  const soportesDe = (p) => (p.soportes || p.soportes_data || []).length;
  const puedeSoporte = (p) => ["entregado", "novedad"].includes(p.estado) && p.nit_proveedor === miNit;
  const enRuta = misCon.filter(c => pedidosDe(c) > 0);

  const avatar = (nombre) => (
   <span style={{
    width:30, height:30, borderRadius:15, flexShrink:0, display:"grid", placeItems:"center",
    background:T.color.marcaAvatar, color:T.color.marca, fontSize:11.5, fontWeight:700,
   }}>{iniciales(nombre)}</span>
  );
  const chipCond = (c, conCuenta) => {
   const n = pedidosDe(c);
   const [bg, color, punto, texto] = c.activo === false
    ? [T.color.superficie3, T.color.tinta3, T.color.neutroPunto, "Inactivo"]
    : n > 0
     ? [T.estadoTono.en_transito.bg, T.estadoTono.en_transito.color, T.estado.en_transito, conCuenta ? `En ruta · ${n} ${n === 1 ? "pedido" : "pedidos"}` : "En ruta"]
     : [T.color.bienSuave, T.color.bien, T.color.bienPunto, "Disponible"];
   return (
    <span style={{ display:"inline-flex", alignItems:"center", gap:6, padding:"3px 9px", borderRadius:T.radio.pastilla, background:bg, color, fontSize:12, fontWeight:600, whiteSpace:"nowrap" }}>
     <span style={{ width:6, height:6, borderRadius:3, background:punto }}/>{texto}
    </span>
   );
  };
  const editarCond = (c) => {
   setFormEdit({ nombre:c.nombre, cedula:c.cedula || "", placa:c.placa || "", celular:c.celular || "", nit_proveedor:c.nit_proveedor || "", empresa:c.empresa || "" });
   setModEdit(c);
  };
  const accionesCond = (c) => (
   <div style={{ display:"inline-flex", gap:6 }}>
    <button style={botonFila} title="Ver sus pedidos" onClick={() => onIr && onIr("mis_pedidos_transp", String(c.id))}>Ver</button>
    <button style={{ ...botonFila, display:"inline-flex", alignItems:"center", gap:5 }} onClick={() => editarCond(c)}><Pencil size={12}/> Editar</button>
   </div>
  );

  // ── Pedidos: filtros compartidos por Mi empresa y Pedidos ───────────────
  const desdeT = (() => { const r = RANGOS_PEDIDOS.find(x => x.id === rangoT); return vista === "pedidos" && r && r.dias ? hoyMas(-r.dias) : null; })();
  const baseT = pedidosMisConductores
   .filter(p => !desdeT || (p.fecha_creacion || p.created_at || "").slice(0, 10) >= desdeT)
   .filter(p => !condT || String(p.conductor_id) === String(condT));
  const PESTANAS_T = [
   ["todos", "Todos", () => true],
   ["en_transito", "En transito", p => p.estado === "en_transito"],
   ["novedad", "Con novedad", p => p.estado === "novedad"],
   ["entregado", "Entregado", p => p.estado === "entregado"],
   ["sin_soporte", "Sin soporte", p => soportesDe(p) === 0],
  ];
  const pruebaPestana = (PESTANAS_T.find(x => x[0] === pestanaT) || PESTANAS_T[0])[2];
  const q = busqT.trim().toLowerCase();
  const filtradosT = baseT
   .filter(p => vista !== "pedidos" || pruebaPestana(p))
   .filter(p => {
    if (!q) return true;
    const cond = conductores.find(c => String(c.id) === String(p.conductor_id));
    return [p.id, p.guia_interna, p.cliente, p.ciudad_nombre, p.direccion, cond?.nombre].some(v => String(v || "").toLowerCase().includes(q));
   });
  const itemsT = filtradosT.slice((pageT - 1) * porPaginaT, pageT * porPaginaT);
  const desdeN = filtradosT.length === 0 ? 0 : (pageT - 1) * porPaginaT + 1;
  const hastaN = Math.min(filtradosT.length, pageT * porPaginaT);
  const cajasT = filtradosT.reduce((a, p) => a + (parseInt(p.cajas) || 0), 0);

  const filaPedido = (p, completa) => {
   const cond = conductores.find(c => String(c.id) === String(p.conductor_id));
   const n = soportesDe(p);
   return (
    <tr key={p.id} style={{ borderBottom:`1px solid ${T.color.borde}` }}>
     <td style={td}>
      <div style={{ color:T.color.marca, fontWeight:700, fontSize:13.5 }}>{p.guia_interna || p.id}</div>
      {completa && p.guia_interna && p.guia_interna !== p.id && <div style={{ ...mono, color:T.color.tinta3, fontSize:11.5 }}>{p.id}</div>}
     </td>
     <td style={{ ...td, fontWeight:600, color:T.color.tinta, maxWidth:240, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.cliente}</td>
     <td style={{ ...td, maxWidth:220 }}>
      <div style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", color: p.direccion ? T.color.tinta2 : T.color.tinta4 }}>{p.direccion || "Sin direccion"}</div>
      <div style={{ ...T.texto.meta, color:T.color.tinta3 }}>{p.ciudad_nombre || ""}</div>
     </td>
     {completa && <td style={{ ...td, textAlign:"right", fontWeight:700, color: p.cajas ? T.color.tinta : T.color.tinta4 }}>{p.cajas || 0}</td>}
     <td style={td}>
      {completa && cond
       ? <span style={{ display:"inline-flex", alignItems:"center", gap:8 }}>{avatar(cond.nombre)}{cond.nombre}</span>
       : (cond?.nombre || "—")}
     </td>
     <td style={td}><ChipEstado estado={estadoVisible(p)} novedad={p.novedad && p.estado !== "novedad"} /></td>
     <td style={{ ...td, color: n ? T.color.tinta2 : T.color.tinta4, whiteSpace:"nowrap" }}>
      {n ? `${n} ${n === 1 ? "foto" : "fotos"}` : "Sin soporte"}
     </td>
     <td style={{ ...td, textAlign:"right" }}>
      <div style={{ display:"inline-flex", gap:6 }}>
       <button style={botonFila} onClick={() => setVerPed(p)}>Ver</button>
       {puedeSoporte(p) && (
        <button onClick={() => setModSoportes(p)} style={{
         ...botonFila, display:"inline-flex", alignItems:"center", gap:5,
         ...(n ? {} : { color:T.color.marca, borderColor:T.color.marcaBorde, background:T.color.marcaSuave }),
        }}>
         {n ? <><RefreshCw size={12}/> Reemplazar</> : <><Upload size={12}/> Cargar</>}
        </button>
       )}
      </div>
     </td>
    </tr>
   );
  };

  const vacioPedidos = (cols) => (
   <tr><td colSpan={cols} style={{ ...td, textAlign:"center", padding:36, color:T.color.tinta3 }}>
    {pedidosMisConductores.length === 0 ? "Aun no hay pedidos asociados a tus conductores." : "Ningun pedido coincide con los filtros."}
   </td></tr>
  );

  const selectorConductor = (
   <SelectFiltro valor={condT} onChange={setCondT} ancho={190}>
    <option value="">Conductor</option>
    {misCon.map(c => <option key={c.id} value={String(c.id)}>{c.nombre}</option>)}
   </SelectFiltro>
  );

  const pie = (
   <PieTabla
    izquierda={`Mostrando ${desdeN}–${hastaN} de ${filtradosT.length} pedidos${vista === "pedidos" ? ` · ${cajasT} cajas` : ""}`}
    derecha={<Paginador total={filtradosT.length} page={pageT} setPage={setPageT} pageSize={porPaginaT} setPageSize={setPorPaginaT}/>}
   />
  );

  const botonInscribir = (
   <button onClick={() => abrirInscribir({ nit: miNit, nombre: nombreEmpresa })} style={{ ...botonPrincipal, display:"inline-flex", alignItems:"center", gap:6 }}>
    <UserPlus size={16}/> Inscribir conductor
   </button>
  );

  const detalle = verPed && (
   <ModalDetalle pedido={pedidos.find(x => x.id === verPed.id) || verPed} conductores={conductores} ciudades={[]} transportistas={[]}
    onClose={() => setVerPed(null)} setPedidos={() => {}} showToast={showToast} canEdit={false}/>
  );

  // ── Conductores ─────────────────────────────────────────────────────────
  if (vista === "conductores") {
   const qc = busqC.trim().toLowerCase();
   const base = filtroCond === "inactivos" ? inactivos
    : filtroCond === "en_ruta" ? enRuta
    : filtroCond === "disponibles" ? misCon.filter(c => pedidosDe(c) === 0)
    : misCon;
   const lista = base.filter(c => !qc || [c.nombre, c.cedula, c.placa].some(v => String(v || "").toLowerCase().includes(qc)));
   const kpi = (clave, label, valor, color) => ({ label, valor, color, activo: filtroCond === clave, onClick: () => setFiltroCond(clave) });
   // Disenio 21b: tarjetas con pestanias Todos · En ruta · Disponibles.
   if (esMovil) return (
    <Pagina>
     <CabeceraConductor user={{ nombre: nombreEmpresa }} sobre={nombreEmpresa} titulo="Conductores" />
     <BuscadorConductor valor={busqC} onChange={setBusqC} placeholder="Buscar por nombre, cedula o placa" />
     <Pestanas valor={filtroCond} onChange={setFiltroCond} opciones={[
      { clave:"todos", label:"Todos", n: misCon.length },
      { clave:"en_ruta", label:"En ruta", n: enRuta.length },
      { clave:"disponibles", label:"Disponibles", n: misCon.length - enRuta.length },
      ...(inactivos.length ? [{ clave:"inactivos", label:"Inactivos", n: inactivos.length }] : []),
     ]}/>
     {lista.length === 0 ? (
      <ListaVacia>{misCon.length === 0 && filtroCond === "todos" ? "Aun no tienes conductores inscritos." : "Ningun conductor coincide."}</ListaVacia>
     ) : (
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
       {lista.map(c => (
        <TarjetaConductorTransp key={c.id} c={c} activos={pedidosDe(c)} completa
         onVer={x => onIr && onIr("mis_pedidos_transp", String(x.id))} onEditar={editarCond} />
       ))}
      </div>
     )}
     <button onClick={() => abrirInscribir({ nit: miNit, nombre: nombreEmpresa })} style={{ ...botonPrincipal, justifyContent:"center", display:"flex", alignItems:"center", gap:6, height:48 }}>
      <UserPlus size={16}/> Inscribir conductor
     </button>
     {modales}
    </Pagina>
   );
   return (
    <Pagina>
     <Encabezado titulo="Conductores" descripcion={`Conductores inscritos por ${nombreEmpresa}`} acciones={botonInscribir}/>
     <Indicadores items={[
      kpi("todos", "Conductores", misCon.length, T.color.tinta),
      kpi("en_ruta", "En ruta", enRuta.length, T.color.marca),
      kpi("disponibles", "Disponibles", misCon.length - enRuta.length, T.color.bienPunto),
      kpi("inactivos", "Inactivos", inactivos.length, T.color.neutroPunto),
     ]}/>
     <section style={{ ...tarjeta, overflow:"hidden" }}>
      <BarraFiltros derecha={`${lista.length} en esta pagina`}>
       <Buscador valor={busqC} onChange={setBusqC} placeholder="Buscar por nombre, cedula o placa" ancho={400}/>
      </BarraFiltros>
      <TablaDesplazable>
       <table style={{ width:"100%", borderCollapse:"collapse", minWidth:860 }}>
        <thead><tr>
         <th style={th}>Conductor</th><th style={th}>Placa</th><th style={th}>Cedula</th><th style={th}>Telefono</th>
         <th style={{ ...th, textAlign:"right" }}>Activos</th><th style={th}>Estado</th><th style={{ ...th, textAlign:"right" }}>Acciones</th>
        </tr></thead>
        <tbody>
         {lista.length === 0 && (
          <tr><td colSpan={7} style={{ ...td, textAlign:"center", padding:36, color:T.color.tinta3 }}>
           {misCon.length === 0 && filtroCond === "todos" ? "Aun no tienes conductores inscritos." : "Ningun conductor coincide."}
          </td></tr>
         )}
         {lista.map(c => (
          <tr key={c.id} style={{ borderBottom:`1px solid ${T.color.borde}` }}>
           <td style={td}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
             {avatar(c.nombre)}
             <div>
              <div style={{ fontWeight:600, color:T.color.tinta }}>{c.nombre}</div>
              {c.created_at && <div style={{ ...T.texto.meta, color:T.color.tinta3 }}>Inscrito {fechaCorta(c.created_at)}</div>}
             </div>
            </div>
           </td>
           <td style={td}><span style={chipMono}>{c.placa || "—"}</span></td>
           <td style={td}>{c.cedula || "—"}</td>
           <td style={td}>{c.celular || "—"}</td>
           <td style={{ ...td, textAlign:"right", fontWeight:700, color: pedidosDe(c) ? T.color.tinta : T.color.tinta4 }}>{pedidosDe(c)}</td>
           <td style={td}>{chipCond(c, false)}</td>
           <td style={{ ...td, textAlign:"right" }}>{accionesCond(c)}</td>
          </tr>
         ))}
        </tbody>
       </table>
      </TablaDesplazable>
      <PieTabla izquierda={`Mostrando ${lista.length} de ${base.length} conductores`}/>
     </section>
     {modales}
    </Pagina>
   );
  }

  // ── Pedidos ─────────────────────────────────────────────────────────────
  if (vista === "pedidos") {
   const exportar = () => {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const filas = filtradosT.map(p => {
     const cond = conductores.find(c => String(c.id) === String(p.conductor_id));
     return [p.id, p.guia_interna, p.cliente, p.direccion, p.ciudad_nombre, p.cajas || 0, cond?.nombre,
      ESTADOS_PEDIDO[estadoVisible(p)]?.label || p.estado, soportesDe(p), p.fecha_creacion, p.fecha_real].map(esc).join(",");
    });
    descargarCSV(`pedidos_${hoyLocal()}.csv`, "pedido,guia,cliente,direccion,ciudad,cajas,conductor,estado,soportes,fecha_creacion,fecha_real", filas.join("\n"));
   };
   // Disenio 21c: tarjetas con el conductor y el soporte al pie.
   if (esMovil) return (
    <Pagina>
     <CabeceraConductor user={{ nombre: nombreEmpresa }} sobre={nombreEmpresa} titulo="Pedidos" />
     <div style={{ display:"flex", gap:8 }}>
      <div style={{ flex:1, minWidth:0 }}><BuscadorConductor valor={busqT} onChange={setBusqT} placeholder="Buscar pedido o cliente" /></div>
      <select value={condT} onChange={e => setCondT(e.target.value)} style={{
       height:40, maxWidth:140, padding:"0 10px", border:`1px solid ${T.color.borde2}`, borderRadius:T.radio.control,
       background:T.color.superficie, fontFamily:"inherit", fontSize:13, fontWeight:600, color:T.color.tinta2,
      }}>
       <option value="">Conductor</option>
       {misCon.map(c => <option key={c.id} value={String(c.id)}>{c.nombre}</option>)}
      </select>
     </div>
     <Pestanas valor={pestanaT} onChange={setPestanaT} opciones={PESTANAS_T.map(([clave, label, prueba]) => ({ clave, label, n: baseT.filter(prueba).length }))}/>
     <LineaResumen izquierda={`${filtradosT.length} ${filtradosT.length === 1 ? "pedido" : "pedidos"} · ${cajasT} cajas`} derecha={rangoT === "todo" ? "Todo el historico" : `Ultimos ${rangoT} dias`} />
     {filtradosT.length === 0 ? (
      <ListaVacia>{pedidosMisConductores.length === 0 ? "Aun no hay pedidos asociados a tus conductores." : "Ningun pedido coincide con los filtros."}</ListaVacia>
     ) : (
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
       {filtradosT.slice(0, pageT * 20).map(p => (
        <TarjetaPedidoTransp key={p.id} p={p} completa
         conductor={conductores.find(c => String(c.id) === String(p.conductor_id))}
         soportes={soportesDe(p)} puedeSoporte={puedeSoporte(p)}
         onVer={setVerPed} onSoporte={setModSoportes} />
       ))}
       {filtradosT.length > pageT * 20 && (
        <button onClick={() => setPageT(x => x + 1)} style={{ minHeight:46, borderRadius:T.radio.control, border:`1px solid ${T.color.borde2}`, background:T.color.superficie, color:T.color.tinta2, fontFamily:"inherit", fontSize:13.5, fontWeight:600, cursor:"pointer" }}>Ver mas pedidos</button>
       )}
      </div>
     )}
     {detalle}
     {modales}
    </Pagina>
   );
   return (
    <Pagina>
     <Encabezado titulo="Pedidos" descripcion="Pedidos asignados a los conductores de tu empresa"
      acciones={<button onClick={exportar} disabled={filtradosT.length === 0} style={{ ...botonBarra, display:"inline-flex", alignItems:"center", gap:6 }}><Download size={15}/> Exportar</button>}/>

     <div style={{ display:"flex", gap:4, borderBottom:`1px solid ${T.color.borde}`, overflowX:"auto" }}>
      {PESTANAS_T.map(([clave, label, prueba]) => {
       const activo = pestanaT === clave;
       return (
        <button key={clave} onClick={() => setPestanaT(clave)} style={{
         display:"flex", alignItems:"center", gap:7, padding:"10px 12px", border:"none", background:"transparent",
         borderBottom:`2px solid ${activo ? T.color.tinta : "transparent"}`, marginBottom:-1, cursor:"pointer",
         fontFamily:"inherit", fontSize:13.5, fontWeight: activo ? 700 : 500, color: activo ? T.color.tinta : T.color.tinta3, whiteSpace:"nowrap",
        }}>
         {label}
         <span style={{ fontSize:11, fontWeight:700, padding:"0 6px", borderRadius:T.radio.pastilla, background:T.color.superficie3, color:T.color.tinta3 }}>{baseT.filter(prueba).length}</span>
        </button>
       );
      })}
     </div>

     <section style={{ ...tarjeta, overflow:"hidden" }}>
      <BarraFiltros derecha={`${itemsT.length} en esta pagina`}>
       <Buscador valor={busqT} onChange={setBusqT} placeholder="Buscar por N° pedido, cliente o ciudad" ancho={400}/>
       <SelectFiltro valor={rangoT} onChange={setRangoT} ancho={170}>
        {RANGOS_PEDIDOS.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
       </SelectFiltro>
       {selectorConductor}
      </BarraFiltros>
      <TablaDesplazable>
       <table style={{ width:"100%", borderCollapse:"collapse", minWidth:860 }}>
        <thead><tr>
         <th style={th}>N° pedido</th><th style={th}>Cliente</th><th style={th}>Destino</th><th style={{ ...th, textAlign:"right" }}>Cajas</th>
         <th style={th}>Conductor</th><th style={th}>Estado</th><th style={th}>Soporte</th><th style={{ ...th, textAlign:"right" }}>Acciones</th>
        </tr></thead>
        <tbody>
         {filtradosT.length === 0 && vacioPedidos(8)}
         {itemsT.map(p => filaPedido(p, true))}
        </tbody>
       </table>
      </TablaDesplazable>
      {pie}
     </section>
     {detalle}
     {modales}
    </Pagina>
   );
  }

  // ── Mi empresa ──────────────────────────────────────────────────────────
  const primeros = misCon.slice(0, 5);
  // Disenio 21a: el inicio del transportista. NIT, cuatro conteos en 2x2, y
  // un resumen de conductores y de pedidos con "Ver todos" hacia sus pestanias.
  if (esMovil) return (
   <Pagina>
    <CabeceraConductor user={{ nombre: nombreEmpresa }} sobre={miNit ? `Mi empresa · NIT ${miNit}` : "Mi empresa"} titulo={nombreEmpresa} />
    <ConteosTransp items={[
     { label:"Conductores", valor:misCon.length, color:T.color.tinta },
     { label:"Pedidos asignados", valor:pedidosMisConductores.length, color:T.color.marca },
     { label:"En transito", valor:pedidosMisConductores.filter(p => p.estado === "en_transito").length, color:T.color.ojo, punto:T.color.ojoPunto },
     { label:"Entregados", valor:pedidosMisConductores.filter(p => p.estado === "entregado").length, color:T.color.tinta, punto:T.color.bienPunto },
    ]}/>
    <button onClick={() => abrirInscribir({ nit: miNit, nombre: nombreEmpresa })} style={{ ...botonPrincipal, justifyContent:"center", display:"flex", alignItems:"center", gap:6, height:48 }}>
     <UserPlus size={16}/> Inscribir conductor
    </button>
    <BloqueTransp titulo="Conductores" onVerTodos={misCon.length ? () => onIr && onIr("mis_conductores_transp") : null}>
     {misCon.length === 0 ? <ListaVacia>Aun no tienes conductores inscritos.</ListaVacia> : (
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
       {misCon.slice(0, 3).map(c => (
        <TarjetaConductorTransp key={c.id} c={c} activos={pedidosDe(c)}
         onVer={x => onIr && onIr("mis_pedidos_transp", String(x.id))} onEditar={editarCond} />
       ))}
      </div>
     )}
    </BloqueTransp>
    <BloqueTransp titulo="Pedidos de mis conductores" onVerTodos={pedidosMisConductores.length ? () => onIr && onIr("mis_pedidos_transp") : null}>
     {pedidosMisConductores.length === 0 ? <ListaVacia>Aun no hay pedidos asociados a tus conductores.</ListaVacia> : (
      <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
       {pedidosMisConductores.slice(0, 3).map(p => (
        <TarjetaPedidoTransp key={p.id} p={p}
         conductor={conductores.find(c => String(c.id) === String(p.conductor_id))}
         soportes={soportesDe(p)} puedeSoporte={puedeSoporte(p)}
         onVer={setVerPed} onSoporte={setModSoportes} />
       ))}
      </div>
     )}
    </BloqueTransp>
    {detalle}
    {modales}
   </Pagina>
  );
  return (
   <Pagina>
    <Encabezado
     titulo={<span style={{ display:"inline-flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
      {nombreEmpresa}
      {miNit && <span style={{ ...chipMono, fontSize:12, fontWeight:500 }}>{`NIT ${miNit}`}</span>}
     </span>}
     descripcion="Conductores asociados a tu empresa y sus pedidos"
     acciones={botonInscribir}
    />

    <Indicadores items={[
     { label:"Conductores", valor:misCon.length, color:T.color.tinta },
     { label:"Pedidos asignados", valor:pedidosMisConductores.length, color:T.color.marca, destacado:true },
     { label:"En transito", valor:pedidosMisConductores.filter(p => p.estado === "en_transito").length, color:T.color.ojoPunto },
     { label:"Entregados", valor:pedidosMisConductores.filter(p => p.estado === "entregado").length, color:T.color.bienPunto },
    ]}/>

    <section style={{ ...tarjeta, overflow:"hidden" }}>
     <div style={{ padding:"14px 16px", borderBottom:`1px solid ${T.color.borde}`, display:"flex", justifyContent:"space-between", alignItems:"center", gap:12 }}>
      <div>
       <div style={{ fontSize:15, fontWeight:700, color:T.color.tinta }}>Conductores</div>
       <div style={{ fontSize:12.5, color:T.color.tinta3, marginTop:2 }}>{misCon.length} inscritos · {enRuta.length} en ruta</div>
      </div>
      {misCon.length > 0 && (
       <button onClick={() => onIr && onIr("mis_conductores_transp")} style={{ border:"none", background:"transparent", padding:0, cursor:"pointer", fontFamily:"inherit", fontSize:13, fontWeight:600, color:T.color.marca }}>Ver todos</button>
      )}
     </div>
     <TablaDesplazable>
      <table style={{ width:"100%", borderCollapse:"collapse", minWidth:860 }}>
       <thead><tr>
        <th style={th}>Conductor</th><th style={th}>Placa</th><th style={th}>Cedula</th><th style={th}>Telefono</th>
        <th style={th}>Estado</th><th style={{ ...th, textAlign:"right" }}>Acciones</th>
       </tr></thead>
       <tbody>
        {misCon.length === 0 && (
         <tr><td colSpan={6} style={{ ...td, textAlign:"center", padding:36, color:T.color.tinta3 }}>Aun no tienes conductores inscritos.</td></tr>
        )}
        {primeros.map(c => (
         <tr key={c.id} style={{ borderBottom:`1px solid ${T.color.borde}` }}>
          <td style={td}><span style={{ display:"inline-flex", alignItems:"center", gap:10, fontWeight:600, color:T.color.tinta }}>{avatar(c.nombre)}{c.nombre}</span></td>
          <td style={td}><span style={chipMono}>{c.placa || "—"}</span></td>
          <td style={td}>{c.cedula || "—"}</td>
          <td style={td}>{c.celular || "—"}</td>
          <td style={td}>{chipCond(c, true)}</td>
          <td style={{ ...td, textAlign:"right" }}>{accionesCond(c)}</td>
         </tr>
        ))}
       </tbody>
      </table>
     </TablaDesplazable>
    </section>

    <section style={{ ...tarjeta, overflow:"hidden" }}>
     <div style={{ padding:"14px 16px", borderBottom:`1px solid ${T.color.borde}`, display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap" }}>
      <div>
       <div style={{ fontSize:15, fontWeight:700, color:T.color.tinta }}>Pedidos de mis conductores</div>
       <div style={{ fontSize:12.5, color:T.color.tinta3, marginTop:2 }}>Puedes cargar o reemplazar el soporte de un pedido entregado si hubo un error de carga</div>
      </div>
      <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
       <Buscador valor={busqT} onChange={setBusqT} placeholder="Buscar pedido, cliente o conductor" ancho={240}/>
       {selectorConductor}
      </div>
     </div>
     <TablaDesplazable>
      <table style={{ width:"100%", borderCollapse:"collapse", minWidth:860 }}>
       <thead><tr>
        <th style={th}>N° pedido</th><th style={th}>Cliente</th><th style={th}>Destino</th><th style={th}>Conductor</th>
        <th style={th}>Estado</th><th style={th}>Soporte</th><th style={{ ...th, textAlign:"right" }}>Acciones</th>
       </tr></thead>
       <tbody>
        {filtradosT.length === 0 && vacioPedidos(7)}
        {itemsT.map(p => filaPedido(p, false))}
       </tbody>
      </table>
     </TablaDesplazable>
     {pie}
    </section>
    {detalle}
    {modales}
   </Pagina>
  );
 }

 // ── Vista de administracion ───────────────────────────────────────────────
 // Disenio 27c: cada empresa en una tarjeta, con sus conductores desplegables.
 if (esMovil) return (
  <Pagina>
   <TransportistasMovil empresas={empresas} pedidos={pedidos}
    onNueva={() => setModEmpresa(true)} onEditarEmpresa={puedeEditar ? abrirEditarEmpresa : null} onInscribir={abrirInscribir}
    onEditarConductor={puedeEditar ? (c) => { setFormEdit({ nombre:c.nombre, cedula:c.cedula || "", placa:c.placa || "", celular:c.celular || "", nit_proveedor:c.nit_proveedor || "", empresa:c.empresa || "" }); setModEdit(c); } : null} />
   {modales}
  </Pagina>
 );

 return (
  <Pagina>
   <Encabezado
    titulo="Transportistas"
    descripcion="Gestion de empresas transportistas y sus conductores"
    acciones={<>
     <button onClick={exportarEmpresas} style={botonBarra}><Download size={15} /> Exportar</button>
     <button onClick={() => setModEmpresa(true)} style={botonPrincipal}><Plus size={16} /> Nueva empresa</button>
    </>}
   />

   <Indicadores items={[
    { label: "Empresas", valor: empresas.length },
    { label: "Con conductores", valor: empresas.filter(e => e.conductores.length > 0).length, color: T.color.marca, destacado: true },
    { label: "Sin conductores", valor: empresas.filter(e => e.conductores.length === 0).length, color: T.color.ojo },
    { label: "Conductores vinculados", valor: conductoresActivos.filter(c => c.nit_proveedor).length, color: T.color.bien },
   ]}/>

   <section style={{ ...tarjeta, overflow:"hidden" }}>
    <BarraFiltros derecha={
     <span style={{ display:"inline-flex", alignItems:"center", gap:14 }}>
      <button onClick={alternarTodas} style={{
       border:"none", background:"transparent", cursor:"pointer", fontFamily:"inherit",
       color:T.color.marca, fontSize:12.5, fontWeight:600, padding:0,
      }}>{todasAbiertas ? "Contraer todo" : "Expandir todo"}</button>
      <span>{empresasFiltradas.length} {empresasFiltradas.length === 1 ? "empresa" : "empresas"} · orden A-Z</span>
     </span>
    }>
     <Buscador valor={busqEmp} onChange={setBusqEmp} placeholder="Buscar empresa, NIT, conductor o placa" ancho={300} />
     <Segmentado valor={vistaEmp} onChange={setVistaEmp}
      opciones={[["todas","Todas"], ["con","Con conductores"], ["sin","Sin conductores"]]} />
    </BarraFiltros>

    <TablaDesplazable>
     <table style={{ width:"100%", borderCollapse:"collapse", minWidth:860 }}>
      <thead>
       <tr style={{ borderBottom:`1px solid ${T.color.borde}` }}>
        <th style={{ ...th, width:44 }} />
        <th style={th}>Empresa</th>
        <th style={th}>NIT</th>
        <th style={th}>Contacto</th>
        <th style={th}>Telefono</th>
        <th style={{ ...th, textAlign:"right" }}>Conductores</th>
        <th style={{ ...th, width:200 }} />
       </tr>
      </thead>
      <tbody>
       {empresasFiltradas.length === 0 && (
        <tr><td colSpan={7} style={{ ...td, textAlign:"center", padding:40, color:T.color.tinta3 }}>
         {empresas.length === 0 ? "Sin empresas registradas." : "Ninguna empresa coincide con el filtro."}
        </td></tr>
       )}
       {pagEmp.cortar(empresasFiltradas).map(e => {
        const abierta = abiertas.has(e.nit);
        return (
         <React.Fragment key={e.nit || e.id}>
          <tr style={{ borderBottom:`1px solid ${T.color.borde}` }}>
           <td style={td}>
            <button onClick={() => alternarFila(e.nit)} title={abierta ? "Contraer" : "Ver conductores"} style={{
             ...iconoAccion, border:`1px solid ${T.color.borde2}`, background:T.color.superficie,
            }}>{abierta ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button>
           </td>
           <td style={td}>
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
             <span style={{
              width:34, height:34, borderRadius:T.radio.chico, flexShrink:0,
              background:T.color.marcaSuave, color:T.color.marca, display:"grid", placeItems:"center",
             }}><Truck size={16} /></span>
             <span style={{ fontSize:13.5, fontWeight:700, color:T.color.tinta }}>{e.nombre}</span>
            </div>
           </td>
           <td style={{ ...td, ...mono }}>{e.nit}</td>
           <td style={td}>{e.contacto || <span style={{ color:T.color.tinta3 }}>-</span>}</td>
           <td style={td}>{e.tel || <span style={{ color:T.color.tinta3 }}>-</span>}</td>
           <td style={{ ...td, textAlign:"right" }}>
            <span style={{
             display:"inline-flex", minWidth:26, justifyContent:"center", padding:"3px 9px",
             borderRadius:T.radio.chico, fontSize:12, fontWeight:700,
             background: e.conductores.length ? T.color.marcaSuave : T.color.superficie2,
             color: e.conductores.length ? T.color.marca : T.color.tinta3,
            }}>{e.conductores.length}</span>
           </td>
           <td style={{ ...td, textAlign:"right" }}>
            <div style={{ display:"inline-flex", gap:6, alignItems:"center" }}>
             <button onClick={() => abrirInscribir(e)} style={{ ...botonBarra, padding:"6px 12px", fontSize:13 }}>
              <UserPlus size={14} /> Conductor
             </button>
             <MenuFila opciones={[
              ...(puedeEditar ? [{ texto: "Editar empresa", accion: () => abrirEditarEmpresa(e) }] : []),
              { texto: abierta ? "Contraer conductores" : "Ver conductores", accion: () => alternarFila(e.nit) },
             ]}/>
            </div>
           </td>
          </tr>

          {abierta && (
           <tr style={{ borderBottom:`1px solid ${T.color.borde}`, background:T.color.superficie2 }}>
            <td colSpan={7} style={{ padding:0 }}>
             {e.conductores.length === 0 ? (
              <div style={{ padding:"16px 20px", display:"flex", alignItems:"center", gap:10, fontSize:13, color:T.color.tinta3 }}>
               Esta empresa aun no tiene conductores.
               <button onClick={() => abrirInscribir(e)} style={{
                border:"none", background:"transparent", cursor:"pointer", fontFamily:"inherit",
                color:T.color.marca, fontSize:13, fontWeight:600, padding:0,
               }}>Agregar el primero</button>
              </div>
             ) : (
              <table style={{ width:"100%", borderCollapse:"collapse" }}>
               <thead>
                <tr>
                 <th style={{ ...th, paddingLeft:74 }}>Conductor</th>
                 <th style={th}>Placa</th>
                 <th style={th}>Cedula</th>
                 <th style={th}>Telefono</th>
                 <th style={{ ...th, textAlign:"right" }}>En transito</th>
                 <th style={{ ...th, width:120 }} />
                </tr>
               </thead>
               <tbody>
                {e.conductores.map(c => {
                 const transito = pedidos.filter(p =>
                  String(p.conductor_id) === String(c.id) && p.estado === "en_transito").length;
                 return (
                  <tr key={c.id}>
                   <td style={{ ...td, paddingLeft:74, fontWeight:600, color:T.color.tinta }}>{c.nombre}</td>
                   <td style={td}>
                    <span style={{ ...mono, background:T.color.superficie, padding:"3px 9px", borderRadius:T.radio.chico, border:`1px solid ${T.color.borde}` }}>{c.placa}</span>
                   </td>
                   <td style={td}>{c.cedula || "-"}</td>
                   <td style={td}>{c.celular || "-"}</td>
                   <td style={{ ...td, textAlign:"right", fontWeight:700, color: transito ? T.color.marca : T.color.tinta3 }}>{transito}</td>
                   <td style={{ ...td, textAlign:"right" }}>
                    {puedeEditar && (
                    <button style={{ ...botonBarra, padding:"5px 11px", fontSize:12.5 }}
                     onClick={() => { setFormEdit({ nombre:c.nombre, cedula:c.cedula || "", placa:c.placa || "", celular:c.celular || "", nit_proveedor:c.nit_proveedor || "", empresa:c.empresa || "" }); setModEdit(c); }}>
                     Editar
                    </button>
                    )}
                   </td>
                  </tr>
                 );
                })}
               </tbody>
              </table>
             )}
            </td>
           </tr>
          )}
         </React.Fragment>
        );
       })}
      </tbody>
     </table>
    </TablaDesplazable>

    <PieTabla
     izquierda={empresasFiltradas.length > pagEmp.pageSize
      ? `Mostrando ${pagEmp.desde}-${pagEmp.hasta} de ${empresasFiltradas.length} empresas`
      : `${empresasFiltradas.length} ${empresasFiltradas.length === 1 ? "empresa" : "empresas"}`}
     derecha={
      <div style={{ display:"flex", alignItems:"center", gap:14, flexWrap:"wrap", justifyContent:"flex-end" }}>
      <Paginador total={empresasFiltradas.length} page={pagEmp.page} setPage={pagEmp.setPage} pageSize={pagEmp.pageSize} setPageSize={pagEmp.setPageSize}/>
      <button onClick={() => setActiveTabExterno && setActiveTabExterno("conductores")} style={{
       border:"none", background:"transparent", cursor:"pointer", fontFamily:"inherit",
       color:T.color.marca, fontSize:13, fontWeight:600, padding:0,
      }}>Ver todos los conductores &rarr;</button>
      </div>
     }
    />
   </section>

   {modales}
  </Pagina>
 );
}

export function ResumenTransportador({ pedidos, conductores, devoluciones = [], recogidas = [] }) {
 const esMovil = useEsMovil();
 const [gpsTick, setGpsTick] = useState(0);
 useEffect(() => { const actualizar = () => setGpsTick(n => n + 1); window.addEventListener('gps-actualizado', actualizar); return () => window.removeEventListener('gps-actualizado', actualizar); }, []);
 useEffect(() => { const t = setInterval(() => setGpsTick(n => n + 1), 10000); return () => clearInterval(t); }, []);
 const [selCond, setSelCond] = useState("");
 // Historial: con una fecha, los pedidos que el conductor despacho ese dia
 // (fecha_despacho), esten como esten hoy, para reimprimir ese resumen. Sin
 // fecha, lo que lleva en ruta ahora. Devoluciones y recogidas no guardan fecha
 // de despacho, asi que el historial es solo de pedidos.
 const [fechaHist, setFechaHist] = useState("");
 const condIds = [...new Set(pedidos.filter(p => p.conductor_id).map(p => p.conductor_id))];
 const condOpts = condIds.map(id => conductores.find(c => c.id === id)).filter(Boolean);
 const cond = conductores.find(c => String(c.id) === String(selCond));
 const delCond = (x) => String(x.conductor_id) === String(selCond);
 const misPeds = !selCond ? [] : fechaHist
  ? pedidos.filter(p => delCond(p) && String(p.fecha_despacho || "").slice(0, 10) === fechaHist)
  : pedidos.filter(p => delCond(p) && p.estado === "en_transito");
 const misDV = selCond && !fechaHist ? devoluciones.filter(d => delCond(d) && d.estado === "en_transito") : [];
 const misRC = selCond && !fechaHist ? recogidas.filter(r => delCond(r) && r.estado === "en_transito") : [];
 const fechaLarga = (dia) => new Date(`${dia}T12:00:00`).toLocaleDateString("es-CO", { day:"2-digit", month:"long", year:"numeric" });
 const totalCajas = misPeds.reduce((a, p) => a + (parseInt(p.cajas) || 0), 0);
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };
 const buttonBase = { border:`1px solid ${border}`, background:"#fff", color:"#111827", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" };

 const imprimir = () => {
  if (!cond) return;
  // Diseno del impreso: encabezado con las fechas a la derecha, datos del
  // conductor en una fila, la tabla y los totales al pie. Los margenes van dentro
  // del documento (encabezado y pie vacios que se repiten en cada hoja) para no
  // depender de lo elegido en el dialogo de impresion.
  const e = (v) => String(v ?? "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
  const dato = (etiqueta, valor, fuerte) => `<div class="dato"><div class="etq">${etiqueta}</div><div class="${fuerte ? "val fuerte" : "val"}">${e(valor) || "-"}</div></div>`;
  const fechas = fechaHist
   ? `<div>Despachados el <strong>${fechaLarga(fechaHist)}</strong></div><div>Reimpresión del ${fechaLarga(hoyLocal())}</div>`
   : `<div>En ruta al <strong>${fechaLarga(hoyLocal())}</strong></div>`;
  const filas = misPeds.map((p, i) => `<tr>
   <td class="num">${i + 1}</td><td class="fuerte nowrap">${e(p.guia_interna)}</td><td class="nowrap">${e(p.id)}</td><td class="nowrap">${e(p.factura)}</td>
   <td>${e(p.cliente)}</td><td>${e(p.ciudad_nombre)}</td><td>${e(p.direccion)}</td>
   <td class="der fuerte">${e(p.cajas || 0)}</td><td>${e(ESTADOS_PEDIDO[estadoVisible(p)]?.label || p.estado)}</td><td class="nowrap">${e(p.fecha_estimada)}</td></tr>`).join("");
  imprimirHTML(`<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"/><title>Resumen ${e(cond.nombre)}${fechaHist ? " " + fechaHist : ""}</title><style>
   *{box-sizing:border-box;margin:0;padding:0}
   body{font-family:Arial,Helvetica,sans-serif;color:#1f2430;font-size:12px}
   @page{size:A4;margin:0}
   .marco{width:100%;border-collapse:collapse}
   .marco>thead>tr>td,.marco>tfoot>tr>td,.marco>tbody>tr>td{border:none;padding:0}
   .marco .esp{height:14mm}
   .marco .cuerpo{padding:0 14mm}
   .cab{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;padding-bottom:14px;border-bottom:1.5px solid #1f2430}
   .marca{font-size:10px;font-weight:bold;letter-spacing:.14em;color:#3d4b66;margin-bottom:4px}
   h1{font-size:26px;font-weight:bold;color:#1f2430}
   .fechas{text-align:right;font-size:11.5px;color:#4b5263;line-height:1.7}
   .fechas strong{color:#1f2430}
   .datos{display:flex;justify-content:space-between;gap:16px;padding:16px 0;border-bottom:1px solid #d9dde5}
   .etq{font-size:9.5px;letter-spacing:.1em;color:#6b7280;text-transform:uppercase;margin-bottom:4px}
   .val{font-size:13px}
   .fuerte{font-weight:bold}
   table.ped{width:100%;border-collapse:collapse;margin-top:18px}
   .ped thead{display:table-header-group}
   .ped th{background:#edf0f5;font-size:9.5px;letter-spacing:.08em;text-transform:uppercase;text-align:left;color:#3d4452;padding:9px 8px}
   .ped td{padding:11px 8px;border-bottom:1px solid #e3e6ec;vertical-align:top;font-size:11.5px;line-height:1.4}
   .ped tr{page-break-inside:avoid}
   .num{color:#9a5a2b}
   .der{text-align:right}
   .nowrap{white-space:nowrap}
   .pie{display:flex;justify-content:flex-end;align-items:baseline;gap:30px;margin-top:14px;padding-top:12px;border-top:1.5px solid #1f2430}
   .pie span{font-size:9.5px;letter-spacing:.1em;color:#6b7280;text-transform:uppercase}
   .pie b{font-size:18px;margin-left:10px;color:#1f2430}
  </style></head><body><table class="marco"><thead><tr><td class="esp"></td></tr></thead><tfoot><tr><td class="esp"></td></tr></tfoot><tbody><tr><td class="cuerpo">
   <div class="cab"><div><div class="marca">SOMOS PRO TRACKING</div><h1>Resumen de Despachos</h1></div><div class="fechas">${fechas}</div></div>
   <div class="datos">${dato("Conductor", cond.nombre, true)}${dato("Placa", cond.placa, true)}${dato("Teléfono", cond.celular, true)}${dato("Empresa", cond.empresa)}${dato("NIT", cond.nit_proveedor)}</div>
   <table class="ped"><thead><tr><th>#</th><th>Guía interna</th><th>No. pedido</th><th>Factura</th><th>Cliente</th><th>Ciudad</th><th>Dirección</th><th class="der">Cajas</th><th>Estado</th><th>Fecha est.</th></tr></thead>
   <tbody>${filas || '<tr><td colspan="10" style="text-align:center;color:#6b7280">Sin pedidos</td></tr>'}</tbody></table>
   <div class="pie"><span>Total pedidos<b>${misPeds.length}</b></span><span>Total cajas<b>${totalCajas}</b></span></div>
  </td></tr></tbody></table></body></html>`, `Resumen ${cond.nombre}${fechaHist ? " " + fechaHist : ""}`);
 };

 const gpsCond = cond && window._gpsData ? window._gpsData[String(cond.id)] : null;
 const gpsFresco = gpsCond && !gpsCond.apagado && (Date.now() - gpsCond.ts) < 300000;

 // Disenio 26d: mismo calculo, en tarjetas numeradas; imprime con la misma funcion.
 if (esMovil) return (
  <Pagina>
   <ResumenMovil condOpts={condOpts} selCond={selCond} setSelCond={setSelCond} cond={cond} fechaHist={fechaHist} setFechaHist={setFechaHist}
    misPeds={misPeds} misDV={misDV} misRC={misRC} totalCajas={totalCajas} gpsFresco={gpsFresco} gpsApagado={gpsCond?.apagado} onImprimir={imprimir} />
  </Pagina>
 );

 return (
  <Pagina>
   <Encabezado
    titulo="Resumen transportador"
    descripcion="Pedidos, devoluciones y recogidas activas por conductor"
    acciones={
     <button onClick={imprimir} disabled={!cond} style={{ ...botonBarra, opacity: cond ? 1 : 0.5, cursor: cond ? "pointer" : "not-allowed" }}>
      <ClipboardList size={15} /> Imprimir resumen
     </button>
    }
   />

   <section style={{ ...tarjeta, padding:14, display:"flex", alignItems:"center", gap:12, flexWrap:"wrap" }}>
    <SelectFiltro valor={selCond} onChange={setSelCond} ancho={420}>
     <option value="">Seleccione un conductor</option>
     {condOpts.slice().sort((a,b)=>(a.nombre||"").localeCompare(b.nombre||"","es"))
      .map(c=><option key={c.id} value={c.id}>{c.nombre} - {c.placa || "sin placa"}</option>)}
    </SelectFiltro>
    <Segmentado valor={fechaHist ? "fecha" : "ruta"} onChange={v => setFechaHist(v === "fecha" ? (fechaHist || hoyLocal()) : "")}
     opciones={[["ruta", "En ruta ahora"], ["fecha", "Despachados el..."]]}/>
    {fechaHist && (
     <input type="date" value={fechaHist} min={FECHA_MIN} max={hoyLocal()} onChange={e => setFechaHist(e.target.value || hoyLocal())}
      aria-label="Fecha de despacho" style={{ padding:"8px 10px", border:`1px solid ${T.color.borde2}`, borderRadius:T.radio.control, fontSize:13, fontFamily:"inherit", color:T.color.tinta }}/>
    )}
   </section>

   {!cond ? (
    <section style={{ ...tarjeta, padding:48, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
     {condOpts.length === 0
      ? "No hay pedidos con conductor asignado."
      : "Selecciona un conductor para ver lo que lleva en ruta."}
    </section>
   ) : (
    <>
     <Indicadores items={[
      { label: fechaHist ? `Despachados el ${fechaHist}` : "Pedidos en transito", valor:misPeds.length, color:T.color.marca, destacado:true },
      { label:"Cajas", valor:totalCajas, color:T.color.neutroPunto },
      { label:"Devoluciones", valor:misDV.length, color:T.color.infoPunto },
      { label:"Recogidas", valor:misRC.length, color:T.color.bienPunto },
     ]}/>

     <section style={{ ...tarjeta, padding:16, display:"flex", alignItems:"center", gap:14, flexWrap:"wrap" }}>
      <span style={{
       width:40, height:40, borderRadius:T.radio.pastilla, flexShrink:0,
       background:T.color.marcaAvatar, color:T.color.marca,
       display:"grid", placeItems:"center", fontSize:13, fontWeight:800,
      }}>
       {(cond.nombre||"?").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}
      </span>
      <div style={{ minWidth:0 }}>
       <div style={{ fontSize:15, fontWeight:700, color:T.color.tinta }}>{cond.nombre}</div>
       <div style={{ ...mono, marginTop:2 }}>
        {cond.placa || "sin placa"}{cond.cedula ? `  ·  CC ${cond.cedula}` : ""}
       </div>
      </div>
      <span style={{
       marginLeft:"auto", display:"inline-flex", alignItems:"center", gap:7,
       padding:"4px 11px", borderRadius:T.radio.pastilla,
       background: gpsFresco ? T.color.bienSuave : T.color.neutroSuave,
       color: gpsFresco ? T.color.bien : T.color.tinta3, fontSize:12, fontWeight:600,
      }}>
       <span style={{ width:6, height:6, borderRadius:3, background: gpsFresco ? T.color.bienPunto : T.color.neutroPunto }}/>
       {gpsCond?.apagado ? "GPS apagado por el conductor" : gpsFresco ? "GPS activo" : gpsCond ? "Última ubicación conocida" : "Sin reporte GPS"}
      </span>
     </section>

     {[
      { titulo: fechaHist ? `Pedidos despachados el ${fechaLarga(fechaHist)}` : "Pedidos en transito", filas:misPeds, tipo:"pedido" },
      ...(fechaHist ? [] : [
       { titulo:"Devoluciones asignadas", filas:misDV, tipo:"devolucion" },
       { titulo:"Recogidas asignadas", filas:misRC, tipo:"recogida" },
      ]),
     ].map(bloque => (
      <section key={bloque.titulo} style={{ ...tarjeta, overflow:"hidden" }}>
       <div style={{
        display:"flex", alignItems:"center", gap:10,
        padding:"13px 18px", borderBottom:`1px solid ${T.color.borde}`,
       }}>
        <span style={{ ...T.texto.tarjeta }}>{bloque.titulo}</span>
        <span style={{
         fontSize:12, fontWeight:700, padding:"2px 9px", borderRadius:T.radio.pastilla,
         background: bloque.filas.length ? T.color.marcaSuave : T.color.neutroSuave,
         color: bloque.filas.length ? T.color.marca : T.color.tinta4,
        }}>{bloque.filas.length}</span>
       </div>
       {bloque.filas.length === 0 ? (
        <div style={{ padding:28, textAlign:"center", color:T.color.tinta3, fontSize:13.5 }}>
         {fechaHist ? "Este conductor no despacho pedidos ese dia." : "Nada asignado en este momento."}
        </div>
       ) : (
        <TablaDesplazable>
         <table style={{ width:"100%", borderCollapse:"collapse", minWidth:560 }}>
          <thead>
           <tr>
            <th style={th}>{bloque.tipo === "pedido" ? "Pedido" : "Guia"}</th>
            <th style={th}>{bloque.tipo === "pedido" ? "Cliente" : "Ciudad"}</th>
            <th style={th}>Destino</th>
            <th style={{...th, textAlign:"right"}}>{bloque.tipo === "pedido" ? "Cajas" : "Unidades"}</th>
           </tr>
          </thead>
          <tbody>
           {bloque.filas.map(x => (
            <tr key={x.id}>
             <td style={td}><span style={chipMono}>{x.guia_interna || x.guia || x.id}</span></td>
             <td style={td}>{x.cliente || x.ciudad_nombre || x.ciudad_recogida_nombre || "-"}</td>
             <td style={td}>
              <div>{x.ciudad_nombre || x.ciudad_entrega_nombre || "-"}</div>
              <div style={{ ...T.texto.meta, color:T.color.tinta3 }}>
               {x.direccion || x.dir_entrega || x.dir_recogida || ""}
              </div>
             </td>
             <td style={tdCifra}>{x.cajas || x.unidades || 0}</td>
            </tr>
           ))}
          </tbody>
         </table>
        </TablaDesplazable>
       )}
      </section>
     ))}
    </>
   )}
  </Pagina>
 );
}
export function Ciudades({ ciudades, pedidos = [], showToast, recargar }) {
 const esMovil = useEsMovil();
 const [modNueva,setModNueva]=useState(false);
 const [modCSV,setModCSV]=useState(false);
 const [busq,setBusq]=useState("");
 const [form,setForm]=useState({code:"",name:""});

 const guardar=async()=>{
  if(!form.code.trim()||!form.name.trim()){showToast("Codigo DANE y nombre son obligatorios","error");return;}
  if(ciudades.find(c=>c.code===normalizarDane(form.code))){showToast("Ya existe esa ciudad","error");return;}
  if(supabase){ await supabase.from('ciudades').upsert({code:normalizarDane(form.code),name:form.name.trim()},{onConflict:'code'}); if(recargar) await recargar(); }
  setModNueva(false);setForm({code:"",name:""});
  showToast(" Ciudad registrada","success");
 };

 const filt=ciudades.filter(c=>!busq||c.name.toLowerCase().includes(busq.toLowerCase())||c.code.includes(busq));
 const pagC = usePaginacion(filt.length);
 useEffect(() => { pagC.setPage(1); }, [busq]);
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };
 const buttonBase = { border:`1px solid ${border}`, background:"#fff", color:"#111827", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" };
 const primaryButton = { ...buttonBase, background:"#6d42d8", borderColor:"#6d42d8", color:"#fff" };

 const usosCiudad = (code) => (pedidos || []).filter(p => p.ciudad_codigo === code).length;

 // Los formularios de crear e importar son los mismos en las dos vistas.
 const modales = (<>
  {modNueva&&(
   <ModalForm
    titulo="Nueva ciudad / municipio"
    descripcion="Se agrega al catalogo DANE del sistema"
    onClose={()=>setModNueva(false)}
    onPrimario={guardar}
    textoPrimario="Guardar ciudad"
   >
    <Texto label="Codigo DANE" obligatorio mono valor={form.code}
     onChange={v=>setForm(p=>({...p,code:v}))} placeholder="05045" />
    <Texto label="Nombre del municipio" obligatorio valor={form.name}
     onChange={v=>setForm(p=>({...p,name:v}))} placeholder="Apartado" />
   </ModalForm>
  )}
  {modCSV&&(
   <ModalCSVCiudades onClose={()=>setModCSV(false)} onImportar={async (nuevas)=>{
    for(const c of nuevas){
     await supabase.from('ciudades').upsert({code:normalizarDane(c.code),name:c.name},{onConflict:'code'});
    }
    setModCSV(false);
    showToast(` ${nuevas.length} ciudad(es) importada(s)`,"success");
    if(recargar) await recargar();
   }} />
  )}
 </>);

 // Disenio 26c.
 if (esMovil) return (
  <Pagina>
   <CiudadesMovil ciudades={ciudades||[]} usos={usosCiudad}
    onNueva={()=>{setForm({code:"",name:""});setModNueva(true);}} onImportar={()=>setModCSV(true)} />
   {modales}
  </Pagina>
 );

 return (
  <Pagina>
   <Encabezado
    titulo="Ciudades / DANE"
    descripcion="Catalogo de municipios con su codigo DANE"
    acciones={<>
     <button onClick={()=>setModCSV(true)} style={botonBarra}><Upload size={15}/> Importar CSV</button>
     <button onClick={()=>{setForm({code:"",name:""});setModNueva(true);}} style={botonPrincipal}>
      <Plus size={16}/> Nueva ciudad
     </button>
    </>}
   />

   <Indicadores items={[
    { label:"Ciudades", valor:(ciudades||[]).length, color:T.color.marca, destacado:true },
    { label:"Con pedidos", valor:(ciudades||[]).filter(c=>usosCiudad(c.code)>0).length, color:T.color.bienPunto },
    { label:"Sin usar", valor:(ciudades||[]).filter(c=>usosCiudad(c.code)===0).length, color:T.color.neutroPunto },
   ]}/>

   <section style={{ ...tarjeta, overflow:"hidden" }}>
    <BarraFiltros derecha={`${filt.length} de ${(ciudades||[]).length} · orden A-Z`}>
     <Buscador valor={busq} onChange={setBusq} placeholder="Buscar ciudad o codigo DANE" ancho={300}/>
    </BarraFiltros>

    {filt.length === 0 ? (
     <div style={{ padding:48, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
      {(ciudades||[]).length === 0 ? "Sin ciudades registradas." : "Ninguna ciudad coincide con la busqueda."}
     </div>
    ) : (
     <TablaDesplazable>
      <table style={{ width:"100%", borderCollapse:"collapse" }}>
       <thead>
        <tr>
         <th style={th}>Municipio</th>
         <th style={th}>Codigo DANE</th>
         <th style={{...th, textAlign:"right"}}>Pedidos</th>
        </tr>
       </thead>
       <tbody>
        {pagC.cortar(filt.slice().sort((a,b)=>(a.name||"").localeCompare(b.name||"","es",{sensitivity:"base"}))).map(c => (
         <tr key={c.code}>
          <td style={{ ...td, fontWeight:600, color:T.color.tinta }}>{c.name}</td>
          <td style={td}><span style={chipMono}>{c.code}</span></td>
          <td style={tdCifra}>{usosCiudad(c.code)}</td>
         </tr>
        ))}
       </tbody>
      </table>
     </TablaDesplazable>
    )}
    {filt.length > 0 && (
     <PieTabla izquierda={`Mostrando ${pagC.desde}-${pagC.hasta} de ${filt.length} ciudades`}
      derecha={<Paginador total={filt.length} page={pagC.page} setPage={pagC.setPage} pageSize={pagC.pageSize} setPageSize={pagC.setPageSize}/>}/>
    )}
   </section>

   {modales}
  </Pagina>
 );
}

// Paqueterias (gestin) 

function ModalCSVCiudades({ onClose, onImportar }) {
 const [txt, setTxt]  = useState("");
 const [prev, setPrev] = useState([]);
 const [err, setErr]  = useState("");
 const fileRef = useRef(null);
 const [nombreArchivo, setNombreArchivo] = useState("");

 const CABECERA = "code,name";
 const EJEMPLO = "05001,Medelln\n76001,Cali\n11001,Bogot D.C.";

 const leerArchivo = async (file) => {
  if (!file) return;
  setNombreArchivo(file.name);
  try {
   const texto = await leerTextoCsv(file);
   setTxt(texto);
   setPrev(parsear(texto));
   setErr("");
  } catch(ex) { setErr(ex.message); setPrev([]); }
 };

 const parsear = (texto) => {
  const filas = filasCsv(texto);
  if (filas.length < 2) throw new Error("Se necesitan encabezado y al menos una fila.");
  const hdrs = filas[0].map(h => h.toLowerCase());
  const codeIdx = hdrs.indexOf("code");
  const nameIdx = hdrs.indexOf("name");
  if (codeIdx === -1 || nameIdx === -1) throw new Error("El CSV debe tener columnas 'code' y 'name'.");
  return filas.slice(1).map(cols => {
   return { code: cols[codeIdx]||"", name: cols[nameIdx]||"" };
  }).filter(c => c.code && c.name);
 };

 return (
  <Modal title="Importar Ciudades / Codigos DANE" onClose={onClose} wide>
   <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
    <div style={{ background:"#fffbeb", borderRadius:10, padding:12, fontSize:13, color:"#92400e" }}>
     <strong>Columnas requeridias:</strong> <code>code</code> (cdigo DANE) y <code>name</code> (nombre del municipio)
    </div>
    <Btn size="sm" variant="success" onClick={()=>descargarCSV("plantilla_ciudades.csv", CABECERA, EJEMPLO)}>
      Descargar Plantilla CSV
    </Btn>
    <div
     style={{ border:`2px dashed ${P[300]}`, borderRadius:12, padding:"20px 16px", textAlign:"center", cursor:"pointer", background: nombreArchivo ? "#f0fdf4" : P[50] }}
     onClick={() => fileRef.current && fileRef.current.click()}
     onDragOver={e => e.preventDefault()}
     onDrop={e => { e.preventDefault(); leerArchivo(e.dataTransfer.files[0]); }}
    >
     <div style={{ fontSize:32, marginBottom:8 }}></div>
     {nombreArchivo
      ? <div style={{ color:"#059669", fontWeight:700, fontSize:14 }}> {nombreArchivo}</div>
      : <div style={{ fontWeight:700, color:P[700] }}>Haz clic para seleccionar el archivo CSV</div>
     }
    </div>
    <input ref={fileRef} type="file" accept=".csv,.txt" style={{ display:"none" }}
     onChange={e => leerArchivo(e.target.files[0])} />

    <details style={{ fontSize:13 }}>
     <summary style={{ cursor:"pointer", color:P[600], fontWeight:600 }}>Tambin puedes pegar el texto</summary>
     <textarea value={txt} onChange={e=>{setTxt(e.target.value);setNombreArchivo("");}} rows={4}
      style={{ ...iSt, fontFamily:"monospace", fontSize:11, resize:"vertical", marginTop:8 }}
      placeholder="code,name&#10;05001,Medelln&#10;76001,Cali"/>
     <Btn size="sm" variant="secondary" style={{marginTop:6}}
      onClick={()=>{try{setPrev(parsear(txt));setErr("");}catch(e){setErr(e.message);setPrev([]);}}}>
       Previsualizar
     </Btn>
    </details>

    {err && <p style={{ color:"#dc2626", background:"#fef2f2", padding:"8px 12px", borderRadius:8, fontSize:13, margin:0 }}> {err}</p>}

    {prev.length > 0 && (
     <div style={{ background:"#f0fdf4", borderRadius:10, padding:14, border:"1px solid #86efac", maxHeight:160, overflowY:"auto" }}>
      <p style={{ margin:"0 0 8px", fontWeight:700, color:"#15803d", fontSize:13 }}> {prev.length} ciudad(es) lista(s):</p>
      {prev.slice(0,10).map((c,i) => (
       <div key={i} style={{ fontSize:12, color:"#334155" }}> <strong>{c.code}</strong> {c.name}</div>
      ))}
      {prev.length > 10 && <div style={{fontSize:11,color:"#94a3b8"}}>...y {prev.length-10} ms</div>}
     </div>
    )}

    <div style={{ display:"flex", gap:10, justifyContent:"flex-end" }}>
     <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
     <Btn disabled={prev.length===0} onClick={()=>onImportar(prev)}> Importar ({prev.length})</Btn>
    </div>
   </div>
  </Modal>
 );
}

function MisPedidosConductor({ pedidos, user, conductores, ciudades, promesas = [], showToast, recargar }) {
 const esMovil = useEsMovil();
 const [modDet,  setModDet]  = useState(null);
 const [modFotos, setModFotos] = useState(null); // pedido para cargar soportes
 const [novedad,  setNovedad]  = useState(false);
 // Solo en el celular (disenio 15 y 18): la pestania, la busqueda, el pedido
 // abierto en el detalle del conductor, la guia y lo que el detalle ya eligio
 // (fotos, novedad, motivo) para que el flujo de entrega arranque con eso.
 const [pestana,  setPestana]  = useState("pendientes");
 const [busqCond, setBusqCond] = useState("");
 const [detCond,  setDetCond]  = useState(null);
 const [guiaCond, setGuiaCond] = useState(null);
 const [entregaInicial, setEntregaInicial] = useState(null);
 const [reordenando, setReordenando] = useState(false);
 const condId = user.conductor_db_id || user.id;
 const rutaCond = useRutaConductor(condId);
 const misPeds = pedidos.filter(p => String(p.conductor_id) === String(condId));
 // Por urgencia de la promesa, salvo lo que el conductor ordeno a mano.
 const activos = ordenarRuta(
  misPeds.filter(p => ["en_transito","sin_asignar"].includes(p.estado)),
  rutaCond.ruta, promesas || []);
 const completados = misPeds.filter(p => ["entregado","novedad"].includes(p.estado));
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };
 const thStyle = { padding:"14px 16px", textAlign:"left", borderBottom:`1px solid ${border}`, color:"#6b7280", fontSize:12, textTransform:"uppercase", whiteSpace:"nowrap" };
 const tdStyle = { padding:"16px", borderBottom:`1px solid ${border}`, verticalAlign:"middle" };

 const marcarEntregado = async (pedido, fotos, conNovedad, extra = {}) => {
  if (["entregado","novedad"].includes(pedido.estado)) {
   showToast("No se puede modificar un pedido que ya fue entregado", "error");
   setModFotos(null);
   return;
  }
  const hoy = hoyLocal();
  const nombres = fotos.map((_,i)=>`soporte_${pedido.id}_${i+1}.jpg`);
  const estadoFinal = conNovedad ? "novedad" : "entregado";
  let soportesPrevios = Array.isArray(pedido.soportes_data) ? pedido.soportes_data : [];
  if (soportesPrevios.length === 0 && (pedido.soportes||[]).length > 0) {
   try { soportesPrevios = await cargarSoportesPedido(pedido.id); } catch(e) { soportesPrevios = []; }
  }
  const cambios = {
   soportes: [...(pedido.soportes||[]),...nombres],
   soportes_data: [...soportesPrevios,...fotos],
   estado: estadoFinal,
   fecha_real: hoy,
   novedad: conNovedad,
  };
  // Quien recibio y donde. Van aparte porque son columnas nuevas: si la base
  // todavia no las tiene (docs/pedidos_entrega.sql sin correr), la entrega se
  // guarda igual sin ellas en vez de fallar entera.
  const extras = {};
  for (const [k, v] of Object.entries(extra)) {
   if (v !== null && v !== undefined && v !== "") extras[k] = v;
  }
  try {
   let { error: e1 } = await supabase.from("pedidos")
    .update({ ...cambios, ...extras }).eq("id", pedido.id);
   if (e1 && /column .* does not exist|could not find the .* column/i.test(e1.message || "")) {
    showToast("Falta correr docs/pedidos_entrega.sql: se guarda la entrega sin los datos de quien recibe","warning");
    ({ error: e1 } = await supabase.from("pedidos").update(cambios).eq("id", pedido.id));
   }
   if (e1 && e1.message && e1.message.includes('too large')) {
    await supabase.from("pedidos").update({
     estado: estadoFinal, fecha_real: hoy, novedad: conNovedad, soportes: cambios.soportes,
    }).eq("id", pedido.id);
    showToast("Estado guardado pero fotos muy pesadas - usa imagenes mas pequenas", "warning");
   } else if (e1) {
    showToast("Error guardando: "+e1.message, "error"); return;
   } else {
    showToast(`Entrega registrada - ${fotos.length} soporte(s) - Estado: ${estadoFinal==="entregado"?"Entregado":"Con Novedad"}`, "success");
   }
  } catch(e) {
   showToast("Error de conexion. Revisa tu internet e intenta de nuevo.", "error"); return;
  }
  setModFotos(null);
  if (recargar) await recargar();
 };

 // Los modales son los mismos en las dos versiones: se arman una vez y se
 // dibujan en la que toque.
 const modales = (
  <>
    {/* Modal detalle (solo lectura) */}
    {modDet&&<ModalDetalle pedido={modDet} conductores={conductores} ciudades={ciudades} transportistas={[]}
     onClose={()=>setModDet(null)} setPedidos={()=>{}} showToast={showToast} canEdit={false} canDeliver/>}
 
    {/* Modal cargar soportes de entrega */}
    {modFotos && esMovil && (
     <RegistrarEntregaMovil
      pedido={modFotos}
      promesa={(promesas || []).find(x => x.ciudad_codigo === modFotos.ciudad_codigo)}
      fotosInicial={entregaInicial?.fotos || []}
      novedadInicial={!!entregaInicial?.conNovedad}
      observacionesInicial={entregaInicial?.observaciones || ""}
      onConfirmar={async ({ fotos, conNovedad, ...datos }) => {
       await marcarEntregado(modFotos, fotos, conNovedad, datos);
       setEntregaInicial(null);
       setDetCond(null);
      }}
      onClose={() => { setModFotos(null); setEntregaInicial(null); }}
     />
    )}
 
    {modFotos && !esMovil && (
     <Modal title={`Registrar Entrega - ${modFotos.guia_interna||modFotos.id}`} onClose={()=>setModFotos(null)} wide>
      <div style={{display:"flex",flexDirection:"column",gap:16}}>
       {/* Info pedido */}
       <div style={{background:P[50],borderRadius:10,padding:14}}>
        <div style={{fontWeight:700,color:P[800],marginBottom:4}}>{modFotos.cliente}</div>
        <div style={{fontSize:13,color:"#64748b"}}>Direccion: {modFotos.direccion} - {modFotos.ciudad_nombre}</div>
        <div style={{fontSize:13,color:"#64748b"}}>Factura: {modFotos.factura} - {modFotos.cajas} cajas</div>
       </div>
 
       {/* Checkbox novedad */}
       <div style={{display:"flex",alignItems:"center",gap:10,background:novedad?"#fef2f2":P[50],borderRadius:10,padding:"12px 16px",cursor:"pointer",border:`2px solid ${novedad?"#dc2626":P[200]}`}}
        onClick={()=>setNovedad(!novedad)}>
        <div style={{width:22,height:22,borderRadius:5,border:`2px solid ${novedad?"#dc2626":P[400]}`,background:novedad?"#dc2626":"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
         {novedad&&<span style={{color:"#fff",fontSize:14,fontWeight:900}}></span>}
        </div>
        <div>
         <div style={{fontWeight:700,color:novedad?"#dc2626":P[800],fontSize:14}}>Entrega con Novedad</div>
         <div style={{fontSize:12,color:"#94a3b8"}}>Marca esto si hubo algun inconveniente en la entrega</div>
        </div>
       </div>
 
       {/* Cargador de fotos */}
       <CargadorFotos
        pedido={modFotos}
        onGuardar={(fotos)=>marcarEntregado(modFotos, fotos, novedad)}
        onClose={()=>setModFotos(null)}
        showToast={showToast}
       />
      </div>
     </Modal>
    )}
  </>
 );

 // En el celular (disenio 15): solo lo suyo, en tarjetas orientadas a la ruta,
 // con el avance del dia y tres pestanias por estado. Sin indicadores globales
 // ni crear: eso es de la central.
 // Las cerradas, de la mas reciente a la mas vieja: es lo que dice la linea de
 // resumen y lo que el conductor espera al revisar lo que ya hizo.
 const masReciente = (a, b) => String(b.fecha_real || "").localeCompare(String(a.fecha_real || ""));
 const entregados = misPeds.filter(p => p.estado === "entregado").sort(masReciente);
 const conNovedad = misPeds.filter(p => p.estado === "novedad").sort(masReciente);
 const promesaDe = (p) => (promesas || []).find(x => x.ciudad_codigo === p.ciudad_codigo);
 const coincide = (p) => {
  const q = busqCond.trim().toLowerCase();
  if (!q) return true;
  return [p.id, p.guia_interna, p.cliente, p.factura].some(v => String(v || "").toLowerCase().includes(q));
 };
 const lista = (pestana === "pendientes" ? activos : pestana === "entregadas" ? entregados : conNovedad).filter(coincide);
 const cajasDe = (xs) => xs.reduce((n, p) => n + (Number(p.cajas) || 0), 0);
 const abrirEntrega = (p, inicial) => { setEntregaInicial(inicial || null); setModFotos(p); setNovedad(false); };
 const paradaDe = (p) => activos.findIndex(x => x.id === p.id) + 1;

 if (esMovil) return (
  <Pagina>
   <CabeceraConductor user={user} sobre={fechaLarga()} titulo="Mis entregas" />
   <ProgresoRuta hechas={entregados.length} total={misPeds.length} placa={user.placa} />
   <BuscadorConductor valor={busqCond} onChange={setBusqCond} placeholder="Buscar pedido o cliente" />
   <Pestanas valor={pestana} onChange={setPestana} opciones={[
    { clave: "pendientes", label: "Pendientes", n: activos.length },
    { clave: "entregadas", label: "Entregadas", n: entregados.length },
    { clave: "novedad", label: "Novedad", n: conNovedad.length },
   ]}/>

   <LineaResumen
    izquierda={`${lista.length} ${pestana === "pendientes" ? "pendientes" : pestana === "entregadas" ? "entregadas" : "con novedad"} · ${cajasDe(lista)} cajas`}
    derecha={pestana !== "pendientes" ? "Mas reciente"
     : rutaCond.disponible && !busqCond && activos.length > 1 && !reordenando ? (
      <button onClick={() => setReordenando(true)} style={{
       border: "none", background: "transparent", padding: 0, cursor: "pointer", fontFamily: "inherit",
       fontSize: 12, fontWeight: 600, color: T.color.marca,
      }}>{rutaCond.aMano ? "Tu orden · cambiar" : "Por promesa · reordenar"}</button>
     ) : rutaCond.aMano ? "Tu orden" : "Por promesa"} />

   {pestana === "pendientes" && reordenando ? (
    <ReordenarRuta
     pedidos={activos}
     aMano={rutaCond.aMano}
     onCancelar={() => setReordenando(false)}
     onGuardar={async orden => {
      const e = await rutaCond.guardar(orden);
      if (e) showToast("No se pudo guardar el orden: " + e.message, "error");
      else { showToast("Orden de ruta guardado", "success"); setReordenando(false); }
     }}
     onRestablecer={async () => {
      const e = await rutaCond.restablecer();
      if (e) showToast("No se pudo restablecer: " + e.message, "error");
      else { showToast("La ruta vuelve al orden por promesa", "info"); setReordenando(false); }
     }}
    />
   ) : lista.length === 0 ? (
    <ListaVacia>
     {busqCond ? "Ningun pedido coincide con la busqueda."
      : pestana === "pendientes" ? "No tienes pedidos pendientes. Ruta terminada."
      : pestana === "entregadas" ? "Aun no tienes pedidos entregados."
      : "Sin pedidos con novedad."}
    </ListaVacia>
   ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
     {lista.map((p, i) => pestana === "pendientes"
      ? <TarjetaEntrega key={p.id} pedido={p} parada={paradaDe(p)} actual={i === 0 && !busqCond}
         promesa={promesaDe(p)} onAbrir={setDetCond} />
      : <TarjetaEntregada key={p.id} pedido={p} onAbrir={setDetCond}
         onSoporte={x => verPDFSoportes(x, showToast)} />
     )}
    </div>
   )}

   {detCond && (
    <DetallePedidoConductor
     pedido={pedidos.find(x => x.id === detCond.id) || detCond}
     parada={paradaDe(detCond) || null}
     totalParadas={activos.length}
     promesa={promesaDe(detCond)}
     onCerrar={() => setDetCond(null)}
     onGuia={() => setGuiaCond(detCond)}
     onVerSoportes={x => verPDFSoportes(x, showToast)}
     onEntregar={inicial => abrirEntrega(detCond, inicial)}
    />
   )}
   {guiaCond && <GuiaImprimible pedido={guiaCond} conductores={conductores} ciudades={ciudades} onClose={() => setGuiaCond(null)} />}

   {modales}
  </Pagina>
 );

 return (
  <div style={{ minHeight:"100%", background:"#fafafa", margin:"-28px -24px", color:"#111827" }}>
   <header style={{ background:"#fff", borderBottom:`1px solid ${border}`, padding:"16px 32px" }}>
    <h1 style={{ margin:0, fontSize:22, lineHeight:1.2, fontWeight:850 }}>Mis Pedidos</h1>
    <p style={{ margin:"5px 0 0", color:"#6b7280", fontSize:14 }}>Pedidos asignados para entrega</p>
   </header>

   <main style={{ maxWidth:1216, margin:"0 auto", padding:"24px 24px 42px", display:"flex", flexDirection:"column", gap:18 }}>
    <section style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))", gap:14 }}>
     <div style={{ ...cardStyle, padding:18 }}>
      <div style={{ color:"#6b7280", fontSize:12, textTransform:"uppercase", fontWeight:800 }}>Total asignados</div>
      <div style={{ fontSize:30, fontWeight:900, marginTop:8 }}>{misPeds.length}</div>
     </div>
     <div style={{ ...cardStyle, padding:18 }}>
      <div style={{ color:"#6b7280", fontSize:12, textTransform:"uppercase", fontWeight:800 }}>Activos</div>
      <div style={{ fontSize:30, fontWeight:900, color:"#6d42d8", marginTop:8 }}>{activos.length}</div>
     </div>
     <div style={{ ...cardStyle, padding:18 }}>
      <div style={{ color:"#6b7280", fontSize:12, textTransform:"uppercase", fontWeight:800 }}>Entregados</div>
      <div style={{ fontSize:30, fontWeight:900, color:"#059669", marginTop:8 }}>{completados.length}</div>
     </div>
     <div style={{ ...cardStyle, padding:18 }}>
      <div style={{ color:"#6b7280", fontSize:12, textTransform:"uppercase", fontWeight:800 }}>Vehiculo</div>
      <div style={{ fontSize:18, fontWeight:850, marginTop:10 }}>{user.placa || "Sin placa"}</div>
      <div style={{ color:"#6b7280", fontSize:12, marginTop:3 }}>{user.nombre}</div>
     </div>
    </section>

    <section style={{ ...cardStyle, padding:0, overflow:"hidden" }}>
     <div style={{ padding:"16px 18px", borderBottom:`1px solid ${border}`, display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, flexWrap:"wrap" }}>
      <div>
       <h2 style={{ margin:0, fontSize:16, fontWeight:850 }}>Pedidos activos</h2>
       <p style={{ margin:"4px 0 0", color:"#6b7280", fontSize:13 }}>Registra la entrega desde esta lista.</p>
      </div>
      <span style={{ background:"#f0eef9", color:"#4f2ca8", borderRadius:999, padding:"5px 10px", fontSize:12, fontWeight:800 }}>{activos.length} activos</span>
     </div>

     {activos.length===0 ? (
      <div style={{ padding:42, textAlign:"center", color:"#9ca3af" }}>No tienes pedidos activos por el momento.</div>
     ) : (
      <TablaDesplazable>
       <table style={{ width:"100%", borderCollapse:"collapse", fontSize:14 }}>
        <thead>
         <tr>
          <th style={thStyle}>No. pedido</th>
          <th style={thStyle}>Cliente</th>
          <th style={thStyle}>Ciudad / direccion</th>
          <th style={thStyle}>Cajas</th>
          <th style={thStyle}>Fecha estimada</th>
          <th style={thStyle}>Estado</th>
          <th style={{ ...thStyle, textAlign:"right" }}>Acciones</th>
         </tr>
        </thead>
        <tbody>
         {activos.map(p=>(
          <tr key={p.id}>
           <td style={tdStyle}>
            <div style={{ fontWeight:900, color:"#4f2ca8", fontFamily:"monospace" }}>{p.guia_interna||p.id}</div>
            <div style={{ color:"#6b7280", fontSize:12, fontFamily:"monospace", marginTop:2 }}>{p.factura}</div>
           </td>
           <td style={tdStyle}>{p.cliente}</td>
           <td style={tdStyle}>
            <div>{p.ciudad_nombre}</div>
            <div style={{ color:"#6b7280", fontSize:12, marginTop:2 }}>{p.direccion}</div>
           </td>
           <td style={{ ...tdStyle, fontWeight:850 }}>{p.cajas}</td>
           <td style={tdStyle}>{p.fecha_estimada || "Pendiente"}</td>
           <td style={tdStyle}><Badge estado={p.estado}/></td>
           <td style={{ ...tdStyle, textAlign:"right" }}>
            <div style={{ display:"flex", justifyContent:"flex-end", gap:8, flexWrap:"wrap" }}>
             <Btn size="sm" variant="secondary" onClick={()=>setModDet(p)}>Ver</Btn>
             <Btn size="sm" variant="success" onClick={()=>{setModFotos(p);setNovedad(false);}}>Registrar Entrega</Btn>
            </div>
           </td>
          </tr>
         ))}
        </tbody>
       </table>
      </TablaDesplazable>
     )}
    </section>

    <section style={{ ...cardStyle, padding:0, overflow:"hidden" }}>
     <div style={{ padding:"16px 18px", borderBottom:`1px solid ${border}`, display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, flexWrap:"wrap" }}>
      <div>
       <h2 style={{ margin:0, fontSize:16, fontWeight:850 }}>Entregados</h2>
       <p style={{ margin:"4px 0 0", color:"#6b7280", fontSize:13 }}>Historial de pedidos cerrados.</p>
      </div>
      <span style={{ background:"#ecfdf5", color:"#047857", borderRadius:999, padding:"5px 10px", fontSize:12, fontWeight:800 }}>{completados.length} cerrados</span>
     </div>

     {completados.length===0 ? (
      <div style={{ padding:30, textAlign:"center", color:"#9ca3af" }}>Aun no tienes pedidos entregados.</div>
     ) : (
      <TablaDesplazable>
       <table style={{ width:"100%", borderCollapse:"collapse", fontSize:14 }}>
        <thead>
         <tr>
          <th style={thStyle}>No. pedido</th>
          <th style={thStyle}>Cliente</th>
          <th style={thStyle}>Ciudad</th>
          <th style={thStyle}>Fecha real</th>
          <th style={thStyle}>Estado</th>
          <th style={{ ...thStyle, textAlign:"right" }}>Soportes</th>
         </tr>
        </thead>
        <tbody>
         {completados.map(p=>(
          <tr key={p.id}>
           <td style={tdStyle}>
            <div style={{ fontWeight:900, color:"#059669", fontFamily:"monospace" }}>{p.guia_interna||p.id}</div>
            <div style={{ color:"#6b7280", fontSize:12, fontFamily:"monospace", marginTop:2 }}>{p.factura}</div>
           </td>
           <td style={tdStyle}>{p.cliente}</td>
           <td style={tdStyle}>{p.ciudad_nombre}</td>
           <td style={tdStyle}>{p.fecha_real || "Pendiente"}</td>
           <td style={tdStyle}><Badge estado={p.estado}/></td>
           <td style={{ ...tdStyle, textAlign:"right" }}>
            {(p.soportes||p.soportes_data||[]).length>0 ? (
             <Btn size="sm" variant="success" onClick={()=>verPDFSoportes(p, showToast)}>
              Soportes ({(p.soportes||p.soportes_data||[]).length})
             </Btn>
            ) : (
             <span style={{ color:"#9ca3af", fontSize:13 }}>Sin soportes</span>
            )}
           </td>
          </tr>
         ))}
        </tbody>
       </table>
      </TablaDesplazable>
     )}
    </section>
   </main>

   {modales}
  </div>
 );
}

// Disenio 16a. Tres pestanias por estado y busqueda; la tarjeta trae el motivo
// visible, porque es lo que el conductor verifica al recoger.
function MisDevolucionesConductor({ devoluciones = [], user }) {
 const [pestana, setPestana] = useState("transito");
 const [busq, setBusq] = useState("");
 const condId = user.conductor_db_id || user.id;
 const items = devoluciones.filter(d => String(d.conductor_id) === String(condId));
 const enTransito = items.filter(d => ["sin_asignar", "pendiente", "en_transito"].includes(d.estado));
 const completadas = items.filter(d => d.estado === "entregado");
 const conNovedad = items.filter(d => d.estado === "novedad" || d.novedad);
 const q = busq.trim().toLowerCase();
 const lista = (pestana === "transito" ? enTransito : pestana === "completadas" ? completadas : conNovedad)
  .filter(d => !q || [d.guia, d.factura, d.pedido_ref, d.dir_recogida].some(v => String(v || "").toLowerCase().includes(q)));
 const uds = lista.reduce((n, d) => n + (Number(d.unidades) || 0), 0);
 return (
  <Pagina>
   <CabeceraConductor user={user} sobre="Asignadas a tu ruta" titulo="Mis devoluciones" />
   <BuscadorConductor valor={busq} onChange={setBusq} placeholder="Buscar devolucion, factura o pedido" />
   <Pestanas valor={pestana} onChange={setPestana} opciones={[
    { clave: "transito", label: "En transito", n: enTransito.length },
    { clave: "completadas", label: "Completadas", n: completadas.length },
    { clave: "novedad", label: "Novedad", n: conNovedad.length },
   ]}/>
   <LineaResumen izquierda={`${lista.length} ${pestana === "transito" ? "en transito" : pestana === "completadas" ? "completadas" : "con novedad"} · ${uds} uds`} derecha="Mas reciente" />
   {lista.length === 0 ? (
    <ListaVacia>{q ? "Ninguna devolucion coincide." : "No tienes devoluciones aqui."}</ListaVacia>
   ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
     {lista.map(d => (
      <TarjetaDevolucion key={d.id} d={d}
       onSoporte={x => abrirArchivoRemoto('devoluciones', x.id, 'soporte_data', 'soporte_nombre', `soporte-${x.guia}`)} />
     ))}
    </div>
   )}
  </Pagina>
 );
}

// Disenio 16b. Dos paradas en una tarjeta: de donde sale y a donde llega.
function MisRecogidasConductor({ recogidas = [], user }) {
 const [pestana, setPestana] = useState("transito");
 const [busq, setBusq] = useState("");
 const condId = user.conductor_db_id || user.id;
 const items = recogidas.filter(r => String(r.conductor_id) === String(condId));
 const enTransito = items.filter(r => ["sin_asignar", "pendiente", "en_transito"].includes(r.estado));
 const completadas = items.filter(r => r.estado === "entregado");
 const conNovedad = items.filter(r => r.estado === "novedad" || r.novedad);
 const q = busq.trim().toLowerCase();
 const lista = (pestana === "transito" ? enTransito : pestana === "completadas" ? completadas : conNovedad)
  .filter(r => !q || [r.guia, r.dir_recogida, r.dir_entrega, r.ciudad_recogida_nombre, r.ciudad_entrega_nombre].some(v => String(v || "").toLowerCase().includes(q)));
 const uds = lista.reduce((n, r) => n + (Number(r.unidades) || 0), 0);
 return (
  <Pagina>
   <CabeceraConductor user={user} sobre="Asignadas a tu ruta" titulo="Mis recogidas" />
   <BuscadorConductor valor={busq} onChange={setBusq} placeholder="Buscar recogida o direccion" />
   <Pestanas valor={pestana} onChange={setPestana} opciones={[
    { clave: "transito", label: "En transito", n: enTransito.length },
    { clave: "completadas", label: "Completadas", n: completadas.length },
    { clave: "novedad", label: "Novedad", n: conNovedad.length },
   ]}/>
   <LineaResumen izquierda={`${lista.length} ${pestana === "transito" ? "en transito" : pestana === "completadas" ? "completadas" : "con novedad"} · ${uds} uds`} derecha="Mas reciente" />
   {lista.length === 0 ? (
    <ListaVacia>{q ? "Ninguna recogida coincide." : "No tienes recogidas aqui."}</ListaVacia>
   ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
     {lista.map(r => (
      <TarjetaRecogida key={r.id} r={r}
       onDocumento={x => abrirArchivoRemoto('recogidas', x.id, 'doc_data', 'doc_nombre', `documento-${x.guia}`)} />
     ))}
    </div>
   )}
  </Pagina>
 );
}

export function GestionPromesas({ promesas, ciudades, showToast, recargar }) {
 const esMovil = useEsMovil();
 const [editando, setEditando] = useState(null); // ciudad_codigo being edited
 const [diasEdit, setDiasEdit] = useState("");
 const [nueva,  setNueva]  = useState({ ciudad_codigo: "", dias_plazo: "" });
 const [guard,  setGuard]  = useState(false);
 const [busq,   setBusq]   = useState("");
 const [page, setPage] = useState(1);
 const [pageSize, setPageSize] = useState(100);

 // Map for quick lookup
 const promMap = Object.fromEntries((promesas||[]).map(p => [p.ciudad_codigo, p.dias_plazo]));

 // Cities without a promise
 const sinPromesa = (ciudades||[]).filter(c => !promMap[c.code]);
 const conPromesa = (ciudades||[]).filter(c => promMap[c.code]).filter(c =>
  !busq || c.name.toLowerCase().includes(busq.toLowerCase()) || c.code.includes(busq)
 );
 const sinFiltradias = sinPromesa.filter(c =>
  !busq || c.name.toLowerCase().includes(busq.toLowerCase()) || c.code.includes(busq)
 );
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };
 const buttonBase = { border:`1px solid ${border}`, background:"#fff", color:"#111827", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" };
 const primaryButton = { ...buttonBase, background:"#6d42d8", borderColor:"#6d42d8", color:"#fff" };
 const pageItems = conPromesa.slice((page - 1) * pageSize, page * pageSize);
 useEffect(() => { setPage(1); }, [busq, pageSize]);

 const guardarNueva = async (datos = nueva) => {
  if (!datos.ciudad_codigo || !datos.dias_plazo) {
   showToast("Selecciona ciudad y escribe los dias", "error"); return false;
  }
  const dias = parseInt(datos.dias_plazo);
  if (isNaN(dias) || dias < 1) { showToast("Los dias deben ser un numero mayor a 0", "error"); return false; }
  setGuard(true);
  const { error } = await supabase.from('promesas_servicio')
   .upsert({ ciudad_codigo: datos.ciudad_codigo, dias_plazo: dias }, { onConflict: 'ciudad_codigo' });
  if (error) { showToast(mensajeError(error, "la promesa de servicio"), "error"); setGuard(false); return false; }
  setNueva({ ciudad_codigo: "", dias_plazo: "" });
  showToast(" Promesa registrada", "success");
  if (recargar) await recargar();
  setGuard(false);
  return true;
 };

 const guardarEdit = async (codigo, valor = diasEdit) => {
  const dias = parseInt(valor);
  if (isNaN(dias) || dias < 1) { showToast("Dias invlidos", "error"); return false; }
  const { error } = await supabase.from('promesas_servicio')
   .update({ dias_plazo: dias }).eq('ciudad_codigo', codigo);
  if (error) { showToast(mensajeError(error, "la promesa de servicio"), "error"); return false; }
  setEditando(null);
  showToast(" Promesa actualizada", "success");
  if (recargar) await recargar();
  return true;
 };

 const eliminar = async (codigo, nombre) => {
  if (!window.confirm(`Eliminar promesa de servicio para ${nombre}?`)) return false;
  const { error } = await supabase.from('promesas_servicio').delete().eq('ciudad_codigo', codigo);
  if (error) { showToast(mensajeError(error, "la promesa de servicio"), "error"); return false; }
  showToast("Promesa eliminada", "info");
  if (recargar) await recargar();
  return true;
 };

 // Disenio 26b: la ciudad es una fila con el plazo como pastilla; agregar y
 // editar abren una hoja.
 if (esMovil) return (
  <Pagina>
   <PromesasMovil ciudades={ciudades||[]} promMap={promMap}
    onAgregar={guardarNueva} onEditar={guardarEdit} onEliminar={eliminar} />
  </Pagina>
 );

 return (
  <Pagina>
   <Encabezado
    titulo="Promesas de servicio"
    descripcion="Dias calendario de entrega prometidos por ciudad destino, contados desde la fecha del corte"
   />

   <Indicadores items={[
    { label:"Ciudades con promesa", valor:conPromesa.length, color:T.color.marca, destacado:true },
    { label:"Sin configurar", valor:sinPromesa.length, color:T.color.ojoPunto },
    { label:"Promedio de dias", valor:conPromesa.length
      ? (conPromesa.reduce((a,c)=>a+Number(promMap[c.code]||0),0)/conPromesa.length).toFixed(1)
      : 0, color:T.color.neutroPunto },
   ]}/>

   <section style={{ ...tarjeta, padding:14 }}>
    <div style={{ display:"flex", gap:10, alignItems:"flex-end", flexWrap:"wrap" }}>
     <div style={{ flex:"1 1 280px", minWidth:220 }}>
      <Selector label="Ciudad destino" valor={nueva.ciudad_codigo}
       onChange={v=>setNueva(p=>({...p, ciudad_codigo:v}))}
       placeholder="Selecciona una ciudad"
       opciones={(ciudades||[]).slice().sort((a,b)=>(a.name||"").localeCompare(b.name||"","es"))
        .map(c=>({ value:c.code, label:`${c.name} (${c.code})${promMap[c.code] ? " · " + promMap[c.code] + " dias" : ""}` }))}/>
     </div>
     <div style={{ width:130 }}>
      <Texto label="Dias de plazo" tipo="number" valor={nueva.dias_plazo}
       onChange={v=>setNueva(p=>({...p, dias_plazo:v}))} placeholder="2"/>
     </div>
     <button onClick={()=>guardarNueva()} disabled={guard} style={{ ...botonPrincipal, marginBottom:0 }}>
      <Plus size={16}/> {guard ? "Guardando..." : "Agregar"}
     </button>
    </div>
   </section>

   <section style={{ ...tarjeta, overflow:"hidden" }}>
    <BarraFiltros derecha={`${conPromesa.length} configuradas · ${sinPromesa.length} sin promesa`}>
     <Buscador valor={busq} onChange={setBusq} placeholder="Buscar ciudad o codigo DANE" ancho={300}/>
    </BarraFiltros>

    {conPromesa.length === 0 ? (
     <div style={{ padding:48, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
      Aun no hay promesas configuradas. Sin promesa, el riesgo de un pedido se calcula con su fecha estimada.
     </div>
    ) : (
     <TablaDesplazable>
      <table style={{ width:"100%", borderCollapse:"collapse", minWidth:640 }}>
       <thead>
        <tr>
         <th style={th}>Ciudad</th>
         <th style={th}>Codigo DANE</th>
         <th style={{...th, textAlign:"right"}}>Dias de plazo</th>
         <th style={{...th, textAlign:"right", width:130}}>Acciones</th>
        </tr>
       </thead>
       <tbody>
        {conPromesa.slice((page-1)*pageSize, page*pageSize).map(c => (
         <tr key={c.code}>
          <td style={{ ...td, fontWeight:600, color:T.color.tinta }}>{c.name}</td>
          <td style={td}><span style={chipMono}>{c.code}</span></td>
          <td style={{ ...tdCifra, width:150 }}>
           {editando === c.code ? (
            <input value={diasEdit} onChange={e=>setDiasEdit(e.target.value)} type="number" autoFocus
             style={{
              width:80, height:32, padding:"0 10px", textAlign:"right",
              border:`1px solid ${T.color.marca}`, borderRadius:T.radio.chico,
              fontSize:13, fontFamily:"inherit", outline:"none",
             }}/>
           ) : (
            <span>{promMap[c.code]} {Number(promMap[c.code]) === 1 ? "dia" : "dias"}</span>
           )}
          </td>
          <td style={{ ...td, textAlign:"right" }}>
           <div style={{ display:"inline-flex", gap:6 }}>
            {editando === c.code ? (
             <>
              <button style={{ ...botonFila, background:T.color.marca, border:"none", color:"#fff" }}
               onClick={()=>guardarEdit(c.code)}>Guardar</button>
              <button style={botonFila} onClick={()=>setEditando(null)}>Cancelar</button>
             </>
            ) : (
             <>
              <button style={botonFila}
               onClick={()=>{ setEditando(c.code); setDiasEdit(String(promMap[c.code])); }}>Editar</button>
              <BotonEliminar title="Quitar promesa" onClick={()=>eliminar(c.code, c.name)} />
             </>
            )}
           </div>
          </td>
         </tr>
        ))}
       </tbody>
      </table>
     </TablaDesplazable>
    )}

    <PieTabla
     izquierda={`${conPromesa.length} ${conPromesa.length === 1 ? "ciudad" : "ciudades"} con promesa`}
     derecha={<Paginador total={conPromesa.length} page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize}/>}
    />
   </section>

   {sinPromesa.length > 0 && (
    <section style={{ ...tarjeta, padding:16 }}>
     <div style={{ ...T.texto.tarjeta, marginBottom:4 }}>Ciudades sin promesa</div>
     <div style={{ fontSize:12.5, color:T.color.tinta3, marginBottom:12 }}>
      Sus pedidos calculan el riesgo con la fecha estimada de cada uno.
     </div>
     <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
      {sinFiltradias.slice(0, 60).map(c => (
       <button key={c.code} onClick={()=>setNueva({ ciudad_codigo:c.code, dias_plazo:"" })} style={{
        border:`1px solid ${T.color.borde}`, background:T.color.superficie2,
        borderRadius:T.radio.chico, padding:"4px 9px", cursor:"pointer",
        fontFamily:"inherit", fontSize:12.5, color:T.color.tinta2,
       }}>{c.name}</button>
      ))}
      {sinFiltradias.length > 60 && (
       <span style={{ fontSize:12.5, color:T.color.tinta3, alignSelf:"center" }}>
        y {sinFiltradias.length - 60} mas
       </span>
      )}
     </div>
    </section>
   )}

  </Pagina>
 );
}


export function GestionPaqueterias({ paqueterias, pedidos = [], showToast, recargar }) {
 const esMovil = useEsMovil();
 const [nueva, setNueva] = useState("");
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };
 const buttonBase = { border:`1px solid ${border}`, background:"#fff", color:"#111827", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" };
 const primaryButton = { ...buttonBase, background:"#6d42d8", borderColor:"#6d42d8", color:"#fff" };
 // Reciben el nombre por parametro y devuelven si guardaron, para que la hoja
 // del celular sepa si cerrarse. Validan y guardan lo mismo que antes.
 const agregar = async (valor = nueva) => {
  if (!valor.trim()) { showToast("Escribe el nombre de la empresa","error"); return false; }
  if ((paqueterias||[]).includes(valor.trim())) { showToast("Ya existe esa empresa","error"); return false; }
  const { error } = await supabase.from('paqueterias').insert({ nombre: valor.trim() });
  if (error) { showToast(mensajeError(error, "la empresa de paqueteria"),"error"); return false; }
  setNueva("");
  showToast(" Empresa de paqueteria agregada","success");
  if (recargar) await recargar();
  return true;
 };
 // Solo se puede quitar una empresa que ningun pedido este usando: si no, el
 // pedido quedaria apuntando a una paqueteria que ya no existe en el catalogo.
 const eliminar = async (nombre) => {
  if (!window.confirm(`Quitar "${nombre}" del catalogo de paqueterias?`)) return false;
  const { error } = await supabase.from('paqueterias').delete().eq('nombre', nombre);
  if (error) { showToast(mensajeError(error, "la empresa de paqueteria"), "error"); return false; }
  showToast("Empresa quitada del catalogo", "info");
  if (recargar) await recargar();
  return true;
 };

 const lista = (paqueterias || []).slice()
  .sort((a,b)=>String(a).localeCompare(String(b), "es", { sensitivity:"base" }));
 const usos = (nombre) => (pedidos || []).filter(p => p.paqueteria === nombre).length;
 // Disenio 28: el nombre repetido se avisa mientras se escribe y bloquea el alta.
 const repetida = Boolean(nueva.trim()) && (paqueterias||[]).includes(nueva.trim());

 if (esMovil) return (
  <Pagina>
   <PaqueteriasMovil lista={lista} usos={usos} onAgregar={agregar} onEliminar={eliminar} />
  </Pagina>
 );

 return (
  <Pagina>
   <Encabezado
    titulo="Paqueterias"
    descripcion="Empresas externas usadas para guias de paqueteria"
   />

   <section style={{ ...tarjeta, padding:14, display:"flex", gap:10, flexWrap:"wrap" }}>
    <div style={{ flex:"1 1 280px", minWidth:220 }}>
     <input value={nueva} onChange={e=>setNueva(e.target.value)}
      onKeyDown={e=>e.key==="Enter"&&!repetida&&agregar()}
      placeholder="Nombre de la empresa (Servientrega, TCC, Coordinadora...)"
      style={{
       width:"100%", boxSizing:"border-box", height:38, padding:"0 12px",
       border:`1px solid ${T.color.borde2}`, borderRadius:T.radio.control,
       fontSize:13, fontFamily:"inherit", color:T.color.tinta, outline:"none",
       background:T.color.superficie2,
      }}/>
    </div>
    <button onClick={()=>agregar()} disabled={repetida} style={{ ...botonPrincipal, opacity: repetida ? 0.5 : 1, cursor: repetida ? "not-allowed" : "pointer" }}><Plus size={16}/> Agregar</button>
    {repetida && (
     <div style={{ flexBasis:"100%", fontSize:12.5, color:T.color.mal }}>Esa paqueteria ya existe.</div>
    )}
   </section>

   <section style={{ ...tarjeta, overflow:"hidden" }}>
    <BarraFiltros derecha={`${lista.length} ${lista.length === 1 ? "empresa" : "empresas"} · orden A-Z`}>
     <span style={{ fontSize:13, color:T.color.tinta3 }}>
      Estas son las opciones que aparecen al marcar un envio como paqueteria.
     </span>
    </BarraFiltros>

    {lista.length === 0 ? (
     <div style={{ padding:48, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
      Sin empresas registradas. Agrega la primera arriba.
     </div>
    ) : (
     <TablaDesplazable>
      <table style={{ width:"100%", borderCollapse:"collapse" }}>
       <thead>
        <tr>
         <th style={th}>Empresa</th>
         <th style={{...th, textAlign:"right"}}>Pedidos con esta paqueteria</th>
         <th style={{...th, width:60}} />
        </tr>
       </thead>
       <tbody>
        {lista.map((nombre, i) => {
         const enUso = usos(nombre);
         return (
          <tr key={i}>
           <td style={td}>
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
             <span style={{
              width:34, height:34, borderRadius:T.radio.chico, flexShrink:0,
              background:T.color.marcaAvatar, color:T.color.marca,
              display:"grid", placeItems:"center", fontSize:13, fontWeight:800,
             }}>{String(nombre || "?").charAt(0).toUpperCase()}</span>
             <span style={{ fontSize:13.5, fontWeight:600, color:T.color.tinta }}>{nombre}</span>
            </div>
           </td>
           <td style={tdCifra}>{enUso}</td>
           <td style={{ ...td, textAlign:"right" }}>
            {/* Con pedidos no se puede quitar: un candado con la razon, en vez
                de una papelera gris que parece un boton roto. */}
            {enUso > 0 ? (
             <span title={`No se puede quitar: ${enUso} pedido(s) la usan`}
              style={{ ...iconoAccion, cursor:"help", color:T.color.tinta4 }}><Lock size={15}/></span>
            ) : (
             <BotonEliminar title="Quitar" onClick={()=>eliminar(nombre)} />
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
  </Pagina>
 );
}

// ModuloDevoluciones 

export function ModuloDevoluciones({ devoluciones, conductores, ciudades, transportistas, paqueterias = [], pedidos = [], showToast, user, recargar }) {
 const [modNueva, setModNueva] = useState(false);
 const [modEditar,setModEditar]= useState(null);
 const [modDet,  setModDet]  = useState(null);
 const [busq,   setBusq]   = useState("");
 const [page, setPage] = useState(1);
 const [pageSize, setPageSize] = useState(100);
 const fileRef = useRef(null);

 const vacio = {
  factura:"", pedido_ref:"", unidades:"", volumen_m3:"", peso_kg:"",
  dir_recogida:"", dir_entrega:"", ciudad_codigo:"", motivo:"",
  tipo_envio:"conductor", conductor_id:"", paqueteria:"", guia_paqueteria:"",
  soporte_data:null, soporte_nombre:"",
 };
 const [form, setForm] = useState(vacio);
 const f = k => v => setForm(p=>({...p,[k]:v}));
 const esCliente = user.rol==="cliente";
 const esMovil = useEsMovil();
 const conductoresActivos = conductores.filter(c=>c.activo!==false);

 const abrirEditarCliente = (dev) => {
  setModEditar(dev);
  setForm({
   ...vacio,
   factura: dev.factura||"",
   pedido_ref: dev.pedido_ref||"",
   unidades: numTexto(dev.unidades),
   volumen_m3: numTexto(dev.volumen_m3),
   peso_kg: numTexto(dev.peso_kg),
   dir_recogida: dev.dir_recogida||"",
   dir_entrega: dev.dir_entrega||"",
   ciudad_codigo: dev.ciudad_codigo||"",
   motivo: dev.motivo||"",
   soporte_data: null, // el archivo actual no se descarga; solo se envia si se adjunta uno nuevo
   soporte_nombre: dev.soporte_nombre||"",
  });
 };

 const cerrarFormulario = () => {
  setModNueva(false);
  setModEditar(null);
  setForm(vacio);
 };

 const cargarDoc = async (files) => {
  const file = files[0];
  if (!file) return;
  const data = await fileToBase64(file);
  setForm(p=>({...p, soporte_data:data, soporte_nombre:file.name}));
 };

 const crear = async () => {
  // La factura ya no se pide: sale del pedido elegido. Puede quedar vacia si
  // el pedido aun no tiene factura (los de cartera entran sin ella) o si el
  // pedido se escribio a mano.
  const req = ["pedido_ref","unidades","volumen_m3","peso_kg","dir_recogida","dir_entrega","ciudad_codigo","motivo"];
  for (const k of req) {
   if (!form[k].toString().trim()) { showToast("Todos los campos son obligatorios","error"); return; }
  }
  // La guia la asigna la base: el cliente solo ve sus propias solicitudes y
  // calcularla aqui producia numeros repetidos.
  const ciudad = (ciudades||[]).find(c=>c.code===form.ciudad_codigo);
  const cond = user.rol!=="cliente" && form.tipo_envio==="conductor" ? conductores.find(c=>String(c.id)===String(form.conductor_id)) : null;
  if (modEditar) {
   const cambios = {
    factura: form.factura.trim(), pedido_ref: form.pedido_ref.trim(),
    unidades: parseInt(form.unidades)||0,
    volumen_m3: parseFloat(form.volumen_m3)||0,
    peso_kg: parseFloat(form.peso_kg)||0,
    dir_recogida: form.dir_recogida.trim(),
    dir_entrega: form.dir_entrega.trim(),
    ciudad_codigo: form.ciudad_codigo,
    ciudad_nombre: ciudad?.name||"",
    motivo: form.motivo.trim(),
    ...(form.soporte_data ? { soporte_data: form.soporte_data, soporte_nombre: form.soporte_nombre } : {}),
   };
   const { error } = await supabase.from('devoluciones').update(cambios).eq('id', modEditar.id);
   if (error) { showToast(mensajeError(error, "la devolucion"),"error"); return; }
   cerrarFormulario();
   showToast(" Devolucion actualizada","success");
   if (recargar) await recargar();
   return;
  }
  const nueva = {
   factura: form.factura.trim(), pedido_ref: form.pedido_ref.trim(),
   unidades: parseInt(form.unidades)||0,
   volumen_m3: parseFloat(form.volumen_m3)||0,
   peso_kg: parseFloat(form.peso_kg)||0,
   dir_recogida: form.dir_recogida.trim(),
   dir_entrega: form.dir_entrega.trim(),
   ciudad_codigo: form.ciudad_codigo,
   ciudad_nombre: ciudad?.name||"",
   motivo: form.motivo.trim(),
   conductor_id: cond?cond.id:null,
   placa: cond?cond.placa:null,
   nit_proveedor: cond?cond.nit_proveedor:null,
   estado: cond?"en_transito":"sin_asignar",
   tipo: form.tipo_envio==="conductor" ? "propio" : (form.tipo_envio||"propio"),
   paqueteria: form.tipo_envio==="paqueteria" ? form.paqueteria : null,
   guia_paqueteria: form.tipo_envio==="paqueteria" ? form.guia_paqueteria : null,
   soporte_data: form.soporte_data,
   soporte_nombre: form.soporte_nombre,
   fecha_creacion: hoyLocal(),
   fecha_real: null, novedad: false,
   solicitado_por: user.nombre||user.user,
  };
  const { data: creada, error: devErr } = await supabase.from('devoluciones').insert(nueva).select("id,guia").single();
  if (devErr) { showToast(mensajeError(devErr, "la devolucion"),"error"); return; }
  setModNueva(false); setForm(vacio);
  // Aviso por correo a los operadores (supabase/functions/enviar-correo-devolucion).
  // Si no sale, la devolucion igual queda creada: se dice en el mismo aviso.
  let avisoCorreo = "";
  try {
   const { data: env, error: envErr } = await supabase.functions.invoke('enviar-correo-devolucion', { body: { devolucion_id: creada?.id } });
   if (envErr) avisoCorreo = " · no se pudo avisar por correo";
   else if (env?.razon === "sin_destinatarios") avisoCorreo = " · ningun operador tiene correo para el aviso";
   else if (env && !env.enviado && env.razon === "error_smtp") avisoCorreo = " · no se pudo avisar por correo";
  } catch { avisoCorreo = " · no se pudo avisar por correo"; }
  showToast(` Devolucion creada Guia: ${creada?.guia || ""}${avisoCorreo}`, avisoCorreo ? "info" : "success");
  if (recargar) await recargar();
 };

 // Acepta conductor de una empresa transportista o asignacion a una paqueteria,
 // igual que el modal de pedidos y el de recogidas.
 const asignar = async (id, datos) => {
  const { tipo = "propio", conductorId = "", paqueteria = "", guiaPaqueteria = "", novedad = false } = datos || {};
  const cond = conductores.find(c=>String(c.id)===String(conductorId));
  const esPaq = Boolean(paqueteria);
  const cambios = {
   conductor_id: esPaq ? null : (cond ? cond.id : null),
   placa: esPaq ? null : (cond ? cond.placa : null),
   nit_proveedor: esPaq ? null : (cond ? cond.nit_proveedor : null),
   tipo: esPaq ? "paqueteria" : tipo,
   paqueteria: esPaq ? paqueteria : null,
   guia_paqueteria: esPaq ? (guiaPaqueteria || null) : null,
   estado: (esPaq || cond) ? "en_transito" : "sin_asignar",
   novedad: Boolean(novedad),
  };
  const { error } = await supabase.from('devoluciones').update(cambios).eq('id',id).select("id").single();
  if (error) { showToast(mensajeError(error, "la devolucion"),"error"); return; }
  if (recargar) await recargar();
 };

 const marcarEntregado = async (id, novedad, condId) => {
  const hoy = hoyLocal();
  const cond = conductores.find(c=>String(c.id)===String(condId));
  const cambios = {
   estado:novedad?"novedad":"entregado",
   fecha_real:hoy,
   novedad,
   ...(cond ? { conductor_id:cond.id, placa:cond.placa, nit_proveedor:cond.nit_proveedor } : {}),
  };
  await supabase.from('devoluciones').update(cambios).eq('id',id);
  if (recargar) await recargar();
 };

 const filtradas = devoluciones.filter(d=>{
  if (esCliente && ![user.nombre, user.user].includes(d.solicitado_por)) return false;
  const q=busq.toLowerCase();
  return !busq||d.guia.toLowerCase().includes(q)||d.factura.toLowerCase().includes(q)||d.pedido_ref.toLowerCase().includes(q);
 });
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };
 const buttonBase = { border:`1px solid ${border}`, background:"#fff", color:"#111827", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" };
 const primaryButton = { ...buttonBase, background:"#6d42d8", borderColor:"#6d42d8", color:"#fff" };
 const totalAbiertas = filtradas.filter(d => d.estado !== "entregado" && d.estado !== "novedad").length;
 const totalCerradas = filtradas.length - totalAbiertas;
 const pageItems = filtradas.slice((page - 1) * pageSize, page * pageSize);
 useEffect(() => { setPage(1); }, [busq, pageSize]);

 // Disenios 22a, 24a y 25a: en el celular la lista va en tarjetas, el
 // formulario a pantalla completa y la gestion (19) tambien. Todo llama a los
 // mismos crear, asignar y marcarEntregado del escritorio.
 if (esMovil) return (
  <Pagina>
   <EnviosMovil tipo="devolucion" conductores={conductores} vistaCliente={esCliente}
    items={devoluciones.filter(d => !esCliente || [user.nombre, user.user].includes(d.solicitado_por))}
    sobre={esCliente ? (user.nombre || user.user) : "Somos PRO · Tracking"}
    onAbrir={setModDet} onNuevo={() => setModNueva(true)} onEditar={abrirEditarCliente} />
   {(modNueva||modEditar)&&(
    <FormDevolucionMovil form={form} setForm={setForm} ciudades={ciudades} pedidos={pedidos} sedes={SEDES_DESTINO}
     editando={Boolean(modEditar)} conTransporte={!esCliente && !modEditar} conductores={conductores} paqueterias={paqueterias}
     onArchivo={(file)=>cargarDoc([file])} onEnviar={crear} onClose={cerrarFormulario} />
   )}
   {modDet&&(
    <GestionEnvioMovil tipo="devolucion" item={modDet} conductores={conductores}
     transportistas={transportistas} paqueterias={paqueterias}
     onClose={()=>setModDet(null)} onAsignar={asignar} onEntregado={marcarEntregado}
     showToast={showToast} canEdit={user.rol!=="cliente"}/>
   )}
  </Pagina>
 );

 return (
  <Pagina>
   <Encabezado
    titulo={esCliente ? "Mis devoluciones" : "Devoluciones"}
    descripcion="Gestion y seguimiento de solicitudes de devolucion"
    acciones={<button onClick={()=>setModNueva(true)} style={botonPrincipal}><Plus size={16}/> Nueva devolucion</button>}
   />

   <Indicadores items={[
    { label:"Abiertas", valor:totalAbiertas, color:T.color.marca, destacado:true },
    { label:"Cerradas", valor:totalCerradas, color:T.color.bienPunto },
    { label:"Con soporte", valor:filtradas.filter(d=>d.soporte_nombre).length, color:T.color.infoPunto },
    { label:"Total", valor:devoluciones.length, color:T.color.neutroPunto },
   ]}/>

   <section style={{ ...tarjeta, overflow:"hidden" }}>
    <BarraFiltros derecha={`${filtradas.length} de ${devoluciones.length}`}>
     <Buscador valor={busq} onChange={setBusq} placeholder="Buscar guia, factura, pedido o ciudad" ancho={300}/>
    </BarraFiltros>

    <TablaDesplazable>
     <table style={{ width:"100%", borderCollapse:"collapse", minWidth:940 }}>
      <thead>
       <tr>
        <th style={th}>Guia</th>
        <th style={th}>Factura</th>
        <th style={th}>Pedido</th>
        <th style={th}>Recogida</th>
        <th style={th}>Sede destino</th>
        <th style={{...th, textAlign:"right"}}>Unidades</th>
        <th style={th}>Estado</th>
        <th style={{...th, textAlign:"right"}}>Acciones</th>
       </tr>
      </thead>
      <tbody>
       {pageItems.length===0 && (
        <tr><td colSpan={8} style={{ ...td, textAlign:"center", padding:48, color:T.color.tinta3, fontSize:14 }}>
         {devoluciones.length===0 ? "Sin devoluciones registradas." : "Ninguna devolucion coincide con la busqueda."}
        </td></tr>
       )}
       {pageItems.map(d=>(
        <tr key={d.id} style={{ cursor:"pointer" }} onClick={()=>setModDet(d)}>
         <td style={td}><span style={chipMono}>{d.guia}</span></td>
         <td style={td}><span style={mono}>{d.factura || "-"}</span></td>
         <td style={{ ...td, fontWeight:600, color:T.color.tinta }}>{d.pedido_ref || "-"}</td>
         <td style={td}>
          <div style={{ color:T.color.tinta, fontWeight:600 }}>{d.ciudad_nombre || "-"}</div>
          <div style={{ ...T.texto.meta, color:T.color.tinta3 }}>{d.dir_recogida}</div>
         </td>
         <td style={td}>{d.dir_entrega || <span style={{ color:T.color.tinta4 }}>Sin registrar</span>}</td>
         <td style={tdCifra}>{d.unidades}</td>
         <td style={td}><ChipEstado estado={d.estado} novedad={d.novedad}/></td>
         <td style={{ ...td, textAlign:"right" }} onClick={e=>e.stopPropagation()}>
          <div style={{ display:"inline-flex", gap:6 }}>
           {(d.soporte_nombre || d.soporte_data) && (
            <button style={botonFila} onClick={()=>abrirArchivoRemoto("devoluciones", d.id, "soporte_data", "soporte_nombre", d.soporte_nombre || "soporte", showToast)}>Soporte</button>
           )}
           {esCliente && !d.conductor_id && d.estado==="sin_asignar" && (
            <button style={botonFila} onClick={()=>abrirEditarCliente(d)}>Editar</button>
           )}
           <button style={botonFila} onClick={()=>setModDet(d)}>Ver</button>
          </div>
         </td>
        </tr>
       ))}
      </tbody>
     </table>
    </TablaDesplazable>

    <PieTabla
     izquierda={`${filtradas.length} ${filtradas.length===1 ? "devolucion" : "devoluciones"}`}
     derecha={<Paginador total={filtradas.length} page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize}/>}
    />
   </section>

   {(modNueva||modEditar)&&(
    <ModalForm
     titulo={modEditar ? "Editar solicitud de devolucion" : "Nueva solicitud de devolucion"}
     descripcion="Genera una guia de devolucion para el pedido"
     ancho="M"
     onClose={cerrarFormulario}
     onPrimario={crear}
     textoPrimario={modEditar ? "Guardar cambios" : "Crear devolucion"}
    >
     {!modEditar && (
      <FranjaInfo>Se generara automaticamente la guia DV-{new Date().getFullYear()}-XXXX</FranjaInfo>
     )}

     {/* Un solo campo: el pedido se elige de la lista (o se escribe). Su
         factura se toma del pedido, no se pide aparte; y al elegirlo tambien
         se llenan la direccion y la ciudad de recogida, que se pueden corregir. */}
     <SelectorPedido label="Pedido" obligatorio valor={form.pedido_ref} pedidos={pedidos}
      onChange={v=>setForm(x=>({ ...x, pedido_ref:v, factura: (pedidos.find(p=>String(p.id)===String(v))||{}).factura || "" }))}
      onElegirPedido={p=>setForm(x=>({ ...x, factura: p.factura || "", dir_recogida: p.direccion || x.dir_recogida, ciudad_codigo: p.ciudad_codigo || x.ciudad_codigo }))}
      ayuda={form.factura ? `Factura ${form.factura} · se toma del pedido`
       : form.pedido_ref ? "Sin factura: el pedido todavia no la tiene."
       : "Al elegir el pedido se completan su factura, la direccion y la ciudad de recogida."} />

     <Seccion titulo="Carga" />
     <Fila columnas={3}>
      <Texto label="Unidades" obligatorio tipo="number" valor={form.unidades} onChange={f("unidades")} placeholder="5" />
      <Texto label="Volumen" obligatorio tipo="number" prefijo="m3" valor={form.volumen_m3} onChange={f("volumen_m3")} placeholder="0.5" />
      <Texto label="Peso" obligatorio tipo="number" prefijo="kg" valor={form.peso_kg} onChange={f("peso_kg")} placeholder="10" />
     </Fila>

     <Seccion titulo="Recogida y destino" />
     <Fila>
      <Texto label="Direccion de recogida" obligatorio valor={form.dir_recogida} onChange={f("dir_recogida")} placeholder="Cra 15 #93-47" />
      <Selector label="Ciudad de recogida" obligatorio valor={form.ciudad_codigo} onChange={f("ciudad_codigo")}
       placeholder="Seleccione"
       opciones={(ciudades||[]).map(c=>({ value:c.code, label:`${c.name} - ${c.code}` }))} />
     </Fila>
     <Selector label="Sede destino" obligatorio valor={form.dir_entrega} onChange={f("dir_entrega")}
      placeholder="Seleccione"
      opciones={[
       ...SEDES_DESTINO.map(x=>({ value:x, label:x })),
       ...(form.dir_entrega && !SEDES_DESTINO.includes(form.dir_entrega)
        ? [{ value:form.dir_entrega, label:form.dir_entrega }] : []),
      ]} />
     <AreaTexto label="Motivo" obligatorio valor={form.motivo} onChange={f("motivo")}
      placeholder="Describe el motivo de la devolucion..." />

     {!esCliente && !modEditar && (
      <>
       <Seccion titulo="Transporte" />
       <Fila>
        <Selector label="Tipo de envio" valor={form.tipo_envio||"conductor"} onChange={f("tipo_envio")}
         opciones={[
          { value:"conductor", label:"Conductor propio" },
          { value:"empresa_transporte", label:"Empresa transportista" },
          { value:"mensajeria", label:"Mensajeria" },
          { value:"paqueteria", label:"Paqueteria tercero" },
         ]} />
        {(form.tipo_envio||"conductor")==="paqueteria" ? (
         <Selector label="Paqueteria" valor={form.paqueteria||""} onChange={f("paqueteria")}
          placeholder="Seleccione"
          opciones={(paqueterias||[]).filter(x=>typeof x==="string"&&x).map(x=>({ value:x, label:x }))} />
        ) : (
         <Selector label="Conductor" opcional valor={form.conductor_id} onChange={f("conductor_id")}
          placeholder="Sin asignar"
          opciones={conductoresActivos.map(c=>({ value:c.id, label:`${c.nombre} - ${c.placa||""}` }))} />
        )}
       </Fila>
       {(form.tipo_envio||"conductor")==="paqueteria" && (
        <Texto label="No. guia de paqueteria" mono valor={form.guia_paqueteria||""} onChange={f("guia_paqueteria")} placeholder="SRV-2026-0001" />
       )}
      </>
     )}

     <Adjunto label="Soporte" nombre={form.soporte_nombre} onArchivo={(file)=>cargarDoc([file])} />
    </ModalForm>
   )}
   {modDet&&(
    <ModalDetalleDV dev={modDet} conductores={conductores} ciudades={ciudades}
     transportistas={transportistas} paqueterias={paqueterias}
     onClose={()=>setModDet(null)} onAsignar={asignar} onEntregado={marcarEntregado}
     showToast={showToast} canEdit={user.rol!=="cliente"}/>
   )}
  </Pagina>
 );
}

function ModalDetalleDV({ dev, conductores, ciudades, transportistas = [], paqueterias = [], onClose, onAsignar, onEntregado, showToast, canEdit }) {
 const [tipoEnvio, setTipoEnvio] = useState(dev.tipo || (dev.paqueteria ? "paqueteria" : "propio"));
 const [empresa, setEmpresa] = useState(dev.nit_proveedor||"");
 const [condId, setCondId] = useState(dev.conductor_id||"");
 const [paqSel, setPaqSel] = useState(dev.paqueteria||"");
 const [guiaPaq, setGuiaPaq] = useState(dev.guia_paqueteria||"");
 const [novedad, setNovedad] = useState(dev.novedad||false);
 const ciudad = ciudades.find(c=>c.code===dev.ciudad_codigo);
 const cond  = conductores.find(c=>String(c.id)===String(condId||dev.conductor_id||""));
 const conductoresActivos = conductores.filter(c=>c.activo!==false);
 // Con empresa transportista: primero la empresa y despues solo SUS conductores.
 // Con transporte propio o mensajeria: todos los conductores activos.
 const conductoresElegibles = tipoEnvio==="empresa_transporte"
  ? (empresa ? conductoresActivos.filter(c=>c.nit_proveedor===empresa) : [])
  : conductoresActivos;
 const empresasOpciones = (transportistas||[]).filter(e=>e?.nit).map(e=>({value:e.nit,label:e.nombre||e.empresa||e.nit}));

 const cambiarEmpresa = (nit) => { setEmpresa(nit); setCondId(""); };
 const cambiarTipo = (valor) => {
  setTipoEnvio(valor);
  if (valor==="paqueteria") { setEmpresa(""); setCondId(""); }
  else { setPaqSel(""); setGuiaPaq(""); if (valor!=="empresa_transporte") setEmpresa(""); }
 };

 const guardar = async () => {
  if (tipoEnvio==="paqueteria" && !paqSel) { showToast("Selecciona la paqueteria","error"); return; }
  await onAsignar(dev.id, {
   tipo:           tipoEnvio,
   conductorId:    tipoEnvio==="paqueteria" ? "" : condId,
   paqueteria:     tipoEnvio==="paqueteria" ? paqSel : "",
   guiaPaqueteria: tipoEnvio==="paqueteria" ? guiaPaq : "",
   novedad,
  });
  showToast(" Devolucion actualizada","success");
  onClose();
 };
 const marcar = () => {
  onEntregado(dev.id, novedad, condId);
  showToast(novedad?" Marcada con novedad":" Recogida completada","success");
  onClose();
 };

 return (
  <ModalGestion
   titulo="Devolucion"
   id={dev.guia}
   estado={<ChipEstado estado={dev.estado} novedad={dev.novedad} />}
   descripcion={canEdit ? "Asigna transporte o cierra la devolucion" : "Detalle de la devolucion"}
   onClose={onClose}
   onGuardar={canEdit ? guardar : null}
   textoGuardar="Guardar asignacion"
   textoCierre="Marcar completada"
   onCierre={canEdit ? marcar : null}
  >
   <Resumen datos={[
    { label:"Factura", valor:dev.factura || "-", mono:true },
    { label:"Pedido", valor:dev.pedido_ref || "-", mono:true },
    { label:"Unidades · peso", valor:`${dev.unidades} uds · ${dev.peso_kg} kg` },
    { label:"Ciudad", valor:ciudad?.name || dev.ciudad_nombre || "Sin definir", falta:!dev.ciudad_nombre },
    { label:"Recogida", valor:dev.dir_recogida || "Sin registrar", falta:!dev.dir_recogida },
    { label:"Sede destino", valor:dev.dir_entrega || "Sin registrar", falta:!dev.dir_entrega },
   ]}>
    {dev.motivo && <FranjaAviso etiqueta="Motivo">{dev.motivo}</FranjaAviso>}
   </Resumen>

   {canEdit && (
    <>
     <Seccion titulo="Transporte" />
     <Fila>
      <Selector label="Tipo de transporte" valor={tipoEnvio} onChange={cambiarTipo}
       opciones={[
        { value:"propio", label:"Transporte propio" },
        { value:"empresa_transporte", label:"Empresa transportista" },
        { value:"mensajeria", label:"Mensajeria" },
        { value:"paqueteria", label:"Paqueteria tercero" },
       ]} />
      {tipoEnvio === "paqueteria" ? (
       <Selector label="Paqueteria" valor={paqSel} onChange={setPaqSel}
        placeholder="Seleccione"
        opciones={(paqueterias||[]).filter(x=>typeof x==="string"&&x).map(x=>({ value:x, label:x }))} />
      ) : tipoEnvio === "empresa_transporte" ? (
       <Selector label="Empresa transportista" valor={empresa} onChange={cambiarEmpresa}
        placeholder="Seleccione la empresa" opciones={empresasOpciones} />
      ) : (
       <Selector label="Asignar conductor" valor={condId} onChange={setCondId}
        placeholder="Sin asignar"
        opciones={conductoresElegibles.map(c=>({ value:c.id, label:`${c.nombre} - ${c.placa||""}` }))} />
      )}
     </Fila>
     {tipoEnvio === "paqueteria" && (
      <Texto label="No. guia de paqueteria" mono valor={guiaPaq} onChange={setGuiaPaq} placeholder="SRV-2026-0001" />
     )}
     {tipoEnvio === "empresa_transporte" && (
      <>
       <Selector label="Asignar conductor" valor={condId} onChange={setCondId}
        deshabilitado={!empresa}
        placeholder={empresa ? "Sin asignar" : "Selecciona primero la empresa"}
        opciones={conductoresElegibles.map(c=>({ value:c.id, label:`${c.nombre} - ${c.placa||""}` }))} />
       {empresa && conductoresElegibles.length === 0 && (
        <FranjaInfo>Esa empresa no tiene conductores activos registrados.</FranjaInfo>
       )}
      </>
     )}
     <CasillaNovedad marcada={novedad} onChange={setNovedad}>
      Marcar con novedad
     </CasillaNovedad>
    </>
   )}
  </ModalGestion>
 );
}

// ModuloRecogidas 

export function ModuloRecogidas({ recogidas, conductores, ciudades, transportistas, paqueterias = [], showToast, user, recargar, filtroInicial = "" }) {
 const [filtroEst, setFiltroEst] = useState(filtroInicial || "todos");
 const [modNueva, setModNueva] = useState(false);
 const [modEditar,setModEditar]= useState(null);
 const [modDet,  setModDet]  = useState(null);
 const [busq,   setBusq]   = useState("");
 const [page, setPage] = useState(1);
 const [pageSize, setPageSize] = useState(100);
 const fileRef = useRef(null);

 const vacio = {
  dir_recogida:"", ciudad_recogida_cod:"", dir_entrega:"", ciudad_entrega_cod:"",
  unidades:"", volumen_m3:"", peso_kg:"", observaciones:"",
  tipo_envio:"conductor", conductor_id:"", paqueteria:"", guia_paqueteria:"",
  doc_data:null, doc_nombre:"",
 };
 const [form, setForm] = useState(vacio);
 const f = k => v => setForm(p=>({...p,[k]:v}));
 const esCliente = user.rol==="cliente";
 const esMovil = useEsMovil();
 const conductoresActivos = conductores.filter(c=>c.activo!==false);

 const abrirEditarCliente = (rec) => {
  setModEditar(rec);
  setForm({
   ...vacio,
   dir_recogida: rec.dir_recogida||"",
   ciudad_recogida_cod: rec.ciudad_recogida_cod||"",
   dir_entrega: rec.dir_entrega||"",
   ciudad_entrega_cod: rec.ciudad_entrega_cod||"",
   unidades: numTexto(rec.unidades),
   volumen_m3: numTexto(rec.volumen_m3),
   peso_kg: numTexto(rec.peso_kg),
   observaciones: rec.observaciones||"",
   doc_data: null, // el archivo actual no se descarga; solo se envia si se adjunta uno nuevo
   doc_nombre: rec.doc_nombre||"",
  });
 };

 const cerrarFormulario = () => {
  setModNueva(false);
  setModEditar(null);
  setForm(vacio);
 };

 const cargarDoc = async (files) => {
  const file = files[0]; if (!file) return;
  const data = await fileToBase64(file);
  setForm(p=>({...p, doc_data:data, doc_nombre:file.name}));
 };

 const crear = async () => {
  const req = ["dir_recogida","ciudad_recogida_cod","dir_entrega","ciudad_entrega_cod","unidades","volumen_m3","peso_kg"];
  for (const k of req) {
   if (!form[k].toString().trim()) { showToast("Todos los campos son obligatorios","error"); return; }
  }
  // La guia la asigna la base: el cliente solo ve sus propias solicitudes y
  // calcularla aqui producia numeros repetidos.
  const crec = (ciudades||[]).find(c=>c.code===form.ciudad_recogida_cod);
  const cent = (ciudades||[]).find(c=>c.code===form.ciudad_entrega_cod);
  const cond = user.rol!=="cliente" && form.tipo_envio==="conductor" ? conductores.find(c=>String(c.id)===String(form.conductor_id)) : null;
  if (modEditar) {
   const cambios = {
    dir_recogida: form.dir_recogida.trim(),
    ciudad_recogida_cod: form.ciudad_recogida_cod,
    ciudad_recogida_nombre: crec?.name||"",
    dir_entrega: form.dir_entrega.trim(),
    ciudad_entrega_cod: form.ciudad_entrega_cod,
    ciudad_entrega_nombre: cent?.name||"",
    unidades: parseInt(form.unidades)||0,
    volumen_m3: parseFloat(form.volumen_m3)||0,
    peso_kg: parseFloat(form.peso_kg)||0,
    observaciones: form.observaciones.trim(),
    ...(form.doc_data ? { doc_data: form.doc_data, doc_nombre: form.doc_nombre } : {}),
   };
   const { error } = await supabase.from('recogidas').update(cambios).eq('id', modEditar.id);
   if (error) { showToast(mensajeError(error, "la recogida"),"error"); return; }
   cerrarFormulario();
   showToast(" Recogida actualizada","success");
   if (recargar) await recargar();
   return;
  }
  const nueva = {
   dir_recogida: form.dir_recogida.trim(),
   ciudad_recogida_cod: form.ciudad_recogida_cod,
   ciudad_recogida_nombre: crec?.name||"",
   dir_entrega: form.dir_entrega.trim(),
   ciudad_entrega_cod: form.ciudad_entrega_cod,
   ciudad_entrega_nombre: cent?.name||"",
   unidades: parseInt(form.unidades)||0,
   volumen_m3: parseFloat(form.volumen_m3)||0,
   peso_kg: parseFloat(form.peso_kg)||0,
   observaciones: form.observaciones.trim(),
   conductor_id: cond?cond.id:null,
   placa: cond?cond.placa:null,
   nit_proveedor: cond?cond.nit_proveedor:null,
   estado: cond?"en_transito":"sin_asignar",
   tipo: form.tipo_envio==="conductor" ? "propio" : (form.tipo_envio||"propio"),
   paqueteria: form.tipo_envio==="paqueteria"?form.paqueteria:null,
   guia_paqueteria: form.tipo_envio==="paqueteria"?form.guia_paqueteria:null,
   doc_data: form.doc_data,
   doc_nombre: form.doc_nombre,
   fecha_creacion: hoyLocal(),
   fecha_real: null, novedad: false,
   solicitado_por: user.nombre||user.user,
  };
  const { data: creada, error: recErr } = await supabase.from('recogidas').insert(nueva).select("id,guia").single();
  if (recErr) { showToast(mensajeError(recErr, "la recogida"),"error"); return; }
  setModNueva(false); setForm(vacio);
  // Aviso por correo a los operadores (supabase/functions/enviar-correo-recogida).
  // Si no sale, la recogida igual queda creada: se dice en el mismo aviso.
  let avisoCorreo = "";
  try {
   const { data: env, error: envErr } = await supabase.functions.invoke('enviar-correo-recogida', { body: { recogida_id: creada?.id } });
   if (envErr) avisoCorreo = " · no se pudo avisar por correo";
   else if (env?.razon === "sin_destinatarios") avisoCorreo = " · ningun operador tiene correo para el aviso";
   else if (env && !env.enviado && env.razon === "error_smtp") avisoCorreo = " · no se pudo avisar por correo";
  } catch { avisoCorreo = " · no se pudo avisar por correo"; }
  showToast(` Recogida creada Guia: ${creada?.guia || ""}${avisoCorreo}`, avisoCorreo ? "info" : "success");
  if (recargar) await recargar();
 };

 // Acepta conductor de una empresa transportista o asignacion a una paqueteria,
 // igual que el modal de pedidos.
 const asignar = async (id, datos) => {
  const { tipo = "propio", conductorId = "", paqueteria = "", guiaPaqueteria = "", novedad = false } = datos || {};
  const cond = conductores.find(c=>String(c.id)===String(conductorId));
  const esPaq = Boolean(paqueteria);
  const cambios = {
   conductor_id: esPaq ? null : (cond ? cond.id : null),
   placa: esPaq ? null : (cond ? cond.placa : null),
   nit_proveedor: esPaq ? null : (cond ? cond.nit_proveedor : null),
   tipo: esPaq ? "paqueteria" : tipo,
   paqueteria: esPaq ? paqueteria : null,
   guia_paqueteria: esPaq ? (guiaPaqueteria || null) : null,
   estado: (esPaq || cond) ? "en_transito" : "sin_asignar",
   novedad: Boolean(novedad),
  };
  const { error } = await supabase.from('recogidas').update(cambios).eq('id',id).select("id").single();
  if (error) { showToast(mensajeError(error, "la recogida"),"error"); return; }
  if (recargar) await recargar();
 };

 const marcarEntregado = async (id, novedad, condId) => {
  const hoy = hoyLocal();
  const cond = conductores.find(c=>String(c.id)===String(condId));
  const cambios = {
   estado:novedad?"novedad":"entregado",
   fecha_real:hoy,
   novedad,
   ...(cond ? { conductor_id:cond.id, placa:cond.placa, nit_proveedor:cond.nit_proveedor } : {}),
  };
  await supabase.from('recogidas').update(cambios).eq('id',id);
  if (recargar) await recargar();
 };

 // "novedad" tambien cuenta las entregadas con novedad, como el Dashboard.
 const okEstado = (r) => filtroEst === "todos"
  || (filtroEst === "novedad" ? (r.estado === "novedad" || r.novedad) : r.estado === filtroEst);
 const filtradas = recogidas.filter(r=>{
  if (esCliente && ![user.nombre, user.user].includes(r.solicitado_por)) return false;
  if (!okEstado(r)) return false;
  const q=busq.toLowerCase();
  return !busq||r.guia.toLowerCase().includes(q)||(r.ciudad_recogida_nombre||"").toLowerCase().includes(q);
 });
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };
 const buttonBase = { border:`1px solid ${border}`, background:"#fff", color:"#111827", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" };
 const primaryButton = { ...buttonBase, background:"#6d42d8", borderColor:"#6d42d8", color:"#fff" };
 const totalAbiertas = filtradas.filter(r => r.estado !== "entregado" && r.estado !== "novedad").length;
 const totalCerradas = filtradas.length - totalAbiertas;
 const pageItems = filtradas.slice((page - 1) * pageSize, page * pageSize);
 useEffect(() => { setPage(1); }, [busq, pageSize, filtroEst]);

 // Disenios 22b, 24b y 25b, con los mismos crear, asignar y marcarEntregado.
 if (esMovil) return (
  <Pagina>
   <EnviosMovil tipo="recogida" conductores={conductores} vistaCliente={esCliente}
    items={recogidas.filter(r => !esCliente || [user.nombre, user.user].includes(r.solicitado_por))}
    sobre={esCliente ? (user.nombre || user.user) : "Somos PRO · Tracking"}
    onAbrir={setModDet} onNuevo={() => setModNueva(true)} onEditar={abrirEditarCliente}
    pestanaInicial={["entregado", "novedad"].includes(filtroInicial) ? "cerradas" : "abiertas"} />
   {(modNueva||modEditar)&&(
    <FormRecogidaMovil form={form} setForm={setForm} ciudades={ciudades}
     editando={Boolean(modEditar)} conTransporte={!esCliente && !modEditar} conductores={conductores} paqueterias={paqueterias}
     onArchivo={(file)=>cargarDoc([file])} onEnviar={crear} onClose={cerrarFormulario} />
   )}
   {modDet&&(
    <GestionEnvioMovil tipo="recogida" item={modDet} conductores={conductores}
     transportistas={transportistas} paqueterias={paqueterias}
     onClose={()=>setModDet(null)} onAsignar={asignar} onEntregado={marcarEntregado}
     showToast={showToast} canEdit={user.rol!=="cliente"}/>
   )}
  </Pagina>
 );

 return (
  <Pagina>
   <Encabezado
    titulo={esCliente ? "Mis recogidas" : "Recogidas"}
    descripcion="Gestion y seguimiento de solicitudes de recogida"
    acciones={<button onClick={()=>setModNueva(true)} style={botonPrincipal}><Plus size={16}/> Nueva recogida</button>}
   />

   <Indicadores items={[
    { label:"Abiertas", valor:totalAbiertas, color:T.color.marca, destacado:true },
    { label:"Cerradas", valor:totalCerradas, color:T.color.bienPunto },
    { label:"Con documento", valor:filtradas.filter(r=>r.doc_nombre).length, color:T.color.infoPunto },
    { label:"Total", valor:recogidas.length, color:T.color.neutroPunto },
   ]}/>

   <section style={{ ...tarjeta, overflow:"hidden" }}>
    <BarraFiltros derecha={`${filtradas.length} de ${recogidas.length}`}>
     <Buscador valor={busq} onChange={setBusq} placeholder="Buscar guia, ciudad o direccion" ancho={280}/>
     <SelectFiltro valor={filtroEst} onChange={setFiltroEst} ancho={190}>
      <option value="todos">Todos los estados</option>
      <option value="sin_asignar">Sin asignar</option>
      <option value="en_transito">En transito</option>
      <option value="entregado">Entregadas</option>
      <option value="novedad">Con novedad</option>
     </SelectFiltro>
    </BarraFiltros>

    <TablaDesplazable>
     <table style={{ width:"100%", borderCollapse:"collapse", minWidth:940 }}>
      <thead>
       <tr>
        <th style={th}>Guia</th>
        <th style={th}>Recogida</th>
        <th style={th}>Entrega</th>
        <th style={{...th, textAlign:"right"}}>Unidades</th>
        <th style={{...th, textAlign:"right"}}>Peso</th>
        <th style={th}>Estado</th>
        <th style={th}>Documento</th>
        <th style={{...th, textAlign:"right"}}>Acciones</th>
       </tr>
      </thead>
      <tbody>
       {pageItems.length===0 && (
        <tr><td colSpan={8} style={{ ...td, textAlign:"center", padding:48, color:T.color.tinta3, fontSize:14 }}>
         {recogidas.length===0 ? "Sin recogidas registradas." : "Ninguna recogida coincide con la busqueda."}
        </td></tr>
       )}
       {pageItems.map(r=>(
        <tr key={r.id} style={{ cursor:"pointer" }} onClick={()=>setModDet(r)}>
         <td style={td}><span style={chipMono}>{r.guia}</span></td>
         <td style={td}>
          <div style={{ color:T.color.tinta, fontWeight:600 }}>{r.ciudad_recogida_nombre || "-"}</div>
          <div style={{ ...T.texto.meta, color:T.color.tinta3 }}>{r.dir_recogida}</div>
         </td>
         <td style={td}>
          <div style={{ color:T.color.tinta, fontWeight:600 }}>{r.ciudad_entrega_nombre || "-"}</div>
          <div style={{ ...T.texto.meta, color:T.color.tinta3 }}>{r.dir_entrega}</div>
         </td>
         <td style={tdCifra}>{r.unidades}</td>
         <td style={tdCifra}>{r.peso_kg} kg</td>
         <td style={td}><ChipEstado estado={r.estado} novedad={r.novedad}/></td>
         <td style={td} onClick={e=>e.stopPropagation()}>
          {(r.doc_nombre || r.doc_data)
           ? <button style={botonFila} onClick={()=>abrirArchivoRemoto("recogidas", r.id, "doc_data", "doc_nombre", r.doc_nombre || "documento", showToast)}>Ver</button>
           : <span style={{ color:T.color.tinta4 }}>-</span>}
         </td>
         <td style={{ ...td, textAlign:"right" }} onClick={e=>e.stopPropagation()}>
          <div style={{ display:"inline-flex", gap:6 }}>
           {esCliente && !r.conductor_id && r.estado==="sin_asignar" && (
            <button style={botonFila} onClick={()=>abrirEditarCliente(r)}>Editar</button>
           )}
           <button style={botonFila} onClick={()=>setModDet(r)}>Ver</button>
          </div>
         </td>
        </tr>
       ))}
      </tbody>
     </table>
    </TablaDesplazable>

    <PieTabla
     izquierda={`${filtradas.length} ${filtradas.length===1 ? "recogida" : "recogidas"}`}
     derecha={<Paginador total={filtradas.length} page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize}/>}
    />
   </section>

   {(modNueva||modEditar)&&(
    <ModalForm
     titulo={modEditar ? "Editar solicitud de recogida" : "Nueva solicitud de recogida"}
     descripcion="Programa una recogida en origen y su entrega"
     ancho="M"
     onClose={cerrarFormulario}
     onPrimario={crear}
     textoPrimario={modEditar ? "Guardar cambios" : "Registrar recogida"}
    >
     <Seccion titulo="Recogida" />
     <Fila>
      <Texto label="Direccion de recogida" obligatorio valor={form.dir_recogida} onChange={f("dir_recogida")} placeholder="Cra 15 #93-47" />
      <Selector label="Ciudad de recogida" obligatorio valor={form.ciudad_recogida_cod} onChange={f("ciudad_recogida_cod")}
       placeholder="Seleccione"
       opciones={(ciudades||[]).map(c=>({ value:c.code, label:`${c.name} - ${c.code}` }))} />
     </Fila>

     <Seccion titulo="Entrega" />
     <Fila>
      <Texto label="Direccion de entrega" obligatorio valor={form.dir_entrega} onChange={f("dir_entrega")} placeholder="Av El Poblado #43A-15" />
      <Selector label="Ciudad de entrega" obligatorio valor={form.ciudad_entrega_cod} onChange={f("ciudad_entrega_cod")}
       placeholder="Seleccione"
       opciones={(ciudades||[]).map(c=>({ value:c.code, label:`${c.name} - ${c.code}` }))} />
     </Fila>

     <Seccion titulo="Carga" />
     <Fila columnas={3}>
      <Texto label="Unidades" obligatorio tipo="number" valor={form.unidades} onChange={f("unidades")} placeholder="5" />
      <Texto label="Volumen" obligatorio tipo="number" prefijo="m3" valor={form.volumen_m3} onChange={f("volumen_m3")} placeholder="0.5" />
      <Texto label="Peso" obligatorio tipo="number" prefijo="kg" valor={form.peso_kg} onChange={f("peso_kg")} placeholder="10" />
     </Fila>
     <AreaTexto label="Observaciones" opcional valor={form.observaciones} onChange={f("observaciones")}
      placeholder="Instrucciones especiales..." />

     {!esCliente && !modEditar && (
      <>
       <Seccion titulo="Transporte" />
       <Fila>
        <Selector label="Tipo de envio" valor={form.tipo_envio||"conductor"} onChange={f("tipo_envio")}
         opciones={[
          { value:"conductor", label:"Conductor propio" },
          { value:"empresa_transporte", label:"Empresa transportista" },
          { value:"mensajeria", label:"Mensajeria" },
          { value:"paqueteria", label:"Paqueteria tercero" },
         ]} />
        {(form.tipo_envio||"conductor")==="paqueteria" ? (
         <Selector label="Paqueteria" valor={form.paqueteria||""} onChange={f("paqueteria")}
          placeholder="Seleccione"
          opciones={(paqueterias||[]).filter(x=>typeof x==="string"&&x).map(x=>({ value:x, label:x }))} />
        ) : (
         <Selector label="Conductor" opcional valor={form.conductor_id} onChange={f("conductor_id")}
          placeholder="Sin asignar"
          opciones={conductoresActivos.map(c=>({ value:c.id, label:`${c.nombre} - ${c.placa||""}` }))} />
        )}
       </Fila>
       {(form.tipo_envio||"conductor")==="paqueteria" && (
        <Texto label="No. guia de paqueteria" mono valor={form.guia_paqueteria||""} onChange={f("guia_paqueteria")} placeholder="SRV-2026-0001" />
       )}
      </>
     )}

     <Adjunto label="Documento de soporte" nombre={form.doc_nombre} onArchivo={(file)=>cargarDoc([file])} />
    </ModalForm>
   )}
   {modDet&&(
    <Modal title={`Recogida ${modDet.guia}`} onClose={()=>setModDet(null)} wide>
     <ModalDetalleRC rec={modDet} conductores={conductores} ciudades={ciudades}
      transportistas={transportistas} paqueterias={paqueterias}
      onClose={()=>setModDet(null)} onAsignar={asignar} onEntregado={marcarEntregado}
      showToast={showToast} canEdit={user.rol!=="cliente"}/>
    </Modal>
   )}
  </Pagina>
 );
}

function ModalDetalleRC({ rec, conductores, ciudades, transportistas = [], paqueterias = [], onClose, onAsignar, onEntregado, showToast, canEdit }) {
 const [tipoEnvio, setTipoEnvio] = useState(rec.tipo || (rec.paqueteria ? "paqueteria" : "propio"));
 const [empresa, setEmpresa] = useState(rec.nit_proveedor||"");
 const [condId, setCondId] = useState(rec.conductor_id||"");
 const [paqSel, setPaqSel] = useState(rec.paqueteria||"");
 const [guiaPaq, setGuiaPaq] = useState(rec.guia_paqueteria||"");
 const [novedad, setNovedad] = useState(rec.novedad||false);
 const cond = conductores.find(c=>String(c.id)===String(condId||rec.conductor_id||""));
 const conductoresActivos = conductores.filter(c=>c.activo!==false);
 // Con empresa transportista: primero la empresa y despues solo SUS conductores.
 // Con transporte propio o mensajeria: todos los conductores activos.
 const conductoresElegibles = tipoEnvio==="empresa_transporte"
  ? (empresa ? conductoresActivos.filter(c=>c.nit_proveedor===empresa) : [])
  : conductoresActivos;
 const empresasOpciones = (transportistas||[]).filter(e=>e?.nit).map(e=>({value:e.nit,label:e.nombre||e.empresa||e.nit}));

 const cambiarEmpresa = (nit) => { setEmpresa(nit); setCondId(""); };
 const cambiarTipo = (valor) => {
  setTipoEnvio(valor);
  if (valor==="paqueteria") { setEmpresa(""); setCondId(""); }
  else { setPaqSel(""); setGuiaPaq(""); if (valor!=="empresa_transporte") setEmpresa(""); }
 };

 const guardar = async () => {
  if (tipoEnvio==="paqueteria" && !paqSel) { showToast("Selecciona la paqueteria","error"); return; }
  await onAsignar(rec.id, {
   tipo:           tipoEnvio,
   conductorId:    tipoEnvio==="paqueteria" ? "" : condId,
   paqueteria:     tipoEnvio==="paqueteria" ? paqSel : "",
   guiaPaqueteria: tipoEnvio==="paqueteria" ? guiaPaq : "",
   novedad,
  });
  showToast(" Recogida actualizada","success");
  onClose();
 };
 const marcar = () => {
  onEntregado(rec.id, novedad, condId);
  showToast(novedad?" Marcada con novedad":" Recogida completada","success");
  onClose();
 };

 return (
  <ModalGestion
   titulo="Recogida"
   id={rec.guia}
   estado={<ChipEstado estado={rec.estado} novedad={rec.novedad} />}
   descripcion={canEdit ? "Asigna transporte o cierra la recogida" : "Detalle de la recogida"}
   onClose={onClose}
   onGuardar={canEdit ? guardar : null}
   textoGuardar="Guardar asignacion"
   textoCierre="Marcar completada"
   onCierre={canEdit ? marcar : null}
  >
   <Resumen datos={[
    { label:"Recogida", valor:rec.ciudad_recogida_nombre || "Sin definir", falta:!rec.ciudad_recogida_nombre },
    { label:"Entrega", valor:rec.ciudad_entrega_nombre || "Sin definir", falta:!rec.ciudad_entrega_nombre },
    { label:"Carga", valor:`${rec.unidades} uds · ${rec.peso_kg} kg` },
    { label:"Direccion de recogida", valor:rec.dir_recogida || "Sin registrar", falta:!rec.dir_recogida },
    { label:"Direccion de entrega", valor:rec.dir_entrega || "Sin registrar", falta:!rec.dir_entrega },
    { label:"Volumen", valor:`${rec.volumen_m3} m3` },
   ]}>
    {rec.observaciones && <FranjaAviso etiqueta="Observaciones">{rec.observaciones}</FranjaAviso>}
   </Resumen>

   {canEdit && (
    <>
     <Seccion titulo="Transporte" />
     <Fila>
      <Selector label="Tipo de transporte" valor={tipoEnvio} onChange={cambiarTipo}
       opciones={[
        { value:"propio", label:"Transporte propio" },
        { value:"empresa_transporte", label:"Empresa transportista" },
        { value:"mensajeria", label:"Mensajeria" },
        { value:"paqueteria", label:"Paqueteria tercero" },
       ]} />
      {tipoEnvio === "paqueteria" ? (
       <Selector label="Paqueteria" valor={paqSel} onChange={setPaqSel}
        placeholder="Seleccione"
        opciones={(paqueterias||[]).filter(x=>typeof x==="string"&&x).map(x=>({ value:x, label:x }))} />
      ) : tipoEnvio === "empresa_transporte" ? (
       <Selector label="Empresa transportista" valor={empresa} onChange={cambiarEmpresa}
        placeholder="Seleccione la empresa" opciones={empresasOpciones} />
      ) : (
       <Selector label="Asignar conductor" valor={condId} onChange={setCondId}
        placeholder="Sin asignar"
        opciones={conductoresElegibles.map(c=>({ value:c.id, label:`${c.nombre} - ${c.placa||""}` }))} />
      )}
     </Fila>
     {tipoEnvio === "paqueteria" && (
      <Texto label="No. guia de paqueteria" mono valor={guiaPaq} onChange={setGuiaPaq} placeholder="SRV-2026-0001" />
     )}
     {tipoEnvio === "empresa_transporte" && (
      <>
       <Selector label="Asignar conductor" valor={condId} onChange={setCondId}
        deshabilitado={!empresa}
        placeholder={empresa ? "Sin asignar" : "Selecciona primero la empresa"}
        opciones={conductoresElegibles.map(c=>({ value:c.id, label:`${c.nombre} - ${c.placa||""}` }))} />
       {empresa && conductoresElegibles.length === 0 && (
        <FranjaInfo>Esa empresa no tiene conductores activos registrados.</FranjaInfo>
       )}
      </>
     )}
     <CasillaNovedad marcada={novedad} onChange={setNovedad}>
      Marcar con novedad
     </CasillaNovedad>
    </>
   )}
  </ModalGestion>
 );
}

// ModuloPQRS 

export function ModuloPQRS({ pqrs, pedidos, conductores = [], showToast, user, recargar, nuevaInicial = false, onConsumirNueva, noLeidas = {}, onLeida, filtroInicial = "" }) {
 const esMovil = useEsMovil();
 const MOTIVOS = [
  "Entrega tarda fuera de tiempo estimado",
  "Mercancia averiada o daada en transito",
  "Entrega incompleta faltan unidades",
  "Entrega en direccion incorrecta",
  "Mercancia no recibida sin soporte de entrega",
  "Conductor no se present al punto de entrega",
  "Mala manipulacin de la mercanca",
  "Embalaje inadecuado en origen",
  "Error en la factura asociada al pedido",
  "Retraso en la asignacin del conductor",
  "Cambio de conductor sin previo aviso",
  "Vehiculo en mal estado o inapropiado",
  "Pedido cancelado pero ya fue despachado",
  "Doble cobro o cobro incorrecto de flete",
  "Soporte de entrega ilegible o incompleto",
  "Sin comunicacin del conductor durante el transito",
  "Novedad no reportada oportunamente",
  "Devolucion no gestionada a tiempo",
  "Incumplimiento de condiciones de temperatura / cadena de fro",
  "Otro motivo logstico",
 ];
 const ESTADOS_PQRS = {
  abierta:  { label:"Abierta",  color:"#dc2626", bg:"#fef2f2" },
  en_gestion: { label:"En Gestion", color:"#d97706", bg:"#fffbeb" },
  cerrada:  { label:"Cerrada",  color:"#059669", bg:"#ecfdf5" },
  rechazada: { label:"Rechazada", color:"#64748b", bg:"#f1f5f9" },
 };
 const [modNueva,  setModNueva]  = useState(false);
 const [modEditar, setModEditar] = useState(null);
 const [modGestion, setModGestion] = useState(null);
 // El aviso de "Nueva PQRS" se atiende aqui, ya con el estado declarado.
 useEffect(() => {
  if (nuevaInicial) { setModNueva(true); if (onConsumirNueva) onConsumirNueva(); }
 }, [nuevaInicial]);
 const [busq,    setBusq]    = useState("");
 const [filtroEst, setFiltroEst] = useState(filtroInicial || "todos");
 const [gestion,  setGestion]  = useState("");
 const [page, setPage] = useState(1);
 const [pageSize, setPageSize] = useState(100);
 // El pedido se elige de la lista. no_registrado (no se guarda) es la casilla
 // "El pedido no esta en QTracking": solo con ella se escribe el numero a mano.
 // factura_no_registrada (tampoco se guarda) es la segunda casilla, "La factura
 // tampoco esta en QTracking": solo aparece con la primera marcada.
 const vacio = { factura:"", pedido_ref:"", motivo:"", descripcion:"", no_registrado:false, factura_no_registrada:false };
 const [form, setForm] = useState(vacio);
 const f = k => v => setForm(p=>({...p,[k]:v}));
 const refsPed = useMemo(() => refsPedidos(pedidos || []), [pedidos]);
 const noRegistrada = (x) => pedidoNoRegistrado(x, refsPed);
 const facturasPed = useMemo(() => facturasPedidos(pedidos || []), [pedidos]);
 const facturaNoReg = (x) => facturaNoRegistrada(x, facturasPed);

 const abrirEditarCliente = (p) => {
  setModEditar(p);
  setForm({
   factura: p.factura||"",
   pedido_ref: p.pedido_ref||"",
   motivo: p.motivo||"",
   descripcion: p.descripcion||"",
   no_registrado: noRegistrada(p),
   factura_no_registrada: noRegistrada(p) && facturaNoReg(p),
  });
 };

 const cerrarFormulario = () => {
  setModNueva(false);
  setModEditar(null);
  setForm(vacio);
 };

 const crear = async () => {
  // Pedido y factura se eligen de la lista y deben ser del mismo pedido. La
  // factura puede quedar vacia solo si el pedido elegido todavia no la tiene.
  const pedSel = form.no_registrado ? null : pedidoDePqrs({ pedido_ref: form.pedido_ref }, pedidos || []);
  const sinFactura = Boolean(pedSel) && !String(pedSel.factura || "").trim();
  if ((!form.factura.trim() && !sinFactura)||!form.pedido_ref.trim()||!form.motivo||!form.descripcion.trim()) {
   showToast("Todos los campos son obligatorios","error"); return;
  }
  const refOk = refsPed.has(form.pedido_ref.trim().toLowerCase());
  if (!form.no_registrado && !refOk) {
   showToast("Elige el pedido de la lista, o marca que el pedido no esta en QTracking","error"); return;
  }
  if (form.no_registrado && refOk) {
   showToast("Ese pedido si esta en QTracking: desmarca la casilla y eligelo de la lista","error"); return;
  }
  // Aunque el pedido no este en QTracking, la factura se elige de la lista;
  // solo con la segunda casilla se escribe a mano.
  const facturaOk = facturasPed.has(form.factura.trim().toLowerCase());
  if (form.no_registrado && !form.factura_no_registrada && !facturaOk) {
   showToast("Elige la factura de la lista, o marca que la factura tampoco esta en QTracking","error"); return;
  }
  if (form.no_registrado && form.factura_no_registrada && facturaOk) {
   showToast("Esa factura si esta en QTracking: desmarca la casilla y eligela de la lista","error"); return;
  }
  if (pedSel && !sinFactura && String(pedSel.factura).trim().toLowerCase() !== form.factura.trim().toLowerCase()) {
   showToast(`La factura no es la del pedido ${pedSel.id} (${pedSel.factura})`,"error"); return;
  }
  if (modEditar) {
   const cambios = {
    factura: form.factura.trim(),
    pedido_ref: form.pedido_ref.trim(),
    motivo: form.motivo,
    descripcion: form.descripcion.trim(),
   };
   const { error } = await supabase.from('pqrs').update(cambios).eq('id', modEditar.id);
   if (error) { showToast(mensajeError(error, "la PQRS"),"error"); return; }
   cerrarFormulario();
   showToast(" PQRS actualizada","success");
   if (recargar) await recargar();
   return;
  }
  // El numero de caso lo asigna la base (docs/pqrs_numero_caso.sql). Calcularlo
  // aqui usaba la lista de PQRS que el usuario ve: el cliente solo ve las suyas,
  // proponia un numero ya usado y la PQRS no se radicaba.
  const nueva = {
   factura: form.factura.trim(), pedido_ref: form.pedido_ref.trim(),
   motivo: form.motivo, descripcion: form.descripcion.trim(),
   estado: "abierta", solicitado_por: user.nombre||user.user,
   fecha_creacion: hoyLocal(),
   fecha_gestion: null, respuesta: "", gestionado_por: "",
  };
  const { data: creada, error } = await supabase.from('pqrs').insert(nueva).select('id').single();
  if (error) { showToast(mensajeError(error, "la PQRS"),"error"); return; }
  setModNueva(false); setForm(vacio);
  showToast(` PQRS creada Caso: ${creada?.id || ''}`,"success");
  if (recargar) await recargar();
 };

 const yaGestionada = (x) => Boolean((x?.respuesta||"").trim() || x?.fecha_gestion || x?.gestionado_por);
 // Gestionar una PQRS (escribir como logistica y cerrarla) es tarea de la
 // operacion. El cliente interno ve el hilo de las suyas y tambien escribe.
 const puedeGestionar = ["admin", "operador"].includes(user.rol);

 // Las observaciones van en un hilo (HiloPqrs, docs/pqrs_observaciones.sql):
 // se escriben cuantas se necesiten mientras la PQRS no este cerrada. Lo que
 // quede escrito al cerrar se guarda primero como observacion.
 const [hayObservaciones, setHayObservaciones] = useState(0);
 // El cliente interno reabre su PQRS cerrada diciendo el motivo
 // (docs/pqrs_reabrir_cliente.sql): la base la reabre y deja el motivo en el hilo.
 const [reabriendo, setReabriendo] = useState(false);
 const [motivoReabrir, setMotivoReabrir] = useState("");
 useEffect(() => { setReabriendo(false); setMotivoReabrir(""); }, [modGestion?.id]);
 const reabrirConMotivo = async (motivo) => {
  const texto = String(motivo || "").trim();
  if (!texto) { showToast("Escribe el motivo para reabrir la PQRS", "error"); return false; }
  const { error } = await supabase.rpc('reabrir_pqrs', { p_id: modGestion.id, p_motivo: texto });
  if (error) { showToast(mensajeError(error, "la reapertura de la PQRS"), "error"); return false; }
  showToast("Caso reabierto", "success");
  setModGestion(null);
  if (recargar) await recargar();
  return true;
 };
 // Abrir una PQRS la marca leida (docs/pqrs_no_leidos.sql); un mensaje que
 // llega mientras esta abierta tambien queda leido.
 useEffect(() => { if (modGestion?.id) onLeida?.(modGestion.id); }, [modGestion?.id]);
 useEffect(() => {
  if (!modGestion?.id) return undefined;
  const alLlegar = (e) => { if (e.detail?.pqrs_id === modGestion.id) onLeida?.(modGestion.id); };
  window.addEventListener('pqrs-observacion', alLlegar);
  return () => window.removeEventListener('pqrs-observacion', alLlegar);
 }, [modGestion?.id, noLeidas]);
 const cerrarDesdeModal = async () => {
  if (gestion.trim()) {
   const { error } = await agregarObservacionPqrs(modGestion.id, gestion);
   if (error) { showToast(mensajeError(error, "la observacion"), "error"); return; }
   setGestion("");
  }
  await cerrar(modGestion.id, "cerrada");
  setModGestion(null);
 };
 // Al agregar una observacion de logistica la base pasa la PQRS a en gestion.
 const alCambiarHilo = async () => {
  if (puedeGestionar) setModGestion(m => m && m.estado === "abierta" ? { ...m, estado: "en_gestion" } : m);
  if (recargar) await recargar();
 };

 const reabrir = async () => {
  if (!window.confirm("¿Reabrir esta PQRS?")) return;
  await cerrar(modGestion.id, yaGestionada(modGestion) || hayObservaciones ? "en_gestion" : "abierta");
  setModGestion(null);
 };

 // El soporte de gestion se guarda en la PQRS al elegir el archivo.
 const subirSoporteGestion = async (file) => {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { showToast("El archivo pesa mas de 5 MB", "error"); return; }
  const data = await fileToBase64(file);
  const { error } = await supabase.from('pqrs').update({ soporte_data: data, soporte_nombre: file.name }).eq('id', modGestion.id);
  if (error) { showToast(mensajeError(error, "el soporte"), "error"); return; }
  setModGestion(m => m ? { ...m, soporte_nombre: file.name } : m);
  showToast("Soporte guardado", "success");
  if (recargar) await recargar();
 };

 const cerrar = async (id, estado) => {
  const { error } = await supabase.from('pqrs').update({estado}).eq('id', id);
  if (error) { showToast(mensajeError(error, "el cierre de PQRS"),"error"); return; }
  showToast(estado==="cerrada" ? "Caso cerrado" : estado==="rechazada" ? "Caso rechazado" : "Caso reabierto","success");
  if (recargar) await recargar();
 };

 const esCliente = user.rol==="cliente";
 const esAdmin = user.rol==="admin";
 const esOperador = user.rol==="admin"||user.rol==="operador";
 const filt = pqrs.filter(p=>{
  if (esCliente && ![user.nombre, user.user].includes(p.solicitado_por)) return false;
  const q=busq.toLowerCase();
  const okB=!busq||p.id.toLowerCase().includes(q)||p.factura.toLowerCase().includes(q)||p.pedido_ref.toLowerCase().includes(q)||p.motivo.toLowerCase().includes(q);
  const okE=filtroEst==="todos"||p.estado===filtroEst;
  return okB&&okE;
 }).sort((a, b) => (noLeidas[b.id] ? 1 : 0) - (noLeidas[a.id] ? 1 : 0));
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };
 const buttonBase = { border:`1px solid ${border}`, background:"#fff", color:"#111827", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" };
 const primaryButton = { ...buttonBase, background:"#6d42d8", borderColor:"#6d42d8", color:"#fff" };
 const pageItems = filt.slice((page - 1) * pageSize, page * pageSize);
 useEffect(() => { setPage(1); }, [busq, filtroEst, pageSize]);

 // Disenios 22c, 24c y 25c. Toda la tarjeta abre la gestion (20); para quien
 // no gestiona, o si el caso ya esta cerrado, esa misma pantalla es de solo
 // lectura. Crear y editar usan el mismo crear del escritorio.
 if (esMovil) return (
  <Pagina>
   <PqrsMovil vistaCliente={esCliente}
    pestanaInicial={filtroInicial === "cerrada" ? "cerradas" : filtroInicial === "en_gestion" && !esCliente ? "en_gestion" : "abiertas"}
    items={pqrs.filter(p => !esCliente || [user.nombre, user.user].includes(p.solicitado_por))}
    sobre={esCliente ? (user.nombre || user.user) : "Peticiones, quejas, reclamos y sugerencias"}
    onAbrir={x => { setGestion(""); setModGestion(x); }}
    onNueva={() => setModNueva(true)} onEditar={abrirEditarCliente} noLeidas={noLeidas} noRegistrada={noRegistrada} facturaNoRegistrada={facturaNoReg} />
   {(modNueva||modEditar)&&(
    <FormPqrsMovil form={form} setForm={setForm} pedidos={pedidos || []} motivos={MOTIVOS}
     editando={Boolean(modEditar)} onEnviar={crear} onClose={cerrarFormulario} />
   )}
   {modGestion&&(
    <GestionPqrsMovil item={modGestion} puedeGestionar={puedeGestionar} esAdmin={esAdmin}
     usuarioId={user.id} puedeEscribir={["abierta","en_gestion"].includes(modGestion.estado)}
     borrador={gestion} setBorrador={setGestion} onCambio={alCambiarHilo} onCargado={setHayObservaciones}
     hayObservaciones={hayObservaciones}
     pedidos={pedidos || []} conductores={conductores} noRegistrado={noRegistrada(modGestion)} facturaNoRegistrada={facturaNoReg(modGestion)}
     onClose={()=>setModGestion(null)}
     onReabrir={async ()=>{ await cerrar(modGestion.id, yaGestionada(modGestion) || hayObservaciones ? "en_gestion" : "abierta"); setModGestion(null); }}
     puedeReabrirConMotivo={esCliente} onReabrirConMotivo={reabrirConMotivo}
     onCerrar={cerrarDesdeModal}
     onSoporte={(x)=>abrirArchivoRemoto("pqrs", x.id, "soporte_data", "soporte_nombre", x.soporte_nombre || "soporte", showToast)}
     showToast={showToast}/>
   )}
  </Pagina>
 );

 return (
  <Pagina>
   <Encabezado
    titulo="PQRS"
    descripcion="Peticiones, quejas, reclamos y sugerencias"
    acciones={<button onClick={()=>setModNueva(true)} style={botonPrincipal}><Plus size={16}/> Nueva PQRS</button>}
   />

   {/* Cada indicador filtra por su estado; volver a tocarlo quita el filtro. */}
   <Indicadores items={[
    { label:"Abiertas", valor:pqrs.filter(x=>x.estado==="abierta").length, color:T.color.malPunto,
      activo:filtroEst==="abierta", onClick:()=>setFiltroEst(filtroEst==="abierta"?"todos":"abierta") },
    { label:"En gestion", valor:pqrs.filter(x=>x.estado==="en_gestion").length, color:T.color.ojoPunto,
      activo:filtroEst==="en_gestion", onClick:()=>setFiltroEst(filtroEst==="en_gestion"?"todos":"en_gestion") },
    { label:"Cerradas", valor:pqrs.filter(x=>x.estado==="cerrada").length, color:T.color.bienPunto,
      activo:filtroEst==="cerrada", onClick:()=>setFiltroEst(filtroEst==="cerrada"?"todos":"cerrada") },
    { label:"Todas", valor:pqrs.length, color:T.color.neutroPunto,
      activo:filtroEst==="todos", onClick:()=>setFiltroEst("todos") },
   ]}/>

   <section style={{ ...tarjeta, overflow:"hidden" }}>
    <BarraFiltros derecha={`${filt.length} de ${pqrs.length}`}>
     <Buscador valor={busq} onChange={setBusq} placeholder="Buscar caso, factura, pedido o motivo" ancho={300}/>
     <SelectFiltro valor={filtroEst} onChange={setFiltroEst} ancho={190}>
      <option value="todos">Todos los estados</option>
      <option value="abierta">Abiertas</option>
      <option value="en_gestion">En gestion</option>
      <option value="cerrada">Cerradas</option>
     </SelectFiltro>
    </BarraFiltros>

    <TablaDesplazable>
     <table style={{ width:"100%", borderCollapse:"collapse", minWidth:940 }}>
      <thead>
       <tr>
        <th style={th}>Caso</th>
        <th style={th}>Factura</th>
        <th style={th}>Pedido</th>
        <th style={th}>Motivo</th>
        <th style={th}>Solicitado por</th>
        <th style={th}>Estado</th>
        <th style={{...th, textAlign:"right"}}>Acciones</th>
       </tr>
      </thead>
      <tbody>
       {pageItems.length===0 && (
        <tr><td colSpan={7} style={{ ...td, textAlign:"center", padding:48, color:T.color.tinta3, fontSize:14 }}>
         {pqrs.length===0 ? "Sin PQRS registradas." : "Ninguna PQRS coincide con el filtro."}
        </td></tr>
       )}
       {pageItems.map(x=>{
        // Cada estado con su nombre. Antes todo lo que no era abierta o en
        // gestion se pintaba como "Cerrada", incluida la rechazada.
        const estilo = x.estado==="abierta"
         ? { fondo:T.color.malSuave, texto:T.color.mal, punto:T.color.malPunto, label:"Abierta" }
         : x.estado==="en_gestion"
         ? { fondo:T.color.ojoSuave, texto:T.color.ojo, punto:T.color.ojoPunto, label:"En gestion" }
         : x.estado==="cerrada"
         ? { fondo:T.color.bienSuave, texto:T.color.bien, punto:T.color.bienPunto, label:"Cerrada" }
         : { fondo:T.color.superficie3, texto:T.color.tinta2, punto:T.color.neutroPunto, label:ESTADOS_PQRS[x.estado]?.label || x.estado || "Sin estado" };
        return (
         <tr key={x.id}>
          <td style={td}>
           <span style={chipMono}>{x.id}</span>
           {noLeidas[x.id] && (
            <div style={{ marginTop:4 }}>
             <span title="Mensajes sin leer" style={{ fontSize:11, fontWeight:700, padding:"1px 8px", borderRadius:T.radio.pastilla, background:T.color.malPunto, color:"#fff" }}>
              {noLeidas[x.id].cantidad === 1 ? "1 mensaje nuevo" : `${noLeidas[x.id].cantidad} mensajes nuevos`}
             </span>
            </div>
           )}
          </td>
          <td style={td}>
           <span style={mono}>{x.factura || "-"}</span>
           {facturaNoReg(x) && <div style={{ marginTop:4 }}><EtiquetaNoRegistrado que="factura" /></div>}
          </td>
          <td style={{ ...td, fontWeight:600, color:T.color.tinta }}>
           {x.pedido_ref || "-"}
           {noRegistrada(x) && <div style={{ marginTop:4 }}><EtiquetaNoRegistrado /></div>}
          </td>
          <td style={{ ...td, maxWidth:260 }}>
           <div style={{ color:T.color.tinta, fontWeight:600, whiteSpace:"pre-line" }}>{x.motivo}</div>
           {x.descripcion && (
            <div style={{ ...T.texto.meta, color:T.color.tinta3, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
             {x.descripcion}
            </div>
           )}
          </td>
          <td style={td}>
           <div>{x.solicitado_por || "-"}</div>
           <div style={{ ...T.texto.meta, color:T.color.tinta3 }}>{x.fecha_creacion}</div>
          </td>
          <td style={td}>
           <span style={{
            display:"inline-flex", alignItems:"center", gap:6, padding:"3px 10px",
            borderRadius:T.radio.pastilla, background:estilo.fondo, color:estilo.texto,
            fontSize:12, fontWeight:600, whiteSpace:"nowrap",
           }}>
            <span style={{ width:6, height:6, borderRadius:3, background:estilo.punto }}/>
            {estilo.label}
           </span>
          </td>
          <td style={{ ...td, textAlign:"right" }}>
           <div style={{ display:"inline-flex", gap:6 }}>
            {(x.soporte_nombre || x.soporte_data) && (
             <button style={botonFila} onClick={()=>abrirArchivoRemoto("pqrs", x.id, "soporte_data", "soporte_nombre", x.soporte_nombre || "soporte", showToast)}>Soporte</button>
            )}
            {puedeGestionar && ["abierta","en_gestion"].includes(x.estado) && (
             <button style={{ ...botonFila, background:T.color.marca, border:"none", color:"#fff" }}
              onClick={()=>{ setGestion(""); setModGestion(x); }}>
              Gestionar
             </button>
            )}
            {(!puedeGestionar || !["abierta","en_gestion"].includes(x.estado)) && (
             <button style={botonFila} onClick={()=>{ setGestion(""); setModGestion(x); }}>Ver</button>
            )}
            {esCliente && x.estado==="abierta" && (
             <button style={botonFila} onClick={()=>abrirEditarCliente(x)}>Editar</button>
            )}
           </div>
          </td>
         </tr>
        );
       })}
      </tbody>
     </table>
    </TablaDesplazable>

    <PieTabla
     izquierda={`${filt.length} ${filt.length===1 ? "caso" : "casos"}`}
     derecha={<Paginador total={filt.length} page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize}/>}
    />
   </section>

   {(modNueva||modEditar)&&(
    <ModalForm
     titulo={modEditar ? "Editar PQRS" : "Nueva PQRS"}
     descripcion="Peticion, queja, reclamo o sugerencia"
     onClose={cerrarFormulario}
     onPrimario={crear}
     textoPrimario={modEditar ? "Guardar cambios" : "Radicar PQRS"}
    >
     {!modEditar && (
      <FranjaInfo>Se generara automaticamente el numero de caso PQRS-{new Date().getFullYear()}-XXXX</FranjaInfo>
     )}
     <Fila>
      {form.no_registrado ? (<>
       {form.factura_no_registrada ? (
        <Texto label="N factura" obligatorio mono valor={form.factura} onChange={f("factura")} placeholder="Numero de la factura" />
       ) : (
        <SelectorPedido label="N factura" obligatorio estricto campo="factura" valor={form.factura} pedidos={pedidos || []}
         placeholder="Busca por factura o cliente" onChange={f("factura")} />
       )}
       <Texto label="N pedido de referencia" obligatorio mono valor={form.pedido_ref} onChange={f("pedido_ref")} placeholder="Numero del pedido" />
      </>) : (() => {
       // Elegir la factura llena el pedido y al reves: siempre quedan del mismo pedido.
       const pedSel = (pedidos || []).find(p => String(p.id) === String(form.pedido_ref));
       const sinFactura = pedSel && !String(pedSel.factura || "").trim();
       return (<>
        {sinFactura ? (
         <Texto label="N factura" mono deshabilitado valor="" onChange={()=>{}} placeholder="El pedido todavia no tiene factura" />
        ) : (
         <SelectorPedido label="N factura" obligatorio estricto campo="factura" valor={form.factura} pedidos={pedidos || []}
          placeholder="Busca por factura, pedido o cliente"
          onChange={f("factura")}
          onElegirPedido={p => setForm(x => ({ ...x, pedido_ref: String(p.id) }))} />
        )}
        <SelectorPedido label="N pedido de referencia" obligatorio estricto valor={form.pedido_ref} pedidos={pedidos || []}
         placeholder="Busca por pedido, factura o cliente"
         onChange={f("pedido_ref")}
         onElegirPedido={p => setForm(x => ({ ...x, factura: p.factura || "" }))} />
       </>);
      })()}
     </Fila>
     <CasillaNovedad marcada={form.no_registrado} onChange={v => setForm(x => ({ ...x, no_registrado: v, pedido_ref: "",
      ...(x.factura_no_registrada ? { factura: "", factura_no_registrada: false } : {}) }))}>
      El pedido no esta en QTracking: escribir el numero del pedido a mano
     </CasillaNovedad>
     {form.no_registrado && (
      <CasillaNovedad marcada={form.factura_no_registrada} onChange={v => setForm(x => ({ ...x, factura_no_registrada: v, factura: "" }))}>
       La factura tampoco esta en QTracking: escribir el numero de la factura a mano
      </CasillaNovedad>
     )}
     <Selector label="Motivo" obligatorio valor={form.motivo} onChange={f("motivo")}
      placeholder="Seleccione el motivo"
      opciones={MOTIVOS.map(m=>({ value:m, label:m }))} />
     <AreaTexto label="Descripcion detallada" obligatorio filas={4} valor={form.descripcion} onChange={f("descripcion")}
      placeholder="Describe la situacion, la fecha del evento y las personas involucradas..." />
    </ModalForm>
   )}
   {modGestion&&(()=>{
    const abiertaG = ["abierta","en_gestion"].includes(modGestion.estado);
    const gestionadaG = yaGestionada(modGestion);
    const chipG = modGestion.estado==="abierta" ? { fondo:T.color.malSuave, texto:T.color.mal, punto:T.color.malPunto, label:"Abierta" }
     : modGestion.estado==="en_gestion" ? { fondo:T.color.ojoSuave, texto:T.color.ojo, punto:T.color.ojoPunto, label:"En gestion" }
     : modGestion.estado==="cerrada" ? { fondo:T.color.bienSuave, texto:T.color.bien, punto:T.color.bienPunto, label:"Cerrada" }
     : { fondo:T.color.superficie3, texto:T.color.tinta2, punto:T.color.neutroPunto, label:ESTADOS_PQRS[modGestion.estado]?.label || modGestion.estado };
    // Escriben logistica y el cliente interno mientras no este cerrada.
    const escribeG = abiertaG && (puedeGestionar || esCliente);
    return (
   <ModalGestion
    titulo="PQRS"
    id={modGestion.id}
    estado={
     <span style={{
      display:"inline-flex", alignItems:"center", gap:6, padding:"3px 10px",
      borderRadius:T.radio.pastilla,
      background: chipG.fondo, color: chipG.texto,
      fontSize:12, fontWeight:600,
     }}>
      <span style={{ width:6, height:6, borderRadius:3, background: chipG.punto }}/>
      {chipG.label}
     </span>
    }
    descripcion={puedeGestionar ? "Observaciones de la gestión hasta cerrar el caso" : "Seguimiento de tu PQRS"}
    ancho="M"
    onClose={()=>setModGestion(null)}
    textoCancelar="Salir"
    textoCierre={abiertaG && puedeGestionar ? "Cerrar PQRS" : undefined}
    onCierre={abiertaG && puedeGestionar ? cerrarDesdeModal : undefined}
    cierreDeshabilitado={!gestion.trim() && !modGestion.respuesta && !hayObservaciones}
    enlaces={<>
     {(modGestion.soporte_nombre || modGestion.soporte_data) && (
      <EnlacePie icono={<FileText size={15} />} onClick={()=>abrirArchivoRemoto("pqrs", modGestion.id, "soporte_data", "soporte_nombre", modGestion.soporte_nombre || "soporte", showToast)}>Soporte</EnlacePie>
     )}
     {esAdmin && !abiertaG && (
      <button onClick={reabrir} style={{ border:"none", background:"transparent", padding:0, cursor:"pointer",
       fontFamily:"inherit", fontSize:13, fontWeight:600, color:T.color.marca }}>Reabrir PQRS</button>
     )}
     {esCliente && !abiertaG && !reabriendo && (
      <button onClick={()=>setReabriendo(true)} style={{ border:"none", background:"transparent", padding:0, cursor:"pointer",
       fontFamily:"inherit", fontSize:13, fontWeight:600, color:T.color.marca }}>Reabrir PQRS</button>
     )}
    </>}
   >
    <Resumen titulo={modGestion.descripcion} datos={[
     { label:"Tipo", valor:modGestion.motivo },
     { label:"Factura", valor: facturaNoReg(modGestion)
       ? <span style={{ display:"inline-flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>{modGestion.factura}<EtiquetaNoRegistrado que="factura" /></span>
       : (modGestion.factura || "-"), mono:true },
     { label:"Pedido", valor: noRegistrada(modGestion)
       ? <span style={{ display:"inline-flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>{modGestion.pedido_ref}<EtiquetaNoRegistrado /></span>
       : (modGestion.pedido_ref || "-"), mono:true },
     { label:"Reportado por", valor:modGestion.solicitado_por || "-" },
     { label:"Fecha", valor:modGestion.fecha_creacion || "-" },
     { label:"Estado", valor:chipG.label },
     ...(gestionadaG ? [{ label:"Gestionado por", valor:[modGestion.gestionado_por, modGestion.fecha_gestion].filter(Boolean).join(" · ") || "-" }] : []),
    ]}/>

    {puedeGestionar && <ResumenPedidoPqrs pqrs={modGestion} pedidos={pedidos || []} conductores={conductores} />}

    <HiloPqrs pqrs={modGestion} usuarioId={user.id} puedeEscribir={escribeG}
     borrador={gestion} setBorrador={setGestion} onCambio={alCambiarHilo}
     onCargado={setHayObservaciones} showToast={showToast} />

    {esCliente && !abiertaG && reabriendo && (
     <div style={{ display:"flex", flexDirection:"column", gap:10, padding:14, borderRadius:T.radio.tarjeta,
      border:`1px solid ${T.color.borde}`, background:T.color.superficie2 }}>
      <AreaTexto label="Motivo para reabrir" obligatorio filas={3} valor={motivoReabrir} onChange={setMotivoReabrir}
       placeholder="Cuenta por que la PQRS no quedo resuelta..." />
      <div style={{ display:"flex", justifyContent:"flex-end", gap:8 }}>
       <button onClick={()=>{ setReabriendo(false); setMotivoReabrir(""); }} style={{ height:36, padding:"0 14px", borderRadius:T.radio.control,
        border:`1px solid ${T.color.borde2}`, background:T.color.superficie, cursor:"pointer", fontFamily:"inherit", fontSize:13, fontWeight:600, color:T.color.tinta2 }}>Cancelar</button>
       <button onClick={()=>reabrirConMotivo(motivoReabrir)} disabled={!motivoReabrir.trim()} style={{ height:36, padding:"0 14px", borderRadius:T.radio.control,
        border:"none", background:T.color.marca, color:"#fff", fontFamily:"inherit", fontSize:13, fontWeight:600,
        cursor: motivoReabrir.trim() ? "pointer" : "not-allowed", opacity: motivoReabrir.trim() ? 1 : 0.5 }}>Reabrir PQRS</button>
      </div>
     </div>
    )}

    {puedeGestionar && abiertaG && (
     <Adjunto label={modGestion.soporte_nombre ? `Soporte de gestión · ${modGestion.soporte_nombre}` : "Soporte de gestión"} nombre=""
      acepta="image/*,.pdf,.doc,.docx,.xls,.xlsx"
      onArchivo={(file)=>subirSoporteGestion(file)} />
    )}
   </ModalGestion>
    );
   })()}
  </Pagina>
 );
}


// SidebarApp 

// Disenio 17: el mapa manda. Ocupa toda la pantalla y el estado del GPS va en
// una tarjeta flotante abajo. Apagado, una sola accion en purpura de marca
// (verde es estado, no accion). Activo, el punto verde, hace cuanto y con que
// precision, y la parada que sigue. La distancia no se muestra: los destinos
// no tienen coordenadas y no se inventa.
function MiUbicacion({ user, pedidos = [], promesas = [] }) {
 const esMovil = useEsMovil();
 const rutaGps = useRutaConductor(user?.conductor_db_id || user?.id);
 const [lat, setLat] = useState(window._gpsLat || null);
 const [lng, setLng] = useState(window._gpsLng || null);
 const [on, setOn] = useState(window._gpsOn || false);
 const [precision, setPrecision] = useState(window._gpsAcc || null);
 const [ultima, setUltima] = useState(window._gpsTs || null);
 const [tick, setTick] = useState(0);
 const [err, setErr] = useState("");
 const [claveMapa, setClaveMapa] = useState(0);
 // Donde esta centrado el mapa, aparte de donde esta el conductor. Si el src
 // del iframe siguiera a cada lectura del GPS, el mapa se recargaria entero
 // cada segundo y parpadearia. El centro se mueve solo al primer fix, al
 // pulsar Centrar, o cuando el conductor se alejo mas de ~80 m de el.
 const [centro, setCentro] = useState(window._gpsLat && window._gpsLng ? { lat: window._gpsLat, lng: window._gpsLng } : null);

 const metrosEntre = (a, b) => {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
 };

 // "hace 8 s" se recalcula solo mientras el GPS esta activo.
 useEffect(() => {
  if (!on) return undefined;
  const t = setInterval(() => setTick(n => n + 1), 1000);
  return () => clearInterval(t);
 }, [on]);

 // El GPS lo maneja el motor (iniciarGpsConductor); esta pantalla solo copia
 // lo que el motor va dejando en window y lo muestra.
 useEffect(() => {
  const copiar = () => {
   setOn(!!window._gpsOn);
   setErr(window._gpsErr || "");
   if (window._gpsLat != null && window._gpsLng != null) {
    const nuevo = { lat: window._gpsLat, lng: window._gpsLng };
    setLat(nuevo.lat); setLng(nuevo.lng); setPrecision(window._gpsAcc || null); setUltima(window._gpsTs || null);
    setCentro(c => (!c || metrosEntre(c, nuevo) > 80) ? nuevo : c);
   }
  };
  copiar();
  window.addEventListener('gps-local', copiar);
  return () => window.removeEventListener('gps-local', copiar);
 }, []);

 const iniciar = () => iniciarGpsConductor(user?.conductor_db_id);
 const detener = async () => {
  const ok = await detenerGpsConductor(user?.conductor_db_id);
  if (!ok) setErr("GPS detenido en este celular. No se pudo avisar a la central. Revisa tu conexión.");
 };

 const condId = user?.conductor_db_id || user?.id;
 // La misma ruta que Mis entregas: la parada 1 de alla es la siguiente aqui.
 const siguiente = ordenarRuta(
  pedidos.filter(p => String(p.conductor_id) === String(condId) && ["en_transito", "sin_asignar"].includes(p.estado)),
  rutaGps.ruta, promesas)[0] || null;

 const segundos = ultima ? Math.max(0, Math.round((Date.now() - ultima) / 1000)) : null;
 // El celular entrega una lectura nueva cada segundo mientras se mueve, por eso
 // casi siempre decia "hace 1 s": es correcto. Menos de 5 s se muestra "en vivo".
 const haceTexto = segundos == null ? "" : segundos < 5 ? "en vivo" : segundos < 60 ? `hace ${segundos} s` : `hace ${Math.round(segundos / 60)} min`;
 const precisionTexto = precision ? ` · ±${Math.round(precision)} m` : "";

 // Cuatro decimales (~11 m): asi una lectura que apenas tiembla no cambia la
 // URL y no recarga el mapa.
 const mapUrl = centro
  ? `https://maps.google.com/maps?q=${centro.lat.toFixed(4)},${centro.lng.toFixed(4)}&output=embed&z=16`
  : `https://maps.google.com/maps?q=4.711,-74.072&output=embed&z=11`;
 const centrar = () => { if (lat && lng) { setCentro({ lat, lng }); setClaveMapa(k => k + 1); } };

 const tarjetaFlotante = (
  <section style={{
   background: T.color.superficie, border: `1px solid ${T.color.borde}`, borderRadius: 16, padding: 16,
   display: "flex", flexDirection: "column", gap: 12, boxShadow: "0 12px 32px -12px rgba(23,20,31,.25)",
  }}>
   <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
    <span style={{
     width: 10, height: 10, borderRadius: 5, flexShrink: 0,
     background: on ? T.color.bienPunto : T.color.tenue,
     boxShadow: on ? `0 0 0 4px ${T.color.bienSuave}` : "none",
    }}/>
    <span style={{ fontSize: 16, fontWeight: 700 }}>{on ? "GPS activo" : "GPS apagado"}</span>
    {on && ultima && (
     <span style={{ marginLeft: "auto", fontSize: 12, color: T.color.tinta3 }}>{haceTexto}{precisionTexto}</span>
    )}
   </div>

   {!on && (
    <span style={{ fontSize: 13, color: T.color.tinta2, lineHeight: 1.5 }}>
     {lat && lng ? "Ultima posicion guardada. Activa el GPS para volver a compartirla." : "Todavia no hay posicion. Activa el GPS y dale permiso de ubicacion al navegador."}
    </span>
   )}

   {on && siguiente && (
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", background: T.color.superficie2, borderRadius: 10 }}>
     <span style={{ width: 28, height: 28, borderRadius: 8, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 700, background: T.color.tinta, color: "#fff", flexShrink: 0 }}>1</span>
     <div style={{ display: "flex", flexDirection: "column", minWidth: 0, flex: 1 }}>
      <span style={{ ...T.texto.seccion, color: T.color.placeholder }}>Siguiente parada</span>
      <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{siguiente.cliente || siguiente.guia_interna || siguiente.id}</span>
      <span style={{ fontSize: 12, color: T.color.tinta3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{[siguiente.direccion, siguiente.ciudad_nombre].filter(Boolean).join(" · ")}</span>
     </div>
    </div>
   )}

   {err && (
    <div style={{ background: T.color.malSuave, border: `1px solid ${T.color.malBorde}`, color: T.color.mal, borderRadius: T.radio.control, padding: "10px 12px", fontSize: 13 }}>{err}</div>
   )}

   {on ? (
    <div style={{ display: "flex", gap: 8 }}>
     <button onClick={detener} style={{
      flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 44, borderRadius: 12,
      background: T.color.superficie, border: `1px solid ${T.color.borde2}`, color: T.color.tinta2,
      fontFamily: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer",
     }}>Pausar</button>
     {siguiente?.direccion && (
      <button onClick={() => abrirEnMapa(siguiente.direccion, siguiente.ciudad_nombre)} style={{
       flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 44, borderRadius: 12,
       background: T.color.marcaSuave, border: "none", color: T.color.marca,
       fontFamily: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer",
      }}>Ir a la parada</button>
     )}
    </div>
   ) : (
    <button onClick={iniciar} style={{
     display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: 48, borderRadius: 12,
     background: T.color.marca, border: "none", color: "#fff",
     fontFamily: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer",
    }}>Activar GPS</button>
   )}
  </section>
 );

 if (esMovil) return (
  <div style={{
   position: "relative", overflow: "hidden", background: T.color.fondo, color: T.color.tinta,
   margin: `-16px -16px -${ALTO_BARRA + 16}px`, height: `calc(100vh - ${ALTO_BARRA}px)`,
  }}>
   <iframe key={claveMapa} title="Mi ubicacion" src={mapUrl} loading="lazy" allowFullScreen
    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: "none", display: "block" }}/>
   <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 130, pointerEvents: "none", background: `linear-gradient(${T.color.fondo} 40%, rgba(247,246,250,0))` }} />
   <header style={{ position: "absolute", left: 16, right: 16, top: 14, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
     <span style={{ fontSize: 12, color: T.color.tinta3 }}>{on ? "Compartiendo con la central" : "Para que la central te ubique"}</span>
     <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.1 }}>Mi ubicacion</h1>
    </div>
    <span style={{ width: 38, height: 38, borderRadius: 19, background: T.color.marcaAvatar, color: T.color.marca, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 13, flexShrink: 0 }}>
     {iniciales(user?.nombre)}
    </span>
   </header>
   {lat && lng && (
    <button onClick={centrar} title="Centrar en mi posicion" style={{
     position: "absolute", right: 16, bottom: on ? 226 : 176, width: 44, height: 44, display: "grid", placeItems: "center",
     background: T.color.superficie, border: `1px solid ${T.color.borde2}`, borderRadius: 12, color: T.color.tinta2,
     boxShadow: "0 4px 12px -4px rgba(23,20,31,.2)", cursor: "pointer",
    }}><MapPin size={19} /></button>
   )}
   <div style={{ position: "absolute", left: 16, right: 16, bottom: 16 }}>{tarjetaFlotante}</div>
  </div>
 );

 return (
  <Pagina>
   <Encabezado titulo="Mi ubicacion GPS"
    descripcion={on ? "Compartiendo tu posicion con la central" : "Activa el GPS para que la central te ubique"} />
   {tarjetaFlotante}
   <section style={{ ...tarjeta, padding: 0, overflow: "hidden" }}>
    <iframe key={claveMapa} title="Mi ubicacion" src={mapUrl} loading="lazy" allowFullScreen
     style={{ width: "100%", height: 380, border: "none", display: "block" }}/>
   </section>
  </Pagina>
 );
}

// Consultas (cliente interno) 

// Estado de pedidos para el rol cliente. Lo que ve el cliente es lo suyo: sus
// pedidos, en que van y con quien. Los indicadores de arriba son tambien el
// filtro por estado; el rastreo abre el mapa debajo de la fila, en vivo si el
// conductor tiene el GPS encendido y sobre el destino si no.
export function Consultas({ pedidos, conductores, ciudades, devoluciones=[], recogidas=[], promesas=[], showToast, onNuevaPQRS, user, busquedaInicial = "", filtroInicial = "" }) {
 const esMovil = useEsMovil();
 const [gpsTick, setGpsTick] = useState(0);
 useEffect(() => { const actualizar = () => setGpsTick(n => n + 1); window.addEventListener('gps-actualizado', actualizar); return () => window.removeEventListener('gps-actualizado', actualizar); }, []);
 useEffect(() => { const t = setInterval(()=>setGpsTick(n=>n+1), 10000); return ()=>clearInterval(t); }, []);
 // Desde el Dashboard del cliente llega con un pedido buscado o un estado puesto.
 const [busq, setBusq] = useState(busquedaInicial || "");
 const [filtro, setFiltro] = useState(filtroInicial || "todos");
 const [modMapa, setModMapa] = useState(null);
 const [modGuia, setModGuia] = useState(null);
 const [page, setPage] = useState(1);
 const [pageSize, setPageSize] = useState(100);
 // Los mismos filtros de Pedidos (logistica), en escritorio y celular. El estado
 // sale de las tarjetas o pestanas; la fecha se elige (ingreso, pedido, despacho...) con su rango.
 const [campoFecha, setCampoFecha] = useState("ingreso");
 const [desdeF, setDesdeF] = useState("");
 const [hastaF, setHastaF] = useState("");
 const [ciudadCod, setCiudadCod] = useState("");
 const [conductorF, setConductorF] = useState("");

 // La misma regla de filtrado y conteo de Pedidos (logistica).
 const promMap = useMemo(() => mapaPromesas(promesas), [promesas]);
 const hoyPromesa = hoyLocal(), mananaPromesa = hoyMas(1);
 const limitesF = { desde: desdeF || null, hasta: hastaF || null };
 const conteoPorEstado = (clave) => clave === "todos"
  ? pedidos.length
  : clave === "fuera_promesa" ? pedidos.filter(x => fueraDePromesa(x, promMap, hoyPromesa)).length
  : clave === "en_riesgo" ? pedidos.filter(x => enRiesgoDePromesa(x, promMap, hoyPromesa, mananaPromesa)).length
  : pedidos.filter(x => estadoVisible(x) === clave).length;
 const filtD = pedidos.filter(p => {
  const okEstado = filtro === "todos" || estadoVisible(p) === filtro
   || (filtro === "fuera_promesa" && fueraDePromesa(p, promMap, hoyPromesa))
   || (filtro === "en_riesgo" && enRiesgoDePromesa(p, promMap, hoyPromesa, mananaPromesa));
  if (!okEstado) return false;
  if (!diaEnLimites(diaDePedido(p, campoFecha), limitesF)) return false;
  if (ciudadCod && p.ciudad_codigo !== ciudadCod) return false;
  if (conductorF && (conductorF === "sin" ? p.conductor_id : String(p.conductor_id) !== conductorF)) return false;
  const q = busq.trim().toLowerCase();
  return !q || [p.id, p.guia_interna, p.factura, p.cliente, p.ciudad_nombre, p.direccion, p.guia_paqueteria, p.placa]
   .some(v => String(v || "").toLowerCase().includes(q));
 });
 const totalCajasD = filtD.reduce((a, p) => a + (parseInt(p.cajas) || 0), 0);
 const pageItems = filtD.slice((page - 1) * pageSize, page * pageSize);
 const pageStart = filtD.length === 0 ? 0 : (page - 1) * pageSize + 1;
 const pageEnd = Math.min(filtD.length, page * pageSize);
 useEffect(() => { setPage(1); }, [busq, filtro, pageSize, campoFecha, desdeF, hastaF, ciudadCod, conductorF]);
 const conductoresDe = useMemo(() => {
  const ids = new Set(pedidos.map(p => String(p.conductor_id || "")).filter(Boolean));
  return conductores.filter(c => ids.has(String(c.id))).sort((a, b) => (a.nombre || "").localeCompare(b.nombre || "", "es"));
 }, [pedidos, conductores]);
 const th2 = { ...T.texto.seccion, color: T.color.tinta3, textAlign: "left", padding: "10px 12px", whiteSpace: "nowrap", fontSize: 10.5 };
 const td2 = { padding: "7px 12px", fontSize: 13, color: T.color.tinta2, verticalAlign: "middle", lineHeight: 1.35 };

 const exportar = () => {
  const cab = "pedido,guia,factura,destinatario,direccion,ciudad,cajas,estado,transporte,fecha_creacion,fecha_estimada,fecha_real";
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const filas = filtD.map(p => {
   const cond = conductores.find(c => String(c.id) === String(p.conductor_id));
   const tr = transportePedido(p, cond);
   return [p.id, p.guia_interna, p.factura, p.cliente, p.direccion, p.ciudad_nombre, p.cajas || 0,
    ESTADOS_PEDIDO[estadoVisible(p)]?.label || p.estado, tr.noAplica ? "No aplica" : (tr.principal || "Sin asignar"),
    p.fecha_creacion, p.fecha_estimada, p.fecha_real].map(esc).join(",");
  });
  descargarCSV(`estado_pedidos_${hoyLocal()}.csv`, cab, filas.join("\n"));
 };

 // alto: la ventana del escritorio usa un mapa mas alto que la tarjeta del celular.
 const renderMapa = (p, cond, ciudad, alto = 280) => {
  const gps = p.conductor_id && window._gpsData && window._gpsData[String(p.conductor_id)];
  const gpsReciente = gps && !gps.apagado && (Date.now()-gps.ts) < 300000;
  const minutos = gps ? Math.round((Date.now() - gps.ts) / 60000) : 0;
  const entregado = ["entregado","novedad"].includes(p.estado);
  if (entregado) return (
   <div style={{ background:T.color.bienSuave, border:`1px solid ${T.color.bienSuave}`, borderRadius:12, padding:"12px 16px", color:T.color.bien, fontWeight:600, fontSize:13 }}>
    Pedido entregado. Rastreo GPS no disponible.
   </div>
  );
  const mapSrc = gps
   ? `https://maps.google.com/maps?q=${gps.lat},${gps.lng}&output=embed&z=15`
   : `https://maps.google.com/maps?q=${encodeURIComponent((p.direccion||"") + ", " + (ciudad?.name||p.ciudad_nombre||"") + ", Colombia")}&output=embed&z=15`;
  return (
   <div style={{ borderRadius:14, overflow:"hidden", border:`1px solid ${gpsReciente ? T.color.marca : T.color.borde}`, background:T.color.superficie }}>
    <div style={{ background: gpsReciente ? T.color.marca : T.color.superficie2, color: gpsReciente ? "#fff" : T.color.tinta3, padding:"8px 14px", fontSize:12, fontWeight:700 }}>
     {gpsReciente ? `GPS en vivo · última señal ${minutos < 1 ? "ahora" : `hace ${minutos} min`}` : gps?.apagado ? "GPS apagado por el conductor" : gps ? "Última ubicación conocida" : "El conductor no está reportando GPS: se muestra la dirección de destino"}
    </div>
    <iframe title={"mapa-"+p.id} width="100%" height={alto} style={{ border:"none", display:"block" }} src={mapSrc} allowFullScreen loading="lazy" />
    <div style={{ background:T.color.superficie2, padding:"9px 14px", fontSize:12, color:T.color.tinta2, display:"flex", flexWrap:"wrap", gap:"4px 16px" }}>
     <span><strong style={{ color:T.color.tinta }}>Destino:</strong> {[p.direccion, ciudad?.name || p.ciudad_nombre].filter(Boolean).join(", ") || "-"}</span>
     {cond && <span><strong style={{ color:T.color.tinta }}>Conductor:</strong> {cond.nombre}{p.placa ? ` · ${p.placa}` : ""}</span>}
    </div>
   </div>
  );
 };

 // Disenio 23: los mismos filtros y conteos, dibujados en tarjetas.
 if (esMovil) return (
  <Pagina>
   <EstadoPedidosMovil sobre={user?.nombre || user?.user || "Mis pedidos"}
    pedidos={pedidos} filtrados={filtD} totalCajas={totalCajasD}
    conductores={conductores} conductoresFiltro={conductoresDe} ciudades={ciudades}
    filtro={filtro} setFiltro={setFiltro} conteoPorEstado={conteoPorEstado}
    estadosOrden={[...ORDEN_ESTADOS_PEDIDO, ...Object.keys(FILTROS_PROMESA)]}
    busq={busq} setBusq={setBusq}
    campoFecha={campoFecha} setCampoFecha={setCampoFecha}
    desde={desdeF} setDesde={setDesdeF} hasta={hastaF} setHasta={setHastaF}
    ciudadF={ciudadCod} setCiudadF={setCiudadCod}
    conductorF={conductorF} setConductorF={setConductorF}
    onNuevaPQRS={onNuevaPQRS} onGuia={setModGuia} onSoportes={(p)=>verPDFSoportes(p, showToast)}
    renderMapa={(p, cond)=>renderMapa(p, cond, (ciudades||[]).find(c => c.code === p.ciudad_codigo))} />
   {modGuia && <GuiaImprimible pedido={modGuia} conductores={conductores} ciudades={ciudades} onClose={() => setModGuia(null)} />}
  </Pagina>
 );

 return (
  <Pagina>
   <div style={{ display:"flex", flexDirection:"column", gap:16 }}>
    <header style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:20, flexWrap:"wrap" }}>
     <div>
      <h1 style={{ margin:0, ...T.texto.titulo }}>Estado de pedidos</h1>
      <p style={{ margin:"4px 0 0", color:T.color.tinta3, fontSize:13.5 }}>Consulta y seguimiento de tus pedidos registrados</p>
     </div>
     <div style={{ display:"flex", gap:12, flexWrap:"wrap", alignItems:"center" }}>
      <button onClick={exportar} disabled={filtD.length === 0} style={{
       display:"inline-flex", alignItems:"center", gap:8, height:38, padding:"0 16px",
       border:`1px solid ${T.color.borde2}`, borderRadius:T.radio.control, background:T.color.superficie,
       cursor: filtD.length ? "pointer" : "not-allowed", fontFamily:"inherit", fontSize:13, fontWeight:600, color:T.color.tinta, whiteSpace:"nowrap",
      }}><span style={{ color:T.color.tinta3, display:"inline-flex" }}><Download size={15}/></span>Exportar CSV</button>
      {onNuevaPQRS && (
       <button onClick={onNuevaPQRS} style={{
        display:"inline-flex", alignItems:"center", gap:8, height:40, padding:"0 18px",
        borderRadius:T.radio.control, border:"none", background:T.color.marca, color:"#fff",
        cursor:"pointer", fontFamily:"inherit", fontSize:13.5, fontWeight:700, whiteSpace:"nowrap",
       }}><HelpCircle size={16}/> Nueva PQRS</button>
      )}
     </div>
    </header>

    <IndicadoresPedidos filtro={filtro} onElegir={setFiltro} conteo={conteoPorEstado}/>

    <section style={{ ...tarjeta, overflow:"hidden" }}>
     <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", padding:14, borderBottom:`1px solid ${T.color.borde}` }}>
      <div style={{ position:"relative", flex:"1 1 260px", minWidth:220 }}>
       <Search size={15} style={{ position:"absolute", left:12, top:11, color:T.color.tinta3 }} />
       <input value={busq} onChange={e => setBusq(e.target.value)}
        placeholder="Buscar por N pedido, factura, cliente o ciudad"
        style={{
         width:"100%", boxSizing:"border-box", padding:"9px 12px 9px 34px",
         border:`1px solid ${T.color.borde2}`, borderRadius:T.radio.control,
         fontSize:13, fontFamily:"inherit", color:T.color.tinta, outline:"none",
        }}/>
      </div>

      <FiltroPorFecha campo={campoFecha} setCampo={setCampoFecha} campos={CAMPOS_FECHA_PEDIDO} desde={desdeF} setDesde={setDesdeF} hasta={hastaF} setHasta={setHastaF}/>

      <select value={ciudadCod} onChange={e => setCiudadCod(e.target.value)} style={selectFiltro}>
       <option value="">Todas las ciudades</option>
       {opcionesCiudades(pedidos, ciudades)
        .map(([code,nombre]) => <option key={code} value={code}>{nombre}</option>)}
      </select>

      <select value={conductorF} onChange={e => setConductorF(e.target.value)} style={selectFiltro}>
       <option value="">Todos los conductores</option>
       <option value="sin">Sin asignar</option>
       {conductoresDe.map(c => <option key={c.id} value={String(c.id)}>{c.nombre}</option>)}
      </select>
     </div>

     <TablaDesplazable>
      <table style={{ width:"100%", borderCollapse:"collapse", minWidth:1100 }}>
       <thead>
        <tr style={{ borderBottom:`1px solid ${T.color.borde}` }}>
         <th style={th2}>N pedido</th>
         <th style={th2}>Factura</th>
         <th style={th2}>Destinatario</th>
         <th style={th2}>Destino</th>
         <th style={th2}>Fecha ingreso</th>
         <th style={th2}>Fecha despacho</th>
         <th style={{ ...th2, textAlign:"right" }}>Cajas</th>
         <th style={th2}>Estado</th>
         <th style={th2}>Transporte</th>
         <th style={{ ...th2, textAlign:"right" }}>Acciones</th>
        </tr>
       </thead>
       <tbody>
        {filtD.length === 0 && (
         <tr><td colSpan={10} style={{ ...td2, padding:42, textAlign:"center", color:T.color.tinta3 }}>
          Ningun pedido coincide con los filtros.
         </td></tr>
        )}
        {pageItems.map(p => {
         const cond = conductores.find(c => String(c.id) === String(p.conductor_id));
         const ciudad = (ciudades||[]).find(c => c.code === p.ciudad_codigo);
         const tr = transportePedido(p, cond);
         const rastreable = ["en_transito", "paqueteria"].includes(p.estado);
         const soportes = p.soportes || p.soportes_data || [];
         const abierto = modMapa?.id === p.id;
         const ev = estadoVisible(p);
         return (
          <tr key={p.id} style={{ borderBottom:`1px solid ${T.color.borde}` }}>
           <td style={{ ...td2, whiteSpace:"nowrap" }}>
            <div style={{ color:T.color.marca, fontWeight:700, fontSize:13 }}>{p.guia_interna || p.id}</div>
            {p.guia_interna && p.guia_interna !== p.id && (
             <div style={{ color:T.color.tinta3, fontSize:11.5, fontFamily:"ui-monospace, Menlo, monospace" }}>{p.id}</div>
            )}
           </td>
           <td style={{ ...td2, fontFamily:"ui-monospace, Menlo, monospace", fontSize:12.5 }}>
            {p.factura || <span style={{ color:T.color.tinta3 }}>-</span>}
           </td>
           <td style={{ ...td2, maxWidth:210, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.cliente}</td>
           <td style={{ ...td2, maxWidth:240 }}>
            <div style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.direccion || "-"}</div>
            <div style={{ color:T.color.tinta3, fontSize:12 }}>{p.ciudad_nombre || ciudad?.name || ""}</div>
           </td>
           <CeldaFechaIngreso p={p} estilo={td2}/>
           <td style={{ ...td2, whiteSpace:"nowrap" }}>{p.fecha_despacho || <span style={{ color:T.color.tinta3 }}>-</span>}</td>
           <td style={{ ...td2, textAlign:"right", fontWeight:700, color:T.color.tinta }}>{p.cajas || 0}</td>
           <td style={td2}>
            <span style={{
             display:"inline-flex", alignItems:"center", gap:6, padding:"3px 10px",
             borderRadius:T.radio.pastilla, background:T.estadoTono[ev]?.bg || T.color.superficie2,
             fontSize:12, fontWeight:600, color:T.estadoTono[ev]?.color || T.color.tinta2, whiteSpace:"nowrap",
            }}>
             <span style={{ width:7, height:7, borderRadius:4, background:T.estado[ev] || T.color.tinta3 }} />
             {ESTADOS_PEDIDO[ev]?.label || p.estado}
            </span>
           </td>
           <td style={td2}>
            {tr.noAplica ? <span style={{ color:T.color.tinta3 }}>No aplica</span>
             : !tr.principal ? <span style={{ color:T.color.tinta3 }}>Sin asignar</span>
             : <><div>{cond ? nombreCorto(tr.principal) : tr.principal}</div>
                {tr.detalle && <div style={{ color:T.color.tinta3, fontSize:12, fontFamily:"ui-monospace, Menlo, monospace" }}>{tr.detalle}</div>}</>}
           </td>
           <td style={{ ...td2, textAlign:"right" }}>
            <div style={{ display:"inline-flex", gap:6, whiteSpace:"nowrap" }}>
             {soportes.length > 0 && (
              <button style={{ ...botonBarra, padding:"6px 12px", fontSize:13 }} onClick={()=>verPDFSoportes(p, showToast)}>Soportes ({soportes.length})</button>
             )}
             {enlacesDe(p.observaciones).map((url, i, todos) => (
              <a key={url + i} href={url} target="_blank" rel="noopener noreferrer" title={url}
               style={{ ...botonBarra, padding:"6px 12px", fontSize:13, textDecoration:"none" }}>
               Ver soporte{todos.length > 1 ? ` ${i + 1}` : ""}
              </a>
             ))}
             <button onClick={()=>setModMapa(abierto ? null : p)} disabled={!rastreable && !abierto} title={rastreable ? "Ver en el mapa" : "Solo los pedidos en transito se rastrean"} style={{
              ...botonBarra, padding:"6px 12px", fontSize:13,
              color: rastreable ? T.color.marca : T.color.tinta4,
              cursor: rastreable ? "pointer" : "not-allowed",
             }}><MapPin size={13}/> Rastrear</button>
             <button onClick={()=>setModGuia(p)} style={{ ...botonBarra, padding:"6px 12px", fontSize:13 }}>Guia</button>
            </div>
           </td>
          </tr>
         );
        })}
       </tbody>
      </table>
     </TablaDesplazable>

     <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, padding:"12px 16px", borderTop:`1px solid ${T.color.borde}` }}>
      <span style={{ fontSize:12.5, color:T.color.tinta3 }}>
       Mostrando {pageStart}-{pageEnd} de {filtD.length} pedidos · {totalCajasD} cajas
      </span>
      <Paginador total={filtD.length} page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize} />
     </div>
    </section>
   </div>

   {/* El mapa abre en su propia ventana: dentro de la tabla se cortaba a la derecha. */}
   {modMapa && (() => {
    const cond = conductores.find(c => String(c.id) === String(modMapa.conductor_id));
    const ciudad = (ciudades||[]).find(c => c.code === modMapa.ciudad_codigo);
    return (
     <ModalGestion titulo="Rastreo" id={modMapa.guia_interna || modMapa.id}
      estado={<ChipEstado estado={estadoVisible(modMapa)} />}
      descripcion={modMapa.cliente} onClose={() => setModMapa(null)} textoCancelar="Cerrar">
      {renderMapa(modMapa, cond, ciudad, 420)}
     </ModalGestion>
    );
   })()}
   {modGuia && <GuiaImprimible pedido={modGuia} conductores={conductores} ciudades={ciudades} onClose={() => setModGuia(null)} />}
  </Pagina>
 );
}


export default function SomosProTracking() {
 const [user,      setUser]      = useState(null);
 const [tab,      setTab]      = useState("");
 const [cargando,    setCargando]    = useState(true);
 const [pedidos,    setPedidos]    = useState([]);
 const [conductores,  setConductores]  = useState([]);
 const [transportistas, setTransportistas] = useState([]);
 const [usuarios,    setUsuarios]    = useState([]);
 const [ciudades,    setCiudades]    = useState(CIUDADES_BASE);
 const [paqueterias,  setPaqueterias]  = useState([]);
 const [devoluciones,  setDevoluciones]  = useState([]);
 const [recogidas,   setRecogidas]   = useState([]);
 const [pqrs,      setPqrs]      = useState([]);
 const [promesas,    setPromesas]    = useState([]);
 const [facturas,    setFacturas]    = useState([]);
 const [collapsed,   setCollapsed]   = useState(false);
 const esMovil = useEsMovil();
 const [modCompartir,  setModCompartir]  = useState(false);
 // Lo que se elige en el buscador del dashboard: Pedidos se abre con esa consulta
 // ya aplicada, en vez de dejar al usuario buscando otra vez.
 const [busquedaPedidos, setBusquedaPedidos] = useState("");
 // Navegar por el menu o por las tarjetas del dashboard limpia esa consulta. Sin
 // esto, cada regreso a Pedidos volvia a aplicar la ultima busqueda, y cualquier
 // enlace terminaba mostrando siempre el mismo pedido.
 const [estadoPedidos, setEstadoPedidos] = useState("");
 const navegar = (destino) => { setBusquedaPedidos(""); setEstadoPedidos(""); setFiltroModulo(null); setTab(destino); };
 // Estado con el que abrir PQRS o Recogidas al venir de una fila del Dashboard.
 const [filtroModulo, setFiltroModulo] = useState(null);
 const filtroDe = (destino) => (filtroModulo?.tab === destino ? filtroModulo.filtro : "");
 // "Nueva PQRS" desde Estado de pedidos: se va a PQRS con el formulario abierto.
 const [pqrsNueva, setPqrsNueva] = useState(false);
 // "Ver" en un conductor del transportista abre Pedidos filtrado por el.
 const [conductorTransp, setConductorTransp] = useState("");

 // El QR de la guia apunta a ?pedido=<id>. Al entrar con esa direccion se abre
 // ese pedido y se limpia el parametro, para que recargar despues no lo repita.
 useEffect(() => {
  if (!user) return;
  let buscado = "";
  try { buscado = new URLSearchParams(window.location.search).get("pedido") || ""; } catch { buscado = ""; }
  if (!buscado) return;
  setBusquedaPedidos(buscado);
  setTab(user.rol === "conductor" ? "mis_pedidos" : user.rol === "cliente" ? "consultas" : "pedidos");
  try {
   window.history.replaceState({}, "", window.location.pathname);
  } catch { /* sin permiso para cambiar la direccion */ }
 }, [user]);
 // El boton del correo de pedido devuelto lleva a ?vista=devueltos: se abre
 // Pedidos devueltos (para quien la ve) y se limpia el parametro.
 useEffect(() => {
  if (!user) return;
  let vista = "";
  try { vista = new URLSearchParams(window.location.search).get("vista") || ""; } catch { vista = ""; }
  if (vista !== "devueltos" && vista !== "recogidas" && vista !== "devoluciones") return;
  // ?vista=recogidas y ?vista=devoluciones vienen de los correos de recogida y devolucion nuevas.
  if (vista === "recogidas" || vista === "devoluciones") { if (["admin", "operador", "cliente"].includes(user.rol)) setTab(vista); }
  else if (["admin", "operador", "cliente"].includes(user.rol)) setTab("cartera_devueltos");
  try {
   window.history.replaceState({}, "", window.location.pathname);
  } catch { /* sin permiso para cambiar la direccion */ }
 }, [user]);
 const [toast,     setToast]     = useState(null);

 const showToast = (msg, type = "info") => setToast({ msg, type });

 const cargarTodo = async (perfil = user, { silencioso = false } = {}) => {
  if (!silencioso) setCargando(true);
  try {
   const rolActual = perfil?.rol;
   // Los roles del modulo de cartera no usan ninguna de estas tablas. Cargarlas
   // gastaria egress para nada y, ademas, la verificacion de usuarios de mas abajo
   // los sacaria de la aplicacion: sus politicas RLS no les dejan ver la tabla.
   if (ROLES_CARTERA.includes(rolActual)) { setCargando(false); return; }
   const puedeVerFacturas = ["admin", "operador"].includes(rolActual);
   const pedidosSelect = columnasPedidos(rolActual);
   const devolucionesSelect = COLUMNAS_DEVOLUCIONES;
   const recogidasSelect = COLUMNAS_RECOGIDAS;
   const pqrsSelect = COLUMNAS_PQRS;

   const [
    usuRes, traRes, conRes,
    pedRes, ciuRes, paqRes,
    devRes, recRes, pqrsRes,
    promRes,
   ] = await Promise.all([
    supabase.from('usuarios').select('*').order('created_at'),
    supabase.from('transportistas').select('*').order('created_at'),
    supabase.from('conductores').select('*').order('created_at'),
    cargarTodosLosPedidos(pedidosSelect),
    supabase.from('ciudades').select('*').order('name'),
    supabase.from('paqueterias').select('*').order('nombre'),
    supabase.from('devoluciones').select(devolucionesSelect).order('created_at', { ascending: false }),
    supabase.from('recogidas').select(recogidasSelect).order('created_at', { ascending: false }),
    supabase.from('pqrs').select(pqrsSelect).order('created_at', { ascending: false }),
    supabase.from('promesas_servicio').select('*'),
   ]);
   const results = [usuRes, traRes, conRes, pedRes, ciuRes, paqRes, devRes, recRes, pqrsRes, promRes];
   const failed = results.find(r => r.error);
   if (failed) throw failed.error;

   const { data: usu } = usuRes;
   const { data: tra } = traRes;
   const { data: con } = conRes;
   const { data: ped } = pedRes;
   const { data: ciu } = ciuRes;
   const { data: paq } = paqRes;
   const { data: dev } = devRes;
   const { data: rec } = recRes;
   const { data: pqrsd } = pqrsRes;
   const { data: prom } = promRes;

   // Si no hay usuarios en Supabase, detener carga. No sembrar datos desde el cliente.
   if (usu.length === 0) {
    showToast('No hay usuarios visibles en Supabase. Verifica datos, Auth o politicas RLS.', 'error');
    setCargando(false);
    return;
   }

   setUsuarios(usu || []);
   setTransportistas(tra || []);
   setConductores(con || []);
   setPedidos(ped || []);
   if (ciu && ciu.length > 0) setCiudades(ciu);
   setPaqueterias((paq || []).map(p => p.nombre));
   setDevoluciones(dev || []);
   setRecogidas(rec || []);
   setPqrs(pqrsd || []);
   setPromesas(prom || []);
   // Las facturas de proveedor se cargan en segundo plano: la aplicacion abre
   // sin esperarlas y quedan listas para cuando se entre a Facturas.
   if (puedeVerFacturas) {
    obtenerFacturasConGuias()
     .then(setFacturas)
     .catch(e => { console.error('facturas load error:', e); setFacturas([]); });
   } else {
    setFacturas([]);
   }
  } catch (e) {
   console.error('Error cargando datos:', e);
   showToast('No se pudo cargar Supabase: '+(e.message || 'verifica variables y permisos.'), 'error');
  }
  setCargando(false);
 };

 // Refresco en segundo plano: no muestra la pantalla de bienvenida, para no
 // desmontar la interfaz y hacerle perder al usuario modales, formularios y filtros.
 const refrescar = () => cargarTodo(user, { silencioso: true });

 // Refresco dirigido: despues de guardar, cada modulo recarga solo las tablas que
 // sus propias acciones pueden cambiar, en lugar de las diez de cargarTodo() (que
 // incluyen los miles de pedidos). Es lo que se hizo primero en Usuarios, donde el
 // usuario eliminado tardaba en desaparecer: ademas de responder al instante, evita
 // volver a descargar toda la base en cada guardado, el otro foco de egress.
 const recargadores = {
  usuarios: async () => {
   const { data, error } = await supabase.from('usuarios').select('*').order('created_at');
   if (!error && data) setUsuarios(data);
  },
  conductores: async () => {
   const { data, error } = await supabase.from('conductores').select('*').order('created_at');
   if (!error && data) setConductores(data);
  },
  transportistas: async () => {
   const { data, error } = await supabase.from('transportistas').select('*').order('created_at');
   if (!error && data) setTransportistas(data);
  },
  pedidos: async () => {
   const { data, error } = await cargarTodosLosPedidos(columnasPedidos(user?.rol));
   if (!error && data) setPedidos(data);
  },
  ciudades: async () => {
   const { data, error } = await supabase.from('ciudades').select('*').order('name');
   if (!error && data && data.length > 0) setCiudades(data);
  },
  paqueterias: async () => {
   const { data, error } = await supabase.from('paqueterias').select('*').order('nombre');
   if (!error && data) setPaqueterias(data.map(x => x.nombre));
  },
  promesas: async () => {
   const { data, error } = await supabase.from('promesas_servicio').select('*');
   if (!error && data) setPromesas(data);
  },
  devoluciones: async () => {
   const { data, error } = await supabase.from('devoluciones').select(COLUMNAS_DEVOLUCIONES).order('created_at', { ascending: false });
   if (!error && data) setDevoluciones(data);
  },
  recogidas: async () => {
   const { data, error } = await supabase.from('recogidas').select(COLUMNAS_RECOGIDAS).order('created_at', { ascending: false });
   if (!error && data) setRecogidas(data);
  },
  pqrs: async () => {
   const { data, error } = await supabase.from('pqrs').select(COLUMNAS_PQRS).order('created_at', { ascending: false });
   if (!error && data) setPqrs(data);
  },
  facturas: async () => {
   try { setFacturas(await obtenerFacturasConGuias()); } catch (e) { console.error('facturas refresh error:', e); }
  },
 };
 const refrescarTablas = (...nombres) => Promise.all(nombres.map(n => recargadores[n]()));

 // Un usuario con rol conductor o transportista tambien crea o desvincula filas en
 // esas dos tablas, por eso Usuarios y Conductores recargan las tres juntas.
 const recargarUsuarios = () => refrescarTablas("usuarios", "conductores", "transportistas");
 const recargarConductores = () => refrescarTablas("conductores", "usuarios");
 const recargarTransportistas = () => refrescarTablas("transportistas", "conductores", "usuarios");
 const recargarPedidos = () => refrescarTablas("pedidos");
 const recargarCiudades = () => refrescarTablas("ciudades");
 const recargarPaqueterias = () => refrescarTablas("paqueterias");
 const recargarPromesas = () => refrescarTablas("promesas");
 const recargarDevoluciones = () => refrescarTablas("devoluciones");
 const recargarRecogidas = () => refrescarTablas("recogidas");
 const recargarPqrs = () => refrescarTablas("pqrs");
 const recargarFacturas = () => refrescarTablas("facturas");

 const showToastYRecargar = async (msg, type = "success") => {
  showToast(msg, type);
  await refrescar();
 };

 const handleLogin = async (u) => {
  // For conductors, find their conductor record to get the correct ID
  let userWithConductorId = u;
  if (u.rol === 'conductor') {
   const { data: condData } = await supabase
    .from('conductores')
    .select('id')
    .eq('usuario_id', u.id)
    .single();
   if (condData) {
    userWithConductorId = { ...u, conductor_db_id: condData.id };
   }
  }
  setUser(userWithConductorId);
  const def = { admin: "dashboard", operador: "dashboard", transportista: "mi_empresa", conductor: "mis_pedidos", cliente: "dashboard", cartera: "cartera_cargar" };
  setTab(def[u.rol] || "dashboard");
  await cargarTodo(userWithConductorId);
 };

 const handleLogout = async () => {
  // Al salir, el celular deja de compartir la ubicacion.
  if (user?.rol === "conductor") await detenerGpsConductor(user?.conductor_db_id, false);
  await supabase.auth.signOut();
  setUser(null);
  setTab("");
 };

 useEffect(() => {
  let mounted = true;

  const restaurarSesion = async () => {
   setCargando(true);
   try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    const authUser = sessionData?.session?.user;
    if (!authUser) {
     if (mounted) setCargando(false);
     return;
    }

    const { data: perfil, error: perfilError } = await supabase
     .from('usuarios')
     .select('*')
     .eq('auth_user_id', authUser.id)
     .maybeSingle();
    if (perfilError) throw perfilError;
    if (!perfil) {
     await supabase.auth.signOut();
     if (mounted) {
      showToast("Sesion sin perfil asignado. Inicia sesion nuevamente.","error");
      setCargando(false);
     }
     return;
    }

    if (mounted) await handleLogin(perfil);
   } catch (error) {
    console.error("No se pudo restaurar sesion:", error);
    await supabase.auth.signOut();
    if (mounted) {
     setUser(null);
     setTab("");
     setCargando(false);
    }
   }
  };

  restaurarSesion();
  const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
   if (event === "SIGNED_OUT") {
    setUser(null);
    setTab("");
   }
  });

  return () => {
   mounted = false;
   authListener?.subscription?.unsubscribe();
  };
 }, []);

 useEffect(() => {
  const check = () => setCollapsed(window.innerWidth < 820);
  check();
  window.addEventListener("resize", check);
  return () => window.removeEventListener("resize", check);
 }, []);

 // PQRS con mensajes nuevos para quien entra (docs/pqrs_no_leidos.sql): mapa
 // {pqrs_id: {cantidad, ultimo}}. Se carga al entrar y se actualiza en vivo; un
 // mensaje del "otro lado" muestra un aviso. Si la base aun no tiene las
 // funciones, no se muestra nada.
 const [pqrsNoLeidas, setPqrsNoLeidas] = useState({});
 const cargarPqrsNoLeidas = async () => {
  const { data, error } = await supabase.rpc('pqrs_no_leidas');
  if (error) return;
  setPqrsNoLeidas(Object.fromEntries((data || []).map(r => [r.pqrs_id, { cantidad: r.cantidad, ultimo: r.ultimo }])));
 };
 const marcarPqrsLeida = async (id) => {
  if (!id) return;
  setPqrsNoLeidas(m => { if (!m[id]) return m; const n = { ...m }; delete n[id]; return n; });
  await supabase.rpc('marcar_pqrs_leida', { p_pqrs: id });
 };
 useEffect(() => {
  if (!user || !["admin", "operador", "cliente"].includes(user.rol)) return undefined;
  const soyLogistica = ["admin", "operador"].includes(user.rol);
  cargarPqrsNoLeidas();
  const canal = supabase.channel('pqrs-observaciones').on('postgres_changes',
   { event: 'INSERT', schema: 'public', table: 'pqrs_observaciones' },
   ({ new: fila }) => {
    if (!fila?.pqrs_id || fila.autor_id === user.id) return;
    window.dispatchEvent(new CustomEvent('pqrs-observacion', { detail: fila }));
    const deLogistica = ["admin", "operador"].includes(fila.autor_rol);
    if (deLogistica === soyLogistica) return;
    showToast(`Nuevo mensaje en ${fila.pqrs_id}${fila.autor_nombre ? ` de ${fila.autor_nombre}` : ""}`, "info");
    cargarPqrsNoLeidas();
   }).subscribe();
  return () => { supabase.removeChannel(canal); };
 }, [user?.id, user?.rol]);

 // GPS del conductor: arranca solo al entrar a QTracking. La primera vez se le
 // muestra el aviso de que su ubicacion se comparte con la empresa (Ley 1581) y
 // arranca al aceptarlo. Si lo detuvo en esta sesion, no se vuelve a prender.
 const [avisoGps, setAvisoGps] = useState(false);
 const claveAvisoGps = user ? `qtracking_aviso_gps_${user.id}` : "";
 useEffect(() => {
  if (user?.rol !== "conductor" || !user.conductor_db_id) return;
  let aceptado = false;
  try { aceptado = localStorage.getItem(claveAvisoGps) === "1"; } catch { aceptado = false; }
  if (!aceptado) { setAvisoGps(true); return; }
  if (!gpsApagadoEnSesion()) iniciarGpsConductor(user.conductor_db_id);
 }, [user?.id, user?.conductor_db_id]);
 const aceptarAvisoGps = () => {
  try { localStorage.setItem(claveAvisoGps, "1"); } catch { /* sin almacenamiento */ }
  setAvisoGps(false);
  iniciarGpsConductor(user?.conductor_db_id);
 };

 // Ubicaciones en vivo de los conductores, cada 20 s, para quien las ve. Si la
 // tabla aun no existe en esa base, se deja de intentar.
 useEffect(() => {
  if (!user || !["admin", "operador", "cliente", "transportista"].includes(user.rol)) return undefined;
  let activo = true, t = null;
  const ciclo = async () => {
   const ok = await leerUbicaciones();
   if (activo && ok) t = setTimeout(ciclo, 20000);
  };
  const canal = supabase.channel('gps-conductores').on('postgres_changes',
   { event: '*', schema: 'public', table: 'gps_conductores' },
   ({ new: fila }) => { if (activo && fila?.conductor_id) recibirGps(fila); }
  ).subscribe();
  ciclo();
  return () => { activo = false; clearTimeout(t); supabase.removeChannel(canal); };
 }, [user?.id, user?.rol]);

 if (cargando) return (
  <div style={{ minHeight:"100vh", background:"#fff", display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column", gap:18, fontFamily:"'Segoe UI', system-ui, sans-serif" }}>
   <img src={logoSrc} alt="SomosPro" style={{ width:88, height:88, objectFit:"contain" }} />
   <div style={{ color:"#18213f", fontSize:20, fontWeight:800, textAlign:"center" }}>Bienvenido a SomosPro</div>
  </div>
 );

 if (!user) return <Login onLogin={handleLogin} />;

 const props = { pedidos, setPedidos, conductores, setConductores, usuarios, setUsuarios, showToast, user };

 window._recargar = refrescar;
 // Para los flujos que solo tocan pedidos (subir soportes desde el detalle).
 window._recargarPedidos = recargarPedidos;

 const renderContent = () => {
  const sb = supabase;
  const re = cargarTodo;
  switch (tab) {
   case "dashboard":   return <Dashboard cliente={user.rol === "cliente" ? user : null} pedidos={pedidos} conductores={conductores} transportistas={transportistas} devoluciones={devoluciones} recogidas={recogidas} pqrs={pqrs} pqrsConMensajes={Object.keys(pqrsNoLeidas).length} promesas={promesas} ciudades={ciudades} setActiveTab={navegar}
    onVerModulo={(destino, filtro) => { navegar(destino); setFiltroModulo({ tab: destino, filtro }); }}
    onBuscarPedido={(q)=>{ setBusquedaPedidos(q); setEstadoPedidos(""); setTab(user.rol === "cliente" ? "consultas" : "pedidos"); }}
    onVerEstado={(e)=>{ setBusquedaPedidos(""); setEstadoPedidos(e); setTab(user.rol === "cliente" ? "consultas" : "pedidos"); }}/>;
   case "pedidos":    return <Pedidos pedidos={pedidos} setPedidos={setPedidos} conductores={conductores} ciudades={ciudades} showToast={showToast} paqueterias={paqueterias} transportistas={transportistas} promesas={promesas} busquedaInicial={busquedaPedidos} estadoInicial={estadoPedidos} recargar={recargarPedidos} user={user}/>;
   case "rastreo":    return <RastreoGPS pedidos={pedidos} conductores={conductores} ciudades={ciudades}/>;
   case "conductores":  return <Conductores conductores={conductores} pedidos={pedidos} showToast={showToast} transportistas={transportistas} recargar={recargarConductores} puedeEditar={user.rol==="admin"}
    onVerPedidos={(c)=>{ setEstadoPedidos(""); setBusquedaPedidos(c.placa || c.nombre || ""); setTab("pedidos"); }}/>;
   // El operador crea empresas e inscribe conductores; editar queda para el admin.
   case "transportistas": return <Transportistas transportistas={transportistas} conductores={conductores} pedidos={pedidos} showToast={showToast} user={{rol:"admin",nombre:"Admin"}} recargar={recargarTransportistas} setActiveTabExterno={navegar} puedeEditar={user.rol === "admin"}/>;
   case "resumen":    return <ResumenTransportador pedidos={pedidos} conductores={conductores} devoluciones={devoluciones} recogidas={recogidas}/>;
   case "facturas":    return user.rol==="admin"||user.rol==="operador"
    ? <FacturasProveedor facturas={facturas} transportistas={transportistas} pedidos={pedidos} devoluciones={devoluciones} recogidas={recogidas} showToast={showToast} recargar={recargarFacturas}/>
    : <Consultas pedidos={pedidos} conductores={conductores} ciudades={ciudades} devoluciones={devoluciones} recogidas={recogidas} promesas={promesas} showToast={showToast} user={user}/>;
   case "promesas":    return <GestionPromesas promesas={promesas} ciudades={ciudades} showToast={showToast} recargar={recargarPromesas}/>;
   case "ciudades":    return <Ciudades ciudades={ciudades} pedidos={pedidos} showToast={showToast} recargar={recargarCiudades}/>;
   case "paqueterias":  return <GestionPaqueterias paqueterias={paqueterias} pedidos={pedidos} showToast={showToast} recargar={recargarPaqueterias}/>;
   case "usuarios":    return <Usuarios usuarios={usuarios} transportistas={transportistas} showToast={showToast} recargar={recargarUsuarios}/>;
   case "mi_empresa":
   case "mis_conductores_transp":
   case "mis_pedidos_transp":
    return <Transportistas transportistas={transportistas} conductores={conductores} pedidos={pedidos} showToast={showToast} user={user} recargar={recargarTransportistas}
     vista={tab === "mis_conductores_transp" ? "conductores" : tab === "mis_pedidos_transp" ? "pedidos" : "empresa"}
     conductorInicial={tab === "mis_pedidos_transp" ? conductorTransp : ""}
     onIr={(destino, condId) => { setConductorTransp(condId || ""); navegar(destino); }}/>;
   case "mis_pedidos":  return <MisPedidosConductor pedidos={pedidos} user={user} conductores={conductores} ciudades={ciudades} promesas={promesas} showToast={showToast} recargar={recargarPedidos}/>;
   case "mis_devoluciones": return <MisDevolucionesConductor devoluciones={devoluciones} user={user}/>;
   case "mis_recogidas": return <MisRecogidasConductor recogidas={recogidas} user={user}/>;
   case "mi_ubicacion":  return <MiUbicacion user={user} pedidos={pedidos} promesas={promesas}/>;
   case "consultas":   return <Consultas busquedaInicial={busquedaPedidos} filtroInicial={estadoPedidos} pedidos={pedidos} conductores={conductores} ciudades={ciudades} devoluciones={devoluciones} recogidas={recogidas} promesas={promesas} showToast={showToast} user={user}
    onNuevaPQRS={() => { navegar("pqrs"); setPqrsNueva(true); }}/>;
   case "pqrs":      return <ModuloPQRS pqrs={pqrs} pedidos={pedidos} conductores={conductores} showToast={showToast} user={user} recargar={recargarPqrs}
    nuevaInicial={pqrsNueva} onConsumirNueva={() => setPqrsNueva(false)}
    noLeidas={pqrsNoLeidas} onLeida={marcarPqrsLeida} filtroInicial={filtroDe("pqrs")}/>;
   case "devoluciones":  return <ModuloDevoluciones devoluciones={devoluciones} conductores={conductores} ciudades={ciudades} transportistas={transportistas} paqueterias={paqueterias} pedidos={pedidos} showToast={showToast} user={user} recargar={recargarDevoluciones}/>;
   case "recogidas":   return <ModuloRecogidas recogidas={recogidas} conductores={conductores} ciudades={ciudades} transportistas={transportistas} paqueterias={paqueterias} showToast={showToast} user={user} recargar={recargarRecogidas} filtroInicial={filtroDe("recogidas")}/>;
   // Modulo de cartera: todas sus vistas entran por el mismo despachador.
   case "cartera_sedes":
   case "cartera_asesores":
   case "cartera_cargar":
   case "cartera_pedidos":
   case "cartera_logistica":
   case "cartera_consultas":
   case "cartera_devueltos":
    return <ModuloCartera tab={tab} user={user} showToast={showToast} setTab={setTab} onPedidosCambiaron={recargarPedidos}/>;
   default:        return <Dashboard pedidos={pedidos} conductores={conductores}/>;
  }
 };

 return (
  <div style={{ display: "flex", minHeight: "100vh", fontFamily: "'Segoe UI', system-ui, sans-serif", background: "#fafafa" }}>
   {!esMovil && (
    <SidebarApp user={user} activeTab={tab} setActiveTab={navegar} onLogout={handleLogout} onShareApp={()=>setModCompartir(true)} collapsed={collapsed} setCollapsed={setCollapsed} pqrs={pqrs}
     contadores={{ pqrs: Object.keys(pqrsNoLeidas).length }} />
   )}
   <main style={{
    flex: 1, minWidth: 0, overflowY: "auto", maxWidth: "100%", boxSizing: "border-box", background: "#fafafa",
    padding: esMovil ? "16px 16px " + (ALTO_BARRA + 16) + "px" : "28px 24px",
   }}>
    {renderContent()}
   </main>
   {esMovil && (
    <NavegacionMovil user={user} activeTab={tab} setActiveTab={navegar} onLogout={handleLogout} onShareApp={()=>setModCompartir(true)}
     contadores={{ pqrs: Object.keys(pqrsNoLeidas).length }} />
   )}
   {modCompartir && <LinkCompartir onClose={()=>setModCompartir(false)} />}
   {toast && <Toast msg={toast.msg} type={toast.type} onDone={() => setToast(null)} />}
   {avisoGps && (
    <ModalForm titulo="Tu ubicación" descripcion="Uso de la ubicación del celular"
     onClose={aceptarAvisoGps} onPrimario={aceptarAvisoGps} textoPrimario="Entendido" textoCancelar="Cerrar">
     <div style={{ fontSize:14, lineHeight:1.55, color:T.color.tinta2, display:"flex", flexDirection:"column", gap:10 }}>
      <p style={{ margin:0 }}>Mientras tengas QTracking abierto, tu ubicación se comparte con la empresa para hacer seguimiento a las entregas.</p>
      <p style={{ margin:0 }}>Solo se guarda tu última posición, no el recorrido, y la ven logística y los responsables de los pedidos.</p>
      <p style={{ margin:0 }}>Puedes apagarla cuando quieras en <strong>Mi ubicación</strong>. Al volver a abrir QTracking se activa de nuevo.</p>
      <p style={{ margin:0, color:T.color.tinta3, fontSize:12.5 }}>Si el celular pregunta si permites usar la ubicación, elige <strong>Permitir</strong>.</p>
     </div>
    </ModalForm>
   )}
  </div>
 );
}
