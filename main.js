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
})();
