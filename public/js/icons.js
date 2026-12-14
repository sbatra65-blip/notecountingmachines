// Plays each animated icon for ~2.5 s when it first scrolls into view (hover and focus keep it playing).
(function () {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target; io.unobserve(el);
      el.classList.add('ic-on');
      setTimeout(function () { el.classList.remove('ic-on'); }, 2600);
    });
  }, { threshold: 0.6 });
  document.querySelectorAll('.ic-host').forEach(function (el) { io.observe(el); });
})();
