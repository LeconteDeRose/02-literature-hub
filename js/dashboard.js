window.LitHub = window.LitHub || {};

window.LitHub.Dashboard = (function () {
  function getCoveredBlockMap(books, studiedSet) {
    const map = {};
    window.LitHub.FIPI_BLOCKS.forEach(b => {
      map[b.id] = { allCount: 0, studiedCount: 0 };
    });

    books.forEach(book => {
      const isStudied = studiedSet.has(book.id);
      (book.blocks || []).forEach(blockId => {
        if (!map[blockId]) return;
        map[blockId].allCount += 1;
        if (isStudied) map[blockId].studiedCount += 1;
      });
    });
    return map;
  }

  function pickNextRecommendedBook(books, studiedSet, blockMap) {
    const unstudied = books.filter(b => !studiedSet.has(b.id));
    if (unstudied.length === 0) return null;

    let best = null;
    let bestScore = -1;

    unstudied.forEach(book => {
      let newBlocks = 0;
      (book.blocks || []).forEach(bid => {
        if (blockMap[bid] && blockMap[bid].studiedCount === 0) {
          newBlocks += 1;
        }
      });
      // Приоритет коротким книгам «Золотого минимума», закрывающим максимум новых блоков
      const speedBonus = book.isGolden ? 2.5 : (book.category === "short" ? 1.5 : 0);
      const score = newBlocks * 2 + speedBonus;
      if (score > bestScore) {
        bestScore = score;
        best = { book, newBlocks };
      }
    });
    return best;
  }

  function render() {
    const books = window.LitHub.getBooks();
    const studiedIds = window.LitHub.Store.getStudiedIds();
    const studiedSet = new Set(studiedIds);
    const knownFc = window.LitHub.Store.getKnownFlashcards();
    const quizStats = window.LitHub.Store.getQuizStats();

    const blockMap = getCoveredBlockMap(books, studiedSet);
    const totalBlocks = window.LitHub.FIPI_BLOCKS.length;
    const coveredBlocks = Object.values(blockMap).filter(v => v.studiedCount > 0).length;
    const coveragePct = totalBlocks ? Math.round((coveredBlocks / totalBlocks) * 100) : 0;

    const totalFc = books.reduce((acc, b) => acc + (b.flashcards ? b.flashcards.length : 0), 0);
    const studiedCount = books.filter(b => studiedSet.has(b.id)).length;

    // 1. Карточки статистики
    const statsEl = document.getElementById("dash-stats");
    statsEl.innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Изучено произведений</div>
        <div class="stat-value">${studiedCount} / ${books.length}</div>
        <div class="stat-sub">Всего в базе: ${books.length} произведений</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Покрытие 22 блоков ФИПИ</div>
        <div class="stat-value" style="color: ${coveragePct >= 80 ? "var(--accent)" : "var(--primary)"};">${coveragePct}%</div>
        <div class="stat-sub">Закрыто ${coveredBlocks} из ${totalBlocks} тематических блоков</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Флеш-карточек выучено</div>
        <div class="stat-value">${knownFc.length} / ${totalFc}</div>
        <div class="stat-sub">Имена героев, детали сюжета и анти-ошибки</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Пройдено тестов</div>
        <div class="stat-value">${quizStats.testsPassed}</div>
        <div class="stat-sub">Точность: ${quizStats.answeredTotal ? Math.round((quizStats.correctTotal / quizStats.answeredTotal) * 100) : 0}%</div>
      </div>
    `;

    // 2. Умная рекомендация следующей книги
    const nextEl = document.getElementById("dash-next-book");
    if (books.length === 0) {
      nextEl.innerHTML = `
        <div>
          <strong>База произведений готова к наполнению</strong>
          <p class="muted small">Добавьте файлы книг в папку <code>data/books/</code> — они автоматически появятся здесь и на всех вкладках.</p>
        </div>
      `;
    } else {
      const rec = pickNextRecommendedBook(books, studiedSet, blockMap);
      if (!rec) {
        nextEl.innerHTML = `
          <div>
            <strong>Все загруженные произведения усвоены!</strong>
            <p class="muted small">Переходи на вкладку «Арена тестов» или «Матрица пар», чтобы отточить связки перед экзаменом.</p>
          </div>
          <button class="btn-accent" id="dash-go-quiz">Перейти в Арену тестов →</button>
        `;
        document.getElementById("dash-go-quiz").addEventListener("click", () => {
          window.LitHub.App.switchTab("quiz");
        });
      } else {
        const b = rec.book;
        nextEl.innerHTML = `
          <div>
            <span class="badge-soft" style="margin-bottom: 6px; display: inline-block;">Рекомендуемый следующий шаг</span>
            <h3 style="font-size: 17px;">${window.LitHub.escapeHtml(b.author)} — «${window.LitHub.escapeHtml(b.title)}» (${window.LitHub.escapeHtml(b.readTime)})</h3>
            <p class="muted small">Эта книга закроет ещё <strong>+${rec.newBlocks}</strong> новых блоков ФИПИ. ${window.LitHub.escapeHtml(b.tagline)}</p>
          </div>
          <button class="btn-primary" id="dash-open-next-btn">Открыть карточку →</button>
        `;
        document.getElementById("dash-open-next-btn").addEventListener("click", () => {
          window.LitHub.App.openBookDetail(b.id);
        });
      }
    }

    // 3. Матрица 22 блоков ФИПИ по 3 разделам
    const matrixEl = document.getElementById("dash-matrix");
    matrixEl.innerHTML = window.LitHub.FIPI_SECTIONS.map(sec => {
      const secBlocks = window.LitHub.FIPI_BLOCKS.filter(b => b.section === sec.id);
      return `
        <div class="matrix-section">
          <div class="matrix-section-title">${window.LitHub.escapeHtml(sec.name)}</div>
          <div class="blocks-grid">
            ${secBlocks.map(block => {
              const info = blockMap[block.id] || { allCount: 0, studiedCount: 0 };
              const covered = info.studiedCount > 0;
              return `
                <button class="block-tile ${covered ? "covered" : ""}" data-block-id="${block.id}">
                  <div class="block-tile-head">
                    <span>${window.LitHub.escapeHtml(block.name)}</span>
                    <span>${covered ? "✓" : "○"}</span>
                  </div>
                  <div class="block-tile-meta">
                    Изучено книг: <strong>${info.studiedCount}</strong> из ${info.allCount}
                  </div>
                </button>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }).join("");

    matrixEl.querySelectorAll(".block-tile").forEach(tile => {
      tile.addEventListener("click", () => {
        window.LitHub.App.openLibraryWithFilter({ blockId: tile.dataset.blockId });
      });
    });
  }

  function init() {
    document.getElementById("dash-golden-toggle").addEventListener("click", () => {
      window.LitHub.App.openLibraryWithFilter({ goldenOnly: true });
    });
    render();
  }

  return { init, render };
})();