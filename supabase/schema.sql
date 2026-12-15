-- =====================================================================
-- База для открытого урока «Построение логических схем».
-- Ученики только читают таблицы; все записи идут через функции (RPC),
-- которые проверяют «привязку» компьютера ученика к фамилии.
-- Действия учителя защищены PIN-кодом (таблица teacher_secret).
-- =====================================================================

create table if not exists public.lesson (
  id int primary key default 1 check (id = 1),
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.students (
  id int primary key,
  name text not null,
  team int not null default 0,
  emoji text,
  present boolean not null default true,
  joined_at timestamptz,
  sort int not null default 0
);

-- Какой компьютер выбрал какую фамилию (не читается учениками)
create table if not exists public.claims (
  student_id int primary key references public.students(id) on delete cascade,
  device text not null,
  claimed_at timestamptz not null default now()
);

create table if not exists public.votes (
  student_id int not null references public.students(id) on delete cascade,
  question_id int not null,
  option int not null,
  created_at timestamptz not null default now(),
  primary key (student_id, question_id)
);

create table if not exists public.submissions (
  student_id int not null references public.students(id) on delete cascade,
  task_id int not null,
  correct boolean not null default false,
  attempts int not null default 0,
  circuit jsonb,
  solved_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (student_id, task_id)
);

create table if not exists public.race_answers (
  student_id int not null references public.students(id) on delete cascade,
  q_idx int not null,
  option int not null,
  correct boolean not null,
  created_at timestamptz not null default now(),
  primary key (student_id, q_idx)
);

create table if not exists public.teacher_secret (
  id int primary key default 1 check (id = 1),
  pin text not null
);

-- ---------- Доступ: чтение для всех, запись только через функции ----------
alter table public.lesson enable row level security;
alter table public.students enable row level security;
alter table public.claims enable row level security;
alter table public.votes enable row level security;
alter table public.submissions enable row level security;
alter table public.race_answers enable row level security;
alter table public.teacher_secret enable row level security;

drop policy if exists "read lesson" on public.lesson;
create policy "read lesson" on public.lesson for select to anon, authenticated using (true);
drop policy if exists "read students" on public.students;
create policy "read students" on public.students for select to anon, authenticated using (true);
drop policy if exists "read votes" on public.votes;
create policy "read votes" on public.votes for select to anon, authenticated using (true);
drop policy if exists "read submissions" on public.submissions;
create policy "read submissions" on public.submissions for select to anon, authenticated using (true);
drop policy if exists "read race" on public.race_answers;
create policy "read race" on public.race_answers for select to anon, authenticated using (true);
-- claims и teacher_secret: политик нет => недоступны для anon

grant usage on schema public to anon, authenticated;
grant select on public.lesson, public.students, public.votes, public.submissions, public.race_answers to anon, authenticated;
revoke all on public.claims, public.teacher_secret from anon, authenticated;

-- ---------- Обновления в реальном времени ----------
do $$
begin
  begin alter publication supabase_realtime add table public.lesson; exception when others then null; end;
  begin alter publication supabase_realtime add table public.students; exception when others then null; end;
  begin alter publication supabase_realtime add table public.votes; exception when others then null; end;
  begin alter publication supabase_realtime add table public.submissions; exception when others then null; end;
  begin alter publication supabase_realtime add table public.race_answers; exception when others then null; end;
end $$;

-- ---------- Вспомогательные ----------
create or replace function public._check_claim(p_student int, p_device text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from claims where student_id = p_student and device = p_device) then
    raise exception 'not_claimed';
  end if;
end $$;

create or replace function public._state() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select state from lesson where id = 1), '{}'::jsonb)
$$;

-- ---------- Ученик ----------
create or replace function public.claim_student(p_student int, p_device text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_owner text;
  v_emoji text;
  v_pool text[] := array['🦊','🐼','🐯','🦁','🐸','🐙','🦄','🐲','🦉','🐺','🐨','🐵','🐧','🦖','🐳','🦋','🐝','🦈','🐱','🤖','👾','🚀','🐹','🦜'];
begin
  if p_device is null or length(p_device) < 8 then raise exception 'bad_device'; end if;
  if not exists (select 1 from students where id = p_student) then raise exception 'no_student'; end if;
  select device into v_owner from claims where student_id = p_student;
  if v_owner is not null and v_owner <> p_device then raise exception 'taken'; end if;

  -- один компьютер = одна фамилия
  update students set joined_at = null
    where id in (select student_id from claims where device = p_device and student_id <> p_student);
  delete from claims where device = p_device and student_id <> p_student;

  insert into claims(student_id, device) values (p_student, p_device)
    on conflict (student_id) do nothing;

  if (select emoji from students where id = p_student) is null then
    select e into v_emoji from unnest(v_pool) e
      where e not in (select emoji from students where emoji is not null)
      order by random() limit 1;
    if v_emoji is null then v_emoji := v_pool[1 + floor(random() * array_length(v_pool, 1))::int]; end if;
    update students set emoji = v_emoji where id = p_student;
  end if;
  update students set joined_at = coalesce(joined_at, now()) where id = p_student;
end $$;

create or replace function public.release_my_claim(p_student int, p_device text)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from claims where student_id = p_student and device = p_device;
  if found then update students set joined_at = null where id = p_student; end if;
end $$;

create or replace function public.cast_vote(p_student int, p_device text, p_question int, p_option int)
returns void language plpgsql security definer set search_path = public as $$
declare s jsonb := _state();
begin
  perform _check_claim(p_student, p_device);
  if coalesce(s->>'quiz_phase', '') <> 'voting' or (s->>'quiz_q')::int is distinct from p_question then
    raise exception 'closed';
  end if;
  if p_option < 0 or p_option > 3 then raise exception 'bad_option'; end if;
  insert into votes(student_id, question_id, option) values (p_student, p_question, p_option)
    on conflict (student_id, question_id) do update set option = excluded.option, created_at = now();
end $$;

create or replace function public.submit_circuit(p_student int, p_device text, p_task int, p_correct boolean, p_circuit jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _check_claim(p_student, p_device);
  if coalesce((_state()->>'practice_open')::boolean, false) is not true then raise exception 'closed'; end if;
  insert into submissions(student_id, task_id, correct, attempts, circuit, solved_at)
    values (p_student, p_task, p_correct, 1, p_circuit, case when p_correct then now() end)
  on conflict (student_id, task_id) do update set
    attempts = submissions.attempts + 1,
    circuit = excluded.circuit,
    correct = submissions.correct or excluded.correct,
    solved_at = coalesce(submissions.solved_at, excluded.solved_at),
    updated_at = now();
end $$;

create or replace function public.race_answer(p_student int, p_device text, p_idx int, p_option int, p_correct boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _check_claim(p_student, p_device);
  if coalesce((_state()->>'race_open')::boolean, false) is not true then raise exception 'closed'; end if;
  insert into race_answers(student_id, q_idx, option, correct)
    values (p_student, p_idx, p_option, p_correct)
  on conflict do nothing;
end $$;

-- ---------- Учитель (по PIN) ----------
create or replace function public.teacher_action(p_pin text, p_action text, p_payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  i int := 0;
  v_names jsonb;
begin
  if not exists (select 1 from teacher_secret where id = 1 and pin = p_pin) then
    raise exception 'bad_pin';
  end if;

  case p_action
    when 'check_pin' then null;
    when 'patch_lesson' then
      insert into lesson(id, state) values (1, p_payload)
        on conflict (id) do update set state = lesson.state || excluded.state, updated_at = now();
    when 'set_team' then
      update students set team = (p_payload->>'team')::int where id = (p_payload->>'id')::int;
    when 'clear_teams' then
      update students set team = 0 where team <> 0;
    when 'save_roster' then
      delete from students where id not in (
        select (x->>'id')::int from jsonb_array_elements(p_payload->'students') x);
      for r in select * from jsonb_array_elements(p_payload->'students') loop
        i := i + 1;
        insert into students(id, name, present, sort)
          values ((r->>'id')::int, r->>'name', coalesce((r->>'present')::boolean, true), i)
        on conflict (id) do update set name = excluded.name, present = excluded.present, sort = excluded.sort;
      end loop;
    when 'release' then
      delete from claims where student_id = (p_payload->>'id')::int;
      update students set joined_at = null where id = (p_payload->>'id')::int;
    when 'reset_votes' then
      if p_payload ? 'question_id' then
        delete from votes where question_id = (p_payload->>'question_id')::int;
      else
        delete from votes where true;
      end if;
    when 'reset_practice' then delete from submissions where true;
    when 'reset_race' then delete from race_answers where true;
    when 'reset_all' then
      select jsonb_build_object('team1_name', state->'team1_name', 'team2_name', state->'team2_name')
        into v_names from lesson where id = 1;
      delete from votes where true;
      delete from submissions where true;
      delete from race_answers where true;
      delete from claims where true;
      update students set team = 0, emoji = null, joined_at = null where true;
      update lesson set state = jsonb_strip_nulls(coalesce(v_names, '{}'::jsonb)) || jsonb_build_object(
        'stage', 1, 'quiz_q', null, 'quiz_phase', 'idle', 'quiz_seq', 0, 'quiz_results', '{}'::jsonb,
        'practice_open', false, 'race_open', false, 'winner_revealed', false,
        'bonus', jsonb_build_object('1', 0, '2', 0)), updated_at = now() where id = 1;
    else
      raise exception 'unknown_action';
  end case;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public._check_claim(int, text) from public, anon, authenticated;
revoke all on function public._state() from public, anon, authenticated;
grant execute on function public.claim_student(int, text) to anon, authenticated;
grant execute on function public.release_my_claim(int, text) to anon, authenticated;
grant execute on function public.cast_vote(int, text, int, int) to anon, authenticated;
grant execute on function public.submit_circuit(int, text, int, boolean, jsonb) to anon, authenticated;
grant execute on function public.race_answer(int, text, int, int, boolean) to anon, authenticated;
grant execute on function public.teacher_action(text, text, jsonb) to anon, authenticated;

-- ---------- Начальные данные ----------
insert into public.lesson(id, state) values (1, jsonb_build_object(
  'stage', 1, 'team1_name', 'НУЛИ', 'team2_name', 'ЕДИНИЦЫ',
  'quiz_q', null, 'quiz_phase', 'idle', 'quiz_seq', 0, 'quiz_results', '{}'::jsonb,
  'practice_open', false, 'race_open', false, 'winner_revealed', false,
  'bonus', jsonb_build_object('1', 0, '2', 0)))
on conflict (id) do nothing;

insert into public.students(id, name, sort) values
  (1, 'Агубаев Тамерлан', 1), (2, 'Айдарбек Ахан', 2), (3, 'Алибаева Камила', 3),
  (4, 'Алькибай Имран', 4), (5, 'Альмамбетов Алан', 5), (6, 'Амангелді Әлишер', 6),
  (7, 'Бабатаев Алихан', 7), (8, 'Бабатаев Алибек', 8), (9, 'Байгабулов Ильяс', 9),
  (10, 'Дамирұлы Алиби', 10), (11, 'Зәрубек Нұрмаған', 11), (12, 'Темірбек Ертілек', 12)
on conflict (id) do nothing;

-- PIN учителя задаётся отдельно:
-- insert into public.teacher_secret(id, pin) values (1, 'ВАШ_PIN') on conflict (id) do update set pin = excluded.pin;
