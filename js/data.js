/* =====================================================================
 * Содержание урока: вопросы блица, задания практики, вопросы рефлексии.
 * Этот файл можно править: тексты, варианты ответов, формулы.
 * ===================================================================== */

const DEFAULT_TEAM_NAMES = { 1: 'НУЛИ', 2: 'ЕДИНИЦЫ' };
const DEFAULT_TEAM_TAGLINES = { 1: 'Команда логического нуля', 2: 'Команда логической единицы' };

// Ученики по умолчанию (учитель может изменить список на пульте)
const DEFAULT_STUDENTS = [
  "Агубаев Тамерлан", "Айдарбек Ахан", "Алибаева Камила", "Алькибай Имран",
  "Альмамбетов Алан", "Амангелді Әлишер", "Бабатаев Алихан", "Бабатаев Алибек",
  "Байгабулов Ильяс", "Дамирұлы Алиби", "Зәрубек Нұрмаған", "Темірбек Ертілек"
].map((name, i) => ({ id: i + 1, name, present: true }));

// Стикеры-аватары, выдаются случайно при входе
const EMOJI_POOL = ['🦊','🐼','🐯','🦁','🐸','🐙','🦄','🐲','🦉','🐺','🐨','🐵','🐧','🦖','🐳','🦋','🐝','🦈','🐱','🤖','👾','🚀','🐹','🦜'];

// ---------------------------------------------------------------------
// ЭТАП 2. ЛОГИЧЕСКИЙ БЛИЦ (8 вопросов). Правильный ответ: correctIndex
// в исходном списке; на экране варианты переставлены (см. QUIZ_LAYOUT),
// чтобы верный ответ не был всегда под буквой A.
// ---------------------------------------------------------------------
const QUIZ_QUESTIONS_RAW = [
            {
                id: 1,
                num: "01",
                category: "Элементы",
                points: 1,
                question: "Какую логическую операцию выполняет данный элемент?",
                options: ["Конъюнкция (И)", "Дизъюнкция (ИЛИ)", "Инверсия (НЕ)", "Импликация"],
                correctIndex: 0,
                explanation: "Символ «&» обозначает конъюнкцию (логическое умножение И). На выходе будет 1 только если на всех входах 1.",
                svg: `
                <svg viewBox="0 0 360 150" class="w-full max-w-[380px] h-auto">
                    <line x1="60" y1="50" x2="140" y2="50" stroke="#00f0ff" stroke-width="3"/>
                    <line x1="60" y1="100" x2="140" y2="100" stroke="#00f0ff" stroke-width="3"/>
                    <line x1="220" y1="75" x2="300" y2="75" stroke="#b537f2" stroke-width="3"/>
                    <rect x="140" y="30" width="80" height="90" rx="6" fill="#0f172a" stroke="#00f0ff" stroke-width="3"/>
                    <text x="180" y="88" fill="#ffffff" font-size="38" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">&amp;</text>
                    <text x="38" y="57" fill="#00f0ff" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">A</text>
                    <text x="38" y="107" fill="#00f0ff" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">B</text>
                    <text x="322" y="82" fill="#e879f9" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">F</text>
                </svg>`
            },
            {
                id: 2,
                num: "02",
                category: "Элементы",
                points: 1,
                question: "Какой сигнал появится на выходе F, если на вход подать A = 1?",
                options: ["0", "1", "Сигнал исчезнет", "Зависит от второго входа"],
                correctIndex: 0,
                explanation: "Кружочек на выходе обозначает инверсию (НЕ). Она меняет входной сигнал на противоположный: 1 превращается в 0.",
                svg: `
                <svg viewBox="0 0 380 140" class="w-full max-w-[400px] h-auto">
                    <line x1="90" y1="70" x2="155" y2="70" stroke="#00f0ff" stroke-width="3"/>
                    <line x1="241" y1="70" x2="300" y2="70" stroke="#b537f2" stroke-width="3"/>
                    <rect x="155" y="30" width="72" height="80" rx="6" fill="#0f172a" stroke="#00f0ff" stroke-width="3"/>
                    <circle cx="234" cy="70" r="7" fill="#0f172a" stroke="#b537f2" stroke-width="3"/>
                    <text x="191" y="81" fill="#ffffff" font-size="34" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">1</text>
                    <text x="48" y="77" fill="#00f0ff" font-size="21" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">A = 1</text>
                    <text x="336" y="77" fill="#e879f9" font-size="21" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">F = ?</text>
                </svg>`
            },
            {
                id: 3,
                num: "03",
                category: "Формула по схеме",
                points: 1,
                question: "Какое логическое выражение соответствует данной схеме?",
                options: ["¬A ∨ B", "¬(A ∨ B)", "¬A ∧ B", "A ∨ ¬B"],
                correctIndex: 0,
                explanation: "Сигнал A сначала проходит через инвертор (¬A), а затем объединяется с сигналом B в элементе ИЛИ (∨). Получаем выражение ¬A ∨ B.",
                svg: `
                <svg viewBox="0 0 500 165" class="w-full max-w-[500px] h-auto">
                    <!-- Вход A -> НЕ -->
                    <line x1="65" y1="55" x2="125" y2="55" stroke="#00f0ff" stroke-width="3"/>
                    <rect x="125" y="24" width="64" height="62" rx="6" fill="#0f172a" stroke="#00f0ff" stroke-width="3"/>
                    <circle cx="196" cy="55" r="7" fill="#0f172a" stroke="#00f0ff" stroke-width="3"/>
                    <text x="157" y="66" fill="#ffffff" font-size="30" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">1</text>
                    <!-- Выход НЕ -> ИЛИ -->
                    <polyline points="203,55 245,55 245,68 285,68" fill="none" stroke="#38bdf8" stroke-width="3"/>
                    <!-- Вход B -> ИЛИ -->
                    <line x1="65" y1="118" x2="285" y2="118" stroke="#00f0ff" stroke-width="3"/>
                    <!-- Элемент ИЛИ -->
                    <rect x="285" y="48" width="78" height="90" rx="6" fill="#0f172a" stroke="#b537f2" stroke-width="3"/>
                    <text x="324" y="105" fill="#ffffff" font-size="36" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">1</text>
                    <!-- Выход F -->
                    <line x1="363" y1="93" x2="430" y2="93" stroke="#b537f2" stroke-width="3"/>
                    <text x="42" y="62" fill="#00f0ff" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">A</text>
                    <text x="42" y="125" fill="#00f0ff" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">B</text>
                    <text x="454" y="100" fill="#e879f9" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">F</text>
                </svg>`
            },
            {
                id: 4,
                num: "04",
                category: "Таблицы истинности",
                points: 1,
                question: "В каком единственном случае логический элемент ИЛИ выдаст на выходе 0?",
                options: ["Когда на всех входах 0", "Когда на всех входах 1", "Когда входы разные (0 и 1)", "Когда хотя бы на одном входе 0"],
                correctIndex: 0,
                explanation: "Дизъюнкция (ИЛИ) возвращает 0 (ложь) только тогда, когда все входные сигналы одновременно равны 0.",
                svg: `
                <svg viewBox="0 0 360 150" class="w-full max-w-[380px] h-auto">
                    <line x1="60" y1="50" x2="140" y2="50" stroke="#00f0ff" stroke-width="3"/>
                    <line x1="60" y1="100" x2="140" y2="100" stroke="#00f0ff" stroke-width="3"/>
                    <line x1="220" y1="75" x2="300" y2="75" stroke="#b537f2" stroke-width="3"/>
                    <rect x="140" y="30" width="80" height="90" rx="6" fill="#0f172a" stroke="#b537f2" stroke-width="3"/>
                    <text x="180" y="88" fill="#ffffff" font-size="38" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">1</text>
                    <text x="38" y="57" fill="#00f0ff" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">A</text>
                    <text x="38" y="107" fill="#00f0ff" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">B</text>
                    <text x="322" y="82" fill="#e879f9" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">F</text>
                </svg>`
            },
            {
                id: 5,
                num: "05",
                category: "Чтение схем",
                points: 1,
                question: "Определите сигнал на выходе F для данной схемы при A = 1 и B = 0.",
                options: ["1", "0", "2", "Невозможно определить"],
                correctIndex: 0,
                explanation: "Сначала элемент И: 1 ∧ 0 = 0. Затем инвертор (НЕ) меняет 0 на 1. Ответ: 1.",
                svg: `
                <svg viewBox="0 0 500 150" class="w-full max-w-[500px] h-auto">
                    <line x1="85" y1="50" x2="145" y2="50" stroke="#00f0ff" stroke-width="3"/>
                    <line x1="85" y1="100" x2="145" y2="100" stroke="#00f0ff" stroke-width="3"/>
                    <rect x="145" y="30" width="76" height="90" rx="6" fill="#0f172a" stroke="#00f0ff" stroke-width="3"/>
                    <text x="183" y="88" fill="#ffffff" font-size="36" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">&amp;</text>
                    <line x1="221" y1="75" x2="290" y2="75" stroke="#38bdf8" stroke-width="3"/>
                    <rect x="290" y="38" width="68" height="74" rx="6" fill="#0f172a" stroke="#b537f2" stroke-width="3"/>
                    <circle cx="365" cy="75" r="7" fill="#0f172a" stroke="#b537f2" stroke-width="3"/>
                    <text x="324" y="86" fill="#ffffff" font-size="32" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">1</text>
                    <line x1="372" y1="75" x2="425" y2="75" stroke="#b537f2" stroke-width="3"/>
                    <text x="44" y="57" fill="#00f0ff" font-size="20" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">A = 1</text>
                    <text x="44" y="107" fill="#00f0ff" font-size="20" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">B = 0</text>
                    <text x="462" y="82" fill="#e879f9" font-size="20" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">F = ?</text>
                </svg>`
            },
            {
                id: 6,
                num: "06",
                category: "Чтение схем",
                points: 1,
                question: "Какой сигнал будет на выходе F, если A = 0, B = 1, C = 1?",
                options: ["1", "0", "Зависит от А", "Ошибка подключения"],
                correctIndex: 0,
                explanation: "Первый элемент ИЛИ: 0 ∨ 1 = 1. Второй элемент И: 1 ∧ 1 = 1. На выходе F = 1.",
                svg: `
                <svg viewBox="0 0 520 175" class="w-full max-w-[520px] h-auto">
                    <!-- Входы A, B в ИЛИ -->
                    <line x1="85" y1="40" x2="145" y2="40" stroke="#00f0ff" stroke-width="3"/>
                    <line x1="85" y1="84" x2="145" y2="84" stroke="#00f0ff" stroke-width="3"/>
                    <rect x="145" y="22" width="74" height="80" rx="6" fill="#0f172a" stroke="#00f0ff" stroke-width="3"/>
                    <text x="182" y="74" fill="#ffffff" font-size="34" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">1</text>
                    <!-- Выход ИЛИ -> верхний вход И -->
                    <polyline points="219,62 260,62 260,82 300,82" fill="none" stroke="#38bdf8" stroke-width="3"/>
                    <!-- Вход C -> нижний вход И -->
                    <line x1="85" y1="132" x2="300" y2="132" stroke="#00f0ff" stroke-width="3"/>
                    <!-- Элемент И -->
                    <rect x="300" y="64" width="76" height="86" rx="6" fill="#0f172a" stroke="#b537f2" stroke-width="3"/>
                    <text x="338" y="119" fill="#ffffff" font-size="34" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">&amp;</text>
                    <!-- Выход F -->
                    <line x1="376" y1="107" x2="435" y2="107" stroke="#b537f2" stroke-width="3"/>
                    <text x="44" y="47" fill="#00f0ff" font-size="19" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">A = 0</text>
                    <text x="44" y="91" fill="#00f0ff" font-size="19" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">B = 1</text>
                    <text x="44" y="139" fill="#00f0ff" font-size="19" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">C = 1</text>
                    <text x="475" y="114" fill="#e879f9" font-size="20" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">F = ?</text>
                </svg>`
            },
            {
                id: 7,
                num: "07",
                category: "Формула по схеме",
                points: 1,
                question: "Какому логическому выражению соответствует эта схема?",
                options: ["F = (¬A) ∧ B", "F = ¬(A ∧ B)", "F = (¬A) ∨ B", "F = A ∧ (¬B)"],
                correctIndex: 0,
                explanation: "Инверсия применяется только к сигналу A, а затем результат объединяется с B через элемент И (&).",
                svg: `
                <svg viewBox="0 0 500 165" class="w-full max-w-[500px] h-auto">
                    <!-- Вход A -> НЕ -->
                    <line x1="65" y1="55" x2="125" y2="55" stroke="#00f0ff" stroke-width="3"/>
                    <rect x="125" y="24" width="64" height="62" rx="6" fill="#0f172a" stroke="#00f0ff" stroke-width="3"/>
                    <circle cx="196" cy="55" r="7" fill="#0f172a" stroke="#00f0ff" stroke-width="3"/>
                    <text x="157" y="66" fill="#ffffff" font-size="30" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">1</text>
                    <!-- Выход НЕ -> И -->
                    <polyline points="203,55 245,55 245,68 285,68" fill="none" stroke="#38bdf8" stroke-width="3"/>
                    <!-- Вход B -> И -->
                    <line x1="65" y1="118" x2="285" y2="118" stroke="#00f0ff" stroke-width="3"/>
                    <!-- Элемент И -->
                    <rect x="285" y="48" width="78" height="90" rx="6" fill="#0f172a" stroke="#b537f2" stroke-width="3"/>
                    <text x="324" y="105" fill="#ffffff" font-size="36" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">&amp;</text>
                    <!-- Выход F -->
                    <line x1="363" y1="93" x2="430" y2="93" stroke="#b537f2" stroke-width="3"/>
                    <text x="42" y="62" fill="#00f0ff" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">A</text>
                    <text x="42" y="125" fill="#00f0ff" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">B</text>
                    <text x="454" y="100" fill="#e879f9" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">F</text>
                </svg>`
            },
            {
                id: 8,
                num: "08",
                category: "Анализ схемы",
                points: 1,
                question: "При каком наборе входных сигналов (A, B, C) на выходе F получится 0?",
                options: ["A = 1, B = 0, C = 0", "A = 1, B = 1, C = 0", "A = 0, B = 0, C = 1", "A = 0, B = 1, C = 1"],
                correctIndex: 0,
                explanation: "Чтобы на выходе элемента ИЛИ (1) получился 0, оба его входа должны быть равны 0. Значит, C = 0, а на выходе элемента И (&) тоже должен быть 0 — это выполняется при A = 1 и B = 0.",
                svg: `
                <svg viewBox="0 0 520 175" class="w-full max-w-[520px] h-auto">
                    <!-- Входы A, B в И -->
                    <line x1="65" y1="40" x2="135" y2="40" stroke="#00f0ff" stroke-width="3"/>
                    <line x1="65" y1="84" x2="135" y2="84" stroke="#00f0ff" stroke-width="3"/>
                    <rect x="135" y="22" width="76" height="80" rx="6" fill="#0f172a" stroke="#00f0ff" stroke-width="3"/>
                    <text x="173" y="74" fill="#ffffff" font-size="34" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">&amp;</text>
                    <!-- Выход И -> верхний вход ИЛИ -->
                    <polyline points="211,62 255,62 255,82 295,82" fill="none" stroke="#38bdf8" stroke-width="3"/>
                    <!-- Вход C -> нижний вход ИЛИ -->
                    <line x1="65" y1="132" x2="295" y2="132" stroke="#00f0ff" stroke-width="3"/>
                    <!-- Элемент ИЛИ -->
                    <rect x="295" y="64" width="76" height="86" rx="6" fill="#0f172a" stroke="#b537f2" stroke-width="3"/>
                    <text x="333" y="119" fill="#ffffff" font-size="34" font-weight="800" font-family="Montserrat, sans-serif" text-anchor="middle">1</text>
                    <!-- Выход F -->
                    <line x1="371" y1="107" x2="435" y2="107" stroke="#b537f2" stroke-width="3"/>
                    <text x="42" y="47" fill="#00f0ff" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">A</text>
                    <text x="42" y="91" fill="#00f0ff" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">B</text>
                    <text x="42" y="139" fill="#00f0ff" font-size="22" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">C</text>
                    <text x="472" y="114" fill="#e879f9" font-size="21" font-weight="700" font-family="Inter, sans-serif" text-anchor="middle">F = 0</text>
                </svg>`
            }
        ];


// Порядок вариантов на экране для каждого вопроса (индексы исходного списка)
const QUIZ_LAYOUT = {
  1: [1, 0, 2, 3], 2: [1, 2, 0, 3], 3: [1, 2, 3, 0], 4: [0, 1, 2, 3],
  5: [1, 2, 0, 3], 6: [1, 0, 2, 3], 7: [1, 2, 3, 0], 8: [2, 1, 0, 3]
};
const QUIZ_QUESTIONS = QUIZ_QUESTIONS_RAW.map(q => {
  const order = QUIZ_LAYOUT[q.id] || [0, 1, 2, 3];
  return { ...q, options: order.map(i => q.options[i]), correctIndex: order.indexOf(q.correctIndex) };
});
const QUIZ_SECONDS = 20;

// ---------------------------------------------------------------------
// ЭТАП 3. ПРАКТИКА: собрать схему в конструкторе.
// У каждой команды свой вариант. fn — эталон, по которому проверяется схема.
// ---------------------------------------------------------------------
const PRACTICE_TASKS = [
  {
    id: 1, points: 1, title: 'Схема по формуле',
    variants: {
      1: { inputs: ['A', 'B'], formula: 'F = (A ∨ B) ∨ (A ∧ B)', fn: (A, B) => (A || B) || (A && B) },
      2: { inputs: ['A', 'B'], formula: 'F = (A ∨ B) ∧ (A ∧ B)', fn: (A, B) => (A || B) && (A && B) }
    }
  },
  {
    id: 2, points: 2, title: 'Сложная формула',
    variants: {
      1: { inputs: ['A', 'B', 'C'], formula: 'F = ¬((A ∧ B) ∨ (¬B ∧ ¬C))', fn: (A, B, C) => !((A && B) || (!B && !C)) },
      2: { inputs: ['A', 'B', 'C'], formula: 'F = ¬((A ∨ B) ∧ (¬A ∨ C))', fn: (A, B, C) => !((A || B) && (!A || C)) }
    }
  },
  {
    id: 3, points: 1, title: 'Схема по таблице истинности',
    variants: {
      1: { inputs: ['A', 'B'], table: true, formula: 'Собери схему по таблице', fn: (A, B) => A && !B },
      2: { inputs: ['A', 'B'], table: true, formula: 'Собери схему по таблице', fn: (A, B) => !A && B }
    }
  }
];

// ---------------------------------------------------------------------
// ЭТАП 5. РЕФЛЕКСИЯ-ГОНКА: 10 вопросов, +1 шаг за верный ответ.
// ---------------------------------------------------------------------
const RACE_QUESTIONS = [
  { q: 'Какой элемент выдаёт 1, только если на ВСЕХ входах 1?', options: ['ИЛИ', 'И', 'НЕ', 'Такого нет'], correct: 1 },
  { q: 'Как называется логическое отрицание?', options: ['Конъюнкция', 'Дизъюнкция', 'Инверсия', 'Импликация'], correct: 2 },
  { q: 'Элемент с символом «1» и двумя входами — это…', options: ['ИЛИ', 'И', 'НЕ', 'Повторитель'], correct: 0 },
  { q: 'Чему равно ¬(1 ∧ 0)?', options: ['0', 'Нельзя вычислить', '2', '1'], correct: 3 },
  { q: 'Чему равно 0 ∨ 0 ∨ 1?', options: ['0', '1', '3', 'Зависит от порядка'], correct: 1 },
  { q: 'Сколько строк в таблице истинности для 3 переменных?', options: ['6', '3', '8', '9'], correct: 2 },
  { q: 'Чему всегда равно A ∧ ¬A?', options: ['0', '1', 'A', '¬A'], correct: 0 },
  { q: 'Что означает кружок на выходе логического элемента?', options: ['Усиление сигнала', 'Инверсию', 'Заземление', 'Задержку'], correct: 1 },
  { q: 'Какая операция выполняется первой в A ∨ B ∧ C?', options: ['∨ (ИЛИ)', 'Слева направо', 'Неважно', '∧ (И)'], correct: 3 },
  { q: 'F = ¬A ∨ B. Чему равно F при A = 1, B = 0?', options: ['1', '0', 'A', 'Ошибка'], correct: 1 }
];
// Зоны гонки по числу верных ответов
const RACE_ZONES = [
  { key: 'red', min: 0, max: 4, label: 'Красная зона', hint: 'Повторим тему ещё раз', color: '#f43f5e' },
  { key: 'yellow', min: 5, max: 7, label: 'Жёлтая зона', hint: 'Нужно чуть больше практики', color: '#facc15' },
  { key: 'green', min: 8, max: 10, label: 'Зелёная зона', hint: 'Тема освоена отлично!', color: '#22c55e' }
];
function raceZone(score) { return RACE_ZONES.find(z => score >= z.min && score <= z.max) || RACE_ZONES[0]; }

// ---------------------------------------------------------------------
// Общая логика подсчёта баллов (используют и пульт, и страница ученика)
// ---------------------------------------------------------------------
function teamName(state, t) { return (state && state['team' + t + '_name']) || DEFAULT_TEAM_NAMES[t]; }

function teamMembers(D, t) { return D.students.filter(s => s.team === t && s.present); }

function practiceProgress(D) {
  // Для каждой команды и задания: сколько решили, сколько нужно, засчитано ли и когда
  const res = { 1: {}, 2: {} };
  [1, 2].forEach(t => {
    const members = teamMembers(D, t);
    const need = Math.max(1, Math.ceil(members.length / 2));
    PRACTICE_TASKS.forEach(task => {
      const solvedSubs = D.submissions
        .filter(s => s.task_id === task.id && s.correct && members.some(m => m.id === s.student_id))
        .sort((a, b) => String(a.solved_at).localeCompare(String(b.solved_at)));
      const earned = members.length > 0 && solvedSubs.length >= need;
      res[t][task.id] = {
        solved: solvedSubs.length, need, total: members.length, earned,
        earnedAt: earned ? solvedSubs[need - 1].solved_at : null,
        points: earned ? task.points : 0
      };
    });
    res[t].allDone = PRACTICE_TASKS.every(task => res[t][task.id].earned);
    res[t].doneAt = res[t].allDone ? PRACTICE_TASKS.map(task => res[t][task.id].earnedAt).sort().pop() : null;
  });
  if (res[1].allDone && res[2].allDone) res.first = res[1].doneAt <= res[2].doneAt ? 1 : 2;
  else if (res[1].allDone) res.first = 1;
  else if (res[2].allDone) res.first = 2;
  else res.first = null;
  return res;
}

function computeScores(D) {
  const st = D.lesson || {};
  const qr = st.quiz_results || {};
  const pp = practiceProgress(D);
  const out = {};
  [1, 2].forEach(t => {
    const quiz = Object.values(qr).filter(r => r && r[t] === true).length;
    const practice = PRACTICE_TASKS.reduce((s, task) => s + pp[t][task.id].points, 0);
    const bonus = (st.bonus && st.bonus[t]) || 0;
    out[t] = { quiz, practice, bonus, total: quiz + practice + bonus };
  });
  out.practice = pp;
  return out;
}

function raceScore(D, studentId) {
  return D.race.filter(r => r.student_id === studentId && r.correct).length;
}
function raceAnswered(D, studentId) {
  return D.race.filter(r => r.student_id === studentId).length;
}

// Итог голосования команды по вопросу блица
function teamVoteSummary(D, qid, t) {
  const members = teamMembers(D, t);
  const counts = [0, 0, 0, 0];
  D.votes.filter(v => v.question_id === qid && members.some(m => m.id === v.student_id))
    .forEach(v => { if (v.option >= 0 && v.option < 4) counts[v.option]++; });
  const max = Math.max(...counts);
  const leaders = counts.map((c, i) => c === max ? i : -1).filter(i => i >= 0);
  const majority = max === 0 ? null : (leaders.length === 1 ? leaders[0] : 'tie');
  return { counts, majority, voted: counts.reduce((a, b) => a + b, 0), total: members.length };
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
