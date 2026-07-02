(() => {
  const targets = document.querySelectorAll('h1, .tagline, .bio, .links a');

  const wrap = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let node;
    while ((node = walker.nextNode())) nodes.push(node);

    for (const textNode of nodes) {
      const inAnchor = !!textNode.parentNode.closest('a');
      const frag = document.createDocumentFragment();
      const tokens = textNode.textContent.split(/(\s+)/);

      for (const token of tokens) {
        if (token === '') continue;
        const isWs = /^\s+$/.test(token);

        if (isWs && !inAnchor) {
          frag.appendChild(document.createTextNode(token));
          continue;
        }

        const word = document.createElement('span');
        word.className = isWs ? 'word word-space' : 'word';
        for (const ch of token) {
          const span = document.createElement('span');
          span.className = 'char';
          span.textContent = ch;
          span.style.setProperty('--d', (Math.random() * 40).toFixed(0) + 'ms');
          word.appendChild(span);
        }
        frag.appendChild(word);
      }

      textNode.parentNode.replaceChild(frag, textNode);
    }
  };

  targets.forEach(wrap);

  const toggle = document.getElementById('theme-toggle');
  if (toggle) {
    toggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      const next = current === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
  }

  let lastX = null;
  let lastY = null;
  let lastTrail = 0;
  const TRAIL_STEP = 1;
  const TRAIL_MAX = 24;

  const spawnDot = (x, y) => {
    const dot = document.createElement('div');
    dot.className = 'cursor-trail';
    dot.style.left = x + 'px';
    dot.style.top = y + 'px';
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 650);
  };

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const now = performance.now();
    if (now - lastTrail < 8) return;
    lastTrail = now;
    const x = e.clientX;
    const y = e.clientY;
    if (lastX === null) {
      spawnDot(x, y);
    } else {
      const dx = x - lastX;
      const dy = y - lastY;
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.min(TRAIL_MAX, Math.round(dist / TRAIL_STEP)));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        spawnDot(lastX + dx * t, lastY + dy * t);
      }
    }
    lastX = x;
    lastY = y;
  });

  window.addEventListener('pointerleave', () => {
    lastX = null;
    lastY = null;
  });

  const coinBtn = document.querySelector('.coin-btn');
  const coin = coinBtn && coinBtn.querySelector('.coin');
  if (coinBtn && coin) {
    let totalRotation = 0;
    coinBtn.addEventListener('click', () => {
      const spins = 4 + Math.floor(Math.random() * 3);
      const resultAngle = Math.random() < 0.5 ? 0 : 180;
      const currentMod = ((totalRotation % 360) + 360) % 360;
      let add = spins * 360 + (resultAngle - currentMod);
      if (add < 360) add += 360;
      totalRotation += add;
      coin.style.transform = `rotateY(${totalRotation}deg)`;
    });
  }
})();
