// Codigos DANE de municipios: siempre 5 digitos. Excel le quita el cero inicial a
// los de Antioquia (05xxx) y Atlantico (08xxx) cuando abre o guarda un plano, y
// entonces 05001 llega como 5001. Aqui se le devuelve el cero.
export const normalizarDane = (code) => {
 const s = String(code ?? "").trim();
 return /^\d{1,4}$/.test(s) ? s.padStart(5, "0") : s;
};

// El departamento sale de los dos primeros digitos del codigo DANE, que es
// como el DANE numera los municipios. No es un dato guardado: es el codigo.
export const DEPARTAMENTOS = {
 "05": "Antioquia", "08": "Atlantico", "11": "Bogota D.C.", "13": "Bolivar", "15": "Boyaca",
 "17": "Caldas", "18": "Caqueta", "19": "Cauca", "20": "Cesar", "23": "Cordoba",
 "25": "Cundinamarca", "27": "Choco", "41": "Huila", "44": "La Guajira", "47": "Magdalena",
 "50": "Meta", "52": "Narino", "54": "Norte de Santander", "63": "Quindio", "66": "Risaralda",
 "68": "Santander", "70": "Sucre", "73": "Tolima", "76": "Valle del Cauca", "81": "Arauca",
 "85": "Casanare", "86": "Putumayo", "88": "San Andres", "91": "Amazonas", "94": "Guainia",
 "95": "Guaviare", "97": "Vaupes", "99": "Vichada",
};
export const departamento = (code) => DEPARTAMENTOS[normalizarDane(code).slice(0, 2)] || "";

// Opciones del filtro de ciudad: [codigo, nombre] de las ciudades que tienen pedidos,
// ordenadas por nombre. Si dos ciudades se llaman igual (Armenia de Quindio y de
// Antioquia), se les agrega el departamento para distinguirlas.
export const opcionesCiudades = (pedidos, ciudades) => {
 const codigos = [...new Set((pedidos || []).map(p => p.ciudad_codigo).filter(Boolean))];
 const base = codigos.map(code => {
  const n = normalizarDane(code);
  const nombre = (ciudades || []).find(c => c.code === code || c.code === n)?.name
   || (pedidos || []).find(p => p.ciudad_codigo === code && p.ciudad_nombre)?.ciudad_nombre
   || code;
  return [code, nombre];
 });
 const veces = {};
 base.forEach(([, nombre]) => { const k = nombre.toLowerCase(); veces[k] = (veces[k] || 0) + 1; });
 return base
  .map(([code, nombre]) => {
   const dep = departamento(code);
   return [code, veces[nombre.toLowerCase()] > 1 && dep ? `${nombre} (${dep})` : nombre];
  })
  .sort((a, b) => a[1].localeCompare(b[1], "es"));
};
