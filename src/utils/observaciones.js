// Observaciones de un pedido a partir de lo que trae el plano de guias.
// Devuelve el texto que debe quedar guardado, o null si no hay nada que cambiar.
// - Si el pedido ya tenia un texto, el del plano se agrega debajo: no se pierde
//   ni lo que alguien escribio ni el enlace que llega. Repetir el plano no duplica.
// - Vale tambien para pedidos ya entregados: el enlace al soporte suele llegar
//   despues de la entrega. A mano, en cambio, un pedido entregado no se edita.
export const observacionesConPlano = (pedido, textoPlano) => {
 const nuevo = String(textoPlano ?? "").trim();
 if (!nuevo || !pedido) return null;
 const actual = String(pedido.observaciones ?? "").trim();
 if (!actual) return nuevo;
 return ("\n" + actual + "\n").includes("\n" + nuevo + "\n") ? null : `${actual}\n${nuevo}`;
};

// Un plano nunca devuelve un pedido entregado a "en transito": puede ser un
// archivo viejo o una fila de una guia anterior del mismo pedido.
export const estadoConPlano = (pedido, estadoPlano) =>
 pedido?.estado === "entregado" ? "entregado" : estadoPlano;

// Parte un texto en trozos { texto, url }. Solo son enlace las direcciones http
// y https; el punto o la coma que cierra la frase no es parte de la direccion.
export const partesConEnlaces = (texto) => String(texto || "")
 .split(/(https?:\/\/[^\s<>"]+)/gi)
 .flatMap((parte, i) => {
  if (i % 2 === 0) return parte ? [{ texto: parte }] : [];
  const url = parte.replace(/[.,;:]+$/, "");
  return [{ texto: url, url }, ...(url.length < parte.length ? [{ texto: parte.slice(url.length) }] : [])];
 });

export const enlacesDe = (texto) => partesConEnlaces(texto).filter(p => p.url).map(p => p.url);
