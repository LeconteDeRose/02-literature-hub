window.LitHub = window.LitHub || {};

window.LitHub.Store = (function () {
  const KEYS = {
    STUDIED: "lithub_v2_studied_books",
    KNOWN_FC: "lithub_v2_known_flashcards",
    QUIZ_STATS: "lithub_v2_quiz_stats",
    API_KEY: "lithub_v2_gemini_api_key",
    API_MODEL: "lithub_v2_gemini_model"
  };

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJson(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  return {
    getStudiedIds() {
      return readJson(KEYS.STUDIED, []);
    },
    isStudied(bookId) {
      return this.getStudiedIds().includes(bookId);
    },
    markStudied(bookId) {
      const list = this.getStudiedIds();
      if (!list.includes(bookId)) {
        list.push(bookId);
        writeJson(KEYS.STUDIED, list);
      }
    },
    toggleStudied(bookId) {
      const list = this.getStudiedIds();
      const idx = list.indexOf(bookId);
      if (idx === -1) {
        list.push(bookId);
      } else {
        list.splice(idx, 1);
      }
      writeJson(KEYS.STUDIED, list);
      return idx === -1;
    },

    getKnownFlashcards() {
      return readJson(KEYS.KNOWN_FC, []);
    },
    markFlashcardKnown(cardKey) {
      const list = this.getKnownFlashcards();
      if (!list.includes(cardKey)) {
        list.push(cardKey);
        writeJson(KEYS.KNOWN_FC, list);
      }
    },
    unmarkFlashcardKnown(cardKey) {
      const list = this.getKnownFlashcards().filter(k => k !== cardKey);
      writeJson(KEYS.KNOWN_FC, list);
    },
    resetFlashcards(cardKeysToClear) {
      if (!cardKeysToClear) {
        writeJson(KEYS.KNOWN_FC, []);
        return;
      }
      const set = new Set(cardKeysToClear);
      const kept = this.getKnownFlashcards().filter(k => !set.has(k));
      writeJson(KEYS.KNOWN_FC, kept);
    },

    getQuizStats() {
      return readJson(KEYS.QUIZ_STATS, { testsPassed: 0, correctTotal: 0, answeredTotal: 0 });
    },
    recordQuizResult(correct, total) {
      const stats = this.getQuizStats();
      stats.testsPassed += 1;
      stats.correctTotal += correct;
      stats.answeredTotal += total;
      writeJson(KEYS.QUIZ_STATS, stats);
    },

    getApiConfig() {
      return {
        apiKey: localStorage.getItem(KEYS.API_KEY) || "",
        model: localStorage.getItem(KEYS.API_MODEL) || "gemini-2.5-flash"
      };
    },
    setApiConfig(apiKey, model) {
      localStorage.setItem(KEYS.API_KEY, (apiKey || "").trim());
      localStorage.setItem(KEYS.API_MODEL, model || "gemini-2.5-flash");
    },
    clearApiConfig() {
      localStorage.removeItem(KEYS.API_KEY);
    }
  };
})();
