import React from 'react';
import { T } from '../../design/tokens';
import { partesConEnlaces } from '../../utils/observaciones';

// Un texto libre en el que los enlaces se pueden abrir. Lo usan las
// observaciones del pedido, donde llega el enlace al soporte de la paqueteria.
export function TextoConEnlaces({ texto }) {
 return partesConEnlaces(texto).map((p, i) => p.url ? (
  <a key={i} href={p.url} target="_blank" rel="noopener noreferrer"
   style={{ color: T.color.marca, fontWeight: 600, overflowWrap: "anywhere" }}>{p.texto}</a>
 ) : <React.Fragment key={i}>{p.texto}</React.Fragment>);
}
