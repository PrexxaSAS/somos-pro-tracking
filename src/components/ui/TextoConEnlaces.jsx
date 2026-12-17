import React from 'react';
import { T } from '../../design/tokens';

// Un texto libre en el que los enlaces se pueden abrir. Lo usan las
// observaciones del pedido, donde llega el enlace al soporte de la paqueteria.
// Solo se vuelven enlace las direcciones http y https: cualquier otra cosa que
// venga en el plano se muestra como texto.
const ENLACE = /(https?:\/\/[^\s<>"]+)/gi;

export function TextoConEnlaces({ texto }) {
 return String(texto || "").split(ENLACE).map((parte, i) => {
  if (i % 2 === 0) return parte;
  // El punto o la coma que cierra la frase no es parte de la direccion.
  const url = parte.replace(/[.,;:]+$/, "");
  return (
   <React.Fragment key={i}>
    <a href={url} target="_blank" rel="noopener noreferrer"
     style={{ color: T.color.marca, fontWeight: 600, overflowWrap: "anywhere" }}>{url}</a>
    {parte.slice(url.length)}
   </React.Fragment>
  );
 });
}
