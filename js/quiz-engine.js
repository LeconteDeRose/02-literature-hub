window.LitHub = window.LitHub || {};

window.LitHub.QuizEngine = (function () {
  let currentMode = "static-facts";

  // Общий интерактивный движок прохождения теста (и для статики, и для Gemini)
  function runInteractiveQuiz(containerEl, questions, titleLabel) {
    if (!questions || questions.length === 0) {
      containerEl.innerHTML = `<p class="muted">Для выбранного фильтра вопросов пока нет. Попробуйте переключить охват на «Все доступные книги».</p>`;
      return;
    }

    let idx = 0;
    let score = 0;

    function draw() {
      if (idx >= questions.length) {
        window.LitHub.Store.recordQuizResult(score, questions.length);
        window.LitHub.Dashboard.render();
        const pct = Math.round((score / questions.length) * 100);
        containerEl.innerHTML = `
          <div class="quiz-feedback" style="background: ${pct >= 75 ? "var(--accent-soft)" : "var(--primary-soft)"};">
            <h3 style="margin-bottom: 6px;">Тест завершён: ${score} из ${questions.length} (${pct}%)</h3>
            <p class="muted" style="margin-bottom: 12px;">
              ${pct >= 80
                ? "Уверенный результат! Факты и логика аргументации держатся крепко."
                : "Есть пробелы — обрати внимание на разбор ошибок и загляни в карточки книг."}
            </p>
            <button id="q-replay-btn" class="btn-primary">Запустить новую подборку</button>
          </div>
        `;
        document.getElementById("q-replay-btn").addEventListener("click", () => {
          if (currentMode.startsWith("static")) {
            startStaticQuiz();
          } else {
            document.getElementById("ai-gen-start-btn").click();
          }
        });
        return;
      }

      const q = questions[idx];
      containerEl.innerHTML = `
        <div class="quiz-question-box">
          <div class="quiz-q-header">
            <span class="pill">${window.LitHub.escapeHtml(titleLabel)} • Вопрос ${idx + 1} из ${questions.length}</span>
            ${q.bookTitle ? `<span class="badge-muted">${window.LitHub.escapeHtml(q.bookTitle)}</span>` : ""}
          </div>
          ${q.quote ? `<div class="quiz-quote">${window.LitHub.escapeHtml(q.quote)}</div>` : ""}
          <p class="quiz-q-text">${window.LitHub.escapeHtml(q.question)}</p>
          <div class="quiz-options">
            ${q.options.map((opt, i) => `<button class="quiz-opt" data-opt="${i}">${window.LitHub.escapeHtml(opt)}</button>`).join("")}
          </div>
          <div id="q-active-fb"></div>
        </div>
      `;

      const btns = containerEl.querySelectorAll(".quiz-opt");
      btns.forEach(btn => {
        btn.addEventListener("click", () => {
          const chosen = Number(btn.dataset.opt);
          btns.forEach(b => b.disabled = true);
          if (chosen === q.correct) {
            btn.classList.add("correct");
            score += 1;
          } else {
            btn.classList.add("wrong");
            if (btns[q.correct]) btns[q.correct].classList.add("correct");
          }
          document.getElementById("q-active-fb").innerHTML = `
            <div class="quiz-feedback">
              <p style="margin-bottom: 10px;">${window.LitHub.escapeHtml(q.explanation)}</p>
              <button id="q-next-btn" class="btn-primary">${idx + 1 < questions.length ? "Следующий вопрос →" : "Завершить тест"}</button>
            </div>
          `;
          document.getElementById("q-next-btn").addEventListener("click", () => {
            idx += 1;
            draw();
          });
        });
      });
    }

    draw();
  }

  function startStaticQuiz() {
    const scope = document.getElementById("quiz-scope-select").value;
    const studiedSet = new Set(window.LitHub.Store.getStudiedIds());
    const books = window.LitHub.getBooks();
    const stageEl = document.getElementById("quiz-stage");

    let pool = [];
    let label = "";

    if (currentMode === "static-facts") {
      label = "Сюжет и герои";
      books
        .filter(b => scope === "all" || studiedSet.has(b.id))
        .forEach(book => {
          (book.miniQuiz || []).forEach(q => {
            pool.push({ ...q, bookTitle: `${book.author} «${book.title}»` });
          });
        });
    } else if (currentMode === "static-topics") {
      label = "Подбор под тему ФИПИ";
      pool = (window.LitHub.TOPIC_MATCH_QUIZ || []).filter(q => {
        if (scope === "all") return true;
        return (q.bookIds || []).some(id => studiedSet.has(id));
      });
    } else if (currentMode === "static-traps") {
      label = "Детектор ошибок К2";
      pool = (window.LitHub.ERROR_DETECTOR_QUIZ || []).filter(q => {
        if (scope === "all") return true;
        return (q.bookIds || []).some(id => studiedSet.has(id));
      });
    }

    const selected = window.LitHub.shuffle(pool).slice(0, 10);
    runInteractiveQuiz(stageEl, selected, label);
  }

  function populateAiSelectors() {
    const books = window.LitHub.getBooks();

    const genSel = document.getElementById("ai-gen-book-select");
    genSel.innerHTML = `
      <option value="studied">По всем изученным книгам</option>
      <option value="all">По случайным книгам из базы</option>
    ` + books.map(b =>
      `<option value="${b.id}">Только: ${window.LitHub.escapeHtml(b.author)} «${window.LitHub.escapeHtml(b.title)}»</option>`
    ).join("");

    const blitzBookSel = document.getElementById("ai-blitz-book-select");
    blitzBookSel.innerHTML = books.length
      ? books.map(b => `<option value="${b.id}">${window.LitHub.escapeHtml(b.author)} — «${window.LitHub.escapeHtml(b.title)}»</option>`).join("")
      : `<option value="">Нет загруженных книг</option>`;

    const topicSel = document.getElementById("ai-blitz-topic-select");
    if (topicSel.options.length === 0) {
      topicSel.innerHTML = (window.LitHub.BLITZ_TOPICS || [])
        .map(t => `<option value="${window.LitHub.escapeHtml(t)}">${window.LitHub.escapeHtml(t)}</option>`)
        .join("");
      updateBlitzTopicCard();
    }
  }

  function updateBlitzTopicCard() {
    const sel = document.getElementById("ai-blitz-topic-select");
    document.getElementById("ai-blitz-topic-display").textContent = sel.value || "";
  }

  async function handleAiGenerate() {
    const stageEl = document.getElementById("ai-gen-stage");
    const btn = document.getElementById("ai-gen-start-btn");
    const bookChoice = document.getElementById("ai-gen-book-select").value;
    const count = Number(document.getElementById("ai-gen-count").value);
    const difficulty = document.getElementById("ai-gen-difficulty").value;

    const allBooks = window.LitHub.getBooks();
    const studiedSet = new Set(window.LitHub.Store.getStudiedIds());

    let targetBooks = [];
    if (bookChoice === "studied") {
      targetBooks = window.LitHub.shuffle(allBooks.filter(b => studiedSet.has(b.id))).slice(0, 4);
      if (targetBooks.length === 0) {
        stageEl.innerHTML = `<div class="quiz-feedback">У вас пока нет отмеченных как изученные книг. Выберите конкретную книгу или вариант «По случайным книгам из базы».</div>`;
        return;
      }
    } else if (bookChoice === "all") {
      targetBooks = window.LitHub.shuffle(allBooks).slice(0, 4);
    } else {
      const b = window.LitHub.getBookById(bookChoice);
      if (b) targetBooks = [b];
    }

    if (targetBooks.length === 0) {
      stageEl.innerHTML = `<div class="quiz-feedback">Сначала добавьте файлы книг в папку <code>data/books/</code>.</div>`;
      return;
    }

    btn.disabled = true;
    btn.textContent = "Генерирую вопросы...";
    stageEl.innerHTML = `<p class="muted">Отправляю проверенные паспорта книг в Gemini API и собираю тест...</p>`;

    try {
      const questions = await window.LitHub.GeminiService.generateQuiz(
        targetBooks,
        count,
        difficulty,
        msg => {
          stageEl.innerHTML = `<p class="muted">${window.LitHub.escapeHtml(msg)}</p>`;
        }
      );
      runInteractiveQuiz(stageEl, questions, "Gemini AI Тест");
    } catch (err) {
      stageEl.innerHTML = `<div class="anti-error-box"><h4>Ошибка генерации</h4><p>${window.LitHub.escapeHtml(err.message)}</p></div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = "Сгенерировать новый тест";
    }
  }

  async function handleAiBlitzCheck() {
    const topic = document.getElementById("ai-blitz-topic-select").value;
    const bookId = document.getElementById("ai-blitz-book-select").value;
    const answer = document.getElementById("ai-blitz-answer").value.trim();
    const fbEl = document.getElementById("ai-blitz-feedback");
    const btn = document.getElementById("ai-blitz-check-btn");

    const book = window.LitHub.getBookById(bookId);
    if (!book) {
      window.LitHub.App.showToast("Выберите произведение из списка");
      return;
    }
    if (answer.length < 30) {
      window.LitHub.App.showToast("Напишите хотя бы 2–3 осмысленных предложения");
      return;
    }

    btn.disabled = true;
    btn.textContent = "Эксперт проверяет...";
    fbEl.innerHTML = `<div class="ai-report">Идёт строгая проверка аргумента по критериям ФИПИ К1 и К2...</div>`;

    try {
      const report = await window.LitHub.GeminiService.evaluateBlitz(
        topic,
        book,
        answer,
        msg => {
          fbEl.innerHTML = `<div class="ai-report">${window.LitHub.escapeHtml(msg)}</div>`;
        }
      );
      const isFail = /НЕЗАЧЁТ|НЕЗАЧЕТ/i.test(report);
      fbEl.innerHTML = `<div class="ai-report ${isFail ? "verdict-fail" : "verdict-pass"}">${window.LitHub.escapeHtml(report)}</div>`;
    } catch (err) {
      fbEl.innerHTML = `<div class="anti-error-box" style="margin-top: 14px;"><h4>Ошибка проверки</h4><p>${window.LitHub.escapeHtml(err.message)}</p></div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = "Проверить аргумент через Gemini";
    }
  }

  function switchMode(mode) {
    currentMode = mode;
    document.querySelectorAll(".quiz-mode-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.qmode === mode);
    });

    const isStatic = mode.startsWith("static");
    document.getElementById("quiz-static-panel").classList.toggle("hidden", !isStatic);
    document.getElementById("quiz-ai-gen-panel").classList.toggle("hidden", mode !== "ai-generator");
    document.getElementById("quiz-ai-blitz-panel").classList.toggle("hidden", mode !== "ai-blitz");

    if (isStatic) {
      document.getElementById("quiz-stage").innerHTML = `<p class="muted">Выбран режим. Нажми «Начать тест», чтобы получить подборку вопросов.</p>`;
    }
  }

  function init() {
    populateAiSelectors();

    document.querySelectorAll(".quiz-mode-btn").forEach(btn => {
      btn.addEventListener("click", () => switchMode(btn.dataset.qmode));
    });

    document.getElementById("quiz-start-btn").addEventListener("click", startStaticQuiz);
    document.getElementById("ai-gen-start-btn").addEventListener("click", handleAiGenerate);
    document.getElementById("ai-blitz-topic-select").addEventListener("change", updateBlitzTopicCard);
    document.getElementById("ai-blitz-random-btn").addEventListener("click", () => {
      const sel = document.getElementById("ai-blitz-topic-select");
      const r = Math.floor(Math.random() * sel.options.length);
      sel.selectedIndex = r;
      updateBlitzTopicCard();
    });
    document.getElementById("ai-blitz-check-btn").addEventListener("click", handleAiBlitzCheck);
  }

  return { init, refresh: populateAiSelectors };
})();