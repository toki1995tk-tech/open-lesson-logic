/* =====================================================================
 * Хранилище данных урока.
 *  - Режим "live": Supabase (база + обновления в реальном времени).
 *  - Режим "demo": всё хранится в браузере (localStorage); удобно
 *    репетировать урок на одном компьютере в нескольких вкладках.
 * Пульт учителя и страница ученика используют одинаковый интерфейс.
 * ===================================================================== */
(function () {
  const cfg = window.LESSON_CONFIG || {};
  const params = new URLSearchParams(location.search);
  const forceDemo = params.has('demo');
  const live = !forceDemo && !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase);

  const DEMO_KEY = 'open_lesson_demo_v1';
  const devStorage = live ? localStorage : sessionStorage;
  let deviceId = devStorage.getItem('lesson_device_id');
  if (!deviceId) {
    deviceId = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
    devStorage.setItem('lesson_device_id', deviceId);
  }

  const listeners = [];
  const Store = {
    mode: live ? 'live' : 'demo',
    deviceId,
    connected: false,
    data: { lesson: {}, students: [], votes: [], submissions: [], race: [] },
    on(fn) { listeners.push(fn); },
    emit(what) { listeners.forEach(fn => { try { fn(what); } catch (e) { console.error(e); } }); },
    pin: localStorage.getItem('lesson_teacher_pin') || '',
    setPin(p) { this.pin = p; localStorage.setItem('lesson_teacher_pin', p); },
  };
  window.Store = Store;

  function defaultLesson() {
    return {
      stage: 1, team1_name: DEFAULT_TEAM_NAMES[1], team2_name: DEFAULT_TEAM_NAMES[2],
      quiz_q: null, quiz_phase: 'idle', quiz_seq: 0, quiz_results: {},
      practice_open: false, race_open: false, winner_revealed: false, bonus: { 1: 0, 2: 0 }
    };
  }
  function nowIso() { return new Date().toISOString(); }

  /* ------------------------------ DEMO ------------------------------ */
  function demoLoad() {
    let db = null;
    try { db = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch (e) { db = null; }
    if (!db) {
      db = {
        lesson: defaultLesson(),
        students: DEFAULT_STUDENTS.map((s, i) => ({ ...s, team: 0, emoji: null, joined_at: null, sort: i + 1 })),
        claims: {}, votes: [], submissions: [], race: []
      };
      localStorage.setItem(DEMO_KEY, JSON.stringify(db));
    }
    return db;
  }
  function demoSave(db) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(db));
    demoPublish(db);
  }
  function demoPublish(db) {
    Store.data = {
      lesson: db.lesson, students: db.students.slice().sort((a, b) => a.sort - b.sort),
      votes: db.votes, submissions: db.submissions, race: db.race
    };
    Store.emit('all');
  }
  function demoCheckClaim(db, sid) {
    if (db.claims[sid] !== deviceId) throw new Error('not_claimed');
  }
  function randomEmoji(db) {
    const used = new Set(db.students.map(s => s.emoji).filter(Boolean));
    const free = EMOJI_POOL.filter(e => !used.has(e));
    const pool = free.length ? free : EMOJI_POOL;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const demoApi = {
    async init() {
      demoPublish(demoLoad());
      Store.connected = true;
      window.addEventListener('storage', e => { if (e.key === DEMO_KEY) demoPublish(demoLoad()); });
    },
    async refresh() { demoPublish(demoLoad()); },
    async claim(sid) {
      const db = demoLoad();
      const owner = db.claims[sid];
      if (owner && owner !== deviceId) throw new Error('taken');
      Object.keys(db.claims).forEach(k => { if (db.claims[k] === deviceId && +k !== sid) { delete db.claims[k]; } });
      db.claims[sid] = deviceId;
      const s = db.students.find(x => x.id === sid);
      if (!s.emoji) s.emoji = randomEmoji(db);
      s.joined_at = s.joined_at || nowIso();
      demoSave(db);
    },
    async releaseMine(sid) {
      const db = demoLoad();
      if (db.claims[sid] === deviceId) { delete db.claims[sid]; const s = db.students.find(x => x.id === sid); if (s) s.joined_at = null; }
      demoSave(db);
    },
    async vote(sid, qid, option) {
      const db = demoLoad(); demoCheckClaim(db, sid);
      if (db.lesson.quiz_phase !== 'voting' || db.lesson.quiz_q !== qid) throw new Error('closed');
      db.votes = db.votes.filter(v => !(v.student_id === sid && v.question_id === qid));
      db.votes.push({ student_id: sid, question_id: qid, option, created_at: nowIso() });
      demoSave(db);
    },
    async submit(sid, taskId, correct, circuit) {
      const db = demoLoad(); demoCheckClaim(db, sid);
      if (!db.lesson.practice_open) throw new Error('closed');
      let row = db.submissions.find(s => s.student_id === sid && s.task_id === taskId);
      if (!row) { row = { student_id: sid, task_id: taskId, correct: false, attempts: 0, solved_at: null }; db.submissions.push(row); }
      row.attempts++; row.circuit = circuit; row.updated_at = nowIso();
      if (correct && !row.correct) { row.correct = true; row.solved_at = nowIso(); }
      demoSave(db);
    },
    async raceAnswer(sid, idx, option, correct) {
      const db = demoLoad(); demoCheckClaim(db, sid);
      if (!db.lesson.race_open) throw new Error('closed');
      if (db.race.some(r => r.student_id === sid && r.q_idx === idx)) return;
      db.race.push({ student_id: sid, q_idx: idx, option, correct: !!correct, created_at: nowIso() });
      demoSave(db);
    },
    async teacher(action, p = {}) {
      const db = demoLoad();
      switch (action) {
        case 'check_pin': return { ok: true };
        case 'patch_lesson': Object.assign(db.lesson, p); break;
        case 'set_team': { const s = db.students.find(x => x.id === p.id); if (s) s.team = p.team; break; }
        case 'clear_teams': db.students.forEach(s => s.team = 0); break;
        case 'save_roster': {
          const keep = new Set(p.students.map(s => s.id));
          db.students = db.students.filter(s => keep.has(s.id));
          p.students.forEach((s, i) => {
            const ex = db.students.find(x => x.id === s.id);
            if (ex) Object.assign(ex, { name: s.name, present: s.present, sort: i + 1 });
            else db.students.push({ id: s.id, name: s.name, present: s.present, team: 0, emoji: null, joined_at: null, sort: i + 1 });
          });
          Object.keys(db.claims).forEach(k => { if (!keep.has(+k)) delete db.claims[k]; });
          break;
        }
        case 'release': { delete db.claims[p.id]; const s = db.students.find(x => x.id === p.id); if (s) s.joined_at = null; break; }
        case 'reset_votes':
          db.votes = p.question_id ? db.votes.filter(v => v.question_id !== p.question_id) : [];
          break;
        case 'reset_practice': db.submissions = []; break;
        case 'reset_race': db.race = []; break;
        case 'reset_all': {
          const fresh = defaultLesson();
          fresh.team1_name = db.lesson.team1_name; fresh.team2_name = db.lesson.team2_name;
          db.lesson = fresh; db.claims = {}; db.votes = []; db.submissions = []; db.race = [];
          db.students.forEach(s => { s.team = 0; s.emoji = null; s.joined_at = null; });
          break;
        }
        default: throw new Error('unknown action ' + action);
      }
      demoSave(db);
      return { ok: true };
    }
  };

  /* ------------------------------ LIVE ------------------------------ */
  let sb = null;
  const TABLES = { lesson: 'lesson', students: 'students', votes: 'votes', submissions: 'submissions', race: 'race_answers' };
  const fetchTimers = {};

  async function fetchTable(key) {
    const t = TABLES[key];
    let q = sb.from(t).select('*');
    if (key === 'students') q = q.order('sort', { ascending: true });
    const { data, error } = await q;
    if (error) throw error;
    if (key === 'lesson') Store.data.lesson = Object.assign(defaultLesson(), (data[0] && data[0].state) || {});
    else Store.data[key] = data;
  }
  async function fetchAll() {
    await Promise.all(Object.keys(TABLES).map(fetchTable));
    Store.emit('all');
  }
  function scheduleFetch(key) {
    clearTimeout(fetchTimers[key]);
    fetchTimers[key] = setTimeout(async () => {
      try { await fetchTable(key); Store.emit(key); } catch (e) { console.warn(e); }
    }, 120);
  }
  async function rpc(name, args) {
    const { data, error } = await sb.rpc(name, args);
    if (error) throw new Error(error.message || 'rpc_error');
    return data;
  }

  const liveApi = {
    async init() {
      sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
        auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 20 } }
      });
      await fetchAll();
      const ch = sb.channel('lesson-live');
      Object.entries(TABLES).forEach(([key, table]) => {
        ch.on('postgres_changes', { event: '*', schema: 'public', table }, () => scheduleFetch(key));
      });
      ch.subscribe(status => {
        const was = Store.connected;
        Store.connected = status === 'SUBSCRIBED';
        if (Store.connected && !was) fetchAll().catch(console.warn);
        Store.emit('connection');
      });
      // Подстраховка: периодическая синхронизация, если школьная сеть рвёт websocket
      setInterval(() => fetchAll().catch(() => {}), 12000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) fetchAll().catch(() => {}); });
    },
    async refresh() { await fetchAll(); },
    async claim(sid) { await rpc('claim_student', { p_student: sid, p_device: deviceId }); await fetchTable('students'); Store.emit('students'); },
    async releaseMine(sid) { await rpc('release_my_claim', { p_student: sid, p_device: deviceId }); },
    async vote(sid, qid, option) {
      await rpc('cast_vote', { p_student: sid, p_device: deviceId, p_question: qid, p_option: option });
      await fetchTable('votes'); Store.emit('votes');
    },
    async submit(sid, taskId, correct, circuit) {
      await rpc('submit_circuit', { p_student: sid, p_device: deviceId, p_task: taskId, p_correct: !!correct, p_circuit: circuit });
      await fetchTable('submissions'); Store.emit('submissions');
    },
    async raceAnswer(sid, idx, option, correct) {
      await rpc('race_answer', { p_student: sid, p_device: deviceId, p_idx: idx, p_option: option, p_correct: !!correct });
      await fetchTable('race'); Store.emit('race');
    },
    async teacher(action, payload = {}) {
      const res = await rpc('teacher_action', { p_pin: Store.pin, p_action: action, p_payload: payload });
      // Сразу подтягиваем изменения, не дожидаясь realtime
      fetchAll().catch(console.warn);
      return res;
    }
  };

  Object.assign(Store, live ? liveApi : demoApi);

  // Учитель: локально сразу применяем патч состояния, чтобы интерфейс не "мигал"
  Store.patchLesson = async function (patch) {
    Object.assign(Store.data.lesson, patch);
    Store.emit('lesson');
    return Store.teacher('patch_lesson', patch);
  };
})();
