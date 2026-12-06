'use strict';

/**
 * Multi-page DOM hydration & regression smoke test for all 18 Studio HTML pages.
 * Runs inside Node `vm` with a lightweight, strict DOM parser + Canvas2D stub so
 * any HTML/JS ID mismatch, null DOM lookup, script load error, or unhydrated stage
 * fails CI immediately (preventing blank-page regressions like unhydrated workbenches).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const studioDir = __dirname;
const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

function decodeEntities(s) {
  return String(s || '')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
}

function parseAttrs(raw) {
  const attrs = {};
  const re = /([a-zA-Z0-9_:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(raw))) {
    const k = m[1].toLowerCase();
    const v = m[2] ?? m[3] ?? m[4] ?? '';
    attrs[k] = decodeEntities(v);
  }
  return attrs;
}

function createDomEnvironment(pageFile, search = '') {
  let rootDoc = null;

  class MockClassList {
    constructor(el) { this.el = el; }
    _set() {
      return new Set(String(this.el.attributes.class || '').trim().split(/\s+/).filter(Boolean));
    }
    _save(set) { this.el.attributes.class = [...set].join(' '); }
    add(...cls) { const s = this._set(); cls.forEach(c => s.add(c)); this._save(s); }
    remove(...cls) { const s = this._set(); cls.forEach(c => s.delete(c)); this._save(s); }
    contains(c) { return this._set().has(c); }
    toggle(c, force) {
      const s = this._set();
      const next = force !== undefined ? Boolean(force) : !s.has(c);
      if (next) s.add(c); else s.delete(c);
      this._save(s);
      return next;
    }
  }

  function makeDatasetProxy(el) {
    return new Proxy({}, {
      get(_, prop) {
        if (typeof prop !== 'string') return undefined;
        const kebab = prop.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase());
        return el.attributes['data-' + kebab];
      },
      set(_, prop, val) {
        if (typeof prop !== 'string') return false;
        const kebab = prop.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase());
        el.attributes['data-' + kebab] = String(val);
        return true;
      },
      has(_, prop) {
        if (typeof prop !== 'string') return false;
        const kebab = prop.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase());
        return ('data-' + kebab) in el.attributes;
      },
    });
  }

  function makeCanvasCtx2D() {
    const grad = { addColorStop() {} };
    const drawOps = new Set(['fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'fill', 'stroke', 'putImageData', 'drawImage']);
    const base = {
      canvas: null,
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      font: '12px sans-serif',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      globalAlpha: 1,
      measureText: s => ({ width: String(s || '').length * 7 }),
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(Math.max(4, Math.abs(w * h) * 4)) }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(Math.max(4, Math.abs(w * h) * 4)) }),
      isPointInPath: () => false,
    };
    return new Proxy(base, {
      get(target, prop) {
        if (typeof prop === 'string' && drawOps.has(prop) && target.canvas) {
          target.canvas._draws = (target.canvas._draws || 0) + 1;
        }
        if (prop in target) return target[prop];
        return () => {};
      },
      set(target, prop, val) {
        target[prop] = val;
        return true;
      },
    });
  }

  function makeCanvasCtxWebGL2(canvasEl) {
    const base = {
      canvas: canvasEl,
      VERTEX_SHADER: 0x8B31,
      FRAGMENT_SHADER: 0x8B30,
      COMPILE_STATUS: 0x8B81,
      LINK_STATUS: 0x8B82,
      ARRAY_BUFFER: 0x8892,
      ELEMENT_ARRAY_BUFFER: 0x8893,
      FLOAT: 0x1406,
      STATIC_DRAW: 0x88E4,
      COLOR_BUFFER_BIT: 0x4000,
      DEPTH_BUFFER_BIT: 0x0100,
      DEPTH_TEST: 0x0B71,
      LEQUAL: 0x0203,
      BLEND: 0x0BE2,
      ONE: 1,
      ONE_MINUS_SRC_ALPHA: 0x0303,
      TRIANGLES: 0x0004,
      UNSIGNED_INT: 0x1405,
      createShader: () => ({}),
      createProgram: () => ({}),
      createVertexArray: () => ({}),
      createBuffer: () => ({}),
      getShaderParameter: () => true,
      getProgramParameter: () => true,
      getUniformLocation: (_p, name) => ({ name }),
      drawElements: (_mode, count) => {
        canvasEl._glDraws = (canvasEl._glDraws || 0) + 1;
        canvasEl._glTriangles = (canvasEl._glTriangles || 0) + Math.floor((count || 0) / 3);
      },
    };
    return new Proxy(base, {
      get(target, prop) {
        if (prop in target) return target[prop];
        return () => {};
      },
    });
  }

  class MockElement {
    constructor(tagName, attrs = {}) {
      this.nodeType = 1;
      this.tagName = String(tagName || 'div').toUpperCase();
      this.nodeName = this.tagName;
      this.attributes = { ...attrs };
      this.children = [];
      this.parentNode = null;
      this._text = '';
      this._rawHtml = '';
      this._listeners = {};
      this.style = { setProperty() {}, removeProperty() {} };
      this.classList = new MockClassList(this);
      this.dataset = makeDatasetProxy(this);
      this._ctx2d = null;
      this._selectedIndex = 0;
      if ('value' in attrs) this._value = attrs.value;
      if ('min' in attrs) this.min = attrs.min;
      if ('max' in attrs) this.max = attrs.max;
      if ('step' in attrs) this.step = attrs.step;
      if ('placeholder' in attrs) this.placeholder = attrs.placeholder;
      if ('type' in attrs) this.type = attrs.type;
    }

    get id() { return this.attributes.id || ''; }
    set id(v) { this.attributes.id = String(v); }
    get className() { return this.attributes.class || ''; }
    set className(v) { this.attributes.class = String(v); }
    get hidden() { return 'hidden' in this.attributes; }
    set hidden(v) {
      if (v) this.attributes.hidden = '';
      else delete this.attributes.hidden;
    }
    get disabled() { return 'disabled' in this.attributes; }
    set disabled(v) {
      if (v) this.attributes.disabled = '';
      else delete this.attributes.disabled;
    }
    get checked() { return 'checked' in this.attributes; }
    set checked(v) {
      if (v) this.attributes.checked = '';
      else delete this.attributes.checked;
    }
    get href() { return this.attributes.href || ''; }
    set href(v) { this.attributes.href = String(v); }
    get src() { return this.attributes.src || ''; }
    set src(v) { this.attributes.src = String(v); }
    get htmlFor() { return this.attributes.for || ''; }
    set htmlFor(v) { this.attributes.for = String(v); }
    get width() { return Number(this.attributes.width) || 640; }
    set width(v) { this.attributes.width = String(v); }
    get height() { return Number(this.attributes.height) || 320; }
    set height(v) { this.attributes.height = String(v); }
    get clientWidth() { return this.width || 640; }
    get clientHeight() { return this.height || 320; }
    get options() {
      const opts = [];
      for (const ch of this.children) {
        if (ch.tagName === 'OPTION') opts.push(ch);
        else if (ch.tagName === 'OPTGROUP') opts.push(...ch.children.filter(c => c.tagName === 'OPTION'));
      }
      return opts;
    }
    get selectedOptions() {
      const v = this.value;
      const m = this.options.filter(o => String(o.value) === String(v));
      return m.length ? m : (this.options.length ? [this.options[0]] : []);
    }
    get selectedIndex() {
      const opts = this.options;
      if (!opts.length) return -1;
      const idx = opts.findIndex(o => o.value === this._value);
      return idx >= 0 ? idx : Math.min(this._selectedIndex, opts.length - 1);
    }
    set selectedIndex(idx) {
      const opts = this.options;
      if (opts[idx]) {
        this._selectedIndex = idx;
        this._value = opts[idx].value;
      }
    }
    get value() {
      if (this.tagName === 'SELECT') {
        if (this._value !== undefined) return String(this._value);
        const opts = this.options;
        return opts.length ? String(opts[0].value) : '';
      }
      if (this._value !== undefined) return String(this._value);
      return String(this.attributes.value ?? this._text ?? '');
    }
    set value(v) {
      this._value = String(v);
      this.attributes.value = String(v);
    }
    get text() { return this.textContent; }
    set text(v) { this.textContent = v; }
    get textContent() {
      if (this.children.length) {
        const childText = this.children.map(c => c.textContent).filter(Boolean).join(' ');
        return (this._text + (childText ? ' ' + childText : '')).trim();
      }
      return this._text;
    }
    set textContent(v) {
      this.children = [];
      this._rawHtml = '';
      this._text = String(v ?? '');
    }
    get innerText() { return this.textContent; }
    set innerText(v) { this.textContent = v; }
    get innerHTML() {
      if (this._rawHtml) return this._rawHtml;
      return this.children.map(c => c.outerHTML).join('');
    }
    set innerHTML(html) {
      this._text = '';
      this.children = [];
      this._rawHtml = String(html ?? '');
      if (this._rawHtml.trim()) {
        const frag = parseHtmlFragment(this._rawHtml);
        for (const ch of frag) {
          ch.parentNode = this;
          this.children.push(ch);
        }
      }
    }
    get outerHTML() {
      const tag = this.tagName.toLowerCase();
      const attrStr = Object.entries(this.attributes)
        .map(([k, v]) => (v === '' ? k : `${k}="${String(v).replaceAll('"', '&quot;')}"`))
        .join(' ');
      const open = attrStr ? `<${tag} ${attrStr}>` : `<${tag}>`;
      if (VOID_TAGS.has(tag)) return open;
      return `${open}${this.innerHTML || this._text}</${tag}>`;
    }
    get firstElementChild() { return this.children[0] || null; }
    get lastElementChild() { return this.children[this.children.length - 1] || null; }
    get childElementCount() { return this.children.length; }
    get nextElementSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.children.indexOf(this);
      return idx >= 0 ? (this.parentNode.children[idx + 1] || null) : null;
    }

    getAttribute(k) {
      const key = String(k).toLowerCase();
      return key in this.attributes ? this.attributes[key] : null;
    }
    setAttribute(k, v) { this.attributes[String(k).toLowerCase()] = String(v); }
    hasAttribute(k) { return String(k).toLowerCase() in this.attributes; }
    removeAttribute(k) { delete this.attributes[String(k).toLowerCase()]; }

    appendChild(node) {
      if (!node) return node;
      if (node.parentNode && node.parentNode !== this) {
        node.parentNode.removeChild(node);
      }
      node.parentNode = this;
      this.children.push(node);
      return node;
    }
    append(...nodes) {
      for (const n of nodes) {
        if (n instanceof MockElement) this.appendChild(n);
        else if (n != null) this._text += String(n);
      }
    }
    prepend(...nodes) {
      const items = [];
      for (const n of nodes) {
        if (n instanceof MockElement) {
          if (n.parentNode) n.parentNode.removeChild(n);
          n.parentNode = this;
          items.push(n);
        } else if (n != null) {
          this._text = String(n) + this._text;
        }
      }
      this.children.unshift(...items);
    }
    insertAdjacentHTML(_pos, html) {
      const frag = parseHtmlFragment(String(html || ''));
      for (const ch of frag) this.appendChild(ch);
      this._rawHtml += String(html || '');
    }
    insertAdjacentElement(pos, el) {
      if (pos === 'afterend' && this.parentNode) {
        if (el.parentNode) el.parentNode.removeChild(el);
        el.parentNode = this.parentNode;
        const i = this.parentNode.children.indexOf(this);
        this.parentNode.children.splice(i + 1, 0, el);
        return el;
      }
      return this.appendChild(el);
    }
    replaceChildren(...nodes) {
      this.children = [];
      this._rawHtml = '';
      this._text = '';
      this.append(...nodes);
    }
    removeChild(node) {
      const i = this.children.indexOf(node);
      if (i >= 0) {
        this.children.splice(i, 1);
        node.parentNode = null;
      }
      return node;
    }
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    }
    cloneNode(deep = false) {
      const copy = new MockElement(this.tagName, this.attributes);
      copy._text = this._text;
      copy._rawHtml = this._rawHtml;
      if (deep) {
        for (const ch of this.children) copy.appendChild(ch.cloneNode(true));
      }
      return copy;
    }
    insertRow(idx = -1) {
      const tr = new MockElement('tr');
      if (idx < 0 || idx >= this.children.length) this.appendChild(tr);
      else { tr.parentNode = this; this.children.splice(idx, 0, tr); }
      return tr;
    }
    insertCell(idx = -1) {
      const td = new MockElement('td');
      if (idx < 0 || idx >= this.children.length) this.appendChild(td);
      else { td.parentNode = this; this.children.splice(idx, 0, td); }
      return td;
    }
    createCaption() {
      let cap = this.children.find(c => c.tagName === 'CAPTION');
      if (!cap) { cap = new MockElement('caption'); this.prepend(cap); }
      return cap;
    }
    createTHead() {
      let th = this.children.find(c => c.tagName === 'THEAD');
      if (!th) { th = new MockElement('thead'); this.appendChild(th); }
      return th;
    }
    createTBody() {
      const tb = new MockElement('tbody');
      this.appendChild(tb);
      return tb;
    }
    add(optionEl) { this.appendChild(optionEl); }

    addEventListener(type, fn) {
      if (!fn) return;
      (this._listeners[type] ||= []).push(fn);
    }
    removeEventListener(type, fn) {
      const list = this._listeners[type];
      if (!list) return;
      this._listeners[type] = list.filter(f => f !== fn);
    }
    dispatchEvent(evt) {
      const ev = typeof evt === 'string' ? { type: evt } : (evt || {});
      ev.target ||= this;
      ev.currentTarget = this;
      ev.preventDefault ||= () => {};
      ev.stopPropagation ||= () => {};
      const handler = this['on' + ev.type];
      if (typeof handler === 'function') handler.call(this, ev);
      for (const fn of this._listeners[ev.type] || []) fn.call(this, ev);
      return true;
    }
    click() {
      return this.dispatchEvent({ type: 'click', target: this, currentTarget: this, preventDefault() {}, stopPropagation() {} });
    }
    focus() {}
    blur() {}
    scrollIntoView() {}
    reportValidity() { return true; }
    checkValidity() { return true; }
    setCustomValidity() {}
    setAttributeNS(_ns, k, v) { this.setAttribute(k, v); }
    setPointerCapture() {}
    releasePointerCapture() {}
    getBoundingClientRect() {
      const w = this.width || 640, h = this.height || 320;
      return { left: 0, top: 0, right: w, bottom: h, width: w, height: h };
    }
    getContext(kind) {
      if (kind === '2d') {
        if (!this._ctx2d) {
          this._ctx2d = makeCanvasCtx2D();
          this._ctx2d.canvas = this;
        }
        return this._ctx2d;
      }
      if (kind === 'webgl2') {
        if (!this._ctxGl) this._ctxGl = makeCanvasCtxWebGL2(this);
        return this._ctxGl;
      }
      return null;
    }
    toDataURL() { return 'data:image/png;base64,iVBORw0KGgo='; }

    matches(selector) { return matchesSelector(this, selector); }
    closest(selector) {
      let cur = this;
      while (cur && cur instanceof MockElement) {
        if (cur.matches(selector)) return cur;
        cur = cur.parentNode;
      }
      return null;
    }
    querySelectorAll(selector) {
      const sels = String(selector).split(',').map(s => s.trim()).filter(Boolean);
      const out = [];
      const seen = new Set();
      const walk = node => {
        for (const ch of node.children) {
          for (const s of sels) {
            if (matchesChain(ch, s, this) && !seen.has(ch)) {
              seen.add(ch);
              out.push(ch);
              break;
            }
          }
          walk(ch);
        }
      };
      walk(this);
      return out;
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  }

  function matchesSimple(el, part) {
    let rest = part.trim();
    if (!rest) return false;
    const tagM = rest.match(/^[a-zA-Z0-9_-]+/);
    if (tagM) {
      if (el.tagName !== tagM[0].toUpperCase()) return false;
      rest = rest.slice(tagM[0].length);
    }
    while (rest) {
      if (rest[0] === '#') {
        const m = rest.slice(1).match(/^[a-zA-Z0-9_-]+/);
        if (!m || el.id !== m[0]) return false;
        rest = rest.slice(1 + m[0].length);
      } else if (rest[0] === '.') {
        const m = rest.slice(1).match(/^[a-zA-Z0-9_-]+/);
        if (!m || !el.classList.contains(m[0])) return false;
        rest = rest.slice(1 + m[0].length);
      } else if (rest[0] === '[') {
        const end = rest.indexOf(']');
        if (end < 0) return false;
        const inner = rest.slice(1, end);
        const eq = inner.indexOf('=');
        if (eq < 0) {
          if (!el.hasAttribute(inner.trim())) return false;
        } else {
          const rawKey = inner.slice(0, eq).trim();
          const op = ['*', '^', '$'].includes(rawKey.slice(-1)) ? rawKey.slice(-1) + '=' : '=';
          const k = (op === '=' ? rawKey : rawKey.slice(0, -1)).trim().toLowerCase();
          const v = inner.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
          const actual = el.getAttribute(k);
          if (actual == null) return false;
          if (op === '*=' && !actual.includes(v)) return false;
          if (op === '^=' && !actual.startsWith(v)) return false;
          if (op === '$=' && !actual.endsWith(v)) return false;
          if (op === '=' && actual !== v) return false;
        }
        rest = rest.slice(end + 1);
      } else if (rest[0] === '*') {
        rest = rest.slice(1);
      } else {
        return false;
      }
    }
    return true;
  }

  function matchesChain(el, selector, scopeRoot) {
    const parts = selector.replace(/\s*>\s*/g, ' > ').trim().split(/\s+/);
    const simpleParts = parts.filter(p => p !== '>');
    if (!simpleParts.length || !matchesSimple(el, simpleParts[simpleParts.length - 1])) return false;
    let cur = el.parentNode;
    for (let i = simpleParts.length - 2; i >= 0; i--) {
      const target = simpleParts[i];
      while (cur && cur !== scopeRoot && !matchesSimple(cur, target)) {
        cur = cur.parentNode;
      }
      if (!cur || !matchesSimple(cur, target)) return false;
      cur = cur.parentNode;
    }
    return true;
  }

  function matchesSelector(el, selector) {
    return String(selector).split(',').some(s => matchesChain(el, s.trim(), null));
  }

  function parseHtmlFragment(html) {
    const container = new MockElement('template');
    const stack = [container];
    const tokenRe = /<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<\s*\/([a-zA-Z0-9:-]+)\s*>|<\s*([a-zA-Z0-9:-]+)((?:\s+[^>]*?)?)\s*(\/?)\s*>|([^<]+)/gi;
    let m;
    while ((m = tokenRe.exec(html))) {
      const top = stack[stack.length - 1];
      if (m[1]) {
        const closeTag = m[1].toUpperCase();
        for (let i = stack.length - 1; i >= 1; i--) {
          if (stack[i].tagName === closeTag) {
            stack.length = i;
            break;
          }
        }
      } else if (m[2]) {
        const tag = m[2].toLowerCase();
        const selfClose = m[4] === '/' || VOID_TAGS.has(tag);
        const el = new MockElement(tag, parseAttrs(m[3] || ''));
        top.appendChild(el);
        if (!selfClose) stack.push(el);
      } else if (m[5]) {
        const txt = decodeEntities(m[5]).replace(/\s+/g, ' ').trim();
        if (txt) top._text += (top._text ? ' ' : '') + txt;
      }
    }
    return container.children.map(c => { c.parentNode = null; return c; });
  }

  function buildDocumentFromHtml(html) {
    const htmlRoot = new MockElement('html');
    const head = new MockElement('head');
    const body = new MockElement('body');
    htmlRoot.appendChild(head);
    htmlRoot.appendChild(body);
    const headM = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
    if (headM) {
      for (const node of parseHtmlFragment(headM[1])) head.appendChild(node);
    }
    const bodyM = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
    const bodyInner = bodyM ? bodyM[1] : html;
    for (const node of parseHtmlFragment(bodyInner)) body.appendChild(node);

    const docListeners = {};
    const titleM = html.match(/<title>([\s\S]*?)<\/title>/i);

    const doc = {
      documentElement: htmlRoot,
      head,
      body,
      title: titleM ? decodeEntities(titleM[1]).trim() : '',
      readyState: 'interactive',
      createElement: tag => new MockElement(tag),
      createElementNS: (_ns, tag) => new MockElement(tag),
      createTextNode: txt => ({ nodeType: 3, textContent: String(txt ?? '') }),
      getElementById(id) {
        const walk = node => {
          for (const ch of node.children) {
            if (ch.id === id) return ch;
            const found = walk(ch);
            if (found) return found;
          }
          return null;
        };
        return walk(htmlRoot);
      },
      querySelectorAll: sel => htmlRoot.querySelectorAll(sel),
      querySelector: sel => htmlRoot.querySelector(sel),
      addEventListener: (t, fn) => { (docListeners[t] ||= []).push(fn); },
      removeEventListener: (t, fn) => {
        if (docListeners[t]) docListeners[t] = docListeners[t].filter(f => f !== fn);
      },
      dispatchEvent: ev => {
        const e = typeof ev === 'string' ? { type: ev } : ev;
        for (const fn of docListeners[e.type] || []) fn(e);
        return true;
      },
    };
    rootDoc = doc;
    return doc;
  }

  const storageMap = new Map();
  const winListeners = {};
  let rafSeq = 0;

  const normSearch = search ? (search.startsWith('?') ? search : '?' + search) : '';
  const win = {
    location: {
      href: `https://assay-evidence-studio.local/${pageFile}${normSearch}`,
      pathname: `/studio/${pageFile}`,
      search: normSearch,
      hash: '',
      origin: 'https://assay-evidence-studio.local',
      toString() { return this.href; },
    },
    history: { replaceState() {}, pushState() {} },
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener: (t, fn) => { (winListeners[t] ||= []).push(fn); },
    removeEventListener: (t, fn) => {
      if (winListeners[t]) winListeners[t] = winListeners[t].filter(f => f !== fn);
    },
    dispatchEvent: ev => {
      const e = typeof ev === 'string' ? { type: ev } : ev;
      for (const fn of winListeners[e.type] || []) fn(e);
      return true;
    },
  };

  const doc = buildDocumentFromHtml(fs.readFileSync(path.join(studioDir, pageFile), 'utf8'));
  win.document = doc;

  function MockOption(text, value, defaultSelected = false, selected = false) {
    const opt = new MockElement('option', { value: value !== undefined ? String(value) : String(text || '') });
    opt.textContent = String(text || '');
    opt.selected = Boolean(selected || defaultSelected);
    return opt;
  }

  class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }
  class MockEvent {
    constructor(type) { this.type = type; }
  }
  class MockBlob {
    constructor(parts, opts) { this.parts = parts; this.type = opts?.type || ''; }
  }

  const sandbox = {
    document: doc,
    location: win.location,
    history: win.history,
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    localStorage: {
      getItem: k => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
      removeItem: k => storageMap.delete(k),
      clear: () => storageMap.clear(),
    },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    URL: class MockURL extends URL {
      static createObjectURL() { return 'blob:mock'; }
      static revokeObjectURL() {}
    },
    URLSearchParams,
    Blob: MockBlob,
    Option: MockOption,
    CustomEvent: MockCustomEvent,
    Event: MockEvent,
    Image: class MockImage { constructor() { this.onload = null; this.onerror = null; } },
    FileReader: class MockFileReader { readAsText() {} },
    fetch: () => Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}), text: () => Promise.resolve('') }),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    ResizeObserver: class { observe() {} disconnect() {} },
    IntersectionObserver: class { observe() {} disconnect() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    requestAnimationFrame: () => ++rafSeq,
    cancelAnimationFrame: () => {},
    performance: { now: () => 0 },
    console,
    setTimeout: (fn) => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    HTMLElement: MockElement,
    Element: MockElement,
    SVGElement: MockElement,
    devicePixelRatio: 1,
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener: win.addEventListener,
    removeEventListener: win.removeEventListener,
    dispatchEvent: win.dispatchEvent,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  return { ctx, doc, win, studioDir };
}

function bootPage(pageFile, search = '') {
  const env = createDomEnvironment(pageFile, search);
  const html = fs.readFileSync(path.join(studioDir, pageFile), 'utf8');
  const scriptSrcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]);
  for (const rel of scriptSrcs) {
    const code = fs.readFileSync(path.join(studioDir, rel), 'utf8');
    vm.runInContext(code, env.ctx, { filename: `${pageFile}:${rel}` });
  }
  env.doc.readyState = 'complete';
  env.doc.dispatchEvent({ type: 'DOMContentLoaded' });
  return env;
}

const htmlFiles = fs.readdirSync(studioDir).filter(f => f.endsWith('.html')).sort();
assert.equal(htmlFiles.length, 24, `Expected 24 Studio HTML files, found ${htmlFiles.length}`);
const BASELINE_23_DOM_PAGES = [
  'atlas.html', 'atomistic.html', 'audit.html', 'cellgemma.html', 'condensates.html',
  'customize.html', 'dna.html', 'expression.html', 'index.html', 'kinetics.html',
  'language.html', 'linked.html', 'llps.html', 'methods.html', 'molecular.html',
  'practical.html', 'research.html', 'simulation.html', 'structure.html',
  'tomography.html', 'training.html', 'transport.html', 'workspace.html',
];
for (const bp of BASELINE_23_DOM_PAGES) {
  assert.ok(htmlFiles.includes(bp), `Missing baseline Studio HTML file: ${bp}`);
}
assert.ok(htmlFiles.includes('llps-grammar.html'), 'Missing llps-grammar.html');

// 1. Boot every single HTML page in exact script order and assert 0 uncaught errors + nav mounted + no stale "—"
for (const page of htmlFiles) {
  let env;
  assert.doesNotThrow(() => {
    env = bootPage(page);
  }, `${page}: threw exception while executing DOM & scripts`);

  const nav = env.doc.querySelector('.studio-header .studio-nav') || env.doc.querySelector('.studio-header nav');
  assert.ok(nav && nav.children.length >= 2, `${page}: studio-nav.js failed to hydrate navigation links`);

  // Verify no visible telemetry/metric placeholder remained stuck on '—' or 'METRIC n'
  const stale = env.doc.querySelectorAll('[id]').filter(el => {
    const id = el.id || '';
    if (el.hidden || id === 'build-date' || id.includes('status')) return false;
    const t = el.textContent.trim();
    return t === '—' || /^METRIC \d+$/i.test(t) || /^Initializing/i.test(t);
  });
  assert.equal(stale.length, 0, `${page}: unhydrated placeholder nodes found: ${stale.map(x => x.id).join(', ')}`);
}

// 2. Deep interactive + canvas/SVG/WebGL2 hydration assertions across ALL Studio workbenches & viewers
{
  const sim = bootPage('simulation.html');
  const kpi = sim.doc.getElementById('sim-kpi-strip');
  assert.equal(kpi.children.length, 6, 'simulation.html: expected 6 rendered KPI cards in #sim-kpi-strip');
  assert.ok(sim.doc.getElementById('selector-bar').children.length >= 2, 'simulation.html: missing populated #selector-bar');
  assert.ok(sim.doc.getElementById('controls').children.length >= 2, 'simulation.html: missing populated #controls sliders');
  assert.ok(/<(?:path|polyline)\b/.test(sim.doc.getElementById('left-svg').innerHTML), 'simulation.html: #left-svg plot is empty');
  assert.ok(/<(?:path|polyline)\b/.test(sim.doc.getElementById('right-svg').innerHTML), 'simulation.html: #right-svg plot is empty');
  assert.ok(sim.doc.getElementById('sweep-heatmap').innerHTML.includes('<tr'), 'simulation.html: #sweep-heatmap table is empty');
  assert.ok(sim.doc.getElementById('sweep-bars').innerHTML.includes('<rect'), 'simulation.html: #sweep-bars SVG is empty');
  assert.ok(sim.doc.getElementById('leaderboard-body').children.length >= 5, 'simulation.html: #leaderboard-body must list 5 surrogates');
  assert.ok(sim.doc.getElementById('hud-conformer').textContent.includes('Å'), 'simulation.html: 3D pocket gate distance not hydrated');
  assert.ok((sim.doc.getElementById('sim-3d-canvas')._draws || 0) > 0, 'simulation.html: #sim-3d-canvas never drew');
  assert.ok(sim.doc.getElementById('sw-audience-note').textContent.length > 20, 'simulation.html: audience note empty');

  // Exercise Active Learning DFT Query loop
  sim.doc.getElementById('add-active-anchor').click();
  assert.equal(sim.doc.getElementById('reset-anchors').hidden, false, 'simulation.html: #reset-anchors should become visible after adding DFT anchor');
  sim.doc.getElementById('reset-anchors').click();
  assert.equal(sim.doc.getElementById('reset-anchors').hidden, true, 'simulation.html: #reset-anchors should hide after reset');

  // Exercise ALL 5 curated Presets (catches invalid SimAnalytics catalog IDs & mode toggles)
  for (const presetId of ['mace-parity', 'morse-blowup', 'al-heal', 'bioemu-rama', 'muller-meta']) {
    const pBtn = sim.doc.querySelector(`#sim-presets [data-preset="${presetId}"]`);
    assert.ok(pBtn, `simulation.html: missing preset button ${presetId}`);
    assert.doesNotThrow(() => pBtn.click(), `simulation.html: clicking preset ${presetId} threw`);
  }
  assert.equal(sim.doc.getElementById('left-canvas').hidden, false, 'simulation.html: 2D #left-canvas must unhide for Track B 2D presets');
  assert.ok((sim.doc.getElementById('left-canvas')._draws || 0) > 0, 'simulation.html: 2D #left-canvas must draw');
  assert.equal(sim.doc.getElementById('leaderboard-body').children.length, 4, 'simulation.html: Track B leaderboard must list 4 samplers');
}

{
  const st = bootPage('structure.html');
  const sel = st.doc.getElementById('protein') || st.doc.getElementById('model-select') || st.doc.querySelector('select');
  assert.ok(sel && sel.options.length >= 10, 'structure.html: model selector not hydrated');
  const drawn = st.doc.querySelectorAll('canvas').filter(c => (c._draws || 0) > 0);
  assert.ok(drawn.length >= 2, 'structure.html: expected 3D stage & matrix canvases to render (incl. 8AW3 tRNA WebGL2 slabs)');

  // Verify switching from 8AW3 -> single-chain TDH3 (P00359) clears stale PAE hover text & updates #reading
  const hoverEl = st.doc.getElementById('matrix-hover');
  if (hoverEl) hoverEl.textContent = 'Aligned 2:ASP 123 × Scored 2:GLN 62 · 3D Dist 29.13 Å';
  sel.value = 'P00359';
  sel.dispatchEvent({ type: 'change' });
  assert.ok(!st.doc.getElementById('matrix-hover').textContent.includes('2:ASP'), 'structure.html: #matrix-hover leaked stale chain label after model switch');
  assert.ok(st.doc.getElementById('reading').textContent.includes('Å'), 'structure.html: #reading missing after switching to P00359');

  // Verify WebGL2 exception falls back gracefully to Canvas 2D without throwing
  const viewCvs = st.doc.getElementById('view');
  const drawsBefore = viewCvs._draws || 0;
  vm.runInContext("Mol3DWebGL.renderToTarget = () => { throw new Error('Simulated GPU context loss'); };", st.ctx);
  assert.doesNotThrow(() => {
    sel.value = '1BNA';
    sel.dispatchEvent({ type: 'change' });
  }, 'structure.html: Mol3D must fall back to Canvas2D cleanly when WebGL2 throws');
  assert.ok((viewCvs._draws || 0) > drawsBefore, 'structure.html: Canvas2D fallback did not draw after WebGL2 error');
}

{
  const ix = bootPage('index.html');
  const cards = ix.doc.querySelectorAll('.specimen-card');
  assert.ok(cards.length >= 6, 'index.html: Cosmos specimen gallery cards not hydrated');
}

{
  const dna = bootPage('dna.html');
  assert.ok(dna.doc.querySelectorAll('canvas').some(c => (c._draws || 0) > 0), 'dna.html: 3D canvas not drawn');
  assert.ok(dna.doc.querySelectorAll('svg').some(s => s.innerHTML.trim().length > 20), 'dna.html: SVG sequence diagram empty');
}

{
  const lk = bootPage('linked.html');
  assert.ok(lk.doc.querySelectorAll('canvas').filter(c => (c._draws || 0) > 0).length >= 2, 'linked.html: dual 3D/matrix canvases not drawn');
}

{
  const kin = bootPage('kinetics.html');
  assert.ok(kin.doc.getElementById('kpi-strip').children.length >= 4, 'kinetics.html: #kpi-strip unhydrated');
  assert.ok(kin.doc.getElementById('curves').innerHTML.length > 50, 'kinetics.html: #curves SVG empty');
  assert.ok(kin.doc.getElementById('comparison').children.length >= 5, 'kinetics.html: #comparison table empty');
  assert.ok(kin.doc.querySelectorAll('canvas').some(c => (c._draws || 0) > 0), 'kinetics.html: parameter contour canvas not drawn');
}

{
  const ex = bootPage('expression.html');
  assert.notEqual(ex.doc.getElementById('kpi-auc').textContent.trim(), '—', 'expression.html: #kpi-auc remained unhydrated');
  assert.notEqual(ex.doc.getElementById('kpi-pearson').textContent.trim(), '—', 'expression.html: #kpi-pearson remained unhydrated');
  assert.ok(ex.doc.querySelectorAll('svg').some(s => s.innerHTML.trim().length > 50), 'expression.html: ROC/PR SVG empty');
  const bridgeBtn = ex.doc.querySelector('[data-tab="fold3d"], [data-ltab="fold3d"], button[data-left="fold3d"]');
  if (bridgeBtn) assert.doesNotThrow(() => bridgeBtn.click(), 'expression.html: switching to 3D bridge threw');
}

{
  const mol = bootPage('molecular.html');
  assert.notEqual(mol.doc.getElementById('kpi-anchor').textContent.trim(), '—', 'molecular.html: #kpi-anchor unhydrated');
  assert.notEqual(mol.doc.getElementById('kpi-policy').textContent.trim(), '—', 'molecular.html: #kpi-policy unhydrated');
  assert.ok(mol.doc.querySelectorAll('canvas').filter(c => (c._draws || 0) > 0).length >= 2, 'molecular.html: dual 3D enzyme canvases not drawn');
}

{
  const tom = bootPage('tomography.html');
  assert.ok(tom.doc.querySelectorAll('canvas').filter(c => (c._draws || 0) > 0).length >= 4, 'tomography.html: expected 4 tomography canvases drawn');
  assert.ok(tom.doc.querySelectorAll('svg').filter(s => s.innerHTML.trim().length > 20).length >= 2, 'tomography.html: expected FRC/plot SVGs rendered');
}

{
  const llps = bootPage('llps.html');
  assert.ok(llps.doc.querySelectorAll('canvas').filter(c => (c._draws || 0) > 0).length >= 4, 'llps.html: expected 4 condensate/slice/kymograph canvases drawn');
  assert.ok(llps.doc.querySelectorAll('svg').filter(s => s.innerHTML.trim().length > 20).length >= 2, 'llps.html: expected binodal & N&B/RICS SVGs rendered');
  assert.notEqual(llps.doc.getElementById('kpi-csat').textContent.trim(), '—', 'llps.html: #kpi-csat remained unhydrated');
  assert.equal(llps.doc.getElementById('construct-table-body').children.length, 15, 'llps.html: expected 15 construct rows in benchmark table');
  assert.ok(llps.doc.getElementById('switches-deck'), 'llps.html: expected mounted SwitchesDeck cellular switches module');
  llps.doc.getElementById('save-evidence').click();
  assert.ok(llps.doc.getElementById('save-status').textContent.includes('Evidence Workspace'), 'llps.html: save-evidence failed');

  // Optional ?construct=<ID> query handoff must select matching construct and fall back safely on unknown IDs
  const llpsFus = bootPage('llps.html', '?construct=FUS_G156E');
  assert.equal(llpsFus.doc.getElementById('specimen').value, 'FUS_G156E', 'llps.html: ?construct=FUS_G156E did not select FUS_G156E');
  const llpsFallback = bootPage('llps.html', '?construct=UNKNOWN_CONSTRUCT_ID');
  assert.equal(llpsFallback.doc.getElementById('specimen').value, 'TAU_2N4R', 'llps.html: unknown ?construct must fall back to TAU_2N4R');
}

{
  const lg = bootPage('llps-grammar.html');
  assert.ok(lg.doc.querySelectorAll('canvas').some(c => !c.hidden && (c._draws || 0) > 0), 'llps-grammar.html: expected visible canvas to draw');
  assert.ok(lg.doc.querySelectorAll('svg').some(s => /<(?:path|polyline|circle|rect|line)\b/.test(s.innerHTML)), 'llps-grammar.html: expected SVG plot rendered');
  const kpis = lg.doc.querySelectorAll('.tw-kpi');
  assert.ok(kpis.length >= 6, `llps-grammar.html: expected >= 6 KPI cards, found ${kpis.length}`);
  for (const card of kpis) {
    assert.ok(!card.textContent.includes('—') && !/Initializing/i.test(card.textContent), 'llps-grammar.html: unhydrated KPI card');
  }
  const lgHtml = fs.readFileSync(path.join(studioDir, 'llps-grammar.html'), 'utf8');
  assert.ok(lgHtml.includes('llps.html') && lgHtml.includes('structure.html'), 'llps-grammar.html: missing cross-links to llps.html / structure.html');
}

{
  const tp = bootPage('transport.html');
  assert.ok(tp.doc.querySelectorAll('canvas').some(c => (c._draws || 0) > 0), 'transport.html: 3D SPT canvas not drawn');
  assert.ok(tp.doc.querySelectorAll('svg').filter(s => s.innerHTML.trim().length > 20).length >= 2, 'transport.html: MSD/inference SVGs empty');
}

{
  const au = bootPage('audit.html');
  assert.ok(au.doc.querySelectorAll('canvas').filter(c => (c._draws || 0) > 0).length >= 2, 'audit.html: segmentation/PAE canvases not drawn');
  assert.ok(au.doc.querySelectorAll('svg').filter(s => s.innerHTML.trim().length > 20).length >= 2, 'audit.html: PQ/calibration SVGs empty');
}

{
  const res = bootPage('research.html');
  assert.ok(res.doc.querySelectorAll('svg').filter(s => s.innerHTML.trim().length > 20).length >= 2, 'research.html: summary charts empty');
  assert.ok(res.doc.querySelectorAll('tbody').filter(tb => tb.children.length > 0).length >= 2, 'research.html: summary tables empty');
  assert.equal(res.doc.getElementById('res-kpi-strip').children.length, 6, 'research.html: expected 6 rendered KPI cards');
  assert.ok(res.doc.getElementById('res-challenge'), 'research.html: missing #res-challenge');
  assert.ok(res.doc.getElementById('res-import-colab'), 'research.html: missing #res-import-colab');
  assert.ok(res.doc.getElementById('share-link'), 'research.html: missing #share-link');
  res.doc.getElementById('save-evidence').click();
  assert.ok(res.doc.getElementById('save-status').textContent.includes('self-check'), 'research.html: save status missing self-check summary');
  const resNavSrc = fs.readFileSync(path.join(studioDir, 'studio-nav.js'), 'utf8');
  for (const href of ['research.html', 'practical.html', 'expression.html', 'language.html', 'training.html', 'condensates.html', 'atomistic.html', 'llps-grammar.html']) {
    assert.ok(resNavSrc.includes(href), `studio-nav.js: Resources menu missing ${href}`);
  }
}

{
  const tr = bootPage('training.html');
  assert.equal(tr.doc.getElementById('tr-kpi-strip').children.length, 6, 'training.html: expected 6 rendered KPI cards');
  assert.equal(tr.doc.getElementById('tr-table-body').children.length, 24, 'training.html: expected all 24 training rows in leaderboard');
  assert.ok(/<(?:path|circle)\b/.test(tr.doc.getElementById('tr-curve-svg').innerHTML), 'training.html: #tr-curve-svg trajectory empty');
  assert.ok(tr.doc.getElementById('tr-sandbox'), 'training.html: missing #tr-sandbox');
  assert.ok(tr.doc.getElementById('tr-import-colab'), 'training.html: missing #tr-import-colab');
  const abBtn = tr.doc.querySelector('.tr-tab[data-plot="ablation"]');
  assert.ok(abBtn, 'training.html: missing ablation tab button');
  abBtn.click();
  assert.ok(/<rect\b/.test(tr.doc.getElementById('tr-curve-svg').innerHTML), 'training.html: ablation bar SVG empty');
  const rlChip = tr.doc.querySelector('#tr-cat-filters [data-cat="RL"]');
  assert.ok(rlChip, 'training.html: missing RL category chip');
  rlChip.click();
  assert.equal(tr.doc.getElementById('tr-table-body').children.length, 8, 'training.html: RL filter should show 8 RL trains');
  // Exercise ML-1 live 569-row WDBC stacking sandbox & RL-8 OptoDroplet run
  const mlChip = tr.doc.querySelector('#tr-cat-filters [data-cat="ML"]');
  mlChip.click();
  assert.equal(tr.doc.getElementById('tr-table-body').children.length, 8, 'training.html: ML filter should show 8 ML trains');
  const ml1Row = tr.doc.querySelector('#tr-table-body tr[data-id="ml1-wdbc-stacking-cal"]');
  assert.ok(ml1Row, 'training.html: missing ML-1 row');
  ml1Row.click();
  assert.ok(tr.doc.getElementById('tr-sandbox-metrics').textContent.includes('AUROC'), 'training.html: ML-1 sandbox missing live AUROC readout');
  tr.doc.getElementById('share-link').click();
  assert.ok(tr.doc.getElementById('save-status').textContent.includes('permalink'), 'training.html: share link status missing');
  const trOpts = tr.doc.querySelectorAll('#tr-challenge button');
  assert.ok(trOpts.length >= 2, 'training.html: expected challenge option buttons');
  trOpts[0].click();
  tr.doc.getElementById('save-evidence').click();
  assert.ok(tr.doc.getElementById('save-status').textContent.includes('self-check'), 'training.html: save status missing self-check summary');
  // Verify StudioPrefs Quick-Jump & expanded 12-term Glossary
  const prefsSrcTr = fs.readFileSync(path.join(studioDir, 'studio-prefs.js'), 'utf8');
  vm.runInContext(prefsSrcTr, tr.ctx, { filename: 'training.html:studio-prefs.js' });
  assert.equal(vm.runInContext('StudioPrefs.GLOSSARY.length', tr.ctx), 14, 'StudioPrefs: expected 14 bilingual glossary entries');
  assert.doesNotThrow(() => vm.runInContext('StudioPrefs.openQuickJump()', tr.ctx), 'StudioPrefs.openQuickJump failed');
  assert.ok(tr.doc.getElementById('sp-jump-items').children.length >= 10, 'StudioPrefs.openQuickJump missing entries');
}

{
  const con = bootPage('condensates.html');
  assert.ok(con.doc.getElementById('con-kpi-strip').children.length >= 5, 'condensates.html: KPI cards not hydrated');
  assert.ok(con.doc.querySelectorAll('canvas').some(c => (c._draws || 0) > 0), 'condensates.html: 3D canvas not drawn');
  assert.ok(/<(?:path|circle|rect)\b/.test(con.doc.getElementById('con-curve-svg').innerHTML), 'condensates.html: #con-curve-svg empty');
  assert.ok(/<(?:path|circle|rect)\b/.test(con.doc.getElementById('con-phase-svg').innerHTML), 'condensates.html: #con-phase-svg empty');
  assert.ok(con.doc.getElementById('con-155-body').children.length >= 155, 'condensates.html: 155-ref catalog table not populated');
  assert.ok(con.doc.getElementById('con-tech-body').children.length >= 16, 'condensates.html: 16-technique matrix not populated');
  assert.ok(con.doc.getElementById('con-ledger-body').children.length >= 7, 'condensates.html: 7-column ledger not populated');
  const dftTab = con.doc.querySelector('.con-mode-bar [data-mode="pyscf-dft"]');
  assert.ok(dftTab, 'condensates.html: missing pyscf-dft tab');
  dftTab.click();
  assert.ok(con.doc.getElementById('con-chart1-title').textContent.includes('Three Meanings of Density'), 'condensates.html: pyscf-dft mode did not update chart1 title');
  assert.ok(con.doc.getElementById('con-chart2-title').textContent.includes('PySCF'), 'condensates.html: pyscf-dft mode did not update chart2 title');
  const conBtns = con.doc.querySelectorAll('#con-challenge-grid button');
  assert.ok(conBtns.length >= 2, 'condensates.html: missing challenge answer buttons');
  conBtns[0].click();
  con.doc.getElementById('con-save-btn').click();
  assert.ok(con.doc.getElementById('save-status').textContent.includes('Saved'), 'condensates.html: workspace save failed');
}

{
  const atom = bootPage('atomistic.html');
  assert.ok(atom.doc.getElementById('atom-kpi-strip').children.length >= 5, 'atomistic.html: KPI cards not hydrated');
  assert.ok(atom.doc.querySelectorAll('canvas').some(c => (c._draws || 0) > 0), 'atomistic.html: canvas not drawn');
  assert.ok(/<(?:path|circle|rect)\b/.test(atom.doc.getElementById('atom-speed-svg').innerHTML), 'atomistic.html: #atom-speed-svg empty');
  assert.ok(/<(?:path|circle|rect)\b/.test(atom.doc.getElementById('atom-field-svg').innerHTML), 'atomistic.html: #atom-field-svg empty');
  assert.ok(atom.doc.getElementById('atom-table-body').children.length >= 180, 'atomistic.html: 182-model Eipgen catalog not populated');
  const atomBtns = atom.doc.querySelectorAll('#atom-challenge-grid button');
  assert.ok(atomBtns.length >= 2, 'atomistic.html: missing challenge answer buttons');
  atomBtns[0].click();
  atom.doc.getElementById('atom-save-btn').click();
  assert.ok(atom.doc.getElementById('save-status').textContent.includes('Saved'), 'atomistic.html: workspace save failed');
}

{
  const lang = bootPage('language.html');
  assert.ok(lang.doc.querySelectorAll('canvas').some(c => (c._draws || 0) > 0), 'language.html: calibration canvas not drawn');
  assert.equal(lang.doc.getElementById('lang-kpi-strip').children.length, 6, 'language.html: expected 6 rendered KPI cards');
  assert.ok(lang.doc.getElementById('lang-probs-svg').innerHTML.length > 40, 'language.html: #lang-probs-svg empty');
  assert.ok(lang.doc.getElementById('save-evidence'), 'language.html: missing workspace #save-evidence button');
  assert.ok(lang.doc.getElementById('lang-colab-import'), 'language.html: missing #lang-colab-import');
  assert.ok(lang.doc.getElementById('share-link'), 'language.html: missing #share-link');
  assert.ok(lang.doc.getElementById('lang-challenge'), 'language.html: missing #lang-challenge');
  const langOpts = lang.doc.querySelectorAll('#lang-challenge button');
  assert.ok(langOpts.length >= 2, 'language.html: expected challenge option buttons');
  langOpts[0].click();
  lang.doc.getElementById('save-evidence').click();
  assert.ok(lang.doc.getElementById('save-status').textContent.includes('self-check'), 'language.html: save status missing self-check score');
}

{
  const at = bootPage('atlas.html');
  assert.ok(at.doc.querySelectorAll('canvas').some(c => (c._draws || 0) > 0), 'atlas.html: 3D constellation map not drawn');
  assert.ok(at.doc.getElementById('station-title').textContent.trim().length > 0, 'atlas.html: station title not hydrated');
}

// 3. Cross-track unicorn integration checks (StudioPrefs page bar, signed PDF workspace, local challenges)
{
  const kin = bootPage('kinetics.html');
  const prefsSrc = fs.readFileSync(path.join(studioDir, 'studio-prefs.js'), 'utf8');
  vm.runInContext(prefsSrc, kin.ctx, { filename: 'kinetics.html:studio-prefs.js' });
  vm.runInContext("StudioPrefs.syncPageBar('kinetics.html');", kin.ctx);
  assert.ok(kin.doc.getElementById('sp-page-bar'), 'kinetics.html: #sp-page-bar must mount');
  assert.ok(kin.doc.getElementById('sp-page-colab').href.includes('BioAI_PyTorch_ML_RL_Suite.ipynb'), 'kinetics.html: missing Colab notebook CTA');
  const h1En = kin.doc.getElementById('workbench-heading').textContent;
  vm.runInContext("StudioPrefs.save({ lang: 'vi' }); StudioPrefs.syncPageBar('kinetics.html');", kin.ctx);
  assert.notEqual(kin.doc.getElementById('workbench-heading').textContent, h1En, 'kinetics.html: VI translation did not apply to H1');
  vm.runInContext("StudioPrefs.save({ lang: 'en' }); StudioPrefs.syncPageBar('kinetics.html');", kin.ctx);
  assert.equal(kin.doc.getElementById('workbench-heading').textContent, h1En, 'kinetics.html: EN restoration failed on H1');

  const ws = bootPage('workspace.html');
  assert.ok(ws.doc.getElementById('print-pdf'), 'workspace.html: missing #print-pdf button');
  assert.ok(ws.doc.getElementById('stat-rubric'), 'workspace.html: missing #stat-rubric tile');
  ws.doc.getElementById('load-sample').click();
  assert.equal(ws.doc.getElementById('print-pdf').disabled, false, 'workspace.html: #print-pdf should enable after loading sample');

  const st = bootPage('structure.html');
  assert.ok(st.doc.getElementById('struct-challenge'), 'structure.html: missing #struct-challenge');
  const stBtns = st.doc.querySelectorAll('#struct-challenge-questions button');
  assert.ok(stBtns.length >= 2, 'structure.html: expected interactive challenge answer buttons');
  stBtns[0].click();
  assert.ok(st.doc.getElementById('struct-challenge-feedback').textContent.length > 5, 'structure.html: challenge click did not update feedback');

  const pr = bootPage('practical.html');
  assert.equal(pr.doc.getElementById('prac-kpi-strip').children.length, 4, 'practical.html: initial 4 KPI cards not hydrated');
  assert.ok(!pr.doc.getElementById('prac-kpi-strip').textContent.includes('[object Object]'), 'practical.html: #prac-kpi-strip must not render [object Object]');
  assert.ok(pr.doc.getElementById('prac-colab-import'), 'practical.html: missing #prac-colab-import');
  assert.ok(pr.doc.getElementById('share-link'), 'practical.html: missing #share-link');
  pr.doc.getElementById('share-link').click();
  assert.ok(/<(?:path|circle|rect)\b/.test(pr.doc.getElementById('prac-curve-svg').innerHTML), 'practical.html: #prac-curve-svg empty on load');
  assert.ok(/<rect\b/.test(pr.doc.getElementById('prac-fold-svg').innerHTML), 'practical.html: #prac-fold-svg empty on load');
  pr.doc.getElementById('example').click();
  pr.doc.getElementById('run').click();
  assert.ok(pr.doc.getElementById('prac-challenge'), 'practical.html: #prac-challenge not injected after fitting');
  const prBtns = pr.doc.querySelectorAll('#prac-challenge button');
  assert.ok(prBtns.length >= 4, 'practical.html: expected 2-question challenge buttons');
  prBtns[0].click();
  pr.doc.getElementById('save-evidence').click();
  assert.ok(pr.doc.getElementById('save-status').textContent.includes('self-check'), 'practical.html: save status missing self-check score');

  // Verify Mol3DWebGL rotationMatrix4 matches Mol3D rotateVec exactly across pitch/yaw/roll (prevents 3D vs label separation)
  const wglSrc = fs.readFileSync(path.join(studioDir, 'mol3d-webgl.js'), 'utf8');
  const fnMatch = wglSrc.match(/function rotationMatrix4[\s\S]*?\n  \}/);
  assert.ok(fnMatch, 'mol3d-webgl.js: missing rotationMatrix4');
  const mCtx = vm.createContext({});
  vm.runInContext(fnMatch[0], mCtx);
  const rotateRef = (p, yaw, pitch, roll) => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const x1 = p[0] * cy + p[2] * sy;
    const z1 = -p[0] * sy + p[2] * cy;
    const y2 = p[1] * cp - z1 * sp;
    const z2 = p[1] * sp + z1 * cp;
    return [x1 * cr - y2 * sr, x1 * sr + y2 * cr, z2];
  };
  for (const [yaw, pitch, roll] of [[-0.45, 0.28, 0], [-2.0, 0.95, 0], [1.2, -0.8, 0.45]]) {
    const M = mCtx.rotationMatrix4(yaw, pitch, roll);
    const p = [12, -18, 25];
    const a = rotateRef(p, yaw, pitch, roll);
    const b = [M[0]*p[0] + M[4]*p[1] + M[8]*p[2], M[1]*p[0] + M[5]*p[1] + M[9]*p[2], M[2]*p[0] + M[6]*p[1] + M[10]*p[2]];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-4, `Mol3DWebGL rotation matrix desynced at (${yaw},${pitch},${roll})`);
  }
}

console.log(`DOM + WebGL2 geometry + interactive hydration verified across all ${htmlFiles.length} Studio pages (0 uncaught errors).`);
