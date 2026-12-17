// Observaciones de un pedido a partir de lo que trae el plano de guias.
// Devuelve el texto que debe quedar guardado, o null si no hay nada que cambiar.
// - Un pedido ya entregado no se toca: sus observaciones quedan fijas.
// - Si el pedido ya tenia un texto, el del plano se agrega debajo: no se pierde
//   ni lo que alguien escribio ni el enlace que llega. Repetir el plano no duplica.
export const observacionesConPlano = (pedido, textoPlano) => {
 const nuevo = String(textoPlano ?? "").trim();
 if (!nuevo || !pedido || pedido.estado === "entregado") return null;
 const actual = String(pedido.observaciones ?? "").trim();
 if (!actual) return nuevo;
 return ("\n" + actual + "\n").includes("\n" + nuevo + "\n") ? null : `${actual}\n${nuevo}`;
};
