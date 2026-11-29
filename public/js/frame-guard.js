/* Clickjacking fallback for GitHub Pages, which cannot send X-Frame-Options.
   The edge _headers file is the primary control; this hides the document and
   attempts a top-level break-out when the page is framed. */
(function () {
  if (window.top === window.self) return;
  try {
    document.documentElement.style.visibility = 'hidden';
    window.top.location = window.self.location;
  } catch (e) {
    document.documentElement.style.visibility = 'hidden';
  }
})();
