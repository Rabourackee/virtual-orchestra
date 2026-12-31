// 合批：乐器、弓、槌子都用同一种材质，形状相同的合在一起一次画完，不再每件各画一次。位置每帧从原来的物件上抄
import * as T from 'three';
const OWN = 1;            // 被合批的物件挪到这一层，相机看不到，只留着算位置
export class Batch {
  constructor(scene, mat) { this.mat = mat; this.list = []; this.pool = new Map(); this.g = new T.Group(); scene.add(this.g); const old = scene.onBeforeRender; scene.onBeforeRender = (...a) => { old.apply(scene, a); this.fill(); }; }      // 这时全场的位置刚更新完，还没开始画
  add(group, o) { o.layers?.set(OWN); this.list.push([group, o]); }
  fill() {
    for (const p of this.pool.values()) p.n = 0;
    for (const [g, o] of this.list) { if (!g.visible || !o.visible) continue; let p = this.pool.get(o.geometry); if (!p) this.pool.set(o.geometry, p = { n: 0, m: null }); if (!p.m || p.n >= p.m.instanceMatrix.count) this.grow(p, o.geometry); p.m.instanceMatrix.array.set(o.matrixWorld.elements, p.n++ * 16); }
    for (const p of this.pool.values()) { p.m.count = p.n; p.m.visible = p.n > 0; if (p.n) p.m.instanceMatrix.needsUpdate = true; }
  }
  grow(p, geo) { const old = p.m, m = p.m = new T.InstancedMesh(geo, this.mat, Math.max(8, old ? old.instanceMatrix.count * 2 : 0)); if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); this.g.remove(old); old.dispose(); } m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.g.add(m); }
  clear() { for (const p of this.pool.values()) p.m.dispose(); this.pool.clear(); this.g.clear(); this.list = []; }
}
