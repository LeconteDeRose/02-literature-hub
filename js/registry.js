window.LitHub = window.LitHub || {};

(function (ns) {
  const booksMap = new Map();
  const detailedSummariesMap = new Map();

  ns.registerBook = function (book) {
    if (!book || !book.id) return;
    booksMap.set(book.id, book);
  };

  ns.registerDetailedSummary = function (bookId, data) {
    if (!bookId || !data) return;
    detailedSummariesMap.set(bookId, data);
  };

  ns.getBooks = function () {
    return Array.from(booksMap.values()).sort((a, b) => (a.order || 999) - (b.order || 999));
  };

  ns.getBookById = function (id) {
    return booksMap.get(id) || null;
  };

  ns.getDetailedSummary = function (bookId) {
    return detailedSummariesMap.get(bookId) || null;
  };

  ns.escapeHtml = function (str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  ns.shuffle = function (arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
})(window.LitHub);