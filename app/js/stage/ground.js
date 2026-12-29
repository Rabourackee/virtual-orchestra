// 把厅、台阶和乐手拼成一张能走的地图：人、琴、谱架都要绕着走
import { FP } from './layout.js';
/** L：[声部, 位置]；stands：[x, y, z] */
export function map(room, deck, L, stands) { const t = room.ground(-28.4, -31.4, 28.4, 35.8); for (const f of deck?.ops || []) f(t); for (const [s, p] of L) for (const [d, r] of FP[s] || [[.05, .3]]) t.disc(p.x + Math.sin(p.rot) * d, p.z + Math.cos(p.rot) * d, r + .13, p.y); for (const [x, y, z] of stands) t.disc(x, z, .3, y); return t; }
