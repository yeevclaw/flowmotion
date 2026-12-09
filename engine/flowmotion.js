/*!
 * FlowMotion engine v1.1.0 — data-driven animated process diagrams.
 * One spec (JSON) in → one deterministic render(t) out. No dependencies.
 *   const fm = FlowMotion.create(spec, hostElement);
 *   fm.render(seconds); fm.duration; fm.size; fm.qa();
 * Spec reference: docs/spec.md
 */
(function (global) {
'use strict';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const eo = x => 1 - Math.pow(1 - x, 3);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function rgba(col, a) {
  if (!col || col[0] !== '#') return col;
  let h = col.slice(1); if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
}
function el(tag, cls, html, parent) {
  const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e); return e;
}

/* ------------------------------------------------------------------ themes */
const THEMES = {
  light: {
    bg: '#ECEDEF', card: '#FFFFFF', ink: '#2F3A48', dim: '#5F6B7A', faint: '#98A2AF', line: '#E3E7EC', line2: '#C3CAD4',
    wire: '#A9B2BE', panel: 'rgba(255,255,255,.88)', pill: 'rgba(255,255,255,.9)', labelBg: 'rgba(236,237,239,.92)',
    stripIdle: 'rgba(255,255,255,.6)', shadow: '0 6px 18px rgba(47,58,72,.07)', bar: '#F4F5F7',
    run: '#A35F00', todo: '#A35F00', ok: '#0E8A50', bad: '#D7301F', badge: '#E0457B', tokInk: '#FFFFFF',
    titleGlow: 'rgba(255,255,255,.75)', grid: false, idleOpacity: .45
  },
  dark: {
    bg: '#0B0F14', card: '#0F151C', ink: '#E6EDF3', dim: '#8D9AAB', faint: '#5C6878', line: '#2A3441', line2: '#3A4656',
    wire: '#3A4656', panel: 'rgba(15,21,28,.92)', pill: 'rgba(15,21,28,.9)', labelBg: '#0B0F14',
    stripIdle: 'transparent', shadow: 'none', bar: '#151B23',
    run: '#F5B841', todo: '#F5B841', ok: '#3DDC97', bad: '#FF7A6B', badge: '#F5B841', tokInk: '#0B0F14',
    titleGlow: 'rgba(61,220,151,.10)', grid: true, idleOpacity: .42
  }
};
const ROLES = {
  light: {
    ai: { label: 'AI', legend: 'AI 階段', color: '#0E8A50', head: '#1FA866', headInk: '#FFFFFF', tagInk: 'rgba(255,255,255,.92)', fill: '#1FA866' },
    human: { label: '人工', legend: '人工階段', color: '#5158D6', head: '#E5E8EE', headInk: '#2F3A48', tagInk: '#5158D6', fill: '#5158D6' },
    input: { label: 'INPUT', legend: '輸入', color: '#5F6B7A', head: '#FFFFFF', headInk: '#2F3A48', tagInk: '#5F6B7A', fill: '#5F6B7A' },
    system: { label: '系統', legend: '系統階段', color: '#0B6FB8', head: '#DCEBF7', headInk: '#1B3A55', tagInk: '#0B6FB8', fill: '#0B6FB8' }
  },
  dark: {
    ai: { label: 'AI', legend: 'AI 階段', color: '#3DDC97', head: 'rgba(61,220,151,.14)', headInk: '#E6EDF3', tagInk: '#3DDC97', fill: '#3DDC97' },
    human: { label: '人工', legend: '人工階段', color: '#A9B3FF', head: 'rgba(169,179,255,.12)', headInk: '#E6EDF3', tagInk: '#A9B3FF', fill: '#A9B3FF' },
    input: { label: 'INPUT', legend: '輸入', color: '#C9D1D9', head: 'transparent', headInk: '#E6EDF3', tagInk: '#8D9AAB', fill: '#C9D1D9' },
    system: { label: '系統', legend: '系統階段', color: '#5CC8FF', head: 'rgba(92,200,255,.12)', headInk: '#E6EDF3', tagInk: '#5CC8FF', fill: '#5CC8FF' }
  }
};

// Keep this table in JSON syntax so the Python tools can read the same presets.
const HUE_PRESETS = {
  "navy": {"label": "深藍", "hex": "#1F3A5F"},
  "green": {"label": "墨綠", "hex": "#2E6B4F"},
  "wine": {"label": "酒紅", "hex": "#8B1E3F"},
  "slate": {"label": "石板灰藍", "hex": "#4A5A6A"},
  "amber": {"label": "琥珀", "hex": "#A0612A"},
  "purple": {"label": "紫", "hex": "#5B4B9A"}
};

function resolveHue(value) {
  if (typeof value === 'string') {
    if (/^#(?:[0-9a-f]{3}|[0-9a-f]{6})(?![\s\S])/i.test(value)) return value;
    const preset = Object.entries(HUE_PRESETS).find(([name, { label }]) =>
      name === value.toLowerCase() || label === value);
    if (preset) return preset[1].hex;
  }
  const presets = Object.entries(HUE_PRESETS).map(([name, { label }]) => `${name}（${label}）`);
  throw new Error(`theme.hue must be a hex colour (#RGB or #RRGGBB) or a preset: ${presets.join(', ')}`);
}

function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(channel => {
    const value = parseInt(channel, 16) / 255;
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  });
  return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
}

function paletteFor(theme, dark) {
  if (theme.palette !== 'mono' && theme.palette !== 'tonal') return null;

  // Derive the hue and saturation from the supplied swatch in HSL.
  const raw = theme.palette === 'mono' ? '000000'
    : ('hue' in theme ? resolveHue(theme.hue) : HUE_PRESETS.navy.hex).slice(1);
  const hex = raw.length === 3 ? raw.replace(/./g, '$&$&') : raw;
  const [r, g, b] = hex.match(/../g).map(x => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const delta = max - min;
  const hue = !delta ? 0 : max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  const saturation = theme.palette === 'mono' || !delta ? 0 : Math.min(.64, delta / (1 - Math.abs(max + min - 1)));
  function shade(lightness, tint = 1) {
    const chroma = saturation * tint * Math.min(lightness, 1 - lightness);
    return '#' + [0, 8, 4].map(offset => {
      const k = (offset + 2 * hue + 12) % 12;
      const channel = lightness - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(channel * 255).toString(16).padStart(2, '0');
    }).join('');
  }
  const tone = (light, night, tint) => shade(dark ? night : light, tint);
  const tokens = {
    bg: tone(.94, .075, .45), card: tone(.985, .095, .4), panel: tone(.97, .12, .45),
    pill: tone(.985, .135, .45), labelBg: tone(.96, .11, .45), stripIdle: tone(.88, .18),
    bar: tone(.9, .15, .45), line: tone(.85, .23), line2: tone(.65, .38), wire: tone(.48, .52),
    ink: tone(.10, .97, .4), dim: tone(.20, .87, .5), faint: tone(.25, .82, .5),
    run: tone(.20, .84), todo: tone(.22, .83), ok: tone(.32, .72), bad: tone(.06, .99),
    badge: shade(.22), tokInk: dark ? '#000000' : '#FFFFFF',
    shadow: dark ? 'none' : `0 6px 18px ${rgba(shade(.12), .10)}`,
    titleGlow: rgba(tone(.99, .27), .45)
  };
  // Space accents by contrast ratio and keep the weakest accent readable on both surfaces.
  const surface = .05 + (dark
    ? Math.max(luminance(tokens.card), luminance(tokens.panel))
    : Math.min(luminance(tokens.card), luminance(tokens.panel)));
  const strongest = .05 + luminance(shade(dark ? .99 : .08));
  const weakest = dark ? surface * 4.5 : surface / 4.5;
  function role(index, count) {
    const step = index / Math.max(1, count - 1);
    const target = strongest * (weakest / strongest) ** step;
    let low = 0, high = 1;
    for (let i = 0; i < 12; i++) {
      const middle = (low + high) / 2;
      if (.05 + luminance(shade(middle)) < target) low = middle;
      else high = middle;
    }
    const color = shade(dark ? high : low);
    const head = tone(.95 - step * .13, .14 + step * .11, .55);
    return { color, head, headInk: tokens.ink, tagInk: tokens.ink, fill: color };
  }
  return { tokens, role, chrome: [tone(.26, .79), tone(.21, .84), tone(.18, .89)] };
}

/* ------------------------------------------------------------ geometry */
function poly(pts) { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { pts, cum, L: cum[cum.length - 1] }; }
function at(pl, u) {
  const d = clamp(u) * pl.L, p = pl.pts;
  for (let i = 1; i < p.length; i++) if (d <= pl.cum[i] || i === p.length - 1) { const sp = pl.cum[i] - pl.cum[i - 1] || 1, e = clamp((d - pl.cum[i - 1]) / sp); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * e, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * e]; }
  return p[p.length - 1];
}
function rounded(pts, r = 12) {
  let d = 'M' + pts[0][0] + ' ' + pts[0][1];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, k = Math.min(r, l1 / 2, l2 / 2);
    d += ` L${(b[0] - (b[0] - a[0]) / l1 * k).toFixed(1)} ${(b[1] - (b[1] - a[1]) / l1 * k).toFixed(1)} Q${b[0]} ${b[1]} ${(b[0] + (c[0] - b[0]) / l2 * k).toFixed(1)} ${(b[1] + (c[1] - b[1]) / l2 * k).toFixed(1)}`;
  }
  const z = pts[pts.length - 1]; return d + ` L${z[0]} ${z[1]}`;
}

/* ================================================================ create */
function build(spec, host, visibility, expand = false, extraHeight = 0) {
  const warnings = [];
  const themeName = (spec.theme && spec.theme.base) || 'light';
  const paletteName = spec.theme?.palette || 'color';
  const mono = paletteName === 'mono';
  const palette = paletteFor(spec.theme || {}, themeName === 'dark');
  const TH = Object.assign({}, THEMES[themeName] || THEMES.light, palette?.tokens, spec.theme);
  const roleKeys = [...new Set([...Object.keys(ROLES.light), ...Object.keys(spec.roles || {})])];
  const RL = {};
  const baseRoles = ROLES[themeName] || ROLES.light;
  roleKeys.forEach((key, index) => {
    const override = spec.roles?.[key];
    RL[key] = Object.assign({}, baseRoles[key] || baseRoles.human, palette?.role(index, roleKeys.length), override);
    if (palette && override?.color != null && override.fill == null) RL[key].fill = override.color;
  });
  const roleStroke = key => {
    const index = Math.max(0, roleKeys.indexOf(key));
    return { width: 2 + Math.floor((index % 4) / 2), style: index % 2 ? 'dashed' : 'solid' };
  };
  const roleOf = k => RL[k] || RL.human;
  const kinds = Object.assign({
    review: { color: roleOf('human').color, label: 'Review 不通過' },
    bug: { color: TH.bad, label: '有 bug 退回' }
  }, spec.loopKinds || {});
  const colorKey = k => (RL[k] && RL[k].color) || (kinds[k] && kinds[k].color) || TH[k] || k;
  const markup = (s, emphasizeBug = false) => esc(s).replace(/\[\[([\w-]+):(.+?)\]\]/g, (m, k, t) => `<span style="color:${colorKey(k)}${palette && emphasizeBug && k === 'bug' ? ';text-decoration:underline' : ''}">${t}</span>`);

  /* canvas: virtual units — the shorter side is always 1080 */
  const cw = (spec.canvas && spec.canvas.width) || 1920, ch = (spec.canvas && spec.canvas.height) || 1080;
  const scale = Math.min(cw, ch) / 1080, VW = Math.round(cw / scale), VH = Math.round(ch / scale);
  const landscape = VW / VH >= 1.3;
  const safe = Object.assign({ top: 0, right: 0, bottom: 0, left: 0 }, (spec.canvas && spec.canvas.safe) || {});
  const L = Object.assign({ margin: 56, gap: 57, minCardWidth: 260, lane: 26, wrap: 48, panelWidth: null, titleSize: landscape ? 54 : 50, log: true, panels: true }, spec.layout || {});
  const tm = Object.assign({ speed: 1, intro: 0.8, edge: 0.45, wrapEdge: 0.9, loopEdge: 0.9, hold: 3.6, fade: 0.5 }, spec.timing || {});

  /* stage */
  const stage = el('div', 'fm-stage', null, host);
  if (mono) stage.style.filter = 'grayscale(1)';
  stage.style.width = VW + 'px'; stage.style.height = VH + 'px';
  const vars = { bg: TH.bg, card: TH.card, ink: TH.ink, dim: TH.dim, faint: TH.faint, line: TH.line, line2: TH.line2, panel: TH.panel, pill: TH.pill, labelBg: TH.labelBg, stripIdle: TH.stripIdle, shadow: TH.shadow, bar: TH.bar, badge: TH.badge, tokInk: TH.tokInk,
    mono: TH.font || '"JetBrains Mono","SF Mono","Cascadia Mono",Menlo,Consolas,"DejaVu Sans Mono","Noto Sans Mono CJK TC","PingFang TC","Microsoft JhengHei","Noto Sans CJK TC","Noto Sans CJK HK",monospace' };
  Object.entries(vars).forEach(([k, v]) => stage.style.setProperty('--' + k, v));
  if (TH.bgImage) {
    stage.style.backgroundImage = `url(${TH.bgImage})`;
    if (paletteName === 'tonal') stage.style.backgroundBlendMode = 'luminosity';
  }
  if (TH.grid) el('div', 'fm-grid', null, stage);
  const content = el('div', 'fm-content', null, stage);
  const body = el('div', 'fm-content', null, content);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'fm-svg'); svg.setAttribute('width', VW); svg.setAttribute('height', VH); body.appendChild(svg);
  const labelLayer = el('div', null, null, body), cardLayer = el('div', null, null, body);

  let chromeText = null, top0 = safe.top;
  if (spec.chrome) {
    const lights = (palette?.chrome || ['#FF5F57', '#FEBC2E', '#28C840']).map(color => `<i style="background:${color}"></i>`).join('');
    const c = el('div', 'fm-chrome', `<div class="lights">${lights}</div><span></span>`, stage);
    stage.insertBefore(c, content); chromeText = c.querySelector('span'); top0 += 40;
  }

  /* ---------------------------------------------------------- stations */
  const stations = (spec.stations || []).map((s, i) => Object.assign({ idx: i }, s));
  const byId = {}; stations.forEach(s => { if (byId[s.id]) warnings.push(`duplicate station id ${s.id}`); byId[s.id] = s; });
  const M = L.margin;
  const innerL = M + safe.left, innerR = VW - M - safe.right;

  /* header */
  const chunks = String(spec.title || '').split(/(?<=[，、。；：！？!?]|,(?![^\[]*\]\]))/);
  const title = el('div', 'fm-abs fm-title', chunks.map(c => `<span style="display:inline-block">${markup(c, true)}</span>`).join(''), content);
  title.style.fontSize = L.titleSize + 'px';
  const legend = el('div', 'fm-abs fm-legend', null, content);
  const legItems = el('div', 'items', null, legend);
  const usedRoles = [...new Set(stations.map(s => s.role || 'human'))];
  usedRoles.forEach(k => { const r = roleOf(k); legItems.insertAdjacentHTML('beforeend', `<span><i class="sw" style="background:${r.head === 'transparent' || r.head === '#FFFFFF' ? 'transparent' : r.head};border-color:${r.head === '#FFFFFF' ? TH.line2 : r.color}${palette ? `;border-width:${roleStroke(k).width}px;border-style:${roleStroke(k).style}` : ''}"></i>${esc(r.legend || (r.label + ' 階段'))}</span>`); });
  const dottedLoop = kind => Boolean(palette && kind === 'bug');
  const usedKinds = [...new Set((spec.loops || []).map(l => l.kind || 'review'))];
  usedKinds.forEach(k => legItems.insertAdjacentHTML('beforeend', `<span><i class="ln" style="border-color:${kinds[k].color}${dottedLoop(k) ? ';border-top-style:dotted' : ''}"></i>${esc(kinds[k].label)}</span>`));
  const strip = el('div', 'fm-strip', `<span class="lab">${esc(spec.progressLabel || '進度')}</span>`, legend);
  const stripCells = stations.map(() => el('i', 'c', null, strip));
  const meta = el('div', 'fm-abs fm-meta', null, content);
  const now = el('div', 'fm-now', '<span class="dot"></span><span class="t"></span>', meta);
  if (spec.facts) el('span', 'fm-facts', markup(spec.facts), meta);

  /* measure header */
  let y = top0 + 44;
  legend.style.visibility = 'hidden'; legend.style.left = '0px'; legend.style.top = '0px';
  const legW = legend.offsetWidth, legH = legend.offsetHeight;
  title.style.left = innerL + 'px'; title.style.top = (y - 8) + 'px';
  title.style.whiteSpace = 'nowrap'; const titleNat = title.offsetWidth; title.style.whiteSpace = '';
  let legendRight = landscape && titleNat + legW + 60 <= innerR - innerL;
  title.style.maxWidth = (legendRight ? innerR - innerL - legW - 60 : innerR - innerL) + 'px';
  title.style.width = 'max-content';
  if (legendRight) { legend.style.left = (innerR - legW) + 'px'; legend.style.top = (y + 2) + 'px'; legend.style.alignItems = 'flex-end'; }
  y += title.offsetHeight + 6;
  if (!landscape) { meta.style.flexDirection = 'column'; meta.style.alignItems = 'flex-start'; }
  meta.style.left = innerL + 'px'; meta.style.top = y + 'px'; meta.style.maxWidth = (innerR - innerL) + 'px';
  let metaH = 0; const nowT = now.querySelector('.t');
  (spec.route || []).map(v => v.chapter).concat([spec.finale && spec.finale.chapter, '']).filter(x => x != null).forEach(c => { nowT.innerHTML = `<span>${esc(spec.nowLabel || 'NOW')}</span> ${markup(c)}`; metaH = Math.max(metaH, meta.offsetHeight); });
  meta.style.height = metaH + 'px';
  y += metaH + 18;
  if (!legendRight) { legend.style.left = innerL + 'px'; legend.style.top = y + 'px'; legend.style.maxWidth = (innerR - innerL) + 'px'; y += legend.offsetHeight + 18; }
  legend.style.visibility = '';

  /* flow area */
  const panelOn = visibility.panel && spec.panel;
  const countersOn = visibility.counters && spec.counters;
  const sideBySide = landscape && (panelOn || countersOn);
  const PW = L.panelWidth || clamp(VW * 0.2, 340, 460);
  const flowL = innerL, flowR = sideBySide ? innerR - PW - 48 : innerR, FW = flowR - flowL;
  const n = stations.length;
  let perRow = L.perRow;
  if (!perRow) {
    // Allocate the reclaimed column width to the cards before adding columns.
    const rowWidth = landscape && visibility.reclaim && !sideBySide && (spec.panel || spec.counters)
      ? Math.max(L.minCardWidth, FW - PW - 48) : FW;
    perRow = Math.max(1, Math.min(n, Math.floor((rowWidth + L.gap) / (L.minCardWidth + L.gap))));
    const rows = Math.ceil(n / perRow); perRow = Math.ceil(n / rows);
  }
  const rowsIdx = []; stations.forEach((s, i) => { const r = Math.floor(i / perRow); (rowsIdx[r] = rowsIdx[r] || []).push(i); s.row = r; s.col = i % perRow; });
  const nRows = rowsIdx.length;
  const gap = perRow > 1 ? Math.min(L.gap, (FW - L.minCardWidth * perRow) / (perRow - 1)) : 0;
  const CW = perRow > 1 ? (FW - gap * (perRow - 1)) / perRow : Math.min(FW, landscape && visibility.reclaim && !sideBySide && (spec.panel || spec.counters) ? 640 : 520);
  const compact = CW < 340, tiny = CW < 300;
  if (CW < 220) warnings.push(`cards are only ${Math.round(CW)}px wide — use fewer stations per row, a wider canvas or layout.perRow`);

  /* cards */
  stations.forEach((s, i) => {
    const r = roleOf(s.role || 'human');
    const d = el('div', 'fm-card', null, cardLayer); s.el = d;
    d.style.width = CW + 'px';
    const no = s.no != null ? s.no : String(i + 1).padStart(2, '0');
    d.innerHTML = `<div class="hb" style="background:${r.head}"></div>
      <div class="hd" style="color:${r.headInk}"><span class="nm fit">${esc(s.name)}</span><span class="no">${esc(no)}</span></div>
      <span class="tag fit" style="color:${r.tagInk}">${esc(s.tag || r.label)}</span>
      <div class="body"></div><div class="pb"></div>
      <div class="ft fit"><span class="st"></span><span class="out fit"></span></div>`;
    const body = d.querySelector('.body');
    s.chips = []; s.checks = [];
    (s.lines || []).forEach(line => {
      const parts = Array.isArray(line) ? line : [line];
      const l = el('div', 'l fit', null, body);
      parts.forEach(p => {
        const m = /^(chip|check|todo|dim|text|badge):(.*)$/s.exec(p); const kind = m ? m[1] : 'text'; let txt = m ? m[2] : p;
        let badge = null; const bm = /^(.*)\|(\S+)$/.exec(txt); if (bm && kind !== 'text') { txt = bm[1]; badge = bm[2]; }
        if (kind === 'chip') { const c = el('span', 'chip', `<i class="f"></i><span class="t">${esc(txt)}</span>`, l); s.chips.push(c); }
        else if (kind === 'check') { const c = el('span', null, null, l); c.dataset.label = txt; s.checks.push(c); }
        else if (kind === 'todo') el('span', null, '◌ ' + esc(txt), l).style.color = TH.todo;
        else if (kind === 'dim') el('span', null, esc(txt), l).style.color = TH.dim;
        else if (kind === 'badge') el('span', 'badge', esc(txt), l);
        else el('span', null, esc(txt), l);
        if (badge) el('span', 'badge', esc(badge), l);
      });
    });
    s.pb = d.querySelector('.pb'); s.st = d.querySelector('.st'); s.out = d.querySelector('.out');
    s.nameEl = d.querySelector('.nm'); s.tagEl = d.querySelector('.tag'); s.ft = d.querySelector('.ft');
  });
  let CH = 0;
  stations.forEach(s => { s.el.style.height = 'auto'; const bh = s.el.querySelector('.body').offsetHeight; CH = Math.max(CH, 86 + bh + 16 + 34); });
  CH = Math.max(CH, 186) + extraHeight;

  /* loops → lanes */
  const lastRow = nRows - 1;
  const lanes = { above: Array(nRows).fill(0), below: Array(nRows).fill(0) };
  const loops = (spec.loops || []).map((lp, i) => {
    const a = byId[lp.from], b = byId[lp.to];
    if (!a || !b) { warnings.push(`loop ${lp.from}→${lp.to}: unknown station`); return null; }
    if (b.idx >= a.idx) warnings.push(`loop ${lp.from}→${lp.to} does not go backwards`);
    const side = (a.row === lastRow && nRows > 1) ? 'below' : 'above';
    const o = Object.assign({ key: `L:${lp.from}>${lp.to}`, a, b, side, kind: lp.kind || 'review', label: lp.label || kinds[lp.kind || 'review'].label, laneA: lanes[side][a.row]++ }, lp);
    if (b.row !== a.row) o.laneB = lanes.above[b.row]++;
    return o;
  }).filter(Boolean);

  /* vertical layout */
  const LN = L.lane, padLane = k => k ? 18 + (k - 1) * LN + 14 : 0;
  y += padLane(lanes.above[0]);
  const rowTop = [];
  for (let r = 0; r < nRows; r++) {
    if (r > 0) y += padLane(lanes.below[r - 1]) + L.wrap + padLane(lanes.above[r]);
    rowTop[r] = y; y += CH;
  }
  y += padLane(lanes.below[lastRow]);
  const flowBottom = y;
  stations.forEach(s => {
    const rowN = rowsIdx[s.row].length, rowW = rowN * CW + (rowN - 1) * gap;
    const x0 = flowL + (perRow > 1 && rowN < perRow && L.centerLastRow ? (FW - rowW) / 2 : 0) + (perRow === 1 ? (FW - CW) / 2 : 0);
    s.x = x0 + s.col * (CW + gap); s.y = rowTop[s.row];
    s.el.style.left = s.x + 'px'; s.el.style.top = s.y + 'px'; s.el.style.height = CH + 'px';
  });

  /* edges */
  const P = {}, ECOL = {};
  const edgeKey = (a, b) => `E:${a.id}>${b.id}`;
  for (let i = 0; i + 1 < n; i++) {
    const a = stations[i], b = stations[i + 1], k = edgeKey(a, b);
    if (a.row === b.row) P[k] = [[a.x + CW, a.y + CH / 2], [b.x, b.y + CH / 2]];
    else { const wy = a.y + CH + padLane(lanes.below[a.row]) + L.wrap / 2; P[k] = [[a.x + CW / 2, a.y + CH], [a.x + CW / 2, wy], [b.x + CW / 2, wy], [b.x + CW / 2, b.y]]; P[k].wrap = true; }
    ECOL[k] = (b.role || 'human');
  }
  loops.forEach((o, i) => {
    const { a, b } = o; const k = o.laneA;
    const sx = a.x + CW * (0.42 - 0.08 * k), dx = b.x + CW * (0.62 + 0.08 * (o.laneB != null ? o.laneB : k));
    let pts;
    if (a.row === b.row) {
      const ly = o.side === 'above' ? a.y - 22 - k * LN : a.y + CH + 22 + k * LN, ey = o.side === 'above' ? a.y : a.y + CH;
      pts = [[sx, ey], [sx, ly], [dx, ly], [dx, ey]];
    } else {
      const ey = o.side === 'above' ? a.y : a.y + CH, ly = o.side === 'above' ? a.y - 22 - k * LN : a.y + CH + 22 + k * LN;
      const cx = flowL - 22 - i * 10, ly2 = b.y - 22 - o.laneB * LN;
      pts = [[sx, ey], [sx, ly], [cx, ly], [cx, ly2], [dx, ly2], [dx, b.y]];
      if (cx < 4) warnings.push('cross-row loop channel needs a wider left margin');
    }
    P[o.key] = pts; ECOL[o.key] = o.kind; o.pts = pts;
  });
  const PL = {}; let sv = '<defs>';
  const wireColor = k => colorKey(ECOL[k]);
  const markerCols = {};
  Object.keys(P).forEach(k => markerCols[k[0] === 'L' ? wireColor(k) : TH.wire] = 1);
  Object.keys(markerCols).forEach((c, i) => { markerCols[c] = 'fmar' + i; sv += `<marker id="fmar${i}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${c}"/></marker>`; });
  sv += '</defs>';
  Object.keys(P).forEach((k, i) => {
    PL[k] = poly(P[k]); const loop = k[0] === 'L', base = loop ? wireColor(k) : TH.wire;
    const stroke = palette && !loop ? roleStroke(ECOL[k]) : null;
    const dotted = loop && dottedLoop(ECOL[k]);
    sv += `<path id="fmw${i}" d="${rounded(P[k])}" fill="none" stroke="${base}" stroke-opacity="${loop ? .6 : 1}" stroke-width="${stroke?.width ?? 2.5}" stroke-dasharray="${stroke?.style === 'solid' ? 'none' : dotted ? '2 5' : '7 6'}" marker-end="url(#${markerCols[base]})"/>`;
    sv += `<path id="fmh${i}" d="${rounded(P[k])}" fill="none" stroke="${wireColor(k)}" stroke-width="${dotted ? 4.5 : 3.5}" stroke-linecap="round" opacity="0"/>`;
    PL[k].i = i;
  });
  svg.innerHTML = sv;
  Object.keys(PL).forEach(k => { PL[k].w = svg.querySelector('#fmw' + PL[k].i); PL[k].h = svg.querySelector('#fmh' + PL[k].i); });
  const labels = loops.map(o => {
    const p = o.pts, segA = p[1], segB = p[2];
    const d = el('div', 'fm-lbl', esc(o.label), labelLayer);
    d.style.left = ((segA[0] + segB[0]) / 2) + 'px'; d.style.top = segA[1] + 'px'; d.style.color = colorKey(o.kind);
    return { o, d };
  });

  /* panels + log */
  const panels = [];
  let gateRows = [];
  function buildPanel(def) {
    const p = el('div', 'fm-panel', null, body);
    if (def.title) el('div', 'ph', markup(def.title), p).style.color = def.color ? colorKey(def.color) : '';
    if (def.subtitle) el('div', 'ps fit', markup(def.subtitle), p);
    return p;
  }
  let gate = null, sum = null, counterEls = [];
  if (panelOn) {
    gate = buildPanel(spec.panel); const rows = el('div', 'rows', null, gate);
    gateRows = (spec.panel.rows || []).map(r => {
      const s = byId[r.station]; if (!s) warnings.push(`panel row: unknown station ${r.station}`);
      const e = el('div', 'fm-row', `<div class="a"><span class="m">◇</span><span class="fit">${markup(r.title || (s && s.name) || '')}</span></div>${r.note ? `<div class="b fit">${markup(r.note)}</div>` : ''}`, rows);
      return { s, e, m: e.querySelector('.m') };
    });
    if (spec.panel.footer) el('div', 'fm-kv', `<span style="color:var(--dim)">${markup(spec.panel.footer[0])}</span><span style="color:var(--dim)">${markup(spec.panel.footer[1] || '')}</span>`, gate).style.marginTop = '4px';
    panels.push(gate);
  }
  if (countersOn) {
    sum = buildPanel({ title: spec.countersTitle || '本次 run · 示意' }); sum.style.paddingTop = '8px';
    counterEls = spec.counters.map(c => { const e = el('div', 'fm-kv', `<span style="color:var(--dim)">${markup(c.label)}</span><b style="color:${c.color ? colorKey(c.color) : TH.ink}">0</b>`, sum); return { c, b: e.querySelector('b') }; });
    panels.push(sum);
  }
  const logEl = visibility.log ? el('div', 'fm-abs fm-log', `<div class="h">─ ${esc(spec.logTitle || 'SESSION LOG')} ──────────────</div><div class="box"></div>`, body) : null;
  const bottomLimit = VH - safe.bottom - M * 0.5;
  let logRows = 0;
  if (sideBySide) {
    const px = innerR - PW;
    if (gate) {
      gate.style.left = px + 'px'; gate.style.top = rowTop[0] + 'px'; gate.style.width = PW + 'px';
      const naturalHeight = gate.scrollHeight + 12;
      gate.style.height = (expand && sum ? naturalHeight : Math.max(naturalHeight, rowTop[lastRow] + CH - rowTop[0])) + 'px';
    }
    const gb = gate ? gate.offsetTop + gate.offsetHeight : rowTop[0] - 20;
    const logTop = Math.max(flowBottom + 18, 0);
    if (sum) {
      sum.style.left = px + 'px'; sum.style.width = PW + 'px';
      sum.style.top = (expand || (!gate && spec.panel) ? gb + 20 : Math.max(gb + 20, logTop)) + 'px';
      sum.style.height = (sum.scrollHeight + 10) + 'px';
    }
    if (logEl) { logEl.style.left = flowL + 'px'; logEl.style.top = logTop + 'px'; logEl.style.width = FW + 'px'; const h = bottomLimit - logTop; logRows = Math.floor((h - 34) / 28); logEl.style.height = (34 + Math.max(0, logRows) * 28) + 'px'; }
  } else {
    let py = flowBottom + 18;
    const pp = panels.length, pw2 = pp > 1 && (innerR - innerL) >= 2 * 360 + 24 ? ((innerR - innerL) - 24) / 2 : innerR - innerL;
    let col = 0, rowH = 0;
    panels.forEach(p => {
      p.style.width = pw2 + 'px'; p.style.left = (innerL + col * (pw2 + 24)) + 'px'; p.style.top = py + 'px';
      p.style.height = (p.scrollHeight + 12) + 'px'; rowH = Math.max(rowH, p.offsetHeight);
      if (pw2 < innerR - innerL && col === 0) col = 1; else { py += rowH + 20; col = 0; rowH = 0; }
    });
    if (col === 1) py += rowH + 20;
    panels.forEach(p => p.style.height = (pw2 < innerR - innerL ? Math.max(...panels.map(q => q.scrollHeight + 12)) : p.scrollHeight + 12) + 'px');
    if (logEl) { logEl.style.left = innerL + 'px'; logEl.style.top = py + 'px'; logEl.style.width = (innerR - innerL) + 'px'; const h = bottomLimit - py; logRows = Math.floor((h - 34) / 28); logEl.style.height = (34 + Math.max(0, logRows) * 28) + 'px'; }
  }
  const logNeedsSpace = Boolean(logEl && logRows < 3 && spec.layout?.show?.log === true);
  if (logNeedsSpace) {
    logRows = 3;
    logEl.style.height = (34 + logRows * 28) + 'px';
  }
  const LOGN = (spec.route || []).filter(v => v.log).length + (spec.route || []).reduce((n, v) => n + ((v.logs || []).length), 0) + (spec.finale && spec.finale.log ? 1 : 0);
  if (logEl && logRows > Math.max(LOGN, 3)) { logRows = Math.max(LOGN, 3); logEl.style.height = (34 + logRows * 28) + 'px'; }
  if (logEl && logRows < 3) { logEl.style.display = 'none'; logRows = 0; }
  const contentBottom = Math.max(flowBottom, ...panels.map(p => p.offsetTop + p.offsetHeight));
  const usedBottom = Math.max(contentBottom, logEl && logEl.style.display !== 'none' ? logEl.offsetTop + logEl.offsetHeight : 0);
  const free = (VH - safe.bottom - M * 0.5) - usedBottom;
  if (L.center !== false && (expand ? free > 0 : free > 40)) {
    body.style.transform = `translateY(${Math.round(free * (expand ? .5 : .4))}px)`;
  }
  const growBy = expand ? Math.max(0, Math.min(96, Math.floor(free / nRows * .6))) : 0;
  const fitBottom = logNeedsSpace ? usedBottom + M * .5 : contentBottom;
  let fitScale = 1;
  if (L.fitScale && fitBottom > VH - safe.bottom) {
    fitScale = Math.max(0.6, (VH - safe.bottom - 8) / fitBottom);
    content.style.transformOrigin = `${VW / 2}px 0`;
    content.style.transform = `scale(${fitScale})`;
  }
  const overflow = fitBottom * fitScale > VH - safe.bottom + 1;
  if (overflow) warnings.push(`content is ${Math.round(fitBottom - (VH - safe.bottom))}px taller than the canvas — fewer lines per card, layout.perRow, or a taller canvas`);

  /* ------------------------------------------------------------- route */
  const RT = [], LOG = [], CHP = [];
  let T = tm.intro, prev = null, prevOut = null;
  const K = tm.speed;
  const loopByKey = {}; loops.forEach(o => loopByKey[o.key] = o);
  (spec.route || []).forEach((v, vi) => {
    const s = byId[v.at]; if (!s) { warnings.push(`route step ${vi}: unknown station ${v.at}`); return; }
    if (prev) {
      let key, dur, col;
      if (s.idx === prev.idx + 1) { key = edgeKey(prev, s); dur = P[key].wrap ? tm.wrapEdge : tm.edge; col = colorKey(s.role || 'human'); }
      else if (s.idx < prev.idx) {
        key = `L:${prev.id}>${s.id}`;
        if (!P[key]) { warnings.push(`route goes back ${prev.id}→${s.id} but spec.loops has no such loop`); key = null; }
        dur = tm.loopEdge; col = key ? colorKey(loopByKey[key].kind) : TH.dim;
      } else { warnings.push(`route jumps forward ${prev.id}→${s.id}; visit every station in order`); key = null; }
      if (key) { const d = (v.edgeDur || dur) * Math.max(K, 0.8); RT.push({ k: 'ed', key, t0: T, t1: T + d, lab: v.carry || prevOut || '', col }); T += d; }
    }
    if (v.chapter) CHP.push({ t: T, txt: v.chapter, col: v.chapterColor ? colorKey(v.chapterColor) : colorKey(s.role || 'human') });
    const d = (v.dur || 1.5) * K, res = v.result || 'pass';
    const visitNo = RT.filter(g => g.k === 'dw' && g.s === s.idx).length + 1;
    RT.push({ k: 'dw', s: s.idx, t0: T, t1: T + d, res, out: v.out || '', failCheck: v.failCheck, visitNo });
    (v.logs || []).forEach(x => LOG.push({ t: T + d * (x.at != null ? x.at : 0.5), who: x.who || s.logName || s.name, col: s.role || 'human', msg: x.msg, st: x.status || '▸ 進行中', tone: x.tone || 'run' }));
    T += d;
    if (v.log) LOG.push({ t: T, who: s.logName || s.name, col: s.role || 'human', msg: v.log, st: v.status || (res === 'fail' ? '✗ 退回' : '✓ 完成'), tone: res === 'fail' ? 'bad' : 'ok' });
    prev = s; prevOut = v.out || prevOut;
  });
  const TEND = T;
  if (spec.finale) {
    if (spec.finale.log) LOG.push({ t: T + 0.4, who: spec.finale.who || 'workflow', col: 'ai', msg: spec.finale.log, st: spec.finale.status || '✓ done', tone: 'ok' });
    if (spec.finale.chapter) CHP.push({ t: T, txt: spec.finale.chapter, col: TH.ok });
  }
  if (!CHP.length) CHP.push({ t: 0, txt: '', col: TH.dim });
  CHP[0].t = 0;
  LOG.sort((a, b) => a.t - b.t);
  const DUR = Math.round((TEND + tm.hold) * 10) / 10;

  /* tokens + log rows */
  const tokEls = [0, 1, 2].map(() => el('div', 'fm-tok', null, body));
  const toneCol = { ok: TH.ok, bad: TH.bad, run: TH.run };
  const logEls = logEl ? LOG.map(l => el('div', 'fm-lg', `<span class="tt">T+${l.t.toFixed(1).padStart(4, '0')}</span><span class="who" style="color:${colorKey(l.col)}">${esc(l.who)}</span><span class="msg">${markup(l.msg)}</span><span class="st" style="color:${toneCol[l.tone] || TH.ok}">[${esc(l.st)}]</span>`, logEl.querySelector('.box'))) : [];

  function fillChip(c, p, col) {
    const f = c.querySelector('.f'), t = c.querySelector('.t');
    f.style.width = (p * 100) + '%'; f.style.background = rgba(col, themeName === 'dark' ? .30 : .18);
    c.style.borderColor = p > 0 ? col : TH.line2; t.style.color = p > 0 ? (themeName === 'dark' || palette ? TH.ink : col) : TH.dim; t.style.fontWeight = p > 0 ? 700 : 400;
  }

  /* ------------------------------------------------------------ render */
  function render(t) {
    t = ((t % DUR) + DUR) % DUR;
    content.style.opacity = t < tm.fade * .8 ? t / (tm.fade * .8) : t > DUR - tm.fade ? 1 - (t - (DUR - tm.fade)) / tm.fade : 1;
    if (chromeText) chromeText.textContent = `${spec.chrome.title || '~/workflow — zsh'} — T+${t.toFixed(1)}s`;
    const S = stations.map(() => ({ st: 'idle', p: 0, seg: null }));
    let active = null, edgeNow = null; const doneEdges = {};
    for (const g of RT) {
      if (t < g.t0) break; const p = clamp((t - g.t0) / (g.t1 - g.t0));
      if (g.k === 'dw') { S[g.s] = { st: t < g.t1 ? 'run' : g.res, p, seg: g }; if (t < g.t1) active = g.s; }
      else { if (t < g.t1) edgeNow = { g, p }; doneEdges[g.key] = 1; }
    }
    const done = stations.map((_, i) => RT.some(g => g.k === 'dw' && g.s === i && t >= g.t1 && g.res === 'pass'));
    const ended = t >= TEND;
    stations.forEach((s, i) => {
      const z = S[i], r = roleOf(s.role || 'human'), oc = r.color, isAct = active === i, e = s.el;
      let bc = TH.line2, dash = 'dashed', op = 1, sh = TH.shadow === 'none' ? 'none' : TH.shadow;
      if (isAct) { bc = oc; dash = 'solid'; sh = `0 0 0 3px ${rgba(oc, .18)}, 0 10px 30px ${rgba(oc, .25)}`; }
      else if (z.st === 'fail') { bc = TH.bad; dash = 'solid'; }
      else if (done[i]) { bc = rgba(oc, .6); dash = 'solid'; }
      if (!isAct && z.st === 'idle' && !ended) op = TH.idleOpacity;
      if (ended) { const k = clamp((t - TEND - 0.12 * i) / 0.4); bc = oc; dash = 'solid'; sh = `0 0 0 ${3 * k}px ${rgba(oc, .14 * k)}${TH.shadow === 'none' ? '' : ', ' + TH.shadow}`; }
      if (palette) {
        const stroke = roleStroke(s.role || 'human');
        e.style.borderWidth = (stroke.width + (isAct ? 1 : 0)) + 'px';
        if (z.st !== 'fail') dash = stroke.style;
      }
      e.style.borderColor = bc; e.style.borderStyle = dash; e.style.opacity = op; e.style.boxShadow = sh;
      if (themeName === 'dark' && !palette) e.style.background = isAct ? rgba(oc, .08) : TH.card;
      s.pb.style.width = (z.st === 'idle' ? 0 : z.st === 'run' ? z.p * 100 : 100) + '%';
      s.pb.style.background = z.st === 'fail' ? TH.bad : r.fill; s.pb.style.opacity = z.st === 'run' ? 1 : .5;
      const pad = compact ? '' : ' ';
      if (z.st === 'run') { s.st.textContent = `[${pad}▸ ${compact ? '' : 'running '}${Math.round(z.p * 100)}%${pad}]`; s.st.style.color = TH.run; }
      else if (z.st === 'pass') { s.st.textContent = tiny ? '[✓]' : `[${pad}✓ pass${pad}]`; s.st.style.color = TH.ok; }
      else if (z.st === 'fail') { s.st.textContent = tiny ? '[✗]' : `[${pad}✗ ${s.failText || '退回'}${pad}]`; s.st.style.color = TH.bad; }
      else { s.st.textContent = tiny ? '[·]' : `[${pad}idle${pad}]`; s.st.style.color = TH.faint; }
      s.out.textContent = (z.st === 'pass' || z.st === 'fail') && z.seg.out ? '→ ' + z.seg.out : ''; s.out.style.color = z.st === 'fail' ? TH.bad : TH.dim;
      const sc = stripCells[i]; sc.style.background = done[i] ? r.fill : (isAct ? rgba(oc, .3) : TH.stripIdle); sc.style.borderColor = done[i] || isAct ? oc : TH.line2;
      /* chips fill during a visit; a later visit (rework) refills fast */
      const p = z.st === 'idle' ? 0 : z.st === 'run' ? z.p : 1;
      s.chips.forEach((c, ci) => { const later = z.seg && z.seg.visitNo > 1; const v = z.st === 'idle' ? 0 : later ? (z.st === 'run' ? eo(clamp(z.p * 1.6)) : 1) : eo(clamp(p * 1.3 - ci * 0.25)); fillChip(c, v, oc); });
      /* checks tick in order; on a failed visit the failCheck (default: last) gets ✗ */
      const nc = s.checks.length, fc = z.seg && z.seg.res === 'fail' ? (z.seg.failCheck != null ? z.seg.failCheck : nc - 1) : -1;
      s.checks.forEach((c, ci) => {
        const thr = (ci + 1) / (nc + 1) * 0.9 + 0.05; let mark = '▸', col = TH.ink;
        if (z.st !== 'idle' && p >= thr) { if (ci === fc) { mark = '✗'; col = TH.bad; } else if (fc === -1 || ci < fc) { mark = '✓'; col = TH.ok; } }
        if (z.st === 'run' && p < thr && ci === Math.floor(p * (nc + 1) / 0.9)) col = oc;
        c.textContent = mark + ' ' + c.dataset.label; c.style.color = col;
      });
    });
    gateRows.forEach(g => { if (!g.s) return; const z = S[g.s.idx], isA = active === g.s.idx, hc = roleOf(g.s.role || 'human').color;
      g.e.style.background = isA ? rgba(hc, .12) : 'transparent'; g.e.style.outline = isA ? `2px solid ${hc}` : 'none';
      if (isA) { g.m.textContent = '◆'; g.m.style.color = hc; } else if (z.st === 'fail') { g.m.textContent = '✗'; g.m.style.color = TH.bad; } else if (z.st === 'pass') { g.m.textContent = '✓'; g.m.style.color = TH.ok; } else { g.m.textContent = '◇'; g.m.style.color = TH.faint; }
      g.e.style.opacity = (z.st === 'idle' && !isA) ? .5 : 1; });
    counterEls.forEach(({ c, b }) => {
      let v = 0; const fin = RT.filter(g => g.k === 'dw' && t >= g.t1);
      if (c.type === 'stationsDone') v = done.filter(Boolean).length + ' / ' + n;
      else if (c.type === 'visits') v = fin.filter(g => !c.roles || c.roles.includes(stations[g.s].role || 'human')).filter(g => !c.stations || c.stations.includes(stations[g.s].id)).length;
      else if (c.type === 'fails') v = fin.filter(g => g.res === 'fail').length;
      else if (c.type === 'static') v = c.value;
      b.textContent = v;
    });
    let c = CHP[0]; for (const x of CHP) if (t >= x.t) c = x;
    now.querySelector('.t').innerHTML = `<span style="color:${TH.faint}">${esc(spec.nowLabel || 'NOW')}</span> ${markup(c.txt)}`;
    now.style.borderColor = c.col; const dot = now.querySelector('.dot'); dot.style.background = c.col; dot.style.boxShadow = `0 0 ${6 + 5 * Math.sin(t * 4)}px ${c.col}`;
    Object.entries(PL).forEach(([k, pl]) => {
      pl.w.style.strokeDashoffset = (-t * 18).toFixed(1);
      if (edgeNow && edgeNow.g.key === k) return;
      pl.h.style.strokeDasharray = 'none'; pl.h.style.strokeDashoffset = 0; pl.h.setAttribute('opacity', doneEdges[k] ? (k[0] === 'L' ? .85 : .75) : 0);
    });
    tokEls.forEach(e => e.style.opacity = 0);
    if (edgeNow) {
      const { g, p } = edgeNow, pl = PL[g.key], u = eio(p), Ln = pl.L;
      pl.h.setAttribute('opacity', 1); pl.h.style.strokeDasharray = `${Ln} ${Ln}`; pl.h.style.strokeDashoffset = (Ln * (1 - u)).toFixed(1);
      [0.10, 0.05, 0].forEach((lag, j) => {
        const e = tokEls[j], q = at(pl, eio(clamp(p - lag * 0.25 / (g.t1 - g.t0))));
        if (j < 2 || !g.lab) { e.textContent = ''; e.style.width = e.style.height = (10 - 3 * Math.min(j, 1)) + 'px'; e.style.padding = '0'; e.style.borderRadius = '50%'; e.style.background = g.col; e.style.opacity = j < 2 ? .35 - .12 * j : 1; e.style.boxShadow = 'none'; }
        else { e.textContent = g.lab; e.style.width = e.style.height = ''; e.style.padding = '2px 10px'; e.style.borderRadius = '14px'; e.style.background = g.col; e.style.opacity = 1; e.style.boxShadow = `0 4px 14px ${rgba(g.col, .45)}`; }
        e.style.left = q[0] + 'px'; e.style.top = q[1] + 'px';
      });
    }
    labels.forEach(({ o, d }) => { const on = edgeNow && edgeNow.g.key === o.key; d.style.fontWeight = on ? 800 : 400; d.style.opacity = on || doneEdges[o.key] ? 1 : .75; });
    if (logEls.length && logRows) {
      const nShown = LOG.filter(l => t >= l.t).length;
      logEls.forEach((e, i) => {
        if (t < LOG[i].t) { e.style.opacity = 0; return; }
        const k = eo(clamp((t - LOG[i].t) / 0.3)), pos = i - (nShown - logRows), lastIn = eo(clamp((t - LOG[nShown - 1].t) / 0.3));
        e.style.top = ((pos + (nShown > logRows ? (1 - lastIn) : 0)) * 28) + 'px';
        e.style.opacity = (pos < 0 && lastIn >= 1) ? 0 : k * (pos < 0 ? (1 - lastIn) : 1); e.style.transform = `translateX(${(1 - k) * -14}px)`;
      });
    }
    const ek = eo(clamp((t - TEND - 0.6) / 0.6));
    title.style.transform = `scale(${1 + 0.03 * ek})`; title.style.background = TH.titleGlow.replace(/[\d.]+\)$/, m => (parseFloat(m) * ek) + ')');
  }

  /* --------------------------------------------------------------- QA */
  function qa() {
    const issues = warnings.filter(w => !w.startsWith('note:')).map(w => ({ kind: 'layout', msg: w }));
    const notes = warnings.filter(w => w.startsWith('note:')).map(w => w.slice(6));
    const times = [0.1, ...RT.filter(g => g.k === 'dw').map(g => g.t1 - 0.05), TEND + 1.5];
    const seen = new Set();
    times.forEach(tt => {
      render(tt);
      stage.querySelectorAll('.fit').forEach(e => {
        if (e.offsetParent === null || getComputedStyle(e).opacity === '0') return;
        if (e.scrollWidth > e.clientWidth + 1) { const key = e.textContent.trim().slice(0, 40); if (!seen.has(key)) { seen.add(key); issues.push({ kind: 'overflow', t: +tt.toFixed(1), msg: `text cut off: "${key}" (${e.scrollWidth}>${e.clientWidth}px)` }); } }
      });
    });
    render(TEND + 1.5);
    const sr = stage.getBoundingClientRect(), sx = sr.width / VW;
    const box = (e, name) => { const r = e.getBoundingClientRect(); return { name, l: (r.left - sr.left) / sx, t: (r.top - sr.top) / sx, r: (r.right - sr.left) / sx, b: (r.bottom - sr.top) / sx }; };
    const boxes = [box(title, 'title'), box(meta, 'meta row'), box(legend, 'legend')]
      .concat(stations.map(s => box(s.el, 'card ' + s.id)), panels.map((p, i) => box(p, 'panel ' + i)), labels.map(l => box(l.d, 'label ' + l.o.label)));
    if (logEl && logEl.style.display !== 'none') boxes.push(box(logEl, 'log'));
    for (let i = 0; i < boxes.length; i++) {
      const a = boxes[i];
      if (a.l < -1 || a.t < -1 || a.r > VW + 1 || a.b > VH + 1) issues.push({ kind: 'bounds', msg: `${a.name} is outside the canvas` });
      if (a.b > VH - safe.bottom + 1 || a.t < safe.top - 1 || a.l < safe.left - 1 || a.r > VW - safe.right + 1) issues.push({ kind: 'safe-area', msg: `${a.name} enters the safe area` });
      for (let j = i + 1; j < boxes.length; j++) {
        const b = boxes[j];
        if (a.l < b.r - 2 && b.l < a.r - 2 && a.t < b.b - 2 && b.t < a.b - 2) issues.push({ kind: 'overlap', msg: `${a.name} overlaps ${b.name}` });
      }
    }
    return { notes, canvas: { width: cw, height: ch, virtual: [VW, VH], scale }, duration: DUR, stations: n, perRow, cardWidth: Math.round(CW), logRows, issues };
  }

  render(0);
  return { render, growBy, duration: DUR, size: { width: cw, height: ch, vw: VW, vh: VH, scale }, qa, stage, warnings, overflow, fitScale, layout: L };
}

/* Try the spec's layout first; if it does not fit, progressively drop the log, the panels, narrow the cards, then scale. */
function create(spec, host) {
  const user = spec.layout || {};
  const show = user.show || {};
  const legacy = !Object.keys(show).length;
  const requested = {
    panel: show.panel ?? ('panels' in user ? user.panels !== false : undefined),
    counters: show.counters ?? ('panels' in user ? user.panels !== false : undefined),
    log: show.log ?? (user.log === undefined ? undefined : Boolean(user.log))
  };
  const defaults = Object.fromEntries(Object.entries(requested).map(([key, value]) => [key, value ?? true]));
  const tries = [{}];
  if (user.autoFit !== false) {
    const hidden = legacy
      ? Object.fromEntries(['log', 'panels'].filter(key => !(key in user)).map(key => [key, false]))
      : Object.fromEntries(Object.keys(requested).filter(key => requested[key] == null).map(key => [key, false]));
    const withoutLog = 'log' in hidden ? { log: false } : {};
    const narrower = 'minCardWidth' in user ? {} : { minCardWidth: 220 };
    const scale = 'fitScale' in user ? {} : { fitScale: true };
    tries.push(withoutLog, hidden, { ...hidden, ...narrower }, { ...hidden, ...narrower, ...scale });
  }
  const expand = show.log === false;
  const reclaim = !defaults.panel && !defaults.counters && (show.panel === false || show.counters === false);
  let res = null;
  for (const attempt of tries) {
    const visibility = {
      panel: attempt.panels ?? attempt.panel ?? defaults.panel,
      counters: attempt.panels ?? attempt.counters ?? defaults.counters,
      log: attempt.log ?? defaults.log,
      reclaim
    };
    if (res) res.stage.remove();
    const layout = legacy ? { ...user, ...attempt } : { ...user };
    if ('minCardWidth' in attempt) layout.minCardWidth = attempt.minCardWidth;
    if ('fitScale' in attempt) layout.fitScale = attempt.fitScale;
    const fitted = { ...spec, layout };
    res = build(fitted, host, visibility, expand);
    if (!res.overflow) {
      if (res.growBy > 0) {
        const grown = build(fitted, host, visibility, expand, res.growBy);
        if (grown.overflow) grown.stage.remove();
        else {
          res.stage.remove();
          res = grown;
        }
      }
      res.autoFit = Object.keys(attempt).length ? attempt : null;
      break;
    }
    res.autoFit = Object.keys(attempt).length ? attempt : null;
  }
  if (res.autoFit) res.warnings.unshift('note: auto-fit applied ' + JSON.stringify(res.autoFit));
  return res;
}

global.FlowMotion = { create, THEMES, ROLES, version: '1.1.0' };
})(typeof window !== 'undefined' ? window : this);
