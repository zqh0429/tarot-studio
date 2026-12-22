const $ = (id) => document.getElementById(id);
const set = (id, v) => ($(id).textContent = v);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
export { $, esc, reduceMotion, set };
