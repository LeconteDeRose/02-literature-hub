window.LitHub = window.LitHub || {};

window.LitHub.Library = (function () {
  const CATEGORY_LABELS = {
    short: "Короткий рассказ",
    medium: "Повесть / пьеса / поэма",
    novel: "Крупный роман"
  };

  let activeBookId = null;

  function populateBlockFilter() {
    const sel = document.getElementById("lib-block-filter");
    sel.innerHTML = `<option value="all">Все 22 блока тем</option>` +
      window.LitHub.FIPI_BLOCKS.map(b =>
        `<option value="${b.id}">${window.LitHub.escapeHtml(b.name)}</option>`
      ).join("");
  }

  function renderCatalog() {
    const books = window.LitHub.getBooks();
    const studiedSet = new Set(window.LitHub.Store.getStudiedIds());
    const infoEl = document.getElementById("lib-loaded-info");
    infoEl.textContent = `В библиотеке произведений: ${books.length} • Изучено: ${books.filter(b => studiedSet.has(b.id)).length}`;

    const q = document.getElementById("lib-search").value.trim().toLowerCase();
    const secVal = document.getElementById("lib-section-filter").value;
    const catVal = document.getElementById("lib-category-filter").value;
    const blockVal = document.getElementById("lib-block-filter").value;
    const statusVal = document.getElementById("lib-status-filter").value;
    const goldenOnly = document.getElementById("lib-golden-only").checked;

    const filtered = books.filter(b => {
      const isStudied = studiedSet.has(b.id);
      if (goldenOnly && !b.isGolden) return false;
      if (secVal !== "all" && !(b.sections || []).includes(Number(secVal))) return false;
      if (catVal !== "all" && b.category !== catVal) return false;
      if (blockVal !== "all" && !(b.blocks || []).includes(Number(blockVal))) return false;
      if (statusVal === "studied" && !isStudied) return false;
      if (statusVal === "todo" && isStudied) return false;

      if (q) {
        const hay = [
          b.author, b.fullAuthor, b.title, b.tagline,
          ...(b.characters || []).map(c => `${c.name} ${c.role}`),
          ...(b.fipiTopics || [])
        ].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const gridEl = document.getElementById("lib-grid");
    if (books.length === 0) {
      gridEl.innerHTML = `<div class="card-box"><p class="muted">Файлы произведений ещё не добавлены в папку <code>data/books/</code>.</p></div>`;
      return;
    }
    if (filtered.length === 0) {
      gridEl.innerHTML = `<div class="card-box"><p class="muted">По заданным фильтрам произведений не найдено. Попробуйте сбросить фильтры.</p></div>`;
      return;
    }

    gridEl.innerHTML = filtered.map(b => {
      const studied = studiedSet.has(b.id);
      const detailed = window.LitHub.getDetailedSummary(b.id);
      return `
        <article class="book-card ${studied ? "studied" : ""}" data-book-id="${b.id}">
          <div>
            <div class="book-card-badges">
              ${studied ? `<span class="badge-accent">Усвоено ✓</span>` : `<span class="badge-muted">Не изучено</span>`}
              ${b.isGolden ? `<span class="badge-warn">Золотой минимум</span>` : ""}
              <span class="badge-soft">${CATEGORY_LABELS[b.category] || b.genre}</span>
              ${detailed ? `<span class="badge-accent">2 режима пересказа</span>` : ""}
            </div>
            <div class="book-card-author">${window.LitHub.escapeHtml(b.author)}</div>
            <h3 class="book-card-title">«${window.LitHub.escapeHtml(b.title)}»</h3>
            <p class="book-card-tagline">${window.LitHub.escapeHtml(b.tagline)}</p>
          </div>
          <div>
            ${detailed ? `
              <div class="card-mode-switcher">
                <span class="card-mode-label">Пересказ:</span>
                <button type="button" class="card-mode-btn" data-open-id="${b.id}" data-mode="express">Экспресс</button>
                <button type="button" class="card-mode-btn detailed" data-open-id="${b.id}" data-mode="detailed">Подробно (${detailed.chapters.length})</button>
              </div>
            ` : ""}
            <div class="book-card-footer" style="${detailed ? "margin-top: 10px;" : ""}">
              <span>Время разбора: ${window.LitHub.escapeHtml(b.readTime)}</span>
              <span>Закрывает блоков: <strong>${(b.blocks || []).length}</strong></span>
            </div>
          </div>
        </article>
      `;
    }).join("");

    gridEl.querySelectorAll(".card-mode-btn").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        openBook(btn.dataset.openId, btn.dataset.mode);
      });
    });

    gridEl.querySelectorAll(".book-card").forEach(card => {
      card.addEventListener("click", () => openBook(card.dataset.bookId));
    });
  }

  function renderMiniQuiz(book) {
    const container = document.getElementById("book-mini-quiz-stage");
    const questions = book.miniQuiz || [];
    if (questions.length === 0) {
      container.innerHTML = `<p class="muted">Вопросы мини-зачёта для этой книги не заданы.</p>`;
      return;
    }

    let idx = 0;
    let score = 0;

    function drawQuestion() {
      if (idx >= questions.length) {
        const passThreshold = Math.ceil(questions.length * 0.8);
        const passed = score >= passThreshold;
        window.LitHub.Store.recordQuizResult(score, questions.length);

        if (passed) {
          window.LitHub.Store.markStudied(book.id);
          window.LitHub.App.refreshAllViews();
          updateDetailActionBtn(book.id);
        }

        container.innerHTML = `
          <div class="quiz-feedback" style="background: ${passed ? "var(--accent-soft)" : "var(--warn-soft)"};">
            <p style="font-size: 16px; font-weight: 700; margin-bottom: 6px;">
              Результат мини-зачёта: ${score} из ${questions.length}
            </p>
            <p style="margin-bottom: 12px;">
              ${passed
                ? "Отлично! Произведение автоматически переведено в статус «Усвоено ✓», а карта покрытия ФИПИ обновлена."
                : "Для автоматического зачёта нужно минимум " + passThreshold + " верных ответов. Перечитай блок «Анти-ошибки» и попробуй ещё раз."}
            </p>
            <button id="mq-restart-btn" class="btn-primary">Пройти мини-зачёт ещё раз</button>
          </div>
        `;
        document.getElementById("mq-restart-btn").addEventListener("click", () => {
          idx = 0;
          score = 0;
          drawQuestion();
        });
        return;
      }

      const q = questions[idx];
      container.innerHTML = `
        <div class="quiz-question-box">
          <div class="quiz-q-header">
            <span class="pill">Вопрос ${idx + 1} из ${questions.length}</span>
          </div>
          <p class="quiz-q-text">${window.LitHub.escapeHtml(q.question)}</p>
          <div class="quiz-options">
            ${q.options.map((opt, i) => `<button class="quiz-opt" data-opt="${i}">${window.LitHub.escapeHtml(opt)}</button>`).join("")}
          </div>
          <div id="mq-fb"></div>
        </div>
      `;

      const btns = container.querySelectorAll(".quiz-opt");
      btns.forEach(btn => {
        btn.addEventListener("click", () => {
          const chosen = Number(btn.dataset.opt);
          btns.forEach(b => b.disabled = true);
          if (chosen === q.correct) {
            btn.classList.add("correct");
            score += 1;
          } else {
            btn.classList.add("wrong");
            btns[q.correct].classList.add("correct");
          }
          document.getElementById("mq-fb").innerHTML = `
            <div class="quiz-feedback">
              <p style="margin-bottom: 10px;">${window.LitHub.escapeHtml(q.explanation)}</p>
              <button id="mq-next-btn" class="btn-primary">${idx + 1 < questions.length ? "Следующий вопрос →" : "Показать итог"}</button>
            </div>
          `;
          document.getElementById("mq-next-btn").addEventListener("click", () => {
            idx += 1;
            drawQuestion();
          });
        });
      });
    }

    drawQuestion();
  }

  function updateDetailActionBtn(bookId) {
    const studied = window.LitHub.Store.isStudied(bookId);
    const wrap = document.getElementById("lib-detail-actions");
    wrap.innerHTML = `
      <button id="toggle-studied-btn" class="${studied ? "btn-accent" : "btn-primary"}">
        ${studied ? "✓ Произведение усвоено (снять отметку)" : "Отметить как изученное"}
      </button>
    `;
    document.getElementById("toggle-studied-btn").addEventListener("click", () => {
      const nowStudied = window.LitHub.Store.toggleStudied(bookId);
      updateDetailActionBtn(bookId);
      window.LitHub.App.refreshAllViews();
      window.LitHub.App.showToast(nowStudied ? "Книга отмечена как изученная ✓" : "Отметка снята");
    });
  }

  function buildModeSwitchHtml(activeMode, detailedCount) {
    return `
      <div class="summary-mode-switch" role="group" aria-label="Режим пересказа">
        <button type="button" class="summary-mode-btn ${activeMode === "express" ? "active" : ""}" data-switch-mode="express">
          Экспресс-схема (3 мин)
        </button>
        <button type="button" class="summary-mode-btn ${activeMode === "detailed" ? "active" : ""}" data-switch-mode="detailed">
          Подробный пересказ (${detailedCount} ч.)
        </button>
      </div>
    `;
  }

  function renderSummaryBody(book, detailed, mode) {
    const bodyEl = document.getElementById("book-summary-body");
    if (!bodyEl) return;

    if (mode === "detailed" && detailed) {
      const chapters = detailed.chapters || [];
      bodyEl.innerHTML = `
        <div class="full-summary-toolbar">
          <div class="full-summary-meta">
            <strong>Подробный режим:</strong> ${window.LitHub.escapeHtml(detailed.note || "")}
            ${detailed.readTime ? ` • <em>${window.LitHub.escapeHtml(detailed.readTime)}</em>` : ""}
          </div>
          <div class="full-summary-controls">
            <button type="button" class="btn-secondary" id="ch-expand-all">Раскрыть все</button>
            <button type="button" class="btn-secondary" id="ch-collapse-all">Свернуть все</button>
          </div>
        </div>

        <div class="full-toc">
          ${chapters.map((ch, idx) => `
            <button type="button" class="full-toc-chip" data-jump-ch="full-ch-${idx}">
              ${window.LitHub.escapeHtml(ch.shortTitle || ch.title)}
            </button>
          `).join("")}
        </div>

        ${chapters.map((ch, idx) => `
          <details class="full-chapter" id="full-ch-${idx}" open>
            <summary>${window.LitHub.escapeHtml(ch.title)}</summary>
            <div class="full-chapter-body">
              ${(ch.paragraphs || []).map(p => `<p>${window.LitHub.escapeHtml(p)}</p>`).join("")}
            </div>
          </details>
        `).join("")}
      `;

      bodyEl.querySelectorAll("[data-jump-ch]").forEach(btn => {
        btn.addEventListener("click", () => {
          const target = document.getElementById(btn.dataset.jumpCh);
          if (!target) return;
          target.open = true;
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });

      document.getElementById("ch-expand-all").addEventListener("click", () => {
        bodyEl.querySelectorAll(".full-chapter").forEach(d => d.open = true);
      });
      document.getElementById("ch-collapse-all").addEventListener("click", () => {
        bodyEl.querySelectorAll(".full-chapter").forEach(d => d.open = false);
      });
    } else {
      bodyEl.innerHTML = (book.summaryStages || []).map(st => `
        <div class="summary-stage">
          <h4>${window.LitHub.escapeHtml(st.stage)}</h4>
          <p>${window.LitHub.escapeHtml(st.text)}</p>
        </div>
      `).join("");
    }
  }

  function openBook(bookId, preferredMode) {
    const book = window.LitHub.getBookById(bookId);
    if (!book) {
      window.LitHub.App.showToast("Файл этой книги ещё не добавлен в папку data/books/");
      return;
    }

    const detailed = window.LitHub.getDetailedSummary(bookId);
    let currentMode = detailed
      ? (preferredMode === "express" ? "express" : "detailed")
      : "express";

    activeBookId = bookId;
    document.getElementById("lib-catalog-view").classList.add("hidden");
    document.getElementById("lib-detail-view").classList.remove("hidden");
    updateDetailActionBtn(bookId);

    const blockNames = (book.blocks || [])
      .map(id => window.LitHub.FIPI_BLOCKS.find(b => b.id === id))
      .filter(Boolean)
      .map(b => b.name);

    const detailEl = document.getElementById("lib-detail-container");
    detailEl.innerHTML = `
      <div class="book-hero">
        <div class="book-card-badges">
          ${book.isGolden ? `<span class="badge-warn">Золотой минимум</span>` : ""}
          <span class="badge-soft">${CATEGORY_LABELS[book.category] || ""}</span>
          <span class="badge-muted">Разделы ФИПИ: ${(book.sections || []).join(", ")}</span>
          ${detailed ? `<span class="badge-accent">Доступен подробный пересказ</span>` : ""}
        </div>
        <h2>${window.LitHub.escapeHtml(book.fullAuthor || book.author)} — «${window.LitHub.escapeHtml(book.title)}»</h2>
        <p class="muted">${window.LitHub.escapeHtml(book.tagline)}</p>
        <div class="passport-grid">
          <div class="passport-item"><span>Точный жанр</span>${window.LitHub.escapeHtml(book.genre)}</div>
          <div class="passport-item"><span>Безопасно писать в ИС</span>${window.LitHub.escapeHtml(book.safeGenre)}</div>
          <div class="passport-item"><span>Год / период</span>${window.LitHub.escapeHtml(book.year)}</div>
          <div class="passport-item"><span>Время освоения</span>${window.LitHub.escapeHtml(book.readTime)}</div>
        </div>
        ${detailed ? `
          <div class="hero-mode-bar">
            <span class="small muted"><strong>Формат чтения пересказа:</strong> выбери быстрый конспект или полный разбор по главам</span>
            ${buildModeSwitchHtml(currentMode, detailed.chapters.length)}
          </div>
        ` : ""}
      </div>

      <!-- 1. Пересказ произведения -->
      <section class="detail-section" id="book-summary-section">
        <div class="summary-section-head">
          <h3>1. Пересказ произведения (от начала до конца)</h3>
          ${detailed ? buildModeSwitchHtml(currentMode, detailed.chapters.length) : ""}
        </div>
        <div id="book-summary-body"></div>
      </section>

      <!-- 2. Досье персонажей -->
      <section class="detail-section">
        <h3>2. Досье персонажей (имена, мотивация и итог)</h3>
        <div class="chars-grid">
          ${(book.characters || []).map(c => `
            <div class="char-card">
              <div class="char-name">${window.LitHub.escapeHtml(c.name)}</div>
              <div class="char-role">${window.LitHub.escapeHtml(c.role)}</div>
              <p class="char-detail"><strong>Мотивация и суть:</strong> ${window.LitHub.escapeHtml(c.motivation)}</p>
              <p class="char-detail"><strong>Итог судьбы:</strong> ${window.LitHub.escapeHtml(c.outcome)}</p>
            </div>
          `).join("")}
        </div>
      </section>

      <!-- 3. Ключевые сцены и Анти-ошибки -->
      <section class="detail-section">
        <h3>3. Ключевые сцены-хиты и защита от ошибок (К2)</h3>
        <div class="scenes-list">
          ${(book.keyScenes || []).map(sc => `
            <div class="scene-item">
              <strong>${window.LitHub.escapeHtml(sc.title)}</strong>
              ${window.LitHub.escapeHtml(sc.desc)}
            </div>
          `).join("")}
        </div>
        <div class="anti-error-box">
          <h4>⚠ Анти-ошибки (на чём ловят эксперты по критерию К2):</h4>
          <ul>
            ${(book.antiErrors || []).map(err => `<li>${window.LitHub.escapeHtml(err)}</li>`).join("")}
          </ul>
        </div>
      </section>

      <!-- 4. Темы ФИПИ и готовые аргументы -->
      <section class="detail-section">
        <h3>4. Под какие темы ФИПИ подходит и готовые выжимки аргументов</h3>
        <p class="small muted" style="margin-bottom: 8px;">Закрываемые блоки ФИПИ: <strong>${window.LitHub.escapeHtml(blockNames.join(" • "))}</strong></p>
        <div class="topics-chips">
          ${(book.fipiTopics || []).map(t => `<span class="topic-pill">${window.LitHub.escapeHtml(t)}</span>`).join("")}
        </div>
        ${(book.arguments || []).map(arg => `
          <div class="arg-card">
            <h4>Ракурс: ${window.LitHub.escapeHtml(arg.theme)}</h4>
            <p>${window.LitHub.escapeHtml(arg.text)}</p>
          </div>
        `).join("")}
      </section>

      <!-- 5. Пары для 5-го абзаца -->
      <section class="detail-section">
        <h3>5. С чем сравнивать в 5-м абзаце</h3>
        <div class="compare-links">
          ${(book.compareWith || []).map(cmp => `
            <button class="compare-chip" data-open-book="${cmp.bookId}">
              <strong>${window.LitHub.escapeHtml(cmp.label)}</strong>
              <p class="small muted" style="margin-top: 4px;">${window.LitHub.escapeHtml(cmp.note)}</p>
            </button>
          `).join("")}
        </div>
      </section>

      <!-- 6. Встроенный мини-зачёт -->
      <section class="detail-section">
        <h3>6. Мини-зачёт по произведению (5 вопросов)</h3>
        <p class="muted small mb-16">Сдай на 4/5 или 5/5 — и книга автоматически перейдёт в статус «Усвоено ✓».</p>
        <div id="book-mini-quiz-stage">
          <button id="start-book-mini-quiz-btn" class="btn-primary">Начать мини-зачёт по этой книге</button>
        </div>
      </section>
    `;

    renderSummaryBody(book, detailed, currentMode);

    if (detailed) {
      detailEl.querySelectorAll("[data-switch-mode]").forEach(btn => {
        btn.addEventListener("click", () => {
          currentMode = btn.dataset.switchMode;
          detailEl.querySelectorAll("[data-switch-mode]").forEach(b => {
            b.classList.toggle("active", b.dataset.switchMode === currentMode);
          });
          renderSummaryBody(book, detailed, currentMode);
        });
      });
    }

    detailEl.querySelectorAll("[data-open-book]").forEach(btn => {
      btn.addEventListener("click", () => openBook(btn.dataset.openBook));
    });

    document.getElementById("start-book-mini-quiz-btn").addEventListener("click", () => {
      renderMiniQuiz(book);
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function showCatalog() {
    activeBookId = null;
    document.getElementById("lib-detail-view").classList.add("hidden");
    document.getElementById("lib-catalog-view").classList.remove("hidden");
    renderCatalog();
  }

  function applyFilter(opts = {}) {
    showCatalog();
    document.getElementById("lib-search").value = "";
    document.getElementById("lib-section-filter").value = opts.section || "all";
    document.getElementById("lib-category-filter").value = opts.category || "all";
    document.getElementById("lib-block-filter").value = opts.blockId || "all";
    document.getElementById("lib-status-filter").value = opts.status || "all";
    document.getElementById("lib-golden-only").checked = Boolean(opts.goldenOnly);
    renderCatalog();
  }

  function init() {
    populateBlockFilter();
    ["lib-search", "lib-section-filter", "lib-category-filter", "lib-block-filter", "lib-status-filter", "lib-golden-only"]
      .forEach(id => {
        const el = document.getElementById(id);
        el.addEventListener(id === "lib-search" ? "input" : "change", renderCatalog);
      });

    document.getElementById("lib-back-btn").addEventListener("click", showCatalog);
    renderCatalog();
  }

  return { init, renderCatalog, openBook, applyFilter };
})();