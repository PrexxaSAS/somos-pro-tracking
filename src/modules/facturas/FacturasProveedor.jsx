import React, { useState } from 'react';
import { P } from '../../Constants';
import { Btn, Card, Field, Modal } from '../../Subcomponentes';
import {
 ModalForm, Fila, Texto, Selector, AreaTexto,
} from '../../components/ui/formularios';
import { Download, FileText, Plus } from 'lucide-react';
import { useEsMovil } from '../../design/responsive';
import { FacturasMovil } from '../configuracion/ConfiguracionMovil';
import { T, tarjeta } from '../../design/tokens';
import {
 Pagina, Encabezado, Indicadores, BarraFiltros, Buscador, Paginador, TablaDesplazable, PieTabla,
 th, td, tdCifra, chipMono, botonBarra, botonFila, botonPrincipal, iconoAccion, BotonEliminar,
} from '../../components/ui/listas';

const campoFecha = {
 height: 32, padding: "0 10px", border: "1px solid #e6e4ec",
 borderRadius: 8, fontSize: 13, fontFamily: "inherit", outline: "none",
};
import { supabase } from '../../supabase';
import { mensajeError } from '../../utils/errors';
import { exportarCSVFacturaProveedor } from '../../utils/facturasCsv';
import { hoyLocal, FECHA_MIN, FECHA_MAX, fechaFueraDeRango } from '../../utils/fechas';
import { armarLineasInforme, descargarInformeCSV, exportarInformePDF } from '../../utils/informeFletes';
import { TIPO_ENVIO, claveGuia } from '../../utils/envioFactura';

const iSt = {
 border:`1.5px solid ${P[200]}`,borderRadius:10,padding:"10px 14px",
 fontSize:14,fontFamily:"inherit",outline:"none",background:"#fafafa",
 width:"100%",boxSizing:"border-box",
};

export function FacturasProveedor({ facturas, transportistas, pedidos, devoluciones = [], recogidas = [], showToast, recargar }) {
 const [modNueva, setModNueva] = useState(false);
 const [modDet,  setModDet]  = useState(null);
 const [busq,   setBusq]   = useState("");
 const [guard,   setGuard]   = useState(false);
 const [fechaDesde, setFechaDesde] = useState("");
 const [fechaHasta, setFechaHasta] = useState("");
 const [page, setPage] = useState(1);
 const [pageSize, setPageSize] = useState(100);
 const esMovil = useEsMovil();

 const vacio = { numero_factura:"", transportista_id:"", fecha_factura:"", valor_total:"", observaciones:"" };
 const [form, setForm] = useState(vacio);
 const f = k => v => setForm(p => ({...p, [k]: v}));

 // Crear factura 
 const crear = async () => {
  if (!form.numero_factura.trim() || !form.transportista_id || !form.fecha_factura || !form.valor_total) {
   showToast("Todos los campos son obligatorios", "error"); return;
  }
  if (fechaFueraDeRango(form.fecha_factura)) {
   showToast(`La fecha de factura no es valida (${form.fecha_factura}). Debe ser una fecha que exista, con año de 4 dígitos entre 2000 y 2999.`, "error"); return;
  }
  const valor = parseFloat(form.valor_total);
  if (isNaN(valor) || valor <= 0) { showToast("El valor total debe ser un numero mayor a 0", "error"); return; }
  setGuard(true);
  try {
   const { data, error } = await supabase.from('facturas_proveedor').insert({
    numero_factura: form.numero_factura.trim(),
    transportista_id: form.transportista_id,
    fecha_factura: form.fecha_factura,
    valor_total: valor,
    observaciones: form.observaciones.trim(),
   }).select().single();
   if (error) { showToast(mensajeError(error, "la factura"), "error"); setGuard(false); return; }
   showToast(" Factura creada Ahora agrega las guias relacionadias", "success");
   setModNueva(false); setForm(vacio);
   if (recargar) await recargar();
  } catch(e) { showToast("Error de conexion", "error"); }
  setGuard(false);
 };

 // Eliminar factura 
 const eliminar = async (id, num) => {
  if (!window.confirm(`Eliminar factura ${num}? Se eliminarn tambin las guias relacionadias.`)) return;
  const { error: guiasError } = await supabase.from('factura_guias').delete().eq('factura_id', id);
  if (guiasError) { showToast(mensajeError(guiasError, "las guias asociadias"), "error"); return; }
  const { error } = await supabase.from('facturas_proveedor').delete().eq('id', id);
  if (error) { showToast(mensajeError(error, "la factura"), "error"); return; }
  showToast("Factura eliminada", "info");
  if (recargar) await recargar();
 };

 // Filtro 
 const filtradas = (facturas||[]).filter(fac => {
  const q = busq.toLowerCase();
  if (q) {
   const trans = transportistas.find(t => t.id === fac.transportista_id);
   const matchQ = fac.numero_factura.toLowerCase().includes(q) ||
           (trans?.nombre||"").toLowerCase().includes(q);
   if (!matchQ) return false;
  }
  if (fechaDesde && fac.fecha_factura < fechaDesde) return false;
  if (fechaHasta && fac.fecha_factura > fechaHasta) return false;
  return true;
 });

 // Calcular valor por caja 
 const calcularLineas = (fac) => {
  const guias = fac.factura_guias || [];
  const totalCajas = guias.reduce((a, g) => a + (g.pedidos?.cajas || 0), 0);
  const valorCaja = totalCajas > 0 ? fac.valor_total / totalCajas : 0;
  return guias.map(g => ({
   ...g,
   cajas:   g.pedidos?.cajas   || 0,
   valorGuia: totalCajas > 0 ? Math.round(valorCaja * (g.pedidos?.cajas || 0)) : 0,
  }));
 };

 const formatCOP = n => new Intl.NumberFormat('es-CO', { style:'currency', currency:'COP', minimumFractionDigits:0 }).format(n);
 const border = "#e5e7eb";
 const cardStyle = { background:"#fff", border:`1px solid ${border}`, borderRadius:16, boxShadow:"0 1px 2px rgba(15,23,42,.03)" };
 const buttonBase = { border:`1px solid ${border}`, background:"#fff", color:"#111827", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer", fontFamily:"inherit" };
 const primaryButton = { ...buttonBase, background:"#6d42d8", borderColor:"#6d42d8", color:"#fff" };
 const totalValor = filtradas.reduce((a, fac) => a + (Number(fac.valor_total) || 0), 0);
 const totalGuias = filtradas.reduce((a, fac) => a + ((fac.factura_guias || []).length), 0);
 const pageItems = filtradas.slice((page - 1) * pageSize, page * pageSize);
 React.useEffect(() => { setPage(1); }, [busq, fechaDesde, fechaHasta, pageSize]);

 // Informe de fletes: una linea por guia de todas las facturas filtradas
 // (src/utils/informeFletes.js). Se descarga en CSV o se exporta a PDF.
 const [armandoInforme, setArmandoInforme] = useState(false);
 const periodoInforme = fechaDesde || fechaHasta
  ? `Facturas del ${fechaDesde || "inicio"} al ${fechaHasta || "hoy"}` : "Todas las facturas";
 // El archivo (CSV o PDF) lleva la fecha del dia en que se descarga.
 const nombreInforme = `Informe_fletes_${hoyLocal()}`;
 const conLineasInforme = async (hacer) => {
  setArmandoInforme(true);
  try {
   const lineas = await armarLineasInforme(filtradas, transportistas);
   if (lineas.length === 0) { showToast("Sin guias en el periodo seleccionado","error"); return; }
   await hacer(lineas);
  } catch { showToast("No se pudo armar el informe","error"); }
  finally { setArmandoInforme(false); }
 };
 const descargarInforme = () => conLineasInforme(async lineas => {
  descargarInformeCSV(lineas, nombreInforme);
  showToast(` CSV descargado ${lineas.length} lineas ${filtradas.length} factura(s)`,"success");
 });
 const informePDF = () => conLineasInforme(lineas => { exportarInformePDF(lineas, { nombre: nombreInforme, periodo: periodoInforme }); });

 // CSV de una sola factura, con el valor repartido por cajas como en Gestionar.
 const descargarFactura = (fac) => {
  const trans = transportistas.find(t => t.id === fac.transportista_id);
  exportarCSVFacturaProveedor(fac, calcularLineas(fac), trans, formatCOP);
 };

 const totalFiltrado = filtradas.reduce((a, f) => a + Number(f.valor_total || 0), 0);
 const guiasFiltradas = filtradas.reduce((a, f) => a + (f.factura_guias || []).length, 0);
 const fmtCOP = (n) => "$ " + Number(n || 0).toLocaleString("es-CO");

 const modales = (<>
   {/* Modal nueva factura */}
   {modNueva&&(
    <ModalForm
     titulo="Nueva factura de proveedor"
     descripcion="Registro para conciliacion con transportista"
     onClose={()=>{setModNueva(false);setForm(vacio);}}
     onPrimario={crear}
     guardando={guard}
     textoPrimario="Crear factura"
    >
     <Texto label="N factura del proveedor" obligatorio mono valor={form.numero_factura}
      onChange={f("numero_factura")} placeholder="FAC-PRO-001" />
     <Selector label="Transportista" obligatorio valor={form.transportista_id} onChange={f("transportista_id")}
      placeholder="Seleccione transportista"
      opciones={(transportistas||[]).map(x=>({ value:x.id, label:`${x.nombre} - NIT ${x.nit}` }))} />
     <Fila>
      <Texto label="Fecha de factura" obligatorio tipo="date" valor={form.fecha_factura} onChange={f("fecha_factura")} />
      <Texto label="Valor total" obligatorio tipo="number" prefijo="COP" valor={form.valor_total}
       onChange={f("valor_total")} placeholder="1500000" />
     </Fila>
     <AreaTexto label="Observaciones" opcional valor={form.observaciones} onChange={f("observaciones")}
      placeholder="Notas adicionales..." />
    </ModalForm>
   )}

   {/* Modal gestionar guias */}
   {modDet&&(
    <ModalFacturaGuias
     factura={modDet}
     pedidos={pedidos}
     devoluciones={devoluciones}
     recogidas={recogidas}
     transportistas={transportistas}
     showToast={showToast}
     recargar={async()=>{ if(recargar) await recargar(); setModDet(null); }}
     onClose={()=>setModDet(null)}
     formatCOP={formatCOP}
    />
   )}
 </>);

 // Disenio 26a: tarjetas con valor, transportista, ciudades de sus guias y
 // Gestionar. Todo llama a las mismas funciones del escritorio.
 if (esMovil) return (
  <Pagina>
   <FacturasMovil facturas={facturas||[]} filtradas={filtradas} transportistas={transportistas||[]}
    busq={busq} setBusq={setBusq} fechaDesde={fechaDesde} setFechaDesde={setFechaDesde}
    fechaHasta={fechaHasta} setFechaHasta={setFechaHasta}
    onInforme={descargarInforme} onInformePdf={informePDF} onGestionar={setModDet} onCSV={descargarFactura}
    onEliminar={(fac)=>eliminar(fac.id, fac.numero_factura)} onNueva={()=>setModNueva(true)} />
   {modales}
  </Pagina>
 );

 return (
  <Pagina>
   <Encabezado
    titulo="Facturas de proveedor"
    descripcion="Facturas de transportistas, guias relacionadas e informes de fletes"
    acciones={
     <button onClick={()=>setModNueva(true)} style={botonPrincipal}>
      <Plus size={16}/> Nueva factura
     </button>
    }
   />

   <Indicadores items={[
    { label:"Facturas", valor:filtradas.length, color:T.color.marca, destacado:true },
    { label:"Guias relacionadas", valor:guiasFiltradas, color:T.color.infoPunto },
    { label:"Sin guias", valor:filtradas.filter(f=>(f.factura_guias||[]).length===0).length, color:T.color.ojoPunto },
   ]}/>

   <section style={{ ...tarjeta, overflow:"hidden" }}>
    <BarraFiltros derecha={`${filtradas.length} de ${(facturas||[]).length}`}>
     <Buscador valor={busq} onChange={setBusq} placeholder="Buscar factura o transportista" ancho={260}/>
     <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
      <span style={{ fontSize:12.5, color:T.color.tinta3 }}>Desde</span>
      <input type="date" min={FECHA_MIN} max={FECHA_MAX} value={fechaDesde} onChange={e=>setFechaDesde(e.target.value)} style={campoFecha}/>
      <span style={{ fontSize:12.5, color:T.color.tinta3 }}>Hasta</span>
      <input type="date" min={FECHA_MIN} max={FECHA_MAX} value={fechaHasta} onChange={e=>setFechaHasta(e.target.value)} style={campoFecha}/>
      {(fechaDesde || fechaHasta) && (
       <button style={{ ...botonBarra, height:32 }} onClick={()=>{setFechaDesde("");setFechaHasta("");}}>Limpiar</button>
      )}
     </div>
    </BarraFiltros>

    {filtradas.length > 0 && (
     <div style={{
      display:"flex", alignItems:"center", gap:12, flexWrap:"wrap",
      padding:"11px 18px", borderBottom:`1px solid ${T.color.borde}`, background:T.color.superficie2,
     }}>
      <span style={{ fontSize:13, color:T.color.tinta2 }}>
       Informe consolidado de fletes: una linea por guia, para conciliar con el transportista.
      </span>
      <div style={{ display:"flex", gap:8, marginLeft:"auto" }}>
       <button style={botonBarra} onClick={descargarInforme} disabled={armandoInforme}>
        <Download size={15}/> {armandoInforme ? "Preparando..." : "Descargar CSV"}
       </button>
       <button style={botonBarra} onClick={informePDF} disabled={armandoInforme}>
        <FileText size={15}/> Exportar PDF
       </button>
      </div>
     </div>
    )}

    {filtradas.length === 0 ? (
     <div style={{ padding:48, textAlign:"center", color:T.color.tinta3, fontSize:14 }}>
      {(facturas||[]).length === 0 ? "Sin facturas registradas." : "Ninguna factura coincide con los filtros."}
     </div>
    ) : (
     <TablaDesplazable>
      <table style={{ width:"100%", borderCollapse:"collapse", minWidth:900 }}>
       <thead>
        <tr>
         <th style={th}>Factura</th>
         <th style={th}>Transportista</th>
         <th style={th}>Fecha</th>
         <th style={{...th, textAlign:"right"}}>Valor</th>
         <th style={{...th, textAlign:"right"}} title="Pedidos, devoluciones y recogidas">Guias</th>
         <th style={{...th, textAlign:"right"}}>Cajas / und.</th>
         <th style={{...th, textAlign:"right"}}>Acciones</th>
        </tr>
       </thead>
       <tbody>
        {pageItems.map(fac => {
         const trans = transportistas.find(x => x.id === fac.transportista_id);
         const guias = fac.factura_guias || [];
         const totalCajas = guias.reduce((a,g) => a + (g.pedidos?.cajas || 0), 0);
         return (
          <tr key={fac.id}>
           <td style={td}><span style={chipMono}>{fac.numero_factura}</span></td>
           <td style={{ ...td, fontWeight:600, color:T.color.tinta }}>
            {trans?.nombre || <span style={{ color:T.color.tinta3, fontWeight:400 }}>Sin transportista</span>}
           </td>
           <td style={td}>{fac.fecha_factura || "-"}</td>
           <td style={tdCifra}>{fmtCOP(fac.valor_total)}</td>
           <td style={tdCifra}>
            <span style={{
             display:"inline-flex", minWidth:26, justifyContent:"center", padding:"3px 9px",
             borderRadius:6, fontSize:12, fontWeight:700,
             background: guias.length ? T.color.marcaSuave : T.color.ojoSuave,
             color: guias.length ? T.color.marca : T.color.ojo,
            }}>{guias.length}</span>
           </td>
           <td style={tdCifra}>{totalCajas}</td>
           <td style={{ ...td, textAlign:"right" }}>
            <div style={{ display:"inline-flex", gap:6, alignItems:"center" }}>
             <button style={botonFila} onClick={()=>setModDet(fac)}>Gestionar</button>
             {guias.length > 0 && (
              <button title="Descargar CSV" onClick={()=>descargarFactura(fac)} style={iconoAccion}><Download size={15}/></button>
             )}
             <BotonEliminar title="Eliminar factura" onClick={()=>eliminar(fac.id, fac.numero_factura)} />
            </div>
           </td>
          </tr>
         );
        })}
       </tbody>
      </table>
     </TablaDesplazable>
    )}

    <PieTabla
     izquierda={`${filtradas.length} ${filtradas.length === 1 ? "factura" : "facturas"} · ${fmtCOP(totalFiltrado)}`}
     derecha={<Paginador total={filtradas.length} page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize}/>}
    />
   </section>


   {modales}
  </Pagina>
 );
}

function ModalFacturaGuias({ factura, pedidos, devoluciones = [], recogidas = [], transportistas, showToast, recargar, onClose, formatCOP }) {
 const [guiasRel,  setGuiasRel]  = useState(factura.factura_guias || []);
 const [pedidoSel, setPedidoSel] = useState("");
 const [guard,   setGuard]   = useState(false);
 const [busqPed,  setBusqPed]  = useState("");

 const trans = transportistas.find(t => t.id === factura.transportista_id);

 // Envios que se pueden relacionar: pedidos, devoluciones y recogidas del
 // transportista de la factura, ya entregados (o con novedad) y que no esten
 // ya en ella. La clave dice el tipo: "pedido:ID", "devolucion:ID", "recogida:ID".
 const yaRel = new Set(guiasRel.map(claveGuia));
 const transNit = trans?.nit || "";
 const [tipoSel, setTipoSel] = useState("todos");
 const candidatos = [
  ...pedidos.map(p => ({ clave:`pedido:${p.id}`, tipo:"pedido", x:p, guia:p.guia_interna, ref:p.id,
   texto:[p.id, p.guia_interna, p.factura, p.cliente], cant:p.cajas, unidad:"cajas" })),
  ...devoluciones.map(d => ({ clave:`devolucion:${d.id}`, tipo:"devolucion", x:d, guia:d.guia, ref:d.pedido_ref,
   texto:[d.guia, d.factura, d.pedido_ref, d.ciudad_nombre], cant:d.unidades, unidad:"und." })),
  ...recogidas.map(r => ({ clave:`recogida:${r.id}`, tipo:"recogida", x:r, guia:r.guia, ref:"",
   texto:[r.guia, r.ciudad_recogida_nombre, r.ciudad_entrega_nombre], cant:r.unidades, unidad:"und." })),
 ];
 const q = busqPed.toLowerCase();
 const pedidosFiltrados = candidatos.filter(c => {
  if (yaRel.has(c.clave)) return false;
  if (tipoSel !== "todos" && c.tipo !== tipoSel) return false;
  // Debe estar entregado o con novedad, y ser del transportista de la factura
  if (!["entregado","novedad"].includes(c.x.estado)) return false;
  if (transNit && c.x.nit_proveedor !== transNit) return false;
  return !q || c.texto.some(v => String(v || "").toLowerCase().includes(q));
 });

 // Calcular valor por guia
 const totalCajas = guiasRel.reduce((a,g) => a+(g.pedidos?.cajas||0), 0);
 const valorCaja = totalCajas > 0 ? factura.valor_total / totalCajas : 0;

 const agregarGuia = async () => {
  if (!pedidoSel) { showToast("Selecciona un pedido, devolucion o recogida", "error"); return; }
  const [tipo, ...resto] = pedidoSel.split(":");
  const columna = { pedido:"pedido_id", devolucion:"devolucion_id", recogida:"recogida_id" }[tipo];
  setGuard(true);
  try {
   const { error } = await supabase.from('factura_guias').insert({
    factura_id: factura.id,
    [columna]: resto.join(":"),
   });
   if (error) { showToast(mensajeError(error, "la guia relacionada"), "error"); setGuard(false); return; }
   showToast(" Guia relacionada", "success");
   setPedidoSel("");
   if (recargar) await recargar();
  } catch(e) { showToast("Error de conexion", "error"); }
  setGuard(false);
 };

 const quitarGuia = async (guiaId) => {
  const { error } = await supabase.from('factura_guias').delete().eq('id', guiaId);
  if (error) { showToast(mensajeError(error, "la guia relacionada"), "error"); return; }
  showToast("Guia desvinculada", "info");
  if (recargar) await recargar();
 };

 return (
  <Modal title={`Gestionar Guias ${factura.numero_factura}`} onClose={onClose} wide>
   <div style={{display:"flex",flexDirection:"column",gap:16}}>

    {/* Resumen factura */}
    <div style={{background:"#f5f3ff",borderRadius:12,padding:14,border:"1px solid #ddd6fe"}}>
     <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(160px,1fr))",gap:8,fontSize:13}}>
      <span> <strong>{trans?.nombre||""}</strong></span>
      <span> {factura.fecha_factura}</span>
      <span> <strong>{formatCOP(factura.valor_total)}</strong></span>
      <span> {totalCajas} cajas {guiasRel.length} guia(s)</span>
      {totalCajas>0&&<span> {formatCOP(Math.round(valorCaja))}/caja</span>}
     </div>
    </div>

    {/* Agregar guia */}
    <div style={{background:"#f8fafc",borderRadius:12,padding:14,border:"1px solid #e2e8f0"}}>
     <div style={{fontWeight:700,marginBottom:10,fontSize:13}}> Relacionar pedido, devolución o recogida</div>
     <div style={{display:"flex",gap:8,marginBottom:10,flexWrap:"wrap"}}>
      <input value={busqPed} onChange={e=>setBusqPed(e.target.value)}
       placeholder=" Buscar por pedido, guia, factura, cliente o ciudad..."
       style={{...iSt,flex:1,minWidth:220}}/>
      <select value={tipoSel} onChange={e=>{setTipoSel(e.target.value);setPedidoSel("");}} style={{...iSt,width:"auto"}}>
       <option value="todos">Todos</option>
       <option value="pedido">Pedidos</option>
       <option value="devolucion">Devoluciones</option>
       <option value="recogida">Recogidas</option>
      </select>
     </div>
     <div style={{fontSize:11,color:"#64748b",marginBottom:6,padding:"6px 10px",background:"#f8fafc",borderRadius:8,border:"1px solid #e2e8f0"}}>
       Solo muestra lo <strong>entregado</strong> del transportista <strong>{trans?.nombre||""}</strong>. En devoluciones y recogidas, las unidades cuentan como cajas para repartir el valor.
     </div>
     <div style={{display:"flex",gap:10,alignItems:"flex-end"}}>
      <Field label="" value={pedidoSel} onChange={setPedidoSel} as="select"
       style={{flex:1}}
       options={[
        {value:"",label:pedidosFiltrados.length===0?" Nada entregado disponible ":" Seleccione "},
        ...pedidosFiltrados.slice(0,50).map(c=>({
         value:c.clave,
         label: c.tipo === "pedido"
          ? `Pedido · ${c.x.id} · ${c.x.guia_interna||"sin guia"} · ${c.x.cliente||""} · ${c.x.cajas||0} cajas · ${c.x.fecha_real||""}`
          : `${TIPO_ENVIO[c.tipo]} · ${c.guia||"sin guia"}${c.ref ? ` · pedido ${c.ref}` : ""} · ${c.tipo === "recogida" ? (c.x.ciudad_recogida_nombre||"") : (c.x.ciudad_nombre||"")} · ${c.cant||0} und. · ${c.x.fecha_real||""}`
        }))
       ]}/>
      <Btn disabled={guard||!pedidoSel} onClick={agregarGuia}>
       {guard?"...":"+ Agregar"}
      </Btn>
     </div>
    </div>

    {/* Lista guias relacionadias */}
    {guiasRel.length===0&&(
     <div style={{textAlign:"center",padding:24,color:"#94a3b8",fontSize:13}}>
      Sin guias relacionadias an. Agrega pedidos arriba.
     </div>
    )}
    {guiasRel.length>0&&(
     <div style={{border:"1px solid #e2e8f0",borderRadius:12,overflow:"hidden"}}>
      <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
       <thead style={{background:"#f8fafc"}}>
        <tr>
         {["Tipo","Pedido","Guia Interna","Cliente","Cajas/Und","Valor Guia","Factura Int.","Quitar"].map(h=>(
          <th key={h} style={{padding:"9px 12px",textAlign:"left",fontWeight:700,color:"#475569",fontSize:11}}>{h}</th>
         ))}
        </tr>
       </thead>
       <tbody>
        {guiasRel.map((g,i)=>{
         const p = g.pedidos;
         const cajasGuia = p?.cajas||0;
         const valorGuia = totalCajas>0 ? Math.round(valorCaja*cajasGuia) : 0;
         return (
          <tr key={g.id} style={{borderTop:"1px solid #f1f5f9",background:i%2?"#fafafa":"#fff"}}>
           <td style={{padding:"9px 12px",fontSize:11,fontWeight:600,color:"#475569"}}>{TIPO_ENVIO[p?.envio]||"Pedido"}</td>
           <td style={{padding:"9px 12px",fontWeight:700,fontFamily:"monospace",fontSize:11}}>{p?.pedido_px ?? p?.id ?? ""}</td>
           <td style={{padding:"9px 12px",fontFamily:"monospace",fontSize:11,color:"#7c3aed"}}>{p?.guia_interna||""}</td>
           <td style={{padding:"9px 12px",maxWidth:140,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p?.cliente||""}</td>
           <td style={{padding:"9px 12px",textAlign:"center",fontWeight:700}}>{cajasGuia}</td>
           <td style={{padding:"9px 12px",fontWeight:700,color:"#059669"}}>{formatCOP(valorGuia)}</td>
           <td style={{padding:"9px 12px",fontSize:11,color:"#64748b"}}>{p?.factura||""}</td>
           <td style={{padding:"9px 12px"}}>
            <button onClick={()=>quitarGuia(g.id)}
             style={{background:"none",border:"none",cursor:"pointer",color:"#dc2626",fontSize:16,padding:0,lineHeight:1}}></button>
           </td>
          </tr>
         );
        })}
        {/* Total row */}
        <tr style={{background:"#f5f3ff",fontWeight:700,borderTop:"2px solid #ddd6fe"}}>
         <td colSpan={4} style={{padding:"9px 12px",textAlign:"right",fontSize:12}}>TOTALES</td>
         <td style={{padding:"9px 12px",textAlign:"center"}}>{totalCajas}</td>
         <td style={{padding:"9px 12px",color:"#7c3aed"}}>{formatCOP(factura.valor_total)}</td>
         <td colSpan={2}></td>
        </tr>
       </tbody>
      </table>
     </div>
    )}

    <div style={{display:"flex",justifyContent:"flex-end",gap:10}}>
     {guiasRel.length>0&&(
      <Btn variant="success"
       onClick={()=>exportarCSVFacturaProveedor(factura, guiasRel.map(g=>({
        ...g,
        cajas:g.pedidos?.cajas||0,
        valorGuia: totalCajas>0?Math.round(valorCaja*(g.pedidos?.cajas||0)):0
       })), trans, formatCOP)}>
        Exportar CSV
      </Btn>
     )}
     <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
    </div>
   </div>
  </Modal>
 );
}






