window.LitHub = window.LitHub || {};

window.LitHub.Pairs = (function () {
  function render() {
    const q = document.getElementById("pairs-search").value.trim().toLowerCase();
    const secVal = document.getElementById("pairs-section-filter").value;
    const typeVal = document.getElementById("pairs-type-filter").value;

    const list = (window.LitHub.PAIRS_MATRIX || []).filter(p => {
      if (secVal !== "all" && p.section !== Number(secVal)) return false;
      if (typeVal !== "all" && p.type !== typeVal) return false;
      if (q) {
        const hay = `${p.theme} ${p.book1Label} ${p.book2Label} ${p.bridgeIdea} ${p.compareIdea}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const grid = document.getElementById("pairs-grid");
    if (list.length === 0) {
      grid.innerHTML = `<div class="card-box"><p class="muted">Подходящих пар по этому запросу не найдено.</p></div>`;
      return;
    }

    grid.innerHTML = list.map(p => `
      <article class="pair-card">
        <div class="pair-top">
          <span class="${p.type === "contrast" ? "badge-warn" : "badge-accent"}">
            ${p.type === "contrast" ? "Контраст (Антитеза)" : "Дополнение (Сходство)"}
          </span>
          <span class="badge-muted">Раздел ${p.section}</span>
        </div>
        <h3 class="pair-theme">${window.LitHub.escapeHtml(p.theme)}</h3>
        <div class="pair-books">
          <button class="pair-book-btn" data-open-book="${p.book1Id}">
            <span class="small muted">Аргумент 1</span>
            <strong>${window.LitHub.escapeHtml(p.book1Label)}</strong>
          </button>
          <span class="pair-vs">${p.type === "contrast" ? "VS" : "+"}</span>
          <button class="pair-book-btn" data-open-book="${p.book2Id}">
            <span class="small muted">Аргумент 2</span>
            <strong>${window.LitHub.escapeHtml(p.book2Label)}</strong>
          </button>
        </div>
        <div class="pair-block">
          <strong>Идея для 3-го абзаца (мостик):</strong>
          ${window.LitHub.escapeHtml(p.bridgeIdea)}
        </div>
        <div class="pair-block synthesis">
          <strong>Идея для 5-го абзаца (сравнение):</strong>
          ${window.LitHub.escapeHtml(p.compareIdea)}
        </div>
      </article>
    `).join("");

    grid.querySelectorAll("[data-open-book]").forEach(btn => {
      btn.addEventListener("click", () => {
        window.LitHub.App.openBookDetail(btn.dataset.openBook);
      });
    });
  }

  function init() {
    document.getElementById("pairs-search").addEventListener("input", render);
    document.getElementById("pairs-section-filter").addEventListener("change", render);
    document.getElementById("pairs-type-filter").addEventListener("change", render);
    render();
  }

  return { init, render };
})();