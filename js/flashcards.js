window.LitHub = window.LitHub || {};

window.LitHub.Flashcards = (function () {
  const DECK_LABELS = {
    heroes: "Авторы и герои",
    plot: "Сюжет по деталям",
    traps: "Ловушка К2"
  };

  let queue = [];
  let totalInDeck = 0;

  function buildQueue() {
    const deckFilter = document.getElementById("fc-deck-select").value;
    const scopeFilter = document.getElementById("fc-scope-select").value;
    const studiedSet = new Set(window.LitHub.Store.getStudiedIds());
    const knownSet = new Set(window.LitHub.Store.getKnownFlashcards());

    const books = window.LitHub.getBooks().filter(b =>
      scopeFilter === "all" || studiedSet.has(b.id)
    );

    const allCards = [];
    books.forEach(book => {
      (book.flashcards || []).forEach((fc, idx) => {
        if (deckFilter !== "all" && fc.deck !== deckFilter) return;
        allCards.push({
          key: `${book.id}__${idx}`,
          bookTitle: `${book.author} «${book.title}»`,
          deck: fc.deck,
          front: fc.front,
          back: fc.back
        });
      });
    });

    totalInDeck = allCards.length;
    const unknownCards = allCards.filter(c => !knownSet.has(c.key));
    queue = window.LitHub.shuffle(unknownCards);
    renderCurrentCard();
  }

  function renderCurrentCard() {
    const cardEl = document.getElementById("fc-card");
    cardEl.classList.remove("flipped");

    const knownInDeck = totalInDeck - queue.length;
    document.getElementById("fc-known-count").textContent = `Уверенно знаю в этой выборке: ${knownInDeck} из ${totalInDeck}`;

    if (totalInDeck === 0) {
      document.getElementById("fc-counter").textContent = "Нет карточек";
      document.getElementById("fc-deck-badge").textContent = "Пусто";
      document.getElementById("fc-book-badge").textContent = "";
      document.getElementById("fc-front-text").textContent =
        "Для выбранного фильтра карточек пока нет. Проверьте, загружены ли файлы книг или отмечены ли изученные книги.";
      document.getElementById("fc-back-text").textContent = "";
      return;
    }

    if (queue.length === 0) {
      document.getElementById("fc-counter").textContent = "Колода пройдена ✓";
      document.getElementById("fc-deck-badge").textContent = "Готово";
      document.getElementById("fc-book-badge").textContent = `${totalInDeck} / ${totalInDeck}`;
      document.getElementById("fc-front-text").textContent =
        "Все карточки в этой выборке отмечены как выученные! Нажми «Сбросить прогресс колоды», чтобы повторить их заново.";
      document.getElementById("fc-back-text").textContent = "Отличная память — база фактов закреплена.";
      return;
    }

    const current = queue[0];
    document.getElementById("fc-counter").textContent = `Осталось повторить: ${queue.length}`;
    document.getElementById("fc-deck-badge").textContent = DECK_LABELS[current.deck] || current.deck;
    document.getElementById("fc-book-badge").textContent = current.bookTitle;
    document.getElementById("fc-front-text").textContent = current.front;
    document.getElementById("fc-back-text").textContent = current.back;
  }

  function flip() {
    if (queue.length === 0) return;
    document.getElementById("fc-card").classList.toggle("flipped");
  }

  function markKnown() {
    if (queue.length === 0) return;
    const current = queue.shift();
    window.LitHub.Store.markFlashcardKnown(current.key);
    window.LitHub.Dashboard.render();
    renderCurrentCard();
  }

  function markRepeat() {
    if (queue.length === 0) return;
    const current = queue.shift();
    // Возвращаем карточку через 2–3 позиции (или в конец, если карточек мало)
    const insertPos = Math.min(queue.length, 3);
    queue.splice(insertPos, 0, current);
    renderCurrentCard();
  }

  function resetCurrentDeck() {
    const deckFilter = document.getElementById("fc-deck-select").value;
    const books = window.LitHub.getBooks();
    const keys = [];
    books.forEach(book => {
      (book.flashcards || []).forEach((fc, idx) => {
        if (deckFilter === "all" || fc.deck === deckFilter) {
          keys.push(`${book.id}__${idx}`);
        }
      });
    });
    window.LitHub.Store.resetFlashcards(keys);
    window.LitHub.Dashboard.render();
    buildQueue();
    window.LitHub.App.showToast("Прогресс колоды сброшен");
  }

  function init() {
    document.getElementById("fc-deck-select").addEventListener("change", buildQueue);
    document.getElementById("fc-scope-select").addEventListener("change", buildQueue);
    document.getElementById("fc-card-scene").addEventListener("click", flip);
    document.getElementById("fc-flip-btn").addEventListener("click", flip);
    document.getElementById("fc-know-btn").addEventListener("click", markKnown);
    document.getElementById("fc-repeat-btn").addEventListener("click", markRepeat);
    document.getElementById("fc-reset-btn").addEventListener("click", resetCurrentDeck);
    buildQueue();
  }

  return { init, refresh: buildQueue };
})();