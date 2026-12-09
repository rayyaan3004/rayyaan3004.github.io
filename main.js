(function () {
  var root = document.documentElement;
  root.classList.add('js');

  // Day / night toggle, remembered between visits where storage is available.
  var toggle = document.querySelector('.sky');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = root.getAttribute('data-sky') === 'day' ? 'night' : 'day';
      root.setAttribute('data-sky', next);
      try { localStorage.setItem('sky', next); } catch (e) {}
    });
  }

  if (!('IntersectionObserver' in window)) return;

  // Entries ease in as they scroll into view.
  var revealer = new IntersectionObserver(function (seen) {
    seen.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('is-in'); revealer.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.entry, .project, .skills, .contact').forEach(function (el) {
    el.classList.add('reveal');
    revealer.observe(el);
  });

  // Underline the section currently on screen in the top navigation.
  var links = document.querySelectorAll('.index a');
  var spy = new IntersectionObserver(function (seen) {
    seen.forEach(function (e) {
      if (!e.isIntersecting) return;
      links.forEach(function (a) {
        a.setAttribute('aria-current', a.getAttribute('href') === '#' + e.target.id ? 'true' : 'false');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(function (a) {
    var section = document.querySelector(a.getAttribute('href'));
    if (section) spy.observe(section);
  });
})();
