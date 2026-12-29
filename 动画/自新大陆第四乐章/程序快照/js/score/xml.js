// 极简 XML 解析器：主线程、Worker 和 Node 里都能用（不依赖 DOMParser）
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = s => s.indexOf('&') < 0 ? s : s.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return ENT[e] ?? m;
});

export class XNode {
  constructor(name, attrs) { this.name = name; this.attrs = attrs; this.children = []; this.text = ''; }
  child(n) { for (const c of this.children) if (c.name === n) return c; return null; }
  all(n) { return this.children.filter(c => c.name === n); }
  has(n) { return this.child(n) !== null; }
  val(n, d = null) { const c = this.child(n); return c ? c.text.trim() : d; }
  num(n, d = 0) { const v = parseFloat(this.val(n)); return Number.isFinite(v) ? v : d; }
  attr(n, d = null) { return this.attrs[n] ?? d; }
}

export function parseXML(src) {
  const root = new XNode('#root', {});
  const stack = [root];
  let i = src.indexOf('<');
  while (i >= 0 && i < src.length) {
    if (src.startsWith('<!--', i)) { i = src.indexOf('-->', i); if (i < 0) break; i += 3; }
    else if (src.startsWith('<![CDATA[', i)) {
      const e = src.indexOf(']]>', i); if (e < 0) throw new Error('XML 不完整：CDATA 没有结束');
      stack[stack.length - 1].text += src.slice(i + 9, e); i = e + 3;
    }
    else if (src[i + 1] === '?') { i = src.indexOf('?>', i); if (i < 0) break; i += 2; }
    else if (src[i + 1] === '!') {               // DOCTYPE，可能带内部子集
      let depth = 0, j = i;
      for (; j < src.length; j++) { const c = src[j]; if (c === '[') depth++; else if (c === ']') depth--; else if (c === '>' && depth <= 0) break; }
      i = j + 1;
    }
    else if (src[i + 1] === '/') {
      const e = src.indexOf('>', i), name = src.slice(i + 2, e).trim();
      const top = stack.pop();
      if (!top || top.name !== name) throw new Error(`XML 标签不匹配：</${name}>`);
      i = e + 1;
    }
    else {
      let e = i + 1, q = '';
      for (; e < src.length; e++) { const c = src[e]; if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '>') break; }
      if (e >= src.length) throw new Error('XML 不完整');
      const self = src[e - 1] === '/';
      const body = src.slice(i + 1, self ? e - 1 : e);
      const m = /^[^\s]+/.exec(body);
      const attrs = {};
      const re = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g; re.lastIndex = m[0].length;
      let a; while ((a = re.exec(body))) attrs[a[1]] = decode(a[3] ?? a[4]);
      const node = new XNode(m[0], attrs);
      stack[stack.length - 1].children.push(node);
      if (!self) stack.push(node);
      i = e + 1;
    }
    const n = src.indexOf('<', i);
    if (n > i) { const t = src.slice(i, n); const top = stack[stack.length - 1]; if (top !== root) top.text += decode(t); }
    i = n;
  }
  if (stack.length !== 1) throw new Error('XML 不完整：文件可能被截断');
  return root;
}
