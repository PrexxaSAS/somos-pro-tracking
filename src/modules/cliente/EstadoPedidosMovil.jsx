import React, { useState, useEffect } from 'react';
import { Boxes, ExternalLink, FileText, HelpCircle, Image as IconoImagen, MapPin, SlidersHorizontal, Truck } from 'lucide-react';
import { T, tonoFiltroPedido } from '../../design/tokens';
import { ESTADOS_PEDIDO, FILTROS_PROMESA, estadoVisible } from '../../Constants';
import { HojaFiltros } from '../pedidos/PedidosMovil';
import { transportePedido } from '../../utils/transporte';
import { enlacesDe } from '../../utils/observaciones';
import { BuscadorConductor, LineaResumen, ListaVacia } from '../conductor/PantallasConductor';
import { CabeceraLista, Chip, nombreCorto } from '../gestion/ListasMovil';

// Disenio 23: Estado de pedidos en el celular, con el mismo diseno y filtros
// de Pedidos (logistica): pestanas de estado con su conteo, buscador y la hoja
// de filtros (fecha, ciudad, conductor). La tarjeta es de solo lectura: Guia
// siempre; Rastrear, en purpura, solo si el pedido se mueve. "Nueva PQRS" va
// en el encabezado.
//
// Todo el filtrado lo hace Consultas, que es la misma logica del escritorio;
// esta pantalla solo lo dibuja.

const TONO = {
 sin_asignar: T.estadoTono.sin_asignar,
 en_preparacion: T.estadoTono.en_preparacion,
 en_transito: T.estadoTono.en_transito,
 paqueteria: T.estadoTono.paqueteria,
 entregado: T.estadoTono.entregado,
 novedad: T.estadoTono.novedad,
 solo_facturar: T.estadoTono.solo_facturar,
 cliente_recoge: T.estadoTono.cliente_recoge,
};

const botonIcono = (activo) => ({
 width: 34, height: 34, display: "grid", placeItems: "center", borderRadius: 9, flexShrink: 0, padding: 0, cursor: "pointer",
 background: activo ? T.color.marcaSuave : T.color.superficie2,
 border: activo ? "none" : `1px solid ${T.color.borde2}`,
 color: activo ? T.color.marca : T.color.tinta2,
});

function TarjetaPedidoCliente({ p, conductor, abierto, onRastrear, onGuia, onSoportes, mapa }) {
 const tr = transportePedido(p, conductor);
 const ev = estadoVisible(p);
 const tono = TONO[ev] || TONO.sin_asignar;
 const rastreable = ["en_transito", "paqueteria"].includes(p.estado);
 const soportes = (p.soportes || p.soportes_data || []).length;
 const transporte = tr.noAplica ? "No aplica"
  : !tr.principal ? "Sin asignar"
  : [conductor ? nombreCorto(tr.principal) : tr.principal, tr.detalle].filter(Boolean).join(" · ");
 return (
  <article style={{
   background: T.color.superficie, border: `1px solid ${abierto ? T.color.marca : T.color.borde}`, borderRadius: 12,
   padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8, color: T.color.tinta,
  }}>
   <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
    <span style={{ fontWeight: 700, fontSize: 14, fontVariantNumeric: "tabular-nums" }}>{p.guia_interna || p.id}</span>
    <span style={{ fontFamily: T.fuente.mono, fontSize: 11.5, color: p.factura ? T.color.tinta3 : T.color.placeholder }}>{p.factura || "Sin factura"}</span>
    <Chip bg={tono.bg} color={tono.color} punto={T.estado[ev] || T.color.neutroPunto} texto={ESTADOS_PEDIDO[ev]?.label || p.estado} />
   </div>
   <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
    <span style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.cliente}</span>
    <span style={{ fontSize: 12.5, color: T.color.tinta3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
     {[p.direccion, p.ciudad_nombre].filter(Boolean).join(" · ") || "Sin direccion"}
    </span>
   </div>
   <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 12, color: T.color.tinta3, paddingTop: 8, borderTop: `1px solid ${T.color.divisor}` }}>
    <span style={{ display: "flex", alignItems: "center", gap: 5, flexShrink: 0 }}>
     <Boxes size={14} style={{ color: T.color.placeholder }} />{p.cajas || 0} {Number(p.cajas) === 1 ? "caja" : "cajas"}
    </span>
    <span style={{ display: "flex", alignItems: "center", gap: 5, minWidth: 0, flex: 1, color: tr.principal ? T.color.tinta2 : T.color.placeholder, fontWeight: tr.principal ? 600 : 500 }}>
     <Truck size={14} style={{ flexShrink: 0 }} />
     <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{transporte}</span>
    </span>
    <span style={{ display: "flex", gap: 6, flexShrink: 0 }}>
     {soportes > 0 && (
      <button onClick={() => onSoportes(p)} title={`Soportes (${soportes})`} style={botonIcono(false)}><IconoImagen size={15} /></button>
     )}
     {enlacesDe(p.observaciones).map((url, i) => (
      <a key={url + i} href={url} target="_blank" rel="noopener noreferrer" title="Ver soporte" aria-label="Ver soporte"
       style={{ ...botonIcono(false), boxSizing: "border-box" }}><ExternalLink size={15} /></a>
     ))}
     <button onClick={() => onGuia(p)} title="Guia" style={botonIcono(false)}><FileText size={15} /></button>
     {rastreable && (
      <button onClick={() => onRastrear(p)} title={abierto ? "Ocultar mapa" : "Rastrear"} style={botonIcono(true)}><MapPin size={15} /></button>
     )}
    </span>
   </div>
   {abierto && mapa}
  </article>
 );
}

export function EstadoPedidosMovil({
 sobre, pedidos, filtrados, totalCajas, conductores = [], conductoresFiltro = [], ciudades = [],
 filtro, setFiltro, conteoPorEstado, estadosOrden, busq, setBusq,
 campoFecha = "ingreso", setCampoFecha, desde = "", setDesde, hasta = "", setHasta,
 ciudadF, setCiudadF, conductorF, setConductorF,
 onNuevaPQRS, onGuia, onSoportes, renderMapa,
}) {
 const [mapa, setMapa] = useState(null);
 const [tope, setTope] = useState(20);
 const [hoja, setHoja] = useState(false);
 useEffect(() => { setTope(20); }, [busq, filtro, campoFecha, desde, hasta, ciudadF, conductorF]);

 const activos = [!!(desde || hasta), !!ciudadF, !!conductorF].filter(Boolean).length;
 const limpiar = () => { setCampoFecha("ingreso"); setDesde(""); setHasta(""); setCiudadF(""); setConductorF(""); };
 const etiquetaFiltro = filtro === "todos"
  ? (filtrados.length === 1 ? "pedido" : "pedidos")
  : `pedidos · ${(ESTADOS_PEDIDO[filtro]?.label || FILTROS_PROMESA[filtro] || filtro).toLowerCase()}`;

 return (
  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
   <CabeceraLista sobre={sobre} titulo="Estado de pedidos"
    accion={onNuevaPQRS ? "PQRS" : null} icono={HelpCircle} onAccion={onNuevaPQRS} />

   <div style={{ display: "flex", gap: 8 }}>
    <div style={{ flex: 1, minWidth: 0 }}>
     <BuscadorConductor valor={busq} onChange={setBusq} placeholder="Pedido, guia, factura o destino" />
    </div>
    <button onClick={() => setHoja(true)} style={{
     display: "flex", alignItems: "center", gap: 6, height: 40, padding: "0 12px",
     background: T.color.superficie, border: `1px solid ${T.color.borde2}`,
     borderRadius: T.radio.control, cursor: "pointer", fontFamily: "inherit",
     fontSize: 13, fontWeight: 600, color: T.color.tinta2,
     position: "relative", flexShrink: 0,
    }}>
     <SlidersHorizontal size={16} style={{ color: T.color.tinta4 }} />
     Filtros
     {activos > 0 && (
      <span style={{
       position: "absolute", top: -5, right: -5, width: 18, height: 18,
       borderRadius: 9, background: T.color.marca, color: "#fff",
       fontSize: 10, fontWeight: 700, display: "grid", placeItems: "center",
      }}>{activos}</span>
     )}
    </button>
   </div>

   {/* Las mismas pestanas de estado de Pedidos (logistica), con su conteo. */}
   <div style={{
    display: "flex", gap: 6, overflowX: "auto",
    margin: "0 -16px", padding: "0 16px 2px", scrollbarWidth: "none",
   }}>
    {[["todos", "Todos"], ...estadosOrden.map(k => [k, ESTADOS_PEDIDO[k]?.label || FILTROS_PROMESA[k] || k])].map(([clave, label]) => {
     const activo = filtro === clave;
     const tono = tonoFiltroPedido(clave);
     return (
      <button key={clave} onClick={() => setFiltro(clave)} style={{
       display: "flex", alignItems: "center", gap: 6, height: 34, padding: "0 12px",
       borderRadius: T.radio.pastilla, cursor: "pointer", fontFamily: "inherit",
       fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", flexShrink: 0,
       background: activo ? tono.fuerte : T.color.superficie,
       color: activo ? "#fff" : T.color.tinta2,
       border: activo ? "1px solid transparent" : `1px solid ${T.color.borde2}`,
      }}>
       {label}
       <span style={{
        fontSize: 11, fontWeight: 700, padding: "0 6px", borderRadius: T.radio.pastilla,
        background: activo ? "rgba(255,255,255,.22)" : T.color.superficie2,
        color: activo ? "#fff" : T.color.tinta3,
       }}>{conteoPorEstado(clave)}</span>
      </button>
     );
    })}
   </div>

   <LineaResumen izquierda={`${filtrados.length.toLocaleString("es-CO")} ${etiquetaFiltro} · ${totalCajas} cajas`} />
   {filtrados.length === 0 ? (
    <ListaVacia>{pedidos.length === 0 ? "No hay pedidos." : "Ningun pedido coincide con los filtros."}</ListaVacia>
   ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
     {filtrados.slice(0, tope).map(p => {
      const cond = conductores.find(c => String(c.id) === String(p.conductor_id));
      const abierto = mapa === p.id;
      return (
       <TarjetaPedidoCliente key={p.id} p={p} conductor={cond} abierto={abierto}
        onRastrear={x => setMapa(abierto ? null : x.id)} onGuia={onGuia} onSoportes={onSoportes}
        mapa={abierto ? renderMapa(p, cond) : null} />
      );
     })}
     {filtrados.length > tope && (
      <button onClick={() => setTope(t => t + 20)} style={{
       minHeight: 46, borderRadius: T.radio.control, border: `1px solid ${T.color.borde2}`, background: T.color.superficie,
       color: T.color.tinta2, fontFamily: "inherit", fontSize: 13.5, fontWeight: 600, cursor: "pointer",
      }}>Ver mas pedidos</button>
     )}
    </div>
   )}

   {hoja && (
    <HojaFiltros
     ciudades={ciudades}
     pedidos={pedidos}
     conductoresActivos={conductoresFiltro}
     total={filtrados.length}
     campoFecha={campoFecha} setCampoFecha={setCampoFecha}
     desde={desde} setDesde={setDesde} hasta={hasta} setHasta={setHasta}
     ciudadF={ciudadF} setCiudadF={setCiudadF}
     conductorF={conductorF} setConductorF={setConductorF}
     onLimpiar={limpiar}
     onClose={() => setHoja(false)}
    />
   )}
  </div>
 );
}
