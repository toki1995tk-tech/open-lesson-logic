/* =====================================================================
 * Конструктор логических схем (обозначения по ГОСТ: &, 1, 1 с кружком).
 * Перетаскивание элементов, провода от выхода к входу, живая симуляция
 * сигналов и проверка по таблице истинности.
 * ===================================================================== */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const W = 960, H = 480;
  const GATE_W = 78, GATE_H = 78;
  const GATE_DEF = {
    AND: { label: '&', inputs: 2, name: 'И', color: '#00f0ff' },
    OR: { label: '1', inputs: 2, name: 'ИЛИ', color: '#b537f2' },
    NOT: { label: '1', inputs: 1, name: 'НЕ', color: '#f472b6', invert: true }
  };

  function el(tag, attrs = {}, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  class CircuitEditor {
    constructor(container, opts = {}) {
      this.container = container;
      this.inputs = opts.inputs || ['A', 'B'];
      this.readOnly = !!opts.readOnly;
      this.onChange = opts.onChange || (() => {});
      this.gates = [];
      this.wires = []; // { from: 'in:A' | 'g:ID', to: { gate: ID | 'OUT', port: n } }
      this.values = {};
      this.inputs.forEach(n => this.values[n] = 0);
      this.nextId = 1;
      this.pending = null; // выбранный выход для соединения кликом
      this.drag = null;
      this.build();
      if (opts.circuit) this.load(opts.circuit);
      this.render();
    }

    /* ---------- геометрия ---------- */
    inputPos(name) {
      const n = this.inputs.length;
      const gap = H / (n + 1);
      const i = this.inputs.indexOf(name);
      return { x: 70, y: gap * (i + 1) };
    }
    outPos() { return { x: W - 70, y: H / 2 }; }
    gateById(id) { return this.gates.find(g => g.id === id); }
    sourcePos(src) {
      if (src.startsWith('in:')) { const p = this.inputPos(src.slice(3)); return { x: p.x + 26, y: p.y }; }
      const g = this.gateById(+src.slice(2));
      if (!g) return null;
      const inv = GATE_DEF[g.type].invert ? 12 : 0;
      return { x: g.x + GATE_W + inv, y: g.y + GATE_H / 2 };
    }
    targetPos(to) {
      if (to.gate === 'OUT') { const p = this.outPos(); return { x: p.x - 26, y: p.y }; }
      const g = this.gateById(to.gate);
      if (!g) return null;
      const n = GATE_DEF[g.type].inputs;
      const y = n === 1 ? g.y + GATE_H / 2 : g.y + GATE_H * (to.port === 0 ? 0.3 : 0.7);
      return { x: g.x, y };
    }

    /* ---------- построение DOM ---------- */
    build() {
      this.container.innerHTML = '';
      this.container.classList.add('circuit-editor');
      const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'w-full h-full block select-none', style: 'touch-action:none' });
      this.svg = svg;
      const defs = el('defs', {}, svg);
      defs.innerHTML = `
        <pattern id="ceGrid" width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1.1" fill="rgba(148,163,184,0.18)"/>
        </pattern>
        <filter id="ceGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>`;
      el('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#ceGrid)' }, svg);
      this.gWires = el('g', {}, svg);
      this.gTemp = el('g', {}, svg);
      this.gNodes = el('g', {}, svg);
      this.container.appendChild(svg);

      svg.addEventListener('pointermove', e => this.onMove(e));
      svg.addEventListener('pointerup', e => this.onUp(e));
      svg.addEventListener('pointerleave', e => this.onUp(e, true));
      svg.addEventListener('pointerdown', e => {
        if (e.target === svg || e.target.tagName === 'rect' && e.target.getAttribute('fill') === 'url(#ceGrid)') {
          this.pending = null; this.render();
        }
      });
    }

    svgPoint(e) {
      const pt = this.svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      const m = this.svg.getScreenCTM();
      return m ? pt.matrixTransform(m.inverse()) : { x: 0, y: 0 };
    }

    /* ---------- действия ---------- */
    addGate(type) {
      if (this.readOnly) return;
      const n = this.gates.length;
      const col = n % 4, row = Math.floor(n / 4) % 3;
      const g = { id: this.nextId++, type, x: 230 + col * 130, y: 70 + row * 120 + (col % 2) * 30 };
      this.gates.push(g);
      this.changed();
    }
    removeGate(id) {
      this.gates = this.gates.filter(g => g.id !== id);
      this.wires = this.wires.filter(w => w.from !== 'g:' + id && w.to.gate !== id);
      if (this.pending === 'g:' + id) this.pending = null;
      this.changed();
    }
    connect(from, to) {
      if (from === 'g:' + to.gate) return; // сам в себя
      this.wires = this.wires.filter(w => !(w.to.gate === to.gate && w.to.port === to.port));
      this.wires.push({ from, to });
      this.pending = null;
      this.changed();
    }
    removeWire(idx) { this.wires.splice(idx, 1); this.changed(); }
    clear() { this.gates = []; this.wires = []; this.pending = null; this.changed(); }
    toggleInput(name) { this.values[name] = this.values[name] ? 0 : 1; this.render(); }
    changed() { this.render(); this.onChange(this.serialize()); }

    serialize() {
      return { gates: this.gates.map(g => ({ ...g })), wires: this.wires.map(w => ({ from: w.from, to: { ...w.to } })) };
    }
    load(c) {
      this.gates = (c.gates || []).map(g => ({ ...g }));
      this.wires = (c.wires || []).map(w => ({ from: w.from, to: { ...w.to } }));
      this.nextId = this.gates.reduce((m, g) => Math.max(m, g.id), 0) + 1;
      this.render();
    }

    /* ---------- вычисление ---------- */
    evalWith(values) {
      const memo = {}, visiting = {};
      const wireTo = (gate, port) => this.wires.find(w => w.to.gate === gate && w.to.port === port);
      const evalSrc = (src) => {
        if (src.startsWith('in:')) return values[src.slice(3)] ? 1 : 0;
        const id = +src.slice(2);
        if (id in memo) return memo[id];
        if (visiting[id]) throw new Error('cycle');
        visiting[id] = true;
        const g = this.gateById(id);
        if (!g) return null;
        const def = GATE_DEF[g.type];
        const ins = [];
        for (let p = 0; p < def.inputs; p++) {
          const w = wireTo(id, p);
          ins.push(w ? evalSrc(w.from) : null);
        }
        let v = null;
        if (ins.every(x => x !== null)) {
          if (g.type === 'AND') v = ins[0] & ins[1];
          else if (g.type === 'OR') v = ins[0] | ins[1];
          else v = ins[0] ? 0 : 1;
        }
        visiting[id] = false;
        memo[id] = v;
        return v;
      };
      const out = wireTo('OUT', 0);
      const res = { out: null, gates: {}, error: null };
      try {
        res.out = out ? evalSrc(out.from) : null;
        this.gates.forEach(g => { res.gates[g.id] = evalSrc('g:' + g.id); });
      } catch (e) { res.error = 'cycle'; }
      return res;
    }

    // Проверка по эталонной функции: возвращает { ok, problem, rows }
    check(fn) {
      if (!this.wires.some(w => w.to.gate === 'OUT')) return { ok: false, problem: 'Выход F ещё не подключён.' };
      const used = this.usedGates();
      for (const g of this.gates) {
        if (!used.has(g.id)) continue;
        const def = GATE_DEF[g.type];
        for (let p = 0; p < def.inputs; p++) {
          if (!this.wires.some(w => w.to.gate === g.id && w.to.port === p)) {
            return { ok: false, problem: `У элемента «${def.name}» не подключён вход.` };
          }
        }
      }
      const rows = [];
      const n = this.inputs.length;
      for (let mask = 0; mask < (1 << n); mask++) {
        const vals = {};
        this.inputs.forEach((name, i) => vals[name] = (mask >> (n - 1 - i)) & 1);
        const r = this.evalWith(vals);
        if (r.error) return { ok: false, problem: 'В схеме есть замкнутый круг (цикл).' };
        const expected = fn(...this.inputs.map(k => !!vals[k])) ? 1 : 0;
        rows.push({ vals, expected, got: r.out });
      }
      const wrong = rows.filter(r => r.got !== r.expected);
      return { ok: wrong.length === 0, rows, wrong };
    }
    usedGates() {
      // элементы, от которых зависит выход F
      const used = new Set();
      const walk = (src) => {
        if (!src.startsWith('g:')) return;
        const id = +src.slice(2);
        if (used.has(id)) return;
        used.add(id);
        this.wires.filter(w => w.to.gate === id).forEach(w => walk(w.from));
      };
      this.wires.filter(w => w.to.gate === 'OUT').forEach(w => walk(w.from));
      return used;
    }

    /* ---------- указатель ---------- */
    startGateDrag(e, g) {
      if (this.readOnly) return;
      e.stopPropagation();
      const p = this.svgPoint(e);
      this.drag = { kind: 'gate', id: g.id, dx: p.x - g.x, dy: p.y - g.y, moved: false };
      this.svg.setPointerCapture && this.svg.setPointerCapture(e.pointerId);
    }
    startWireDrag(e, src) {
      if (this.readOnly) return;
      e.stopPropagation();
      const p = this.svgPoint(e);
      this.drag = { kind: 'wire', from: src, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false };
    }
    onMove(e) {
      if (!this.drag) return;
      const p = this.svgPoint(e);
      if (this.drag.kind === 'gate') {
        const g = this.gateById(this.drag.id);
        if (!g) return;
        g.x = Math.max(110, Math.min(W - 110 - GATE_W, p.x - this.drag.dx));
        g.y = Math.max(8, Math.min(H - GATE_H - 8, p.y - this.drag.dy));
        this.drag.moved = true;
        this.render();
      } else {
        this.drag.x = p.x; this.drag.y = p.y;
        if (Math.hypot(p.x - this.drag.sx, p.y - this.drag.sy) > 6) this.drag.moved = true;
        this.renderTemp();
      }
    }
    onUp(e, leave) {
      if (!this.drag) return;
      const d = this.drag;
      this.drag = null;
      if (d.kind === 'gate') { if (d.moved) this.onChange(this.serialize()); return; }
      this.gTemp.innerHTML = '';
      if (leave) { this.render(); return; }
      const p = this.svgPoint(e);
      const target = this.findInputPortAt(p);
      if (target && d.moved) { this.connect(d.from, target); return; }
      if (!d.moved) { this.pending = this.pending === d.from ? null : d.from; }
      this.render();
    }
    findInputPortAt(p) {
      let best = null, bestD = 30;
      const cands = [{ gate: 'OUT', port: 0 }];
      this.gates.forEach(g => { for (let i = 0; i < GATE_DEF[g.type].inputs; i++) cands.push({ gate: g.id, port: i }); });
      cands.forEach(c => {
        const t = this.targetPos(c);
        const dd = Math.hypot(t.x - p.x, t.y - p.y);
        if (dd < bestD) { bestD = dd; best = c; }
      });
      return best;
    }
    clickInputPort(e, to) {
      if (this.readOnly) return;
      e.stopPropagation();
      if (this.pending) { this.connect(this.pending, to); return; }
      // клик по занятому входу без выбранного выхода — отсоединить провод
      const idx = this.wires.findIndex(w => w.to.gate === to.gate && w.to.port === to.port);
      if (idx >= 0) this.removeWire(idx);
    }

    /* ---------- отрисовка ---------- */
    wirePath(a, b) {
      const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
      return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
    }
    sigColor(v) { return v === 1 ? '#4ade80' : v === 0 ? '#64748b' : '#475569'; }

    renderTemp() {
      this.gTemp.innerHTML = '';
      const d = this.drag;
      if (!d || d.kind !== 'wire') return;
      const a = this.sourcePos(d.from);
      el('path', { d: this.wirePath(a, { x: d.x, y: d.y }), fill: 'none', stroke: '#facc15', 'stroke-width': 4, 'stroke-dasharray': '8 6', 'stroke-linecap': 'round' }, this.gTemp);
    }

    render() {
      const sim = this.evalWith(this.values);
      const srcVal = (src) => src.startsWith('in:') ? this.values[src.slice(3)] : (sim.gates[+src.slice(2)] ?? null);
      this.gWires.innerHTML = '';
      this.gNodes.innerHTML = '';

      // провода
      this.wires.forEach((w, idx) => {
        const a = this.sourcePos(w.from), b = this.targetPos(w.to);
        if (!a || !b) return;
        const v = sim.error ? null : srcVal(w.from);
        const d = this.wirePath(a, b);
        const hit = el('path', { d, fill: 'none', stroke: 'transparent', 'stroke-width': 18, style: this.readOnly ? '' : 'cursor:pointer' }, this.gWires);
        el('path', { d, fill: 'none', stroke: this.sigColor(v), 'stroke-width': v === 1 ? 4.5 : 3.5, 'stroke-linecap': 'round', filter: v === 1 ? 'url(#ceGlow)' : '', 'pointer-events': 'none' }, this.gWires);
        if (!this.readOnly) {
          hit.addEventListener('click', e => { e.stopPropagation(); this.removeWire(idx); });
          const t = el('title', {}, hit); t.textContent = 'Нажмите, чтобы удалить провод';
        }
      });

      // входы A, B, C
      this.inputs.forEach(name => {
        const p = this.inputPos(name);
        const v = this.values[name];
        const g = el('g', { style: 'cursor:pointer' }, this.gNodes);
        el('circle', { cx: p.x - 12, cy: p.y, r: 24, fill: v ? 'rgba(74,222,128,0.2)' : '#0f172a', stroke: v ? '#4ade80' : '#00f0ff', 'stroke-width': 3, filter: v ? 'url(#ceGlow)' : '' }, g);
        const t = el('text', { x: p.x - 12, y: p.y + 8, 'text-anchor': 'middle', fill: '#fff', 'font-size': 22, 'font-weight': 800, 'font-family': 'Montserrat, sans-serif' }, g);
        t.textContent = name;
        const vt = el('text', { x: p.x - 12, y: p.y - 32, 'text-anchor': 'middle', fill: v ? '#4ade80' : '#94a3b8', 'font-size': 16, 'font-weight': 800, 'font-family': 'Inter, sans-serif' }, g);
        vt.textContent = v;
        g.addEventListener('click', e => { e.stopPropagation(); this.toggleInput(name); });
        const tt = el('title', {}, g); tt.textContent = 'Нажмите, чтобы переключить 0/1';
        this.drawOutPort({ x: p.x + 26, y: p.y }, 'in:' + name, v);
      });

      // выход F
      {
        const p = this.outPos();
        const v = sim.error ? null : sim.out;
        el('rect', { x: p.x - 26, y: p.y - 30, width: 62, height: 60, rx: 14, fill: v === 1 ? 'rgba(74,222,128,0.25)' : '#0f172a', stroke: v === 1 ? '#4ade80' : '#e879f9', 'stroke-width': 3, filter: v === 1 ? 'url(#ceGlow)' : '' }, this.gNodes);
        const t = el('text', { x: p.x + 5, y: p.y + 8, 'text-anchor': 'middle', fill: '#fff', 'font-size': 22, 'font-weight': 800, 'font-family': 'Montserrat, sans-serif' }, this.gNodes);
        t.textContent = 'F';
        const vt = el('text', { x: p.x + 5, y: p.y - 40, 'text-anchor': 'middle', fill: v === 1 ? '#4ade80' : '#94a3b8', 'font-size': 16, 'font-weight': 800, 'font-family': 'Inter, sans-serif' }, this.gNodes);
        vt.textContent = v === null ? '?' : v;
        this.drawInPort({ gate: 'OUT', port: 0 });
      }

      // элементы
      this.gates.forEach(g => {
        const def = GATE_DEF[g.type];
        const v = sim.error ? null : sim.gates[g.id];
        const grp = el('g', {}, this.gNodes);
        const body = el('rect', { x: g.x, y: g.y, width: GATE_W, height: GATE_H, rx: 8, fill: '#0f172a', stroke: def.color, 'stroke-width': 3, style: this.readOnly ? '' : 'cursor:grab' }, grp);
        const t = el('text', { x: g.x + GATE_W / 2, y: g.y + GATE_H / 2 + 13, 'text-anchor': 'middle', fill: '#fff', 'font-size': 36, 'font-weight': 800, 'font-family': 'Montserrat, sans-serif', 'pointer-events': 'none' }, grp);
        t.textContent = def.label;
        const nm = el('text', { x: g.x + GATE_W / 2, y: g.y + GATE_H + 16, 'text-anchor': 'middle', fill: def.color, 'font-size': 12, 'font-weight': 700, 'font-family': 'Inter, sans-serif', 'pointer-events': 'none' }, grp);
        nm.textContent = def.name;
        if (def.invert) el('circle', { cx: g.x + GATE_W + 6, cy: g.y + GATE_H / 2, r: 6.5, fill: '#0f172a', stroke: def.color, 'stroke-width': 3 }, grp);
        body.addEventListener('pointerdown', e => this.startGateDrag(e, g));
        if (!this.readOnly) {
          const x = el('g', { style: 'cursor:pointer' }, grp);
          el('circle', { cx: g.x + GATE_W - 2, cy: g.y + 2, r: 10, fill: '#be123c', stroke: '#fff', 'stroke-width': 1.5 }, x);
          const xt = el('text', { x: g.x + GATE_W - 2, y: g.y + 7, 'text-anchor': 'middle', fill: '#fff', 'font-size': 14, 'font-weight': 800 }, x);
          xt.textContent = '×';
          x.addEventListener('pointerdown', e => e.stopPropagation());
          x.addEventListener('click', e => { e.stopPropagation(); this.removeGate(g.id); });
        }
        for (let i = 0; i < def.inputs; i++) this.drawInPort({ gate: g.id, port: i });
        this.drawOutPort(this.sourcePos('g:' + g.id), 'g:' + g.id, v);
      });
    }

    drawOutPort(p, src, v) {
      const sel = this.pending === src;
      const c = el('circle', { cx: p.x, cy: p.y, r: sel ? 11 : 8, fill: sel ? '#facc15' : (v === 1 ? '#4ade80' : '#1e293b'), stroke: sel ? '#fff' : '#facc15', 'stroke-width': 2.5, style: this.readOnly ? '' : 'cursor:crosshair' }, this.gNodes);
      if (sel) c.setAttribute('filter', 'url(#ceGlow)');
      if (!this.readOnly) {
        c.addEventListener('pointerdown', e => this.startWireDrag(e, src));
        const t = el('title', {}, c); t.textContent = 'Выход: потяните провод к входу элемента';
      }
    }
    drawInPort(to) {
      const p = this.targetPos(to);
      const busy = this.wires.some(w => w.to.gate === to.gate && w.to.port === to.port);
      const c = el('circle', { cx: p.x, cy: p.y, r: this.pending ? 10 : 7, fill: busy ? '#38bdf8' : '#0f172a', stroke: this.pending ? '#facc15' : '#38bdf8', 'stroke-width': 2.5, style: this.readOnly ? '' : 'cursor:pointer' }, this.gNodes);
      if (!this.readOnly) c.addEventListener('click', e => this.clickInputPort(e, to));
    }
  }

  window.CircuitEditor = CircuitEditor;
  window.CIRCUIT_GATES = GATE_DEF;
})();
