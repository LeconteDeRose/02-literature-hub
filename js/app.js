window.LitHub = window.LitHub || {};

window.LitHub.App = (function () {
  let toastTimer = null;

  function showToast(text) {
    const el = document.getElementById("toast");
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2300);
  }

  function switchTab(tabName) {
    document.querySelectorAll(".nav-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    document.querySelectorAll(".tab-panel").forEach(panel => {
      panel.classList.toggle("active", panel.id === `tab-${tabName}`);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openBookDetail(bookId) {
    switchTab("library");
    window.LitHub.Library.openBook(bookId);
  }

  function openLibraryWithFilter(opts) {
    switchTab("library");
    window.LitHub.Library.applyFilter(opts);
  }

  function refreshAllViews() {
    window.LitHub.Dashboard.render();
    window.LitHub.Library.renderCatalog();
    window.LitHub.Flashcards.refresh();
    window.LitHub.QuizEngine.refresh();
  }

  function updateApiStatusBadge() {
    const { apiKey } = window.LitHub.Store.getApiConfig();
    const dot = document.getElementById("api-status-dot");
    const txt = document.getElementById("api-status-text");
    if (apiKey) {
      dot.classList.add("connected");
      txt.textContent = "Gemini подключён";
    } else {
      dot.classList.remove("connected");
      txt.textContent = "Gemini API";
    }
  }

  function initApiModal() {
    const modal = document.getElementById("api-modal");
    const keyInput = document.getElementById("api-key-input");
    const modelSel = document.getElementById("api-model-select");

    document.getElementById("open-api-modal-btn").addEventListener("click", () => {
      const cfg = window.LitHub.Store.getApiConfig();
      keyInput.value = cfg.apiKey;
      modelSel.value = cfg.model;
      modal.classList.remove("hidden");
    });

    const closeModal = () => modal.classList.add("hidden");
    document.getElementById("close-api-modal-btn").addEventListener("click", closeModal);
    modal.addEventListener("click", e => {
      if (e.target === modal) closeModal();
    });

    document.getElementById("save-api-btn").addEventListener("click", () => {
      window.LitHub.Store.setApiConfig(keyInput.value, modelSel.value);
      updateApiStatusBadge();
      closeModal();
      showToast("Настройки Gemini API сохранены");
    });

    document.getElementById("clear-api-btn").addEventListener("click", () => {
      window.LitHub.Store.clearApiConfig();
      keyInput.value = "";
      updateApiStatusBadge();
      showToast("Ключ удалён из браузера");
    });

    updateApiStatusBadge();
  }

  function init() {
    document.querySelectorAll(".nav-btn").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    initApiModal();
    window.LitHub.Dashboard.init();
    window.LitHub.Library.init();
    window.LitHub.Pairs.init();
    window.LitHub.Flashcards.init();
    window.LitHub.QuizEngine.init();
  }

  document.addEventListener("DOMContentLoaded", init);

  return { switchTab, openBookDetail, openLibraryWithFilter, refreshAllViews, showToast };
})();