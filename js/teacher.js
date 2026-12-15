/* =====================================================================
 * Пульт учителя: логика этапов, синхронизация с учениками.
 * (Звуки, фон, конфетти и физминутка — в основном файле teacher.html.)
 * ===================================================================== */
const $ = id => document.getElementById(id);
const D = () => Store.data;
const S = () => Store.data.lesson || {};
const TN = t => teamName(S(), t);
const STAGES = [
  { n: 1, label: '1. Команды', dot: 'bg-cyan-400' },
  { n: 2, label: '2. Блиц', dot: 'bg-purple-400' },
  { n: 3, label: '3. Практика', dot: 'bg-emerald-400' },
  { n: 4, label: '4. Разминка', dot: 'bg-pink-400' },
  { n: 5, label: '5. Рефлексия', dot: 'bg-amber-400' },
  { n: 6, label: '6. Итоги', dot: 'bg-yellow-300' }
];
const SHAPES = ['▲', '◆', '●', '■'];
const OPT_COLORS = ['#e11d48', '#2563eb', '#d97706', '#059669'];

function showToast(msg) {
  const t = $('toastBox'); t.textContent = msg;
  t.classList.remove('translate-y-20', 'opacity-0');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => t.classList.add('translate-y-20', 'opacity-0'), 2600);
}
async function act(promise, okMsg) {
  try { const r = await promise; if (okMsg) showToast(okMsg); return r; }
  catch (e) {
    if (/bad_pin/.test(e.message)) { showPin(); showToast('Нужен PIN учителя'); }
    else showToast('Ошибка: ' + e.message);
    throw e;
  }
}
function confirmBox(text, yes = 'Да') {
  return new Promise(res => {
    $('confirmText').textContent = text; $('confirmYes').textContent = yes;
    openModal('confirmModal');
    $('confirmYes').onclick = () => { closeModal('confirmModal'); res(true); };
    $('confirmNo').onclick = () => { closeModal('confirmModal'); res(false); };
  });
}
function openModal(id) { $(id).classList.remove('hidden'); $(id).classList.add('flex'); }
function closeModal(id) { $(id).classList.add('hidden'); $(id).classList.remove('flex'); }
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(b.dataset.close)));

/* =========================== НАВИГАЦИЯ =========================== */
function renderNav() {
  $('stageNav').innerHTML = STAGES.map(s => {
    const on = s.n === currentStage;
    return `<button data-stage="${s.n}" class="px-3 py-1.5 rounded-lg text-xs lg:text-sm flex items-center gap-2 transition-all cursor-pointer ${on ? 'bg-gradient-to-r from-cyan-500/25 to-purple-500/25 border border-cyan-400/50 font-bold text-white' : 'border border-transparent font-semibold text-slate-400 hover:text-white hover:bg-white/5'}">
      <span class="w-2 h-2 rounded-full ${on ? s.dot + ' animate-pulse' : 'bg-slate-500'}"></span>${s.label}</button>`;
  }).join('');
}
$('stageNav').addEventListener('click', e => { const b = e.target.closest('[data-stage]'); if (b) switchStage(+b.dataset.stage); });

function switchStage(n, broadcast = true) {
  if (currentStage === 4 && n !== 4 && typeof stopWarmupPlayback === 'function') stopWarmupPlayback();
  if (n !== 2) hideLive();
  currentStage = n;
  ['stage1View', 'stage2View', 'stage3View', 'stage4View', 'stage5View', 'stage6View'].forEach((id, i) => {
    const v = $(id); const on = i + 1 === n;
    v.classList.toggle('hidden', !on);
    if (i > 0) v.classList.toggle('flex', on);
  });
  renderNav();
  if (n === 4) { resizeWarmupCanvas(); renderWarmupUI(); }
  if (broadcast && S().stage !== n) act(Store.patchLesson({ stage: n })).catch(() => {});
  renderCurrent();
}

/* =========================== ТАБЛО =========================== */
function renderScoreboard() {
  const sc = computeScores(D());
  $('scoreBoard').innerHTML = [1, 2].map(t => {
    const c = t === 1
      ? { box: 'bg-cyan-500/15 border border-cyan-400/35', name: 'text-cyan-300', btn: 'hover:bg-cyan-500/30 text-cyan-200' }
      : { box: 'bg-purple-500/15 border border-purple-400/35', name: 'text-purple-300', btn: 'hover:bg-purple-500/30 text-purple-200' };
    return `<div class="flex items-center gap-1.5 px-2 py-0.5 rounded-lg ${c.box}">
      <span class="text-[11px] font-display font-bold ${c.name} tracking-wide hidden sm:inline">${escapeHtml(TN(t))}:</span>
      <span class="text-base font-display font-black text-white min-w-[26px] text-center">${sc[t].total}</span>
      <div class="flex items-center gap-0.5 ml-0.5">
        <button onclick="adjustBonus(${t},-1)" class="w-5 h-5 rounded bg-white/5 ${c.btn} text-xs font-bold cursor-pointer" title="−1 балл">−</button>
        <button onclick="adjustBonus(${t},1)" class="w-5 h-5 rounded bg-white/5 ${c.btn} text-xs font-bold cursor-pointer" title="+1 балл">+</button>
      </div></div>`;
  }).join('');
  const cb = $('connBadge');
  if (Store.mode === 'demo') { cb.textContent = 'ДЕМО-режим'; cb.className = 'ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/40'; }
  else if (Store.connected) { cb.textContent = '● онлайн'; cb.className = 'ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'; }
  else { cb.textContent = 'переподключение…'; cb.className = 'ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/20 text-rose-200 border border-rose-400/40 animate-pulse'; }
}
function adjustBonus(t, d) {
  const bonus = Object.assign({ 1: 0, 2: 0 }, S().bonus || {});
  bonus[t] = (bonus[t] || 0) + d;
  act(Store.patchLesson({ bonus }), d > 0 ? `+1 балл команде «${TN(t)}»` : `−1 балл команде «${TN(t)}»`).catch(() => {});
}

/* =========================== ЭТАП 1: КОМАНДЫ =========================== */
let isAnimating = false, isAutoRunning = false;
const justAdded = new Set();
const assignOrder = [];
const activeStudents = () => D().students.filter(s => s.present);
function teamCaps() { const n = activeStudents().length; return { 1: Math.ceil(n / 2), 2: Math.floor(n / 2) }; }
function teamList(t) {
  const list = activeStudents().filter(s => s.team === t);
  return list.sort((a, b) => {
    const ia = assignOrder.indexOf(a.id), ib = assignOrder.indexOf(b.id);
    return (ia < 0 ? 999 + a.sort : ia) - (ib < 0 ? 999 + b.sort : ib);
  });
}

function setStatusBadge(text, type = 'neutral') {
  const b = $('aiStatusBadge');
  b.textContent = text;
  b.className = 'px-3 py-1 rounded-full text-xs font-semibold transition-all duration-300 border ';
  if (type === 'cyan') b.className += 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200 shadow-[0_0_12px_rgba(0,240,255,0.3)]';
  else if (type === 'purple') b.className += 'bg-purple-500/20 border-purple-400/60 text-purple-200 shadow-[0_0_12px_rgba(181,55,242,0.3)]';
  else if (type === 'scanning') b.className += 'bg-amber-500/20 border-amber-400/50 text-amber-200 animate-pulse';
  else b.className += 'bg-slate-800/80 border-slate-600/50 text-slate-300';
}

function renderStage1() {
  if (isAnimating) return; // не мешаем анимации сканера
  ['1', '2'].forEach(t => {
    $('team' + t + 'Title').textContent = TN(+t);
  });
  const act_ = activeStudents();
  const caps = teamCaps();
  const t1 = teamList(1), t2 = teamList(2);
  const remaining = act_.filter(s => !s.team);
  $('team1Count').textContent = t1.length; $('team2Count').textContent = t2.length;
  $('team1Max').textContent = caps[1]; $('team2Max').textContent = caps[2];
  $('remainingBadge').textContent = remaining.length;

  const joined = D().students.filter(s => s.joined_at).length;
  $('joinInfo').innerHTML = `<div class="flex items-center justify-between gap-2">
      <span class="text-slate-400">Сайт для учеников:</span>
      <span class="font-display font-bold text-cyan-300 truncate">${escapeHtml(studentUrl())}</span></div>
    <div class="flex items-center justify-between gap-2 mt-1"><span class="text-slate-400">Вошли на сайт:</span>
      <span class="font-display font-black text-white">${joined} / ${act_.length}</span></div>`;

  $('studentPoolGrid').innerHTML = act_.map((s, i) => `
    <div id="student-card-${s.id}" class="student-card px-3 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 flex items-center gap-2.5 ${s.team ? 'assigned' : ''}">
      <span class="w-7 h-7 rounded-lg bg-white/10 text-base flex items-center justify-center shrink-0">${s.joined_at ? (s.emoji || '🙂') : `<span class="text-xs font-bold text-slate-400">${i + 1}</span>`}</span>
      <span class="text-sm lg:text-[15px] font-semibold text-slate-100 truncate" title="${escapeHtml(s.name)}">${escapeHtml(s.name)}</span>
      <span class="ml-auto w-2 h-2 rounded-full shrink-0 ${s.joined_at ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-slate-600'}" title="${s.joined_at ? 'на сайте' : 'ещё не вошёл'}"></span>
    </div>`).join('');

  renderTeamSlots($('team1Slots'), t1, Math.max(caps[1], t1.length), 'cyan');
  renderTeamSlots($('team2Slots'), t2, Math.max(caps[2], t2.length), 'purple');

  const all = act_.length > 0 && remaining.length === 0;
  $('completionBanner').classList.toggle('hidden', !all);
  $('autoDistributeBtn').disabled = all || isAnimating || !act_.length;
  $('stepDistributeBtn').disabled = all || isAnimating || !act_.length;
  $('resetBtn').disabled = isAnimating || (!t1.length && !t2.length);
}

function renderTeamSlots(container, arr, cap, theme) {
  const cy = theme === 'cyan';
  let html = '';
  for (let i = 0; i < cap; i++) {
    const m = arr[i];
    if (m) {
      const anim = justAdded.has(m.id) ? 'slot-filled-anim' : '';
      html += `<div class="flex-1 min-h-[48px] px-4 py-2 rounded-xl flex items-center justify-between border ${anim} ${cy ? 'bg-cyan-500/15 border-cyan-400/50 shadow-[0_0_15px_rgba(0,240,255,0.12)]' : 'bg-purple-500/15 border-purple-400/50 shadow-[0_0_15px_rgba(181,55,242,0.12)]'}">
        <div class="flex items-center gap-3 min-w-0">
          <span class="w-8 h-8 rounded-lg flex items-center justify-center text-lg shrink-0 ${cy ? 'bg-cyan-400/25 border border-cyan-400/40' : 'bg-purple-400/25 border border-purple-400/40'}">${m.emoji || `<span class="text-xs font-bold ${cy ? 'text-cyan-200' : 'text-purple-200'}">${i + 1}</span>`}</span>
          <span class="text-base lg:text-lg font-bold text-white truncate">${escapeHtml(m.name)}</span>
        </div>
        <span class="w-2.5 h-2.5 rounded-full shrink-0 ${cy ? 'bg-cyan-400 shadow-[0_0_8px_#00f0ff]' : 'bg-purple-400 shadow-[0_0_8px_#b537f2]'}"></span></div>`;
    } else {
      html += `<div class="flex-1 min-h-[48px] px-4 py-2 rounded-xl flex items-center gap-3 border border-dashed ${cy ? 'border-cyan-400/20 bg-cyan-950/20' : 'border-purple-400/20 bg-purple-950/20'}">
        <span class="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 bg-white/5 text-slate-500">${i + 1}</span>
        <span class="text-sm font-medium text-slate-500/80 tracking-wide">Ожидание участника...</span></div>`;
    }
  }
  container.innerHTML = html;
  setTimeout(() => justAdded.clear(), 600);
}

function pickTargetTeam() {
  const caps = teamCaps();
  const n1 = teamList(1).length, n2 = teamList(2).length;
  const c1 = n1 < caps[1], c2 = n2 < caps[2];
  if (c1 && !c2) return 1;
  if (!c1 && c2) return 2;
  if (n1 < n2) return 1;
  if (n2 < n1) return 2;
  return Math.random() < 0.5 ? 1 : 2;
}

async function distributeOneStudent(fast = false) {
  const remaining = activeStudents().filter(s => !s.team);
  if (!remaining.length) return false;
  isAnimating = true;
  ['autoDistributeBtn', 'stepDistributeBtn', 'resetBtn'].forEach(id => $(id).disabled = true);
  setStatusBadge('ИИ-сканирование...', 'scanning');
  const chosen = remaining[Math.floor(Math.random() * remaining.length)];
  const target = pickTargetTeam();
  const steps = remaining.length === 1 ? 1 : (fast ? 7 : 11);
  let last = null;
  for (let i = 0; i < steps; i++) {
    if (last) last.classList.remove('scanning');
    const c = remaining[Math.floor(Math.random() * remaining.length)];
    const el = $('student-card-' + c.id);
    if (el) { el.classList.add('scanning'); last = el; }
    playScanTick(0.85 + (i / steps) * 0.45);
    await sleep(fast ? 55 : 75);
  }
  if (last) last.classList.remove('scanning');
  const ch = $('student-card-' + chosen.id);
  if (ch) ch.classList.add(target === 1 ? 'locked-cyan' : 'locked-purple');
  setStatusBadge(`Анализ → ${TN(target)}!`, target === 1 ? 'cyan' : 'purple');
  playAssignSound(target === 1);
  await sleep(fast ? 360 : 520);

  // локально и в базу
  chosen.team = target;
  assignOrder.push(chosen.id);
  justAdded.add(chosen.id);
  try { await act(Store.teacher('set_team', { id: chosen.id, team: target })); }
  catch (e) { chosen.team = 0; isAnimating = false; renderStage1(); return false; }
  isAnimating = false;
  renderStage1();
  if (!activeStudents().some(s => !s.team)) {
    setStatusBadge('Распределение завершено!', 'cyan');
    playVictoryChord(); launchConfetti();
    return false;
  }
  return true;
}
async function runAutoDistribution() {
  if (isAnimating || isAutoRunning) return;
  isAutoRunning = true;
  try {
    while (isAutoRunning) { const more = await distributeOneStudent(true); if (!more) break; await sleep(160); }
  } finally { isAutoRunning = false; renderStage1(); }
}
async function resetDistribution() {
  if (isAnimating) return;
  isAutoRunning = false;
  assignOrder.length = 0;
  D().students.forEach(s => s.team = 0);
  setStatusBadge('Готов к запуску', 'neutral');
  renderStage1();
  await act(Store.teacher('clear_teams')).catch(() => {});
}
function studentUrl() {
  return location.href.replace(/teacher\.html.*$/, '').replace(/[?#].*$/, '') + (Store.mode === 'demo' ? '?demo' : '');
}

$('autoDistributeBtn').addEventListener('click', () => { initAudio(); runAutoDistribution(); });
$('stepDistributeBtn').addEventListener('click', () => { initAudio(); if (!isAnimating && !isAutoRunning) distributeOneStudent(false); });
$('resetBtn').addEventListener('click', resetDistribution);
$('reshuffleBtn').addEventListener('click', async () => { await resetDistribution(); setTimeout(runAutoDistribution, 250); });

/* =========================== ЭТАП 2: БЛИЦ =========================== */
let liveQid = null;
let lqEnd = 0, lqAutoFinishing = false;

function renderQuizGrid() {
  const res = S().quiz_results || {};
  let done = 0;
  $('quizCardsGrid').innerHTML = QUIZ_QUESTIONS.map(q => {
    const r = res[q.id];
    if (r) done++;
    const chip = t => {
      if (!r) return '';
      const ok = r[t] === true, tie = r.maj && r.maj[t] === 'tie';
      return `<span class="px-2 py-0.5 rounded-full text-[11px] font-bold border ${ok ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40' : 'bg-rose-500/15 text-rose-300 border-rose-400/40'}">${escapeHtml(TN(t))}: ${ok ? '+1' : tie ? 'ничья' : '0'}</span>`;
    };
    return `<button data-q="${q.id}" class="${r ? 'rounded-2xl p-5 border border-white/15 bg-white/[0.03] opacity-80 hover:opacity-100' : 'glass-panel rounded-2xl p-5 border border-white/15 hover:border-cyan-400/70 hover:shadow-[0_0_25px_rgba(0,240,255,0.2)] hover:-translate-y-1'} transition-all duration-200 flex flex-col justify-between text-left min-h-[165px] cursor-pointer group">
      <div class="flex items-center justify-between w-full">
        <span class="font-display font-black text-3xl ${r ? 'text-white/40' : 'text-cyan-300'}">${q.num}</span>
        ${r ? '<span class="text-xs font-bold text-slate-400">пройден</span>' : '<span class="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-300 font-display font-bold text-xs">+1 балл</span>'}
      </div>
      <div class="my-3"><span class="inline-block px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-semibold text-slate-200 mb-2">${escapeHtml(q.category)}</span>
        <p class="text-sm text-slate-400 group-hover:text-slate-200 line-clamp-2">${r ? escapeHtml(q.question) : 'Нажмите, чтобы открыть вопрос для всех'}</p></div>
      <div class="flex flex-wrap gap-1.5">${r ? chip(1) + chip(2) : '<span class="text-xs font-semibold text-cyan-400/80">Открыть →</span>'}</div>
    </button>`;
  }).join('');
  $('quizProgressText').textContent = `${done} / ${QUIZ_QUESTIONS.length}`;
}
$('quizCardsGrid').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) openLive(+b.dataset.q); });
$('resetQuizBtn').addEventListener('click', async () => {
  if (!await confirmBox('Сбросить все результаты блица и голоса?', 'Сбросить')) return;
  await act(Store.teacher('reset_votes'));
  await act(Store.patchLesson({ quiz_results: {}, quiz_q: null, quiz_phase: 'idle' }), 'Раунд блица сброшен');
});

function openLive(qid) {
  initAudio();
  liveQid = qid;
  const done = (S().quiz_results || {})[qid];
  act(Store.patchLesson({ stage: 2, quiz_q: qid, quiz_phase: done ? 'reveal' : 'ready' })).catch(() => {});
  $('liveQ').classList.remove('hidden'); $('liveQ').classList.add('flex');
  renderLive();
}
function hideLive() {
  if (liveQid === null) return;
  liveQid = null;
  $('liveQ').classList.add('hidden'); $('liveQ').classList.remove('flex');
  if (S().quiz_phase !== 'idle') act(Store.patchLesson({ quiz_q: null, quiz_phase: 'idle' })).catch(() => {});
}
$('lqClose').addEventListener('click', () => { hideLive(); renderQuizGrid(); });

async function startVoting() {
  const q = liveQid;
  const res = Object.assign({}, S().quiz_results || {}); delete res[q];
  await act(Store.teacher('reset_votes', { question_id: q }));
  lqEnd = Date.now() + QUIZ_SECONDS * 1000;
  lqAutoFinishing = false;
  await act(Store.patchLesson({ quiz_phase: 'voting', quiz_seq: (S().quiz_seq || 0) + 1, quiz_results: res }));
  playScanTick(1.3);
}
async function finishVoting() {
  if (S().quiz_phase !== 'voting') return;
  const q = QUIZ_QUESTIONS.find(x => x.id === liveQid);
  if (!q) return;
  await Store.refresh().catch(() => {});
  const r = { maj: {} };
  [1, 2].forEach(t => {
    const sm = teamVoteSummary(D(), q.id, t);
    r.maj[t] = sm.majority;
    r[t] = sm.majority === q.correctIndex;
  });
  const res = Object.assign({}, S().quiz_results || {}, { [q.id]: r });
  await act(Store.patchLesson({ quiz_phase: 'reveal', quiz_results: res }));
  if (r[1] || r[2]) { playCorrectSound(); launchConfetti(); } else playWrongSound();
}

function lqTick() {
  if (liveQid === null) return;
  const st = S();
  let left = QUIZ_SECONDS;
  if (st.quiz_phase === 'voting') {
    if (!lqEnd) lqEnd = Date.now() + QUIZ_SECONDS * 1000;
    left = Math.max(0, (lqEnd - Date.now()) / 1000);
    if (left <= 0 && !lqAutoFinishing) { lqAutoFinishing = true; finishVoting().catch(() => {}); }
  } else { lqEnd = 0; if (st.quiz_phase === 'reveal') left = 0; }
  $('lqTimer').textContent = Math.ceil(left);
  $('lqRing').setAttribute('stroke-dashoffset', String(169.65 * (1 - left / QUIZ_SECONDS)));
  $('lqRing').setAttribute('stroke', left <= 5 ? '#f43f5e' : '#facc15');
}
setInterval(lqTick, 200);

function renderLive() {
  if (liveQid === null) return;
  const q = QUIZ_QUESTIONS.find(x => x.id === liveQid);
  const st = S();
  const phase = st.quiz_q === liveQid ? st.quiz_phase : 'ready';
  const reveal = phase === 'reveal';
  $('lqNum').textContent = q.num;
  $('lqCat').textContent = q.category;
  const ph = { ready: ['Ученики видят вопрос', 'bg-sky-500/20 border-sky-400/50 text-sky-200'], voting: ['Идёт голосование', 'bg-amber-500/20 border-amber-400/50 text-amber-200 animate-pulse'], reveal: ['Итоги', 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'] }[phase] || ['—', ''];
  $('lqPhase').textContent = ph[0]; $('lqPhase').className = 'px-3 py-1 rounded-full text-xs font-bold border ' + ph[1];
  if ($('lqText').dataset.q !== String(q.id)) {
    $('lqText').textContent = q.question; $('lqText').dataset.q = q.id;
    $('lqVisual').innerHTML = q.svg;
  }
  const allVotes = D().votes.filter(v => v.question_id === q.id);
  const counts = [0, 0, 0, 0]; allVotes.forEach(v => counts[v.option]++);
  const maxC = Math.max(1, ...counts);
  $('lqOptions').innerHTML = q.options.map((o, i) => {
    const correct = reveal && i === q.correctIndex;
    return `<div class="relative rounded-2xl p-4 flex items-center gap-3 text-white font-bold text-lg overflow-hidden ${reveal && !correct ? 'opacity-40' : ''} ${correct ? 'ring-4 ring-emerald-300 shadow-[0_0_30px_rgba(16,185,129,.5)]' : ''}" style="background:${OPT_COLORS[i]}">
      ${reveal ? `<div class="absolute inset-y-0 left-0 bg-black/25" style="width:${counts[i] / maxC * 100}%"></div>` : ''}
      <span class="relative w-10 h-10 rounded-xl bg-black/25 flex items-center justify-center text-xl shrink-0">${SHAPES[i]}</span>
      <span class="relative leading-snug">${escapeHtml(o)}</span>
      ${reveal ? `<span class="relative ml-auto font-display font-black text-2xl">${counts[i]}${correct ? ' ✓' : ''}</span>` : ''}</div>`;
  }).join('');
  $('lqExplain').classList.toggle('hidden', !reveal);
  if (reveal) $('lqExplain').innerHTML = `<b class="text-cyan-300">Пояснение:</b> ${escapeHtml(q.explanation)}`;

  // команды
  [1, 2].forEach(t => {
    const members = teamMembers(D(), t);
    const sm = teamVoteSummary(D(), q.id, t);
    const res = (st.quiz_results || {})[q.id];
    const chips = members.map(m => {
      const v = allVotes.find(x => x.student_id === m.id);
      let badge = '';
      if (v) badge = reveal ? `<span class="ml-auto w-7 h-7 rounded-lg flex items-center justify-center text-sm" style="background:${OPT_COLORS[v.option]}">${SHAPES[v.option]}</span>` : '<span class="ml-auto text-emerald-300 font-black">✓</span>';
      else badge = `<span class="ml-auto text-slate-500 text-xs">${m.joined_at ? '…' : 'не вошёл'}</span>`;
      return `<div class="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border ${v ? 'bg-white/10 border-white/25' : 'bg-white/[0.03] border-white/10'}">
        <span class="text-xl">${m.emoji || '🙂'}</span><span class="text-sm font-semibold text-white truncate">${escapeHtml(m.name)}</span>${badge}</div>`;
    }).join('');
    let verdict = '';
    if (reveal && res) {
      const maj = res.maj[t];
      verdict = maj === 'tie' ? `<div class="mt-2 px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 font-bold">Голоса разделились — балл не начислен</div>`
        : maj === null || maj === undefined ? `<div class="mt-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300 font-bold">Нет голосов</div>`
        : res[t] ? `<div class="mt-2 px-3 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 font-display font-black text-lg">Большинство: ${SHAPES[maj]} — ВЕРНО! +1</div>`
        : `<div class="mt-2 px-3 py-2 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 font-display font-bold">Большинство: ${SHAPES[maj]} — неверно</div>`;
    }
    $('lqTeam' + t).innerHTML = `<div class="flex items-center justify-between mb-2">
        <h4 class="font-display font-black text-xl ${t === 1 ? 'text-cyan-300 glow-cyan-text' : 'text-purple-300 glow-purple-text'}">${escapeHtml(TN(t))}</h4>
        <span class="px-3 py-1 rounded-xl bg-space-950/80 border border-white/15 font-display font-bold text-white">Голосов: ${sm.voted} / ${members.length}</span></div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">${chips || '<p class="text-slate-400 text-sm">Команда ещё не сформирована</p>'}</div>${verdict}`;
  });

  // кнопки
  const idx = QUIZ_QUESTIONS.findIndex(x => x.id === q.id);
  const next = QUIZ_QUESTIONS[idx + 1];
  let ctrl = '';
  if (phase === 'ready') ctrl = `<button id="lqStart" class="px-5 py-2.5 rounded-xl btn-glow-primary text-white font-display font-black cursor-pointer">▶ Начать голосование (${QUIZ_SECONDS} с)</button>`;
  else if (phase === 'voting') ctrl = `<button id="lqStop" class="px-5 py-2.5 rounded-xl bg-amber-500/80 hover:bg-amber-500 text-white font-display font-black cursor-pointer">⏹ Завершить и показать</button>`;
  else ctrl = `<button id="lqAgain" class="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-sm font-semibold cursor-pointer">↻ Переголосовать</button>
    ${next ? `<button id="lqNext" class="px-5 py-2.5 rounded-xl btn-glow-primary text-white font-display font-black cursor-pointer">Вопрос ${next.num} →</button>` : `<button id="lqDone" class="px-5 py-2.5 rounded-xl btn-glow-primary text-white font-display font-black cursor-pointer">К списку ✓</button>`}`;
  if ($('lqControls').dataset.phase !== phase + ':' + q.id) {
    $('lqControls').innerHTML = ctrl; $('lqControls').dataset.phase = phase + ':' + q.id;
    $('lqStart') && ($('lqStart').onclick = () => startVoting().catch(() => {}));
    $('lqStop') && ($('lqStop').onclick = () => finishVoting().catch(() => {}));
    $('lqAgain') && ($('lqAgain').onclick = () => { act(Store.patchLesson({ quiz_phase: 'ready' })).then(renderLive).catch(() => {}); });
    $('lqNext') && ($('lqNext').onclick = () => openLive(next.id));
    $('lqDone') && ($('lqDone').onclick = () => { hideLive(); renderQuizGrid(); });
  }

  // авто-завершение, когда проголосовали все вошедшие
  if (phase === 'voting' && !lqAutoFinishing) {
    const expected = D().students.filter(s => s.present && s.team && s.joined_at).length;
    const voted = allVotes.filter(v => D().students.some(s => s.id === v.student_id && s.team)).length;
    if (expected > 0 && voted >= expected) {
      lqAutoFinishing = true;
      showToast('Все проголосовали!');
      setTimeout(() => finishVoting().catch(() => {}), 900);
    }
  }
}

/* =========================== ЭТАП 3: ПРАКТИКА =========================== */
let prevEarned = null;
function renderPractice() {
  const st = S();
  const pp = practiceProgress(D());
  const sc = computeScores(D());
  $('practiceToggleBtn').textContent = st.practice_open ? '⏸ Закрыть практику' : '▶ Открыть практику';
  $('practiceToggleBtn').className = st.practice_open
    ? 'px-4 py-2 rounded-xl bg-amber-500/80 hover:bg-amber-500 text-white font-display font-bold text-sm cursor-pointer'
    : 'px-4 py-2 rounded-xl btn-glow-primary text-white font-display font-bold text-sm cursor-pointer';

  // звук и конфетти, когда команда закрывает задание
  const earnedNow = new Set();
  [1, 2].forEach(t => PRACTICE_TASKS.forEach(task => { if (pp[t][task.id].earned) earnedNow.add(t + ':' + task.id); }));
  if (prevEarned) {
    earnedNow.forEach(k => { if (!prevEarned.has(k)) { const [t, id] = k.split(':'); playCorrectSound(); launchConfetti(); showToast(`«${TN(+t)}» закрыли задание ${id}!`); } });
  }
  prevEarned = earnedNow;

  $('practiceBanner').innerHTML = pp.first
    ? `<div class="rounded-2xl px-5 py-3 border-2 ${pp.first === 1 ? 'border-cyan-400 bg-cyan-500/15' : 'border-purple-400 bg-purple-500/15'} text-center font-display font-black text-xl text-white">🎉 Команда «${escapeHtml(TN(pp.first))}» первой выполнила все задания!</div>` : '';

  [1, 2].forEach(t => {
    const members = teamMembers(D(), t);
    const cy = t === 1;
    const rows = PRACTICE_TASKS.map(task => {
      const p = pp[t][task.id], v = task.variants[t];
      const pct = Math.min(100, p.solved / Math.max(1, p.need) * 100);
      return `<div class="rounded-xl p-2.5 border ${p.earned ? 'border-emerald-400/60 bg-emerald-500/10' : 'border-white/10 bg-white/[0.03]'}">
        <div class="flex items-center justify-between gap-2 text-sm">
          <span class="font-display font-bold text-white">Задание ${task.id} <span class="text-amber-300 text-xs">(${task.points} б.)</span></span>
          <span class="font-display font-black ${p.earned ? 'text-emerald-300' : 'text-slate-300'}">${p.solved} / ${p.need} ${p.earned ? '✓ засчитано' : ''}</span></div>
        <div class="text-xs text-slate-400 mt-0.5 truncate">${escapeHtml(v.formula)}</div>
        <div class="h-2 rounded-full bg-white/10 mt-1.5 overflow-hidden"><div class="h-full rounded-full ${p.earned ? 'bg-emerald-400' : cy ? 'bg-cyan-400' : 'bg-purple-400'} transition-all duration-700" style="width:${pct}%"></div></div>
      </div>`;
    }).join('');
    const people = members.map(m => {
      const cells = PRACTICE_TASKS.map(task => {
        const s = D().submissions.find(x => x.student_id === m.id && x.task_id === task.id);
        if (!s) return `<span class="w-9 text-center text-slate-500">·</span>`;
        return s.correct ? `<span class="w-9 text-center text-emerald-300 font-black">✓</span>` : `<span class="w-9 text-center text-rose-300 text-xs font-bold">✕${s.attempts}</span>`;
      }).join('');
      return `<button data-student="${m.id}" class="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/10 border border-white/10 text-left cursor-pointer">
        <span class="text-xl">${m.emoji || '🙂'}</span><span class="text-sm font-semibold text-white truncate flex-1">${escapeHtml(m.name)}</span>${cells}</button>`;
    }).join('');
    $('practicePanel' + t).innerHTML = `
      <div class="flex items-center justify-between pb-2 border-b ${cy ? 'border-cyan-400/20' : 'border-purple-400/20'}">
        <h3 class="font-display font-black text-xl ${cy ? 'text-cyan-300 glow-cyan-text' : 'text-purple-300 glow-purple-text'}">${escapeHtml(TN(t))}</h3>
        <span class="px-3 py-1 rounded-xl bg-space-950/80 border border-white/15 font-display font-black text-white">Практика: ${sc[t].practice} / 4 б.</span></div>
      <div class="grid grid-cols-1 xl:grid-cols-3 gap-2">${rows}</div>
      <div class="flex items-center justify-between text-[11px] text-slate-400 font-bold px-2.5"><span>Ученик (нажмите, чтобы увидеть схему)</span><span class="flex">${PRACTICE_TASKS.map(x => `<span class="w-9 text-center">№${x.id}</span>`).join('')}</span></div>
      <div class="flex flex-col gap-1.5 overflow-y-auto min-h-0">${people || '<p class="text-slate-400 text-sm">Команда ещё не сформирована</p>'}</div>`;
  });
}
$('practiceToggleBtn').addEventListener('click', () => {
  const open = !S().practice_open;
  act(Store.patchLesson({ practice_open: open, stage: 3 }), open ? 'Практика открыта для учеников' : 'Практика закрыта').catch(() => {});
});
$('resetPracticeBtn').addEventListener('click', async () => {
  if (!await confirmBox('Стереть все схемы и результаты практики?', 'Стереть')) return;
  prevEarned = null;
  act(Store.teacher('reset_practice'), 'Практика сброшена').catch(() => {});
});
$('stage3View').addEventListener('click', e => { const b = e.target.closest('[data-student]'); if (b) openCircuit(+b.dataset.student, 1); });

let cmStudent = null;
function openCircuit(sid, taskId) {
  cmStudent = sid;
  const s = D().students.find(x => x.id === sid);
  const task = PRACTICE_TASKS.find(x => x.id === taskId);
  const v = task.variants[s.team || 1];
  const sub = D().submissions.find(x => x.student_id === sid && x.task_id === taskId);
  $('cmTitle').textContent = `${s.emoji || ''} ${s.name}`;
  $('cmTabs').innerHTML = PRACTICE_TASKS.map(t => `<button data-cm="${t.id}" class="px-3 py-1 rounded-lg text-xs font-bold border ${t.id === taskId ? 'bg-white/15 border-white/40 text-white' : 'bg-white/5 border-white/10 text-slate-400'} cursor-pointer">Задание ${t.id}</button>`).join('');
  $('cmInfo').innerHTML = `<b class="text-white">${escapeHtml(v.formula)}</b> — ${sub ? (sub.correct ? '<span class="text-emerald-300 font-bold">собрано верно ✓</span>' : `<span class="text-rose-300 font-bold">попыток: ${sub.attempts}, пока неверно</span>`) : '<span class="text-slate-400">ещё не отправлял(а)</span>'}`;
  $('cmEditor').innerHTML = '';
  if (sub && sub.circuit) new CircuitEditor($('cmEditor'), { inputs: v.inputs, circuit: sub.circuit, readOnly: true });
  else $('cmEditor').innerHTML = '<div class="h-full flex items-center justify-center text-slate-500">Схемы пока нет</div>';
  openModal('circuitModal');
}
$('cmTabs').addEventListener('click', e => { const b = e.target.closest('[data-cm]'); if (b) openCircuit(cmStudent, +b.dataset.cm); });
$('cmClose').addEventListener('click', () => closeModal('circuitModal'));

function printCards() {
  const block = t => `<h2 class="font-display font-black text-xl text-center mb-4">КАРТОЧКИ — КОМАНДА «${escapeHtml(TN(t))}»</h2>
    <div class="space-y-6">
      <div>${getPaperTaskCardHTML(t, 1)}</div><div class="print-page-break">${getPaperAnswerCardHTML(t, 1)}</div>
      <div>${getPaperTaskCardHTML(t, 2)}</div><div class="print-page-break">${getPaperAnswerCardHTML(t, 2)}</div>
      <div>${getPaperTaskCardHTML(t, 3)}</div><div class="print-page-break">${getPaperAnswerCardHTML(t, 3)}</div></div>`;
  $('printCardsContainer').innerHTML = block(1) + block(2);
  window.print();
}
$('printCardsBtn').addEventListener('click', printCards);

/* =========================== ЭТАП 5: ГОНКА =========================== */
let raceKey = '', prevRacePos = {};
function raceRunners() {
  return D().students.filter(s => s.present && s.joined_at).sort((a, b) => (a.team - b.team) || (a.sort - b.sort));
}
function renderRace() {
  const st = S();
  const N = RACE_QUESTIONS.length;
  const runners = raceRunners();
  $('raceToggleBtn').textContent = st.race_open ? '⏸ Остановить гонку' : '▶ Старт гонки';
  $('raceToggleBtn').className = st.race_open
    ? 'px-4 py-2 rounded-xl bg-amber-500/80 hover:bg-amber-500 text-white font-display font-bold text-sm cursor-pointer'
    : 'px-4 py-2 rounded-xl btn-glow-primary text-white font-display font-bold text-sm cursor-pointer';
  const finished = runners.filter(r => raceAnswered(D(), r.id) >= N).length;
  $('raceStat').textContent = `Финишировали: ${finished} / ${runners.length}`;

  const key = runners.map(r => r.id + ':' + r.emoji + ':' + r.team).join('|');
  const box = $('raceTrack');
  if (key !== raceKey) {
    raceKey = key;
    const zoneCols = RACE_ZONES.map(z => `<div style="flex:${z.max - z.min + 1};background:linear-gradient(180deg, ${z.color}26, ${z.color}10);border-left:2px dashed ${z.color}80" class="relative">
        <div class="absolute top-1 inset-x-0 text-center font-display font-black text-sm uppercase tracking-wider" style="color:${z.color}">${z.label}</div></div>`).join('');
    const lanes = runners.map((r, i) => `<div class="relative flex-1 border-b border-white/5 flex items-center" style="min-height:34px">
        <div id="runner-${r.id}" class="race-runner absolute flex items-center gap-2" style="left:0%">
          <span class="w-10 h-10 rounded-full flex items-center justify-center text-2xl border-2 ${r.team === 1 ? 'border-cyan-400 bg-cyan-500/20 shadow-[0_0_14px_rgba(0,240,255,.5)]' : r.team === 2 ? 'border-purple-400 bg-purple-500/20 shadow-[0_0_14px_rgba(181,55,242,.5)]' : 'border-white/30 bg-white/10'}">${r.emoji || '🙂'}</span>
          <span class="text-xs font-bold text-white whitespace-nowrap bg-space-950/70 px-1.5 py-0.5 rounded-md">${escapeHtml(r.name.split(' ')[0])} <span id="rs-${r.id}" class="text-slate-400"></span></span>
        </div></div>`).join('');
    box.innerHTML = `<div class="absolute inset-0 flex" style="left:70px;right:150px">${zoneCols}</div>
      <div class="absolute top-0 bottom-0 flex items-center justify-center w-[64px] left-0 border-r-4 border-white/70 border-dotted"><span class="font-display font-black text-white/70 -rotate-90 tracking-[0.3em]">СТАРТ</span></div>
      <div class="absolute top-0 bottom-0 right-[100px] w-[50px] flex items-center justify-center" style="background:repeating-conic-gradient(#fff 0 25%, #111 0 50%) 0 0/16px 16px;opacity:.8"></div>
      <div class="absolute top-0 bottom-0 right-0 w-[100px] flex items-center justify-center font-display font-black text-white/80 tracking-widest">ФИНИШ</div>
      <div class="absolute inset-0 pt-7 pb-1 flex flex-col" style="left:44px;right:120px">${lanes || '<div class="flex-1 flex items-center justify-center text-slate-400 text-lg">Ученики появятся здесь, когда войдут на сайт</div>'}</div>`;
  }
  runners.forEach(r => {
    const score = raceScore(D(), r.id), ans = raceAnswered(D(), r.id);
    const el = $('runner-' + r.id); if (!el) return;
    el.style.left = `calc(${score / N} * (100% - 60px))`;
    const lbl = $('rs-' + r.id); if (lbl) lbl.textContent = ans >= N ? `🏁 ${score}` : `${score}/${ans}`;
    if (prevRacePos[r.id] !== undefined && score > prevRacePos[r.id]) playScanTick(1.4);
    prevRacePos[r.id] = score;
  });

  $('raceSummary').innerHTML = RACE_ZONES.map(z => {
    const list = runners.filter(r => raceZone(raceScore(D(), r.id)).key === z.key);
    return `<div class="rounded-2xl p-3 border-2" style="border-color:${z.color}88;background:${z.color}14">
      <div class="flex items-center justify-between"><span class="font-display font-black" style="color:${z.color}">${z.label}</span><span class="font-display font-black text-white">${list.length}</span></div>
      <div class="text-xs text-slate-300 mb-1.5">${z.hint}</div>
      <div class="flex flex-wrap gap-1">${list.map(r => `<span class="px-2 py-0.5 rounded-lg bg-white/10 text-xs text-white">${r.emoji || ''} ${escapeHtml(r.name)}</span>`).join('')}</div></div>`;
  }).join('');
}
$('raceToggleBtn').addEventListener('click', () => {
  const open = !S().race_open;
  initAudio();
  if (open) playVictoryChord();
  act(Store.patchLesson({ race_open: open, stage: 5 }), open ? 'Гонка началась!' : 'Гонка остановлена').catch(() => {});
});
$('resetRaceBtn').addEventListener('click', async () => {
  if (!await confirmBox('Стереть все ответы гонки?', 'Стереть')) return;
  prevRacePos = {};
  act(Store.teacher('reset_race'), 'Гонка сброшена').catch(() => {});
});

/* =========================== ЭТАП 6: ИТОГИ =========================== */
let revealing = false;
function renderResults() {
  const st = S();
  const sc = computeScores(D());
  if (!st.winner_revealed) {
    $('resultsBox').innerHTML = `<div class="text-center space-y-6">
      <div class="text-8xl ${revealing ? 'animate-bounce' : 'floaty'}">🏆</div>
      <h2 class="font-display font-black text-4xl lg:text-6xl text-white">${revealing ? 'Подсчитываем баллы…' : 'Кто же победил?'}</h2>
      <div class="flex items-center justify-center gap-6 font-display font-black text-3xl">
        <span class="text-cyan-300 glow-cyan-text">${escapeHtml(TN(1))}</span><span class="text-white/50">vs</span><span class="text-purple-300 glow-purple-text">${escapeHtml(TN(2))}</span></div>
      ${revealing ? '' : '<button id="revealBtn" class="px-8 py-4 rounded-2xl btn-glow-primary text-white font-display font-black text-xl cursor-pointer">🥁 Объявить победителя</button>'}
    </div>`;
    $('revealBtn') && ($('revealBtn').onclick = revealWinner);
    return;
  }
  const win = sc[1].total === sc[2].total ? 0 : sc[1].total > sc[2].total ? 1 : 2;
  const runners = raceRunners();
  const zoneCount = t => RACE_ZONES.map(z => `<span class="px-2 py-0.5 rounded-lg text-xs font-bold" style="background:${z.color}22;color:${z.color}">${runners.filter(r => r.team === t && raceZone(raceScore(D(), r.id)).key === z.key).length}</span>`).join(' ');
  const col = t => `<div class="rounded-3xl p-6 border-4 ${t === 1 ? 'team1-bg' : 'team2-bg'} ${win === t ? 'scale-105 shadow-[0_0_60px_rgba(250,204,21,.45)]' : 'opacity-90'} transition-all">
      <div class="flex items-center justify-between"><h3 class="font-display font-black text-3xl text-white">${escapeHtml(TN(t))}</h3>${win === t ? '<span class="text-4xl">👑</span>' : ''}</div>
      <div class="font-display font-black text-7xl text-white my-3">${sc[t].total}</div>
      <div class="grid grid-cols-3 gap-2 text-center text-sm">
        <div class="rounded-xl bg-black/25 p-2"><div class="text-slate-300">Блиц</div><div class="font-display font-black text-xl text-white">${sc[t].quiz}</div></div>
        <div class="rounded-xl bg-black/25 p-2"><div class="text-slate-300">Практика</div><div class="font-display font-black text-xl text-white">${sc[t].practice}</div></div>
        <div class="rounded-xl bg-black/25 p-2"><div class="text-slate-300">Бонус</div><div class="font-display font-black text-xl text-white">${sc[t].bonus}</div></div></div>
      <div class="mt-3 text-sm text-slate-200 flex items-center gap-2">Рефлексия: ${zoneCount(t)}</div></div>`;
  $('resultsBox').innerHTML = `<div class="text-center">
      <div class="text-7xl mb-2">${win ? '🏆' : '🤝'}</div>
      <h2 class="font-display font-black text-4xl lg:text-6xl text-white">${win ? `Победила команда <span class="${win === 1 ? 'text-cyan-300 glow-cyan-text' : 'text-purple-300 glow-purple-text'}">«${escapeHtml(TN(win))}»</span>!` : 'Ничья! Победила логика!'}</h2></div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-5xl">${col(1)}${col(2)}</div>
    <p class="text-2xl font-display font-bold text-white/90">Спасибо за урок! 💙💜</p>
    <button id="hideWinnerBtn" class="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 text-xs cursor-pointer">Скрыть итог</button>`;
  $('hideWinnerBtn').onclick = () => act(Store.patchLesson({ winner_revealed: false })).catch(() => {});
}
async function revealWinner() {
  initAudio();
  revealing = true; renderResults();
  for (let i = 0; i < 14; i++) { playScanTick(0.8 + i * 0.05); await sleep(140); }
  revealing = false;
  await act(Store.patchLesson({ winner_revealed: true, stage: 6 })).catch(() => {});
  playVictoryChord(); launchConfetti(); setTimeout(launchConfetti, 700); setTimeout(launchConfetti, 1400);
  renderResults();
}

/* =========================== СПИСОК УЧЕНИКОВ =========================== */
let rosterDraft = [];
function openEditModal() {
  if (isAnimating) return;
  rosterDraft = D().students.map(s => ({ id: s.id, name: s.name, present: s.present, joined: !!s.joined_at, emoji: s.emoji }));
  renderRosterRows();
  openModal('editModal');
}
function renderRosterRows() {
  $('modalStudentList').innerHTML = rosterDraft.map((s, i) => `
    <div class="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 border border-white/10">
      <input type="checkbox" data-r-present="${i}" ${s.present ? 'checked' : ''} class="w-5 h-5 rounded accent-cyan-400 cursor-pointer shrink-0" title="Присутствует">
      <span class="text-lg w-6 text-center">${s.joined ? (s.emoji || '🙂') : ''}</span>
      <input type="text" data-r-name="${i}" value="${escapeHtml(s.name)}" class="flex-1 bg-transparent border-b border-transparent focus:border-cyan-400 text-sm text-white font-medium outline-none py-0.5">
      ${s.joined ? `<button data-r-release="${s.id}" class="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-[11px] font-bold cursor-pointer" title="Если ученик выбрал не ту фамилию или сменил компьютер">Сбросить вход</button>` : ''}
      <button data-r-del="${i}" class="px-2 py-1 rounded-lg text-slate-500 hover:text-rose-300 text-sm cursor-pointer" title="Удалить из списка">✕</button>
    </div>`).join('');
}
$('modalStudentList').addEventListener('input', e => {
  const n = e.target.dataset.rName; if (n !== undefined) rosterDraft[+n].name = e.target.value;
});
$('modalStudentList').addEventListener('change', e => {
  const p = e.target.dataset.rPresent; if (p !== undefined) rosterDraft[+p].present = e.target.checked;
});
$('modalStudentList').addEventListener('click', async e => {
  const rel = e.target.closest('[data-r-release]');
  if (rel) {
    await act(Store.teacher('release', { id: +rel.dataset.rRelease }), 'Вход сброшен: ученик может выбрать фамилию заново').catch(() => {});
    const r = rosterDraft.find(x => x.id === +rel.dataset.rRelease); if (r) r.joined = false;
    renderRosterRows(); return;
  }
  const del = e.target.closest('[data-r-del]');
  if (del) { rosterDraft.splice(+del.dataset.rDel, 1); renderRosterRows(); }
});
function addCustomStudent() {
  const name = $('newStudentInput').value.trim(); if (!name) return;
  const id = Math.max(0, ...rosterDraft.map(s => s.id), ...D().students.map(s => s.id)) + 1;
  rosterDraft.push({ id, name, present: true, joined: false });
  $('newStudentInput').value = '';
  renderRosterRows();
  $('modalStudentList').scrollTop = $('modalStudentList').scrollHeight;
}
async function saveStudentList() {
  const students = rosterDraft.filter(s => s.name.trim()).map(s => ({ id: s.id, name: s.name.trim(), present: s.present }));
  closeModal('editModal');
  await act(Store.teacher('save_roster', { students }), 'Список учеников сохранён').catch(() => {});
}
$('editListBtn').addEventListener('click', openEditModal);
$('closeModalBtn').addEventListener('click', () => closeModal('editModal'));
$('cancelModalBtn').addEventListener('click', () => closeModal('editModal'));
$('saveModalBtn').addEventListener('click', saveStudentList);
$('addStudentBtn').addEventListener('click', addCustomStudent);
$('newStudentInput').addEventListener('keydown', e => { if (e.key === 'Enter') addCustomStudent(); });

/* =========================== НАСТРОЙКИ =========================== */
$('settingsBtn').addEventListener('click', () => {
  $('setTeam1').value = TN(1); $('setTeam2').value = TN(2);
  $('setStudentUrl').textContent = studentUrl();
  $('setMode').textContent = Store.mode === 'live' ? 'Онлайн (Supabase)' : 'Демо: данные только в этом браузере. Ученики открывают ссылку в соседних вкладках.';
  openModal('settingsModal');
});
$('saveSettingsBtn').addEventListener('click', () => {
  const a = $('setTeam1').value.trim().toUpperCase() || DEFAULT_TEAM_NAMES[1];
  const b = $('setTeam2').value.trim().toUpperCase() || DEFAULT_TEAM_NAMES[2];
  closeModal('settingsModal');
  act(Store.patchLesson({ team1_name: a, team2_name: b }), 'Названия команд сохранены').catch(() => {});
});
$('resetAllBtn').addEventListener('click', async () => {
  closeModal('settingsModal');
  if (!await confirmBox('Начать урок заново? Будут стёрты команды, входы учеников, голоса, схемы и гонка. Список учеников останется.', 'Начать заново')) return;
  assignOrder.length = 0; prevEarned = null; prevRacePos = {};
  await act(Store.teacher('reset_all'), 'Урок сброшен').catch(() => {});
  switchStage(1);
});

/* =========================== ОБЩЕЕ =========================== */
$('soundToggleBtn').addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  $('soundOnIcon').classList.toggle('hidden', !soundEnabled);
  $('soundOffIcon').classList.toggle('hidden', soundEnabled);
  showToast(soundEnabled ? 'Звуковые эффекты включены' : 'Звуковые эффекты выключены');
});
$('fullscreenBtn').addEventListener('click', () => {
  try { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); }
  catch (err) { showToast('Полноэкранный режим недоступен в этом окне'); }
});

function renderCurrent() {
  renderScoreboard();
  if (currentStage === 1) renderStage1();
  else if (currentStage === 2) { renderQuizGrid(); renderLive(); }
  else if (currentStage === 3) renderPractice();
  else if (currentStage === 5) renderRace();
  else if (currentStage === 6) renderResults();
}

/* --------- PIN --------- */
function showPin() { if (Store.mode === 'live') { openModal('pinModal'); setTimeout(() => $('pinInput').focus(), 50); } }
async function tryPin() {
  Store.setPin($('pinInput').value.trim());
  try { await Store.teacher('check_pin'); closeModal('pinModal'); $('pinError').classList.add('hidden'); showToast('Пульт учителя подключён'); }
  catch (e) { $('pinError').classList.remove('hidden'); }
}
$('pinBtn').addEventListener('click', tryPin);
$('pinInput').addEventListener('keydown', e => { if (e.key === 'Enter') tryPin(); });

/* --------- старт --------- */
window.addEventListener('resize', () => { resizeBgCanvas(); resizeConfettiCanvas(); resizeWarmupCanvas(); });
window.onload = async function () {
  resizeBgCanvas(); resizeConfettiCanvas(); resizeWarmupCanvas();
  animateNeuralBg(); animateWarmupStage(performance.now()); renderWarmupUI();
  renderNav();
  try { await Store.init(); }
  catch (e) { showToast('Нет связи с базой: ' + e.message); }
  if (Store.mode === 'live') {
    try { await Store.teacher('check_pin'); } catch (e) { showPin(); }
  }
  // восстановить порядок распределения из базы
  activeStudents().filter(s => s.team).forEach(s => assignOrder.push(s.id));
  const st = S();
  switchStage(st.stage || 1, false);
  if (st.stage === 2 && st.quiz_q && st.quiz_phase !== 'idle') openLive(st.quiz_q);
  Store.on(() => renderCurrent());
};
