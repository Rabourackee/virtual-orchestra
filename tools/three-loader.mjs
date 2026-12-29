// 让 node 也能按网页的方式找到 three
const R = new URL('../app/lib/', import.meta.url).href;
export function resolve(s, c, n) { if (s === 'three') return n(R + 'three.module.js', c); if (s.startsWith('three/addons/')) return n(R + 'addons/' + s.slice(13), c); return n(s, c); }
