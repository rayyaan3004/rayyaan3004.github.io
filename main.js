(function () {
  var root = document.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  /* ---------- Day / night toggle, remembered between visits ---------- */
  var toggle = document.querySelector('.sky');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = root.getAttribute('data-sky') === 'day' ? 'night' : 'day';
      root.setAttribute('data-sky', next);
      try { localStorage.setItem('sky', next); } catch (e) {}
    });
  }

  /* ---------- Rotating headline ---------- */
  var word = document.querySelector('.rotator__word');
  var phrases = ['hold buildings up.', 'carry traffic.', 'calm the waves.', 'move water under new streets.'];
  if (word && !reduce) {
    var n = 0;
    setInterval(function () {
      if (document.hidden) return;
      word.classList.add('is-out');
      setTimeout(function () {
        n = (n + 1) % phrases.length;
        word.textContent = phrases[n];
        word.classList.remove('is-out');
        word.classList.add('is-below');
        void word.offsetWidth; // let the browser place it below before sliding up
        word.classList.remove('is-below');
      }, 550);
    }, 2800);
  }

  /* ---------- Count-up figures ---------- */
  function countUp(el) {
    var to = parseFloat(el.getAttribute('data-to'));
    var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
    if (reduce) { el.textContent = to.toFixed(dec); return; }
    var t0 = null, dur = 1400;
    function tick(now) {
      if (t0 === null) t0 = now;
      var k = Math.min(1, (now - t0) / dur);
      var eased = 1 - Math.pow(1 - k, 3);
      el.textContent = (to * eased).toFixed(dec);
      if (k < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }
  var counters = document.querySelectorAll('.count');
  if (hasIO && !reduce) {
    var countObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { countUp(e.target); countObs.unobserve(e.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) {
      el.textContent = (0).toFixed(parseInt(el.getAttribute('data-decimals') || '0', 10));
      countObs.observe(el);
    });
  }

  /* ---------- Reveal blocks as they scroll into view ---------- */
  var onReveal = [];
  if (hasIO) {
    var revealObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        revealObs.unobserve(e.target);
        onReveal.forEach(function (fn) { fn(e.target); });
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.work, .stop, .offclock, .contact').forEach(function (el) {
      el.classList.add('reveal');
      revealObs.observe(el);
    });
  }

  /* ---------- Timeline that draws itself as you scroll ---------- */
  var route = document.querySelector('.route');
  var progress = document.querySelector('.route__progress');
  var stops = document.querySelectorAll('.stop');
  var pending = false;
  function updateRoute() {
    pending = false;
    if (!route) return;
    var vh = window.innerHeight, mark = vh * 0.6;
    var r = route.getBoundingClientRect();
    var k = Math.max(0, Math.min(1, (mark - r.top) / r.height));
    progress.style.setProperty('--p', k.toFixed(4));
    stops.forEach(function (s) {
      s.classList.toggle('is-lit', s.getBoundingClientRect().top + 10 < mark);
    });
  }
  function queueRoute() { if (!pending) { pending = true; requestAnimationFrame(updateRoute); } }
  window.addEventListener('scroll', queueRoute, { passive: true });
  window.addEventListener('resize', queueRoute);
  updateRoute();

  /* ---------- Underline the section on screen in the top navigation ---------- */
  var links = document.querySelectorAll('.index a');
  if (hasIO) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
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
  }

  /* ---------- Off the clock: a ball that rolls into the goal ---------- */
  var pitch = document.querySelector('.pitch');
  var ball = document.querySelector('.pitch__ball');
  if (pitch && ball) {
    var ballSvg = ball.querySelector('svg');
    var atGoal = false;
    var place = function (toGoal) {
      atGoal = toGoal;
      var size = ball.offsetWidth;
      var dist = toGoal ? pitch.clientWidth - size - 2 : 0;
      ball.style.transform = 'translateX(' + dist + 'px)';
      ballSvg.style.transform = 'rotate(' + (dist / (Math.PI * size)) * 360 + 'deg)';
    };
    ball.addEventListener('transitionend', function (e) {
      if (e.target !== ball || !atGoal) return;
      pitch.classList.remove('is-goal');
      void pitch.offsetWidth;
      pitch.classList.add('is-goal');
    });
    ball.addEventListener('click', function () { place(!atGoal); });
    window.addEventListener('resize', function () { if (atGoal) place(true); });
    onReveal.push(function (el) {
      if (el.classList.contains('offclock')) setTimeout(function () { place(true); }, reduce ? 0 : 450);
    });
    if (!hasIO) place(true);
  }

  /* ---------- Next stop: a split-flap board of cities ---------- */
  var board = document.querySelector('.board');
  var cityButtons = document.querySelectorAll('.city');
  if (board && cityButtons.length) {
    var SIZE = 9, LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    var tiles = [];
    for (var i = 0; i < SIZE; i++) {
      var tile = document.createElement('span');
      tile.textContent = ' ';
      board.appendChild(tile);
      tiles.push(tile);
    }
    var current = -1, lastClick = 0, timers = [];

    var flipTile = function (tile, ch, delay, turns) {
      var count = 0;
      var step = function () {
        tile.classList.remove('is-flip');
        void tile.offsetWidth;
        tile.classList.add('is-flip');
        if (count >= turns) { tile.textContent = ch; return; }
        tile.textContent = LETTERS.charAt(Math.floor(Math.random() * LETTERS.length));
        count++;
        timers.push(setTimeout(step, 60));
      };
      timers.push(setTimeout(step, delay));
    };

    var show = function (index) {
      if (index === current) return;
      current = index;
      timers.forEach(clearTimeout); timers = [];
      var word = cityButtons[index].getAttribute('data-city').toUpperCase();
      while (word.length < SIZE) word += ' ';
      cityButtons.forEach(function (b, j) {
        b.classList.toggle('is-on', j === index);
        b.setAttribute('aria-pressed', j === index ? 'true' : 'false');
      });
      tiles.forEach(function (tile, j) {
        var ch = word.charAt(j);
        if (reduce) { tile.textContent = ch; return; }
        if (tile.textContent === ch) return;
        flipTile(tile, ch, j * 45, 3 + Math.floor(Math.random() * 4));
      });
    };

    cityButtons.forEach(function (b, j) {
      b.addEventListener('click', function () { lastClick = Date.now(); show(j); });
    });

    var boardVisible = !hasIO;
    if (hasIO) {
      new IntersectionObserver(function (entries) { boardVisible = entries[0].isIntersecting; })
        .observe(board);
    }
    show(0);
    if (!reduce) {
      setInterval(function () {
        if (!boardVisible || document.hidden || Date.now() - lastClick < 9000) return;
        show((current + 1) % cityButtons.length);
      }, 3600);
    }
  }
})();
