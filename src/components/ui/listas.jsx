import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, MoreHorizontal, Search, Trash2, X } from 'lucide-react';
import { T, tarjeta } from '../../design/tokens';
import { useEsMovil, ALTO_BARRA } from '../../design/responsive';
import { ESTADOS_PEDIDO } from '../../Constants';
import { RANGOS_FECHA, FECHA_MIN, FECHA_MAX } from '../../utils/fechas';

// Piezas compartidas por las pantallas de listado (Pedidos, Conductores, Usuarios).
// Viven aqui para que las tres se vean y se comporten igual: si cambia el estilo de
// una barra de filtros o de un paginador, cambia en todas a la vez.

export const th = {
 ...T.texto.seccion, color: T.color.placeholder, textAlign: "left",
 padding: "10px 18px", whiteSpace: "nowrap",
};

export const td = {
 padding: "12px 18px", fontSize: 13, color: T.color.tinta2, verticalAlign: "middle",
 borderBottom: `1px solid ${T.color.divisor}`,
};

// Celdas con cifras: alineadas a la derecha y con numeros de ancho fijo, para que
// las columnas no bailen al cambiar de pagina.
export const tdCifra = {
 ...td, textAlign: "right", fontWeight: 700, color: T.color.tinta,
 fontVariantNumeric: "tabular-nums",
};

export const mono = {
 fontFamily: T.fuente.mono, fontWeight: 500, fontSize: 12, color: T.color.tinta3,
};

// Chip para IDs, placas y NIT.
export const chipMono = {
 ...mono, color: T.color.tinta2, background: T.color.superficie2,
 border: `1px solid ${T.color.borde}`, borderRadius: T.radio.chico,
 padding: "3px 8px", display: "inline-block",
};

export const botonBarra = {
 display: "inline-flex", alignItems: "center", gap: 8, padding: "0 14px", height: 38,
 border: `1px solid ${T.color.borde2}`, borderRadius: T.radio.boton,
 background: T.color.superficie, cursor: "pointer", fontFamily: "inherit",
 fontSize: 13, fontWeight: 600, color: T.color.tinta2, whiteSpace: "nowrap",
};

export const botonPrincipal = {
 ...botonBarra, background: T.color.marca, border: "none", color: "#fff", fontWeight: 600,
};

// Boton pequeno para dentro de una fila.
export const botonFila = { ...botonBarra, height: 30, padding: "0 11px", fontSize: 12.5 };

export const iconoAccion = {
 border: "none", background: "transparent", cursor: "pointer",
 color: T.color.tinta3, padding: 7, borderRadius: T.radio.chico,
 display: "grid", placeItems: "center",
};

// Disenio 26: Eliminar es un icono gris que solo se pinta rojo al pasar el
// cursor, para que la accion destructiva no sea lo primero que se ve.
export function BotonEliminar({ onClick, title = "Eliminar", tam = 15 }) {
 const [encima, setEncima] = React.useState(false);
 return (
  <button title={title} onClick={onClick}
   onMouseEnter={() => setEncima(true)} onMouseLeave={() => setEncima(false)}
   style={{ ...iconoAccion, color: encima ? T.color.mal : T.color.tinta3, background: encima ? T.color.malSuave : "transparent" }}>
   <Trash2 size={tam} />
  </button>
 );
}

export function Pagina({ children, anchoCompleto = false }) {
 // Los margenes negativos anulan el relleno del contenedor para que el fondo
 // llegue a los bordes; en el celular ese relleno es otro, y abajo hay que
 // devolver el espacio que reserva la barra de navegacion.
 const esMovil = useEsMovil();
 const pie = ALTO_BARRA + 16;
 return (
  <div style={{
   minHeight: "100%", background: T.color.fondo, color: T.color.tinta,
   margin: esMovil ? `-16px -16px -${pie}px` : "-28px -24px",
   padding: esMovil ? `16px 16px ${pie + 12}px` : "28px 36px 36px",
  }}>
   <div style={{ width: anchoCompleto ? "100%" : undefined, maxWidth: anchoCompleto ? "none" : 1320, margin: "0 auto", display: "flex", flexDirection: "column", gap: esMovil ? 14 : 20 }}>
    {children}
   </div>
  </div>
 );
}

export function Encabezado({ titulo, descripcion, acciones }) {
 return (
  <header style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 20, flexWrap: "wrap" }}>
   <div>
    <h1 style={{ margin: 0, ...T.texto.titulo }}>{titulo}</h1>
    {descripcion && <p style={{ margin: "4px 0 0", color: T.color.tinta3, ...T.texto.subtitulo }}>{descripcion}</p>}
   </div>
   {acciones && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{acciones}</div>}
  </header>
 );
}

// Fila de indicadores. Cada uno puede ser un filtro: si trae onClick, se dibuja
// como tarjeta pulsable y la activa se resalta.
export function Indicadores({ items }) {
 const pulsables = items.some(i => i.onClick);
 if (pulsables) {
  return (
   <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 }}>
    {items.map(i => (
     <button key={i.label} onClick={i.onClick} style={{
      ...tarjeta, padding: "14px 16px", textAlign: "left", cursor: "pointer", fontFamily: "inherit",
      border: `1px solid ${i.activo ? T.color.marca : T.color.borde}`,
      boxShadow: i.activo ? `0 0 0 3px ${T.color.marcaSuave}` : T.sombra.tarjeta,
     }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 6 }}>
       <span style={{ width: 7, height: 7, borderRadius: 4, background: i.color || T.color.tinta3, flexShrink: 0 }} />
       <span style={{ fontSize: 12.5, color: T.color.tinta2, lineHeight: 1.2 }}>{i.label}</span>
      </div>
      <div style={{ ...T.texto.cifra, color: i.activo ? T.color.marca : T.color.tinta }}>
       {Number(i.valor).toLocaleString("es-CO")}
      </div>
     </button>
    ))}
   </section>
  );
 }
 // En el celular caben dos por fila: con cuatro en una sola, la cifra y su
 // etiqueta se parten y no se leen. La linea divisoria pasa a ser tambien la de
 // arriba, porque con dos filas la de la izquierda sola deja huecos.
 const esMovil = useEsMovil();
 const columnas = esMovil ? Math.min(items.length, 2) : items.length;
 return (
  <section style={{ ...tarjeta, display: "grid", gridTemplateColumns: `repeat(${columnas},minmax(0,1fr))` }}>
   {items.map((i, n) => (
    <div key={i.label} style={{
     padding: esMovil ? "14px 16px" : "18px 22px",
     borderLeft: n % columnas === 0 ? "none" : `1px solid ${T.color.borde}`,
     borderTop: n >= columnas ? `1px solid ${T.color.borde}` : "none",
     minWidth: 0,
    }}>
     <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 8 }}>
      <span style={{ width: 7, height: 7, borderRadius: 4, background: i.color || T.color.tinta3, flexShrink: 0 }} />
      <span style={{ fontSize: 12.5, color: T.color.tinta2, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.label}</span>
     </div>
     <div style={{ ...T.texto.cifra, color: i.destacado ? T.color.marca : T.color.tinta }}>
      {Number(i.valor).toLocaleString("es-CO")}
     </div>
    </div>
   ))}
  </section>
 );
}

export function Buscador({ valor, onChange, placeholder, ancho = 280 }) {
 return (
  <div style={{ position: "relative", width: ancho, maxWidth: "100%" }}>
   <Search size={15} style={{ position: "absolute", left: 12, top: 11, color: T.color.tinta3 }} />
   <input value={valor} onChange={e => onChange(e.target.value)} placeholder={placeholder} style={{
    width: "100%", boxSizing: "border-box", height: 36, padding: "0 12px 0 34px",
    border: `1px solid ${T.color.borde2}`, borderRadius: T.radio.control,
    fontSize: 13, fontFamily: "inherit", color: T.color.tinta, outline: "none",
    background: T.color.superficie2,
   }}/>
  </div>
 );
}

export function SelectFiltro({ valor, onChange, children, ancho = 210 }) {
 return (
  <select value={valor} onChange={e => onChange(e.target.value)} style={{
   padding: "9px 12px", border: `1px solid ${T.color.borde2}`,
   borderRadius: T.radio.control, background: T.color.superficie,
   fontSize: 13, fontFamily: "inherit", color: T.color.tinta,
   cursor: "pointer", outline: "none", maxWidth: ancho,
  }}>{children}</select>
 );
}

// Filtro por fecha de ingreso: un atajo (hoy, 7, 30, 90 dias) o "Elegir
// fechas", que muestra Desde y Hasta. Cualquiera de los dos puede quedar vacio.
// En el celular ocupa todo el ancho.
export function FiltroFechas({ rango, setRango, desde, setDesde, hasta, setHasta, ancho = 190 }) {
 const caja = {
  padding: "8px 10px", border: `1px solid ${T.color.borde2}`, borderRadius: T.radio.control,
  background: T.color.superficie, fontSize: 13, fontFamily: "inherit", color: T.color.tinta,
  outline: "none", minWidth: 0,
 };
 return (
  <div title="Fecha de ingreso del pedido" style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap", maxWidth: "100%" }}>
   <SelectFiltro valor={rango} onChange={setRango} ancho={ancho}>
    {RANGOS_FECHA.map(r => <option key={r.id} value={r.id}>{r.id === "todo" ? "Ingreso: todas las fechas" : `Ingreso: ${r.label.charAt(0).toLowerCase()}${r.label.slice(1)}`}</option>)}
   </SelectFiltro>
   {rango === "rango" && (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
     <input type="date" aria-label="Desde" value={desde} min={FECHA_MIN} max={hasta || FECHA_MAX} onChange={e => setDesde(e.target.value)} style={caja} />
     <span style={{ fontSize: 12.5, color: T.color.tinta3 }}>a</span>
     <input type="date" aria-label="Hasta" value={hasta} min={desde || FECHA_MIN} max={FECHA_MAX} onChange={e => setHasta(e.target.value)} style={caja} />
    </span>
   )}
  </div>
 );
}

// Filtro por fecha en un solo control: a la izquierda se elige por cual fecha
// (ingreso, pedido, despacho...) y a la derecha van Desde y Hasta. Cualquiera de
// los dos puede quedar vacio; la x los limpia.
export function FiltroPorFecha({ campo, setCampo, campos, desde, setDesde, hasta, setHasta }) {
 const actual = campos.find(c => c.id === campo) || campos[0];
 const fecha = {
  border: "none", outline: "none", background: "transparent", padding: 0, minWidth: 0, width: 118,
  fontSize: 12.5, fontFamily: T.fuente.mono, color: T.color.tinta2,
 };
 return (
  <div title="Filtrar por fecha" style={{
   display: "inline-flex", alignItems: "stretch", height: 36, maxWidth: "100%",
   border: `1px solid ${T.color.borde2}`, borderRadius: T.radio.control,
   background: T.color.superficie, overflow: "hidden",
  }}>
   <label style={{
    position: "relative", display: "inline-flex", alignItems: "center", gap: 6, padding: "0 10px 0 12px",
    background: T.color.superficie2, borderRight: `1px solid ${T.color.borde2}`,
    fontSize: 13, fontWeight: 600, color: T.color.tinta2, cursor: "pointer", whiteSpace: "nowrap",
   }}>
    {actual.label}
    <ChevronDown size={14} style={{ color: T.color.tinta3 }} />
    <select value={actual.id} aria-label="Filtrar por fecha" onChange={e => setCampo(e.target.value)}
     style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer", fontSize: 13 }}>
     {campos.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
    </select>
   </label>
   <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "0 10px" }}>
    <input type="date" aria-label="Desde" value={desde} min={FECHA_MIN} max={hasta || FECHA_MAX} onChange={e => setDesde(e.target.value)} style={fecha} />
    <span style={{ color: T.color.tinta4, fontSize: 12 }}>→</span>
    <input type="date" aria-label="Hasta" value={hasta} min={desde || FECHA_MIN} max={FECHA_MAX} onChange={e => setHasta(e.target.value)} style={fecha} />
    {(desde || hasta) && (
     <button onClick={() => { setDesde(""); setHasta(""); }} title="Quitar fechas" aria-label="Quitar fechas" style={{
      border: "none", background: "transparent", cursor: "pointer", padding: 0, color: T.color.tinta3, display: "grid", placeItems: "center",
     }}><X size={14} /></button>
    )}
   </div>
  </div>
 );
}

export function Segmentado({ valor, onChange, opciones }) {
 return (
  <div style={{
   display: "inline-flex", padding: 3, gap: 2, background: T.color.superficie2,
   borderRadius: T.radio.control, border: `1px solid ${T.color.borde}`,
  }}>
   {opciones.map(([id, label]) => (
    <button key={id} onClick={() => onChange(id)} style={{
     border: "none", cursor: "pointer", fontFamily: "inherit", padding: "6px 14px",
     borderRadius: 8, fontSize: 13, fontWeight: valor === id ? 700 : 500,
     color: valor === id ? T.color.tinta : T.color.tinta2,
     background: valor === id ? T.color.superficie : "transparent",
     boxShadow: valor === id ? T.sombra.tarjeta : "none",
    }}>{label}</button>
   ))}
  </div>
 );
}

export function BarraFiltros({ children, derecha }) {
 return (
  <div style={{
   display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
   padding: 14, borderBottom: `1px solid ${T.color.borde}`,
  }}>
   {children}
   {derecha && (
    <div style={{ marginLeft: "auto", fontSize: 12.5, color: T.color.tinta3, whiteSpace: "nowrap" }}>
     {derecha}
    </div>
   )}
  </div>
 );
}

// Barra que aparece al marcar filas. Sustituye a la de filtros para que las
// acciones masivas no compitan con los controles de busqueda.
export function BarraSeleccion({ cantidad, onLimpiar, acciones }) {
 return (
  <div style={{
   display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
   padding: "10px 14px", borderBottom: `1px solid ${T.color.marcaBorde}`,
   background: T.color.marcaSuave,
  }}>
   <span style={{ fontSize: 13, fontWeight: 700, color: T.color.marca }}>
    {cantidad} seleccionado{cantidad === 1 ? "" : "s"}
   </span>
   <button onClick={onLimpiar} style={{
    ...iconoAccion, color: T.color.marca, display: "inline-flex", alignItems: "center", gap: 4,
    fontFamily: "inherit", fontSize: 12.5, fontWeight: 600, padding: "4px 8px",
   }}><X size={13} /> Quitar seleccion</button>
   <div style={{ marginLeft: "auto", display: "flex", gap: 8, flexWrap: "wrap" }}>{acciones}</div>
  </div>
 );
}

// Chip de estado: punto de color con su etiqueta al lado. El color nunca va solo.
export function ChipEstado({ estado, novedad }) {
 const color = T.estado[estado] || T.color.neutroPunto;
 const label = ESTADOS_PEDIDO[estado]?.label || estado;
 return (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
   <span style={{
    display: "inline-flex", alignItems: "center", gap: 6, padding: "3px 10px",
    borderRadius: T.radio.pastilla, background: T.estadoTono[estado]?.bg || T.color.neutroSuave,
    fontSize: 12, fontWeight: 600, color: T.estadoTono[estado]?.color || T.color.tinta2, whiteSpace: "nowrap",
   }}>
    <span style={{ width: 6, height: 6, borderRadius: 3, background: color }} />
    {label}
   </span>
   {novedad && (
    <span style={{
     padding: "3px 9px", borderRadius: T.radio.pastilla,
     background: T.color.malSuave, color: T.color.mal, fontSize: 11.5, fontWeight: 700,
    }}>Novedad</span>
   )}
  </span>
 );
}

export function Casilla({ marcada, onChange, titulo }) {
 return (
  <input type="checkbox" checked={marcada} onChange={onChange} title={titulo}
   style={{ cursor: "pointer", width: 15, height: 15, accentColor: T.color.marca }}/>
 );
}

// El menu se dibuja con position fixed, medido desde el boton: las tablas
// viven en contenedores con overflow (para el desplazamiento horizontal) y un
// menu absoluto quedaba recortado en las ultimas filas. Si abajo no cabe, se
// abre hacia arriba. Al desplazar o cambiar el tamanio de la ventana se cierra,
// porque ya no estaria junto a su boton.
export function MenuFila({ opciones }) {
 const [pos, setPos] = useState(null); // null = cerrado
 const ref = useRef(null);
 const boton = useRef(null);
 const abierto = pos !== null;
 useEffect(() => {
  if (!abierto) return;
  const fuera = (e) => { if (ref.current && !ref.current.contains(e.target)) setPos(null); };
  const cerrar = () => setPos(null);
  document.addEventListener("mousedown", fuera);
  window.addEventListener("scroll", cerrar, true);
  window.addEventListener("resize", cerrar);
  return () => {
   document.removeEventListener("mousedown", fuera);
   window.removeEventListener("scroll", cerrar, true);
   window.removeEventListener("resize", cerrar);
  };
 }, [abierto]);

 const alternar = () => {
  if (abierto) { setPos(null); return; }
  const r = boton.current.getBoundingClientRect();
  const alto = opciones.length * 36 + 14;
  const cabeAbajo = r.bottom + 4 + alto <= window.innerHeight;
  setPos({
   right: Math.max(8, window.innerWidth - r.right),
   ...(cabeAbajo ? { top: r.bottom + 4 } : { bottom: Math.max(8, window.innerHeight - r.top + 4) }),
  });
 };

 return (
  <div ref={ref} style={{ position: "relative", display: "flex", justifyContent: "flex-end" }}>
   <button ref={boton} onClick={alternar} title="Acciones" style={iconoAccion}>
    <MoreHorizontal size={17} />
   </button>
   {abierto && (
    <div style={{
     position: "fixed", ...pos, zIndex: 60, minWidth: 190,
     ...tarjeta, boxShadow: T.sombra.flotante, padding: 6,
    }}>
     {opciones.map(o => (
      <button key={o.texto} onClick={() => { setPos(null); o.accion(); }} disabled={o.inactivo} style={{
       width: "100%", textAlign: "left", border: "none", background: "transparent",
       cursor: o.inactivo ? "not-allowed" : "pointer", fontFamily: "inherit",
       padding: "8px 10px", borderRadius: T.radio.chico, fontSize: 13,
       color: o.peligro ? T.color.mal : T.color.tinta2, opacity: o.inactivo ? 0.5 : 1,
      }}>{o.texto}</button>
     ))}
    </div>
   )}
  </div>
 );
}

// Cuantas filas por pagina se pueden elegir en los listados: desde 100.
export const TAMANOS_PAGINA = [100, 200, 500];

// Paginador con numeros y saltos. Con miles de filas, poder ir a una pagina
// concreta importa mas que avanzar de una en una. Con setPageSize muestra
// ademas el selector de filas por pagina (TAMANOS_PAGINA); al cambiarlo se
// vuelve a la primera pagina.
export function Paginador({ total, page, setPage, pageSize, setPageSize }) {
 const paginas = Math.max(1, Math.ceil(total / pageSize));
 // El selector sigue visible si hay mas filas que el tamanio mas chico, para
 // poder volver a 100 despues de elegir 500.
 const conSelector = !!setPageSize && total > TAMANOS_PAGINA[0];
 if (paginas <= 1 && !conSelector) return null;

 const numeros = [];
 const agregar = (n) => { if (!numeros.includes(n)) numeros.push(n); };
 agregar(1);
 for (let n = page - 1; n <= page + 1; n++) if (n > 1 && n < paginas) agregar(n);
 agregar(paginas);
 numeros.sort((a, b) => a - b);

 const boton = (contenido, alPulsar, activo, inactivo, clave) => (
  <button key={clave} onClick={alPulsar} disabled={inactivo} style={{
   minWidth: 30, height: 30, padding: "0 8px", borderRadius: T.radio.chico,
   border: activo ? "none" : `1px solid ${T.color.borde2}`,
   background: activo ? T.color.marca : T.color.superficie,
   color: activo ? "#fff" : inactivo ? T.color.borde2 : T.color.tinta2,
   cursor: inactivo ? "not-allowed" : "pointer", fontFamily: "inherit",
   fontSize: 13, fontWeight: activo ? 700 : 500,
  }}>{contenido}</button>
 );

 const piezas = [];
 numeros.forEach((n, i) => {
  if (i > 0 && n - numeros[i - 1] > 1) {
   piezas.push(<span key={"e" + n} style={{ color: T.color.tinta3, padding: "0 4px" }}>...</span>);
  }
  piezas.push(boton(String(n), () => setPage(n), n === page, false, "p" + n));
 });

 return (
  <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", justifyContent: "flex-end" }}>
   {conSelector && (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, color: T.color.tinta3 }}>
     Mostrar
     <select value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }} style={{
      height: 30, padding: "0 8px", border: `1px solid ${T.color.borde2}`, borderRadius: T.radio.chico,
      background: T.color.superficie, color: T.color.tinta2, fontFamily: "inherit", fontSize: 13, cursor: "pointer",
     }}>
      {TAMANOS_PAGINA.map(n => <option key={n} value={n}>{n}</option>)}
     </select>
    </label>
   )}
   {paginas > 1 && (
    <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
     {boton("«", () => setPage(1), false, page === 1, "pri")}
     {boton("<", () => setPage(Math.max(1, page - 1)), false, page === 1, "ant")}
     {piezas}
     {boton(">", () => setPage(Math.min(paginas, page + 1)), false, page === paginas, "sig")}
     {boton("»", () => setPage(paginas), false, page === paginas, "ult")}
    </div>
   )}
  </div>
 );
}

// Pagina actual y filas por pagina de un listado. Si los filtros dejan menos
// paginas que la actual, se vuelve a la ultima que existe.
export function usePaginacion(total, inicial = TAMANOS_PAGINA[0]) {
 const [page, setPage] = useState(1);
 const [pageSize, setPageSize] = useState(inicial);
 const paginas = Math.max(1, Math.ceil(total / pageSize));
 useEffect(() => { if (page > paginas) setPage(paginas); }, [page, paginas]);
 const desde = total === 0 ? 0 : (page - 1) * pageSize + 1;
 const hasta = Math.min(total, page * pageSize);
 const cortar = (lista) => lista.slice((page - 1) * pageSize, page * pageSize);
 return { page, setPage, pageSize, setPageSize, desde, hasta, cortar };
}

// Contenedor de una tabla ancha. La barra de desplazamiento horizontal nativa
// queda al final de la tabla, debajo de todas las filas, y no se ve: si la
// tabla no cabe se pone otra barra arriba, sincronizada con la de abajo.
// Las dos usan la clase barra-x (index.css), mas gruesa que el resto.
export function TablaDesplazable({ children }) {
 const abajo = useRef(null);
 const arriba = useRef(null);
 const [ancho, setAncho] = useState(0);
 const [desborda, setDesborda] = useState(false);
 useEffect(() => {
  const el = abajo.current;
  if (!el) return undefined;
  const medir = () => { setAncho(el.scrollWidth); setDesborda(el.scrollWidth > el.clientWidth + 1); };
  medir();
  if (typeof ResizeObserver === "undefined") return undefined;
  const ro = new ResizeObserver(medir);
  ro.observe(el);
  if (el.firstElementChild) ro.observe(el.firstElementChild);
  return () => ro.disconnect();
 }, []);
 const seguir = (de, a) => () => {
  if (de.current && a.current && a.current.scrollLeft !== de.current.scrollLeft) a.current.scrollLeft = de.current.scrollLeft;
 };
 return (
  <div>
   {desborda && (
    <div ref={arriba} onScroll={seguir(arriba, abajo)} className="barra-x" aria-hidden="true"
     style={{ overflowX: "auto", overflowY: "hidden", borderBottom: `1px solid ${T.color.divisor}` }}>
     <div style={{ width: ancho, height: 1 }} />
    </div>
   )}
   <div ref={abajo} onScroll={seguir(abajo, arriba)} className="barra-x" style={{ overflowX: "auto" }}>
    {children}
   </div>
  </div>
 );
}

export function PieTabla({ izquierda, derecha }) {
 return (
  <div style={{
   display: "flex", alignItems: "center", justifyContent: "space-between",
   gap: 12, padding: "12px 16px", borderTop: `1px solid ${T.color.borde}`,
  }}>
   <span style={{ fontSize: 12.5, color: T.color.tinta3 }}>{izquierda}</span>
   {derecha}
  </div>
 );
}

// Maneja las filas marcadas de una tabla: alternar una, alternar la pagina
// completa y limpiar. Lo usan los listados que permiten seleccion masiva.
export function useSeleccion(idsVisibles) {
 const [seleccion, setSeleccion] = useState(() => new Set());

 const alternar = (id) => setSeleccion(prev => {
  const s = new Set(prev);
  if (s.has(id)) s.delete(id); else s.add(id);
  return s;
 });

 const todosMarcados = idsVisibles.length > 0 && idsVisibles.every(id => seleccion.has(id));

 const alternarPagina = () => setSeleccion(prev => {
  const s = new Set(prev);
  if (todosMarcados) idsVisibles.forEach(id => s.delete(id));
  else idsVisibles.forEach(id => s.add(id));
  return s;
 });

 const limpiar = () => setSeleccion(new Set());

 return { seleccion, alternar, alternarPagina, todosMarcados, limpiar, setSeleccion };
}
