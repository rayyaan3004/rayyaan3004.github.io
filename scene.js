/* Hero beach scene: sky, moon or sun, a sea of moving wave lines, and the
   shoreline washing up and down. Moving over the water (or tapping it)
   drops ripples. Switching day/night sets the moon and raises the sun. */
(function () {
  var scene = document.querySelector('.scene');
  if (!scene) return;
  var canvas = scene.querySelector('canvas');
  var ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Colours as [night, day]; the scene blends between them.
  var P = {
    skyTop:  [[17, 14, 27],    [245, 238, 227]],
    skyMid:  [[40, 21, 58],    [206, 233, 235]],
    skyLow:  [[112, 36, 90],   [255, 213, 184]],
    seaFar:  [[34, 22, 60],    [122, 196, 200]],
    seaNear: [[19, 14, 33],    [163, 222, 212]],
    line:    [[69, 224, 207],  [255, 255, 255]],
    glint:   [[255, 233, 199], [255, 250, 232]],
    sandTop: [[46, 34, 56],    [244, 221, 182]],
    sandLow: [[26, 20, 37],    [233, 205, 158]],
    foam:    [[255, 128, 186], [255, 255, 255]]
  };

  var isDay = function () { return root.getAttribute('data-sky') === 'day'; };
  var target = isDay() ? 1 : 0;     // 0 = night, 1 = day
  var mix = target;                 // current blend used for drawing
  var from = mix, u = 1;            // start of the current switch, and how far through it (0..1)

  function lerp(a, b, t) { return a + (b - a) * t; }
  function rgba(name, a) {
    var c = P[name], n = c[0], d = c[1];
    return 'rgba(' + Math.round(lerp(n[0], d[0], mix)) + ',' +
      Math.round(lerp(n[1], d[1], mix)) + ',' +
      Math.round(lerp(n[2], d[2], mix)) + ',' + (a == null ? 1 : a) + ')';
  }

  // Stars keep their places across resizes (positions are 0..1).
  var stars = [];
  for (var s = 0; s < 55; s++) {
    stars.push({ x: Math.random(), y: Math.random() * 0.9, r: 0.5 + Math.random() * 0.9,
      ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 1.6 });
  }

  var W = 0, H = 0, dpr = 1;
  var ripples = [];
  var running = false, visible = true, raf = 0, last = 0, clock = 0;

  function resize() {
    var r = scene.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!running) draw(clock);
  }

  function horizon() { return H * 0.44; }
  function shore() { return H * 0.8; }

  function rippleAt(x, y0, t) {
    var sum = 0;
    for (var i = 0; i < ripples.length; i++) {
      var r = ripples[i], age = t - r.t0, R = 75 * age;
      var dy = (y0 - r.y) * 2.4;
      if (Math.abs(dy) > R + 70) continue;
      var dx = x - r.x, d = Math.sqrt(dx * dx + dy * dy), q = d - R;
      if (q > 70 || q < -70) continue;
      sum += r.a * Math.exp(-age * 1.1) * Math.exp(-(q * q) / 968) * Math.sin(q * 0.22);
    }
    return sum;
  }

  function disc(x, y, r, fill, halo, haloA, haloR) {
    // halo is "r,g,b"; fade it to the same colour at zero alpha (not to black)
    var g = ctx.createRadialGradient(x, y, r * 0.6, x, y, haloR);
    g.addColorStop(0, 'rgba(' + halo + ',' + haloA.toFixed(3) + ')');
    g.addColorStop(1, 'rgba(' + halo + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, haloR, 0, 6.2832); ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  }

  function draw(t) {
    var hz = horizon(), sh = shore();
    ctx.clearRect(0, 0, W, H);

    // Sky
    var g = ctx.createLinearGradient(0, 0, 0, hz);
    g.addColorStop(0, rgba('skyTop'));
    g.addColorStop(0.55, rgba('skyMid'));
    g.addColorStop(1, rgba('skyLow'));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, hz + 1);

    // Stars fade out by day
    var starA = 1 - mix;
    if (starA > 0.01) {
      for (var i = 0; i < stars.length; i++) {
        var st = stars[i];
        var a = starA * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * st.sp + st.ph)));
        ctx.fillStyle = 'rgba(255,240,250,' + a.toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(st.x * W, st.y * hz, st.r, 0, 6.2832); ctx.fill();
      }
    }

    // Moon sets and sun rises as the sky switches
    var r0 = Math.max(12, Math.min(24, H * 0.055));
    var moonX = W * 0.3, sunX = W * 0.36;
    var moonY = lerp(H * 0.16, hz + r0 * 3, mix);
    var sunY = lerp(hz + r0 * 3, H * 0.17, mix);
    disc(moonX, moonY, r0, 'rgb(246,236,217)', '255,233,199', 0.22 * (1 - mix), r0 * 5);
    disc(sunX, sunY, r0 * 1.15, 'rgb(255,246,222)', '255,224,160', 0.55 * mix, r0 * 4.5);

    // Sea
    g = ctx.createLinearGradient(0, hz, 0, sh + 20);
    g.addColorStop(0, rgba('seaFar'));
    g.addColorStop(1, rgba('seaNear'));
    ctx.fillStyle = g;
    ctx.fillRect(0, hz, W, H - hz);
    ctx.fillStyle = rgba('foam', 0.35);
    ctx.fillRect(0, hz, W, 1);

    // Wave lines, denser and flatter towards the horizon
    var rows = W < 600 ? 12 : 16, step = W < 600 ? 6 : 8;
    var glintX = lerp(moonX, sunX, mix);
    var glintA = Math.abs(1 - 2 * mix) * 0.6 + 0.15;
    for (var row = 0; row < rows; row++) {
      var f = (row + 1) / rows;
      var y0 = hz + (sh - hz) * Math.pow(f, 1.8);
      var amp = 0.5 + 4.5 * f * f;
      var k = 0.035 - 0.022 * f;
      var sp = 0.5 + 0.9 * f;
      var ph = row * 1.7;
      ctx.beginPath();
      for (var x = 0; x <= W + step; x += step) {
        var y = y0 + amp * Math.sin(k * x + sp * t + ph) +
          amp * 0.5 * Math.sin(k * 2.3 * x - sp * 1.3 * t + ph * 0.7);
        if (ripples.length) y += rippleAt(x, y0, t);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.lineWidth = 0.8 + 1.4 * f;
      ctx.strokeStyle = rgba('line', lerp(0.1 + 0.5 * f, 0.3 + 0.45 * f, mix));
      ctx.stroke();

      // Shimmering reflection under the moon or sun
      var hw = 8 + 70 * f;
      ctx.save();
      ctx.beginPath();
      ctx.rect(glintX - hw, y0 - 20, hw * 2, 40);
      ctx.clip();
      ctx.beginPath();
      for (x = Math.floor((glintX - hw) / step) * step; x <= glintX + hw + step; x += step) {
        y = y0 + amp * Math.sin(k * x + sp * t + ph) +
          amp * 0.5 * Math.sin(k * 2.3 * x - sp * 1.3 * t + ph * 0.7);
        if (ripples.length) y += rippleAt(x, y0, t);
        if (x <= glintX - hw) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.setLineDash([4 + 10 * f, 3 + 6 * f]);
      ctx.lineDashOffset = (row % 2 ? 1 : -1) * t * 14;
      ctx.lineWidth = 1 + 1.6 * f;
      ctx.strokeStyle = rgba('glint', glintA * (1 - 0.4 * f));
      ctx.stroke();
      ctx.restore();
    }
    ctx.setLineDash([]);

    // Shoreline: the swash runs up the sand and back
    var swash = 7 * Math.sin(t * 0.55);
    var edge = function (x) {
      return sh + 5 * Math.sin(x * 0.012 + t * 0.7) + 3 * Math.sin(x * 0.031 - t * 0.4) + swash;
    };
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (x = 0; x <= W + step; x += step) ctx.lineTo(x, edge(x) - 5 - 4 * Math.max(0, Math.sin(t * 0.55)));
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = rgba('foam', 0.12);
    ctx.fill();

    g = ctx.createLinearGradient(0, sh - 10, 0, H);
    g.addColorStop(0, rgba('sandTop'));
    g.addColorStop(1, rgba('sandLow'));
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (x = 0; x <= W + step; x += step) ctx.lineTo(x, edge(x));
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();

    ctx.beginPath();
    for (x = 0; x <= W + step; x += step) {
      if (x === 0) ctx.moveTo(x, edge(x)); else ctx.lineTo(x, edge(x));
    }
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = rgba('foam', 0.55);
    ctx.stroke();
  }

  function frame(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    clock += dt;
    if (u < 1) {
      // ease-out over 1.2s, in step with the page background's CSS transition
      u = Math.min(1, u + dt / 1.2);
      mix = from + (target - from) * (1 - Math.pow(1 - u, 3));
    }
    while (ripples.length && clock - ripples[0].t0 > 3.5) ripples.shift();
    draw(clock);
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduce.matches || !visible || document.hidden) return;
    running = true; last = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  // Ripples from the pointer
  var lastDrop = { x: -999, y: -999, t: -1 };
  function local(e) {
    var r = scene.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function drop(x, y, a) {
    if (y < horizon() - 6 || y > shore() + 12) return;
    ripples.push({ x: x, y: y, t0: clock, a: a });
    if (ripples.length > 40) ripples.shift();
    scene.classList.add('is-touched');
  }
  scene.addEventListener('pointermove', function (e) {
    if (!running) return;
    var q = local(e);
    var moved = Math.abs(q.x - lastDrop.x) + Math.abs(q.y - lastDrop.y);
    if (moved > 28 || clock - lastDrop.t > 0.15) {
      drop(q.x, q.y, 5);
      lastDrop = { x: q.x, y: q.y, t: clock };
    }
  });
  scene.addEventListener('pointerdown', function (e) {
    if (!running) return;
    var q = local(e);
    drop(q.x, q.y, 11);
  });

  // Day / night
  new MutationObserver(function () {
    target = isDay() ? 1 : 0;
    from = mix; u = 0;
    if (!running) { u = 1; mix = target; draw(clock); }
  }).observe(root, { attributes: true, attributeFilter: ['data-sky'] });

  // Only animate while the scene is on screen and the tab is visible
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start(); else stop();
    }).observe(scene);
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop(); else start();
  });
  var onMotionChange = function () {
    if (reduce.matches) {
      stop(); u = 1; mix = target; draw(clock);
      document.querySelectorAll('.scene svg').forEach(function (svg) { if (svg.pauseAnimations) svg.pauseAnimations(); });
    } else {
      document.querySelectorAll('.scene svg').forEach(function (svg) { if (svg.unpauseAnimations) svg.unpauseAnimations(); });
      start();
    }
  };
  if (reduce.addEventListener) reduce.addEventListener('change', onMotionChange);

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(scene);
  else window.addEventListener('resize', resize);
  resize();
  onMotionChange();
})();
