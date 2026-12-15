import React, { useState } from 'react';
import { ChevronDown, Package } from 'lucide-react';
import { T } from '../../design/tokens';
import { ESTADOS_PEDIDO, OPCIONES_ESTADO_DESPACHO, estadoVisible } from '../../Constants';
import { transportePedido } from '../../utils/transporte';

// Resumen desplegable del pedido de una PQRS, para logistica (admin y
// operador): quien la gestiona ve el estado del pedido sin copiar el numero e
// ir a buscarlo a Pedidos. Se usa en el modal del escritorio y en la pantalla
// del celular.
//
// La PQRS guarda la referencia como texto (pedido_ref): se busca entre los
// pedidos ya cargados por numero, luego por guia interna y, si no, por la
// factura de la PQRS. No consulta la base.

const norm = (v) => String(v ?? "").trim().toLowerCase();

export function pedidoDePqrs(pqrs, pedidos = []) {
 const ref = norm(pqrs?.pedido_ref);
 const fac = norm(pqrs?.factura);
 if (ref) {
  const porId = pedidos.find(p => norm(p.id) === ref);
  if (porId) return porId;
  const porGuia = pedidos.find(p => norm(p.guia_interna) === ref);
  if (porGuia) return porGuia;
 }
 if (fac) return pedidos.find(p => norm(p.factura) === fac) || null;
 return null;
}

// Numeros y guias internas de los pedidos cargados, para saber rapido si la
// referencia de una PQRS es un pedido de QTracking.
export function refsPedidos(pedidos = []) {
 const s = new Set();
 pedidos.forEach(p => { if (p.id) s.add(norm(p.id)); if (p.guia_interna) s.add(norm(p.guia_interna)); });
 return s;
}

// La PQRS se radico marcando "El pedido no esta en QTracking": su referencia no
// coincide con ningun pedido. Si despues el pedido se carga, deja de marcarse.
export const pedidoNoRegistrado = (pqrs, refs) => Boolean(norm(pqrs?.pedido_ref)) && !refs.has(norm(pqrs.pedido_ref));

// Facturas de los pedidos cargados.
export function facturasPedidos(pedidos = []) {
 const s = new Set();
 pedidos.forEach(p => { if (norm(p.factura)) s.add(norm(p.factura)); });
 return s;
}

// La PQRS se radico marcando "La factura tampoco esta en QTracking".
export const facturaNoRegistrada = (pqrs, facturas) => Boolean(norm(pqrs?.factura)) && !facturas.has(norm(pqrs.factura));

export function EtiquetaNoRegistrado({ que = "pedido" }) {
 const factura = que === "factura";
 return (
  <span title={factura ? "La factura de esta PQRS no esta en QTracking" : "El pedido de esta PQRS no esta en QTracking"} style={{
   display: "inline-flex", alignItems: "center", fontSize: 10.5, fontWeight: 700, whiteSpace: "nowrap",
   padding: "1px 7px", borderRadius: T.radio.pastilla, background: T.color.ojoSuave, color: T.color.ojo,
  }}>{factura ? "Factura no registrada" : "Pedido no registrado"}</span>
 );
}

const fecha = (v) => (v ? String(v).slice(0, 10) : "-");

function Dato({ label, valor, mono }) {
 return (
  <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
   <span style={{ fontSize: 11, color: T.color.tinta3 }}>{label}</span>
   <span style={{
    fontSize: 13, fontWeight: 500, color: T.color.tinta, lineHeight: 1.35, overflowWrap: "anywhere",
    fontFamily: mono ? T.fuente.mono : "inherit",
   }}>{valor || "-"}</span>
  </div>
 );
}

export function ResumenPedidoPqrs({ pqrs, pedidos = [], conductores = [] }) {
 const [abierto, setAbierto] = useState(false);
 const pedido = pedidoDePqrs(pqrs, pedidos);
 // Si la referencia no es un pedido de QTracking se muestra el de la factura.
 const porFactura = pedido && ![pedido.id, pedido.guia_interna].some(v => norm(v) && norm(v) === norm(pqrs?.pedido_ref));
 const ev = pedido ? estadoVisible(pedido) : null;
 const tono = ev ? (T.estadoTono[ev] || T.estadoTono.sin_asignar) : null;
 const conductor = pedido ? conductores.find(c => String(c.id) === String(pedido.conductor_id)) : null;
 const tr = pedido ? transportePedido(pedido, conductor) : null;
 const despacho = pedido?.estado_despacho
  ? (OPCIONES_ESTADO_DESPACHO.find(o => o.value === pedido.estado_despacho)?.label || pedido.estado_despacho)
  : null;

 return (
  <section style={{ border: `1px solid ${T.color.borde}`, borderRadius: T.radio.tarjeta, background: T.color.superficie, overflow: "hidden" }}>
   <button type="button" onClick={() => setAbierto(a => !a)} aria-expanded={abierto} style={{
    width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "11px 14px",
    border: "none", background: "transparent", cursor: "pointer", fontFamily: "inherit", textAlign: "left", color: T.color.tinta,
   }}>
    <Package size={16} style={{ color: T.color.marca, flexShrink: 0 }} />
    <span style={{ fontSize: 13.5, fontWeight: 600 }}>{porFactura ? `Pedido de la factura ${pqrs.factura}` : "Resumen del pedido"}</span>
    {pedido ? (
     <span style={{
      display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600,
      padding: "3px 8px", borderRadius: T.radio.pastilla, background: tono.bg, color: tono.color, whiteSpace: "nowrap",
     }}>
      <span style={{ width: 6, height: 6, borderRadius: 3, background: T.estado[ev] || T.color.neutroPunto }} />
      {ESTADOS_PEDIDO[ev]?.label || pedido.estado}
     </span>
    ) : (
     <span style={{ fontSize: 12, color: T.color.tinta4 }}>No esta en QTracking</span>
    )}
    <ChevronDown size={16} style={{ marginLeft: "auto", color: T.color.tinta4, flexShrink: 0, transform: abierto ? "rotate(180deg)" : "none", transition: "transform .15s ease" }} />
   </button>

   {abierto && (
    <div style={{ borderTop: `1px solid ${T.color.divisor}`, padding: "12px 14px 14px" }}>
     {!pedido ? (
      <span style={{ fontSize: 13, color: T.color.tinta3 }}>
       {pqrs?.pedido_ref
        ? `El pedido "${pqrs.pedido_ref}" no esta en QTracking${pqrs?.factura ? ` y ningun pedido tiene la factura ${pqrs.factura}` : ""}.`
        : "La PQRS no tiene pedido de referencia."}
      </span>
     ) : (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "12px 16px" }}>
       <Dato label="Pedido" valor={pedido.id} mono />
       <Dato label="Guia interna" valor={pedido.guia_interna} mono />
       <Dato label="Factura" valor={pedido.factura} mono />
       <Dato label="Estado" valor={ESTADOS_PEDIDO[ev]?.label || pedido.estado} />
       <Dato label="Cliente" valor={pedido.cliente} />
       <Dato label="Destino" valor={[pedido.direccion, pedido.ciudad_nombre].filter(Boolean).join(" · ")} />
       <Dato label="Cajas" valor={String(pedido.cajas || 0)} />
       <Dato label="Transporte" valor={tr.noAplica ? "No aplica" : [tr.principal || "Sin asignar", tr.detalle].filter(Boolean).join(" · ")} />
       {despacho && <Dato label="Estado de despacho" valor={despacho} />}
       <Dato label="Ingreso" valor={fecha(pedido.fecha_creacion || pedido.created_at)} />
       <Dato label="Despacho" valor={fecha(pedido.fecha_despacho)} />
       <Dato label="Entrega estimada" valor={fecha(pedido.fecha_estimada)} />
       <Dato label="Entrega real" valor={fecha(pedido.fecha_real)} />
      </div>
     )}
    </div>
   )}
  </section>
 );
}
