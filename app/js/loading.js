// 加载页面：现在在做哪一步、整个走到哪里了。进度按每一步真做完的份数算，不是假动画
/** 每一步：[说明, 大约占多少时间] */
const STEP = { fetch: ['下载乐谱', 4], read: ['通读总谱', 8], people: ['请乐手过来', 30], motion: ['排练每个人的动作', 20], seat: ['乐手入座，摆好乐器', 12], crowd: ['观众入场', 18], route: ['安排上场的路线', 8], light: ['调好灯光', 12] };
const $ = s => document.querySelector(s), wait = () => new Promise(r => setTimeout(r));
export const LOAD = {
  on: false, log: [],
  /** steps：这一次要走哪几步 */
  begin(title, steps) { this.on = true; this.steps = steps; this.sum = steps.reduce((a, k) => a + STEP[k][1], 0); this.p = 0; this.log = []; $('#load').classList.remove('boot', 'off'); $('#load').hidden = false; clearTimeout(this.tm); $('#ln').textContent = title; $('#lb').style.transition = 'none'; this.draw(0); void $('#lb').offsetWidth; $('#lb').style.transition = ''; },
  title(s) { if (this.on) $('#ln').textContent = s; },
  /** 第 k 步做了几成；n 是补充说明，比如“3/12”。返回的 Promise 让浏览器有空把画面画出来 */
  step(k, f = 0, n = '') { if (!this.on || !this.steps.includes(k)) return; let a = 0; for (const q of this.steps) { if (q === k) break; a += STEP[q][1]; } if (this.at !== k) this.log.push([k, performance.now()]); this.at = k; $('#ls').textContent = STEP[k][0] + (n ? ` ${n}` : '') + '……'; this.draw((a + STEP[k][1] * Math.min(1, f)) / this.sum); return wait(); },
  draw(p) { this.p = Math.max(this.p, p); $('#lb').style.transform = `scaleX(${this.p})`; const v = Math.round(this.p * 100); $('#lp').textContent = v + '%'; $('#lt').setAttribute('aria-valuenow', v); },
  end(ok = true) { if (this.on && ok) { this.draw(1); this.log.push(['end', performance.now()]); } this.on = false; this.at = null; const L = $('#load'); L.classList.add('off'); clearTimeout(this.tm); this.tm = setTimeout(() => { L.hidden = true; }, 400); },
};
