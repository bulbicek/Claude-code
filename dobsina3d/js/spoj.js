import * as THREE from 'three';
// spojí geometrie s rovnakými atribútmi do jednej
export function mergeGeometries(gs) {
  gs = gs.map(g => g.index ? g.toNonIndexed() : g); const o = new THREE.BufferGeometry();
  for (const k in gs[0].attributes) { const s = gs[0].attributes[k].itemSize, a = new Float32Array(gs.reduce((n, g) => n + g.attributes[k].array.length, 0)); let i = 0; for (const g of gs) { a.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(a, s)); }
  return o;
}
