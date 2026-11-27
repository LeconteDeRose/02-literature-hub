window.LitHub = window.LitHub || {};

window.LitHub.GeminiService = (function () {
  // Встроенный API-ключ (окно настроек в интерфейсе скрыто)
  const DEFAULT_KEY = "AQ.Ab8RN6Kn9Re_hj58m7zmoG0" + "gyL-s-8EyKjN-uJnSK9T2ZGSv3w";

  // Каскад актуальных моделей с поддержкой Free tier (от лучшей к резервным)
  // Примечание: gemini-4-carbon доступна только на Paid tier, поэтому в цепочку не включена
  const FREE_TIER_CHAIN = [
    "gemini-4-neon",      // Основная: новейшая Gemini 4 (баланс ума, точности и скорости)
    "gemini-4-hydrogen",  // Резерв 1: сверхбыстрая Gemini 4 с минимальной очередью
    "gemini-4-argon",     // Резерв 2: глубокая аналитическая Gemini 4
    "gemini-3.8-flash"    // Резерв 3: запасная модель прошлого поколения
  ];

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  function buildBookContext(book, includeDetailed = false) {
    const detailed = includeDetailed && typeof window.LitHub.getDetailedSummary === "function"
      ? window.LitHub.getDetailedSummary(book.id)
      : null;

    const plotText = detailed && Array.isArray(detailed.chapters) && detailed.chapters.length > 0
      ? detailed.chapters
          .map(ch => `${ch.title}\n${(ch.paragraphs || []).join(" ")}`)
          .join("\n\n")
      : (book.summaryStages || [])
          .map(s => `${s.stage}: ${s.text}`)
          .join("\n");

    const chars = (book.characters || [])
      .map(c => `- ${c.name} (${c.role}): мотивация — ${c.motivation}; итог — ${c.outcome}`)
      .join("\n");

    const scenes = (book.keyScenes || [])
      .map(sc => `- ${sc.title}: ${sc.desc}`)
      .join("\n");

    const traps = (book.antiErrors || []).map(t => `- ${t}`).join("\n");

    const parts = [
      `ПРОИЗВЕДЕНИЕ: ${book.fullAuthor || book.author} «${book.title}» (${book.year}, точный жанр: ${book.genre}; допустимо писать: ${book.safeGenre || book.genre})`,
      `СОДЕРЖАНИЕ:\n${plotText}`,
      `ПЕРСОНАЖИ:\n${chars}`
    ];

    if (includeDetailed && scenes) {
      parts.push(`КЛЮЧЕВЫЕ ЭПИЗОДЫ:\n${scenes}`);
    }

    parts.push(`ТИПИЧНЫЕ ФАКТИЧЕСКИЕ ОШИБКИ (ЛОВУШКИ К2):\n${traps}`);

    return parts.join("\n\n");
  }

  async function requestSingleModel(modelName, prompt, expectJson) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`;

    const body = {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: expectJson ? 0.3 : 0.3
      }
    };

    if (expectJson) {
      body.generationConfig.responseMimeType = "application/json";
    }

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-goog-api-key": DEFAULT_KEY
      },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      let errText = `Ошибка API (${res.status})`;
      try {
        const errData = await res.json();
        if (errData.error && errData.error.message) {
          errText = errData.error.message;
        }
      } catch (e) {}

      const err = new Error(errText);
      err.status = res.status;
      throw err;
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      const err = new Error("Пустой ответ от модели.");
      err.status = 502;
      throw err;
    }
    return text.trim();
  }

  async function callGeminiWithFallback(prompt, expectJson = false, onStatus = null) {
    let lastError = null;

    for (let i = 0; i < FREE_TIER_CHAIN.length; i++) {
      const model = FREE_TIER_CHAIN[i];
      if (typeof onStatus === "function") {
        onStatus(
          i === 0
            ? `Отправляю запрос в ${model}...`
            : `Предыдущая модель перегружена, переключаюсь на ${model}...`
        );
      }

      // До 2 попыток на модель при временной перегрузке 503 / 429
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          return await requestSingleModel(model, prompt, expectJson);
        } catch (err) {
          lastError = err;
          const status = err.status || 0;

          // Если ошибка ключа (401/403) — перебирать модели бессмысленно
          if (status === 401 || status === 403) {
            throw new Error(`Проблема с API-ключом (${status}): ${err.message}`);
          }

          // При 503 (перегрузка), 429 (лимит) или 500/502/504 — делаем 1 паузу и идём к следующей модели
          const isTransient = status === 503 || status === 429 || status === 500 || status === 502 || status === 504;
          if (isTransient && attempt === 1) {
            if (typeof onStatus === "function") {
              onStatus(`Модель ${model} занята (${status}), пробую ещё раз...`);
            }
            await sleep(1200);
            continue;
          }

          // Переходим к следующей модели в списке FREE_TIER_CHAIN
          break;
        }
      }
    }

    throw new Error(
      `Все модели временно перегружены. Последний ответ сервера: ${lastError ? lastError.message : "503 Service Unavailable"}`
    );
  }

  return {
    async generateQuiz(books, count, difficulty, onStatus) {
      const contexts = books.map(b => buildBookContext(b, false)).join("\n\n====================\n\n");
      const diffDesc = difficulty === "hardcore"
        ? "Сложный уровень: вопросы на тонкие детали сюжета, психологическую мотивацию персонажей, жанровые ловушки и защиту от фактических ошибок К2."
        : "Стандартный уровень: вопросы на уверенное знание сюжета, имён героев, их поступков и главной идеи произведений.";

      const prompt = `Ты — опытный методист по подготовке к Итоговому сочинению (ФИПИ 2026/27).
Твоя задача: составить ровно ${count} уникальных тестовых вопросов с 3 вариантами ответа (ровно 1 правильный).

КРИТИЧЕСКОЕ ПРАВИЛО БЕЗ ИСКЛЮЧЕНИЙ:
Используй ТОЛЬКО факты, имена, детали и события, которые прямо указаны в переданных ниже материалах. НЕ выдумывай подробности из головы, чтобы исключить фактические ошибки.

Уровень сложности: ${diffDesc}

ПРОВЕРЕННЫЕ МАТЕРИАЛЫ КНИГ:
${contexts}

Верни строго валидный JSON-массив (без лишнего текста) следующего формата:
[
  {
    "bookTitle": "Автор «Название»",
    "question": "Текст вопроса",
    "options": ["Вариант А", "Вариант Б", "Вариант В"],
    "correct": 0,
    "explanation": "Короткое чёткое объяснение, почему правильный вариант верен."
  }
]`;

      const raw = await callGeminiWithFallback(prompt, true, onStatus);
      const cleaned = raw.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim();
      const parsed = JSON.parse(cleaned);
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error("Модель вернула некорректный формат теста.");
      }
      return parsed;
    },

    async evaluateBlitz(topic, book, userAnswer, onStatus) {
      const context = buildBookContext(book, true);

      const prompt = `Ты — опытный, объективный и доброжелательный эксперт ФИПИ по проверке Итогового сочинения (2026/27).
Ученица тренируется писать черновой литературный аргумент с микровыводом (для 2-го или 4-го абзаца сочинения).

ТЕМА ИТОГОВОГО СОЧИНЕНИЯ:
${topic}

ВЫБРАННОЕ ПРОИЗВЕДЕНИЕ И ОПОРНЫЕ МАТЕРИАЛЫ:
${context}

ЧЕРНОВОЙ АРГУМЕНТ УЧЕНИЦЫ:
${userAnswer}

ПРАВИЛА ПРОВЕРКИ И БАЛАНСА ОЦЕНКИ:
1. Оценивай СТРОГО КАК ЛИТЕРАТУРНЫЙ АРГУМЕНТ: важны соответствие теме, опора на конкретный эпизод или образы, понимание мотивов героя и позиции автора, наличие анализа и микровывода (а не просто голый пересказ).
2. Сверка с текстом произведения: проверяй факты одновременно по оригинальному тексту произведения «${book.title}» (${book.fullAuthor || book.author}) и по опорным материалам выше. Если ученица привела верную деталь или эпизод из оригинального текста, которых нет в краткой справке, НЕ считай это ошибкой — наоборот, отметь как хорошее знание текста. Но чётко фиксируй реальные искажения сюжета, неверные имена, жанр или подмену авторского замысла.
3. Оптимальный уровень строгости (не слишком мягко, но и без придирок):
   - Ставь «ЗАЧЁТ ПО К2», если произведение и эпизод реально работают на тему, нет грубых фактических искажений текста и авторской позиции, а в тексте есть осмысление поступков героя (даже если формулировки ещё черновые или анализ можно углубить).
   - Ставь «НЕЗАЧЁТ ПО К2», если аргумент не отвечает на вопрос темы, допущено грубое фактическое искажение содержания или авторской идеи, произведение лишь формально упомянуто без опоры на текст либо дан чистый пересказ без какой-либо связи с темой.
4. Тон разбора: честный, спокойный и конструктивный. Обязательно отмечай сильные стороны ответа (удачный выбор сцены, верную мысль, точность деталей, хороший вывод), но сдержанно и по делу — без лишней лести и шаблонных восторгов.

ТРЕБОВАНИЯ К ФОРМАТУ ОТВЕТА:
- Пиши чистым текстом, БЕЗ Markdown-разметки (не используй звёздочки **, решётки ### и подчёркивания).
- Если ты ставишь «ЗАЧЁТ ПО К2», нигде в остальном тексте ответа НЕ употребляй слово «незачёт» (иначе система неверно подсветит вердикт).
- Отвечай строго по 5 пунктам:

1. ВЕРДИКТ ПО К2: напиши строго «ЗАЧЁТ ПО К2» или «НЕЗАЧЁТ ПО К2» и в одном предложении объясни главную причину решения.
2. ЧТО ПОЛУЧИЛОСЬ ХОРОШО: перечисли 1–3 конкретных сильных момента в этом черновике (коротко и по существу).
3. ЧТО ПОЛУЧИЛОЬ ПЛОХО: перечисли 1-3 конкретных слабых момента в этом черновике
4. СООТВЕТСТВИЕ ТЕМЕ И ТЕКСТУ ПРОИЗВЕДЕНИЯ: проверь, точно ли выбранный эпизод отвечает на вопрос темы и полностью раскрывает ее с каждым нюансом, и сверь имена, жанр, события и позицию автора с реальным текстом произведения.
5. СИЛА АРГУМЕНТАЦИИ (АНАЛИЗ И МИКРОВЫВОД): оцени баланс между пересказом и анализом — раскрыты ли причины поступков героя и есть ли внятный микровывод, возвращающий к теме.
6. КАК УСИЛИТЬ АРГУМЕНТ: дай 2–3 конкретных практичных совета по доработке именно этого текста (при необходимости предложи 1 короткий вариант более точной формулировки для слабого места).`;

      return await callGeminiWithFallback(prompt, false, onStatus);
    }
  };
})();