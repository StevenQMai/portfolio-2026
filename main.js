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

  const getTheme = () => document.documentElement.getAttribute('data-theme') || 'light';
  const setTheme = (next) => {
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  };

  const toggle = document.getElementById('theme-toggle');
  if (toggle) {
    toggle.addEventListener('click', () => {
      setTheme(getTheme() === 'light' ? 'dark' : 'light');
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

  const RESUME_URL = 'resume.pdf';
  const GITHUB_URL = 'https://github.com/StevenQMai';
  const CONTACTS = [
    { label: 'linkedin', url: 'https://www.linkedin.com/in/steven-mai7/' },
    { label: 'instagram', url: 'https://www.instagram.com/realstvn/' },
    { label: 'email', display: 'stevenmai77777@gmail.com' },
    { label: 'phone', display: '470-357-8505' },
  ];

  const termRoot = document.getElementById('terminal');
  const termOut = document.getElementById('terminal-out');
  const termIn = document.getElementById('terminal-in');
  const termInput = document.getElementById('terminal-input');
  const termMirror = termIn && termIn.querySelector('.input-mirror');

  if (termRoot && termOut && termInput && termMirror) {
    let mode = 'idle';
    let contactIndex = 0;
    let contactMenuEl = null;

    const syncMirror = () => { termMirror.textContent = termInput.value; };

    const focusInput = () => {
      try { termInput.focus({ preventScroll: true }); } catch (_) { termInput.focus(); }
    };

    const copyToClipboard = (text) => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text);
      }
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (_) {}
      ta.remove();
      return Promise.resolve();
    };

    const line = (text, cls) => {
      const el = document.createElement('div');
      el.className = 'term-line term-copyable' + (cls ? ' ' + cls : '');
      el.textContent = text;
      el.title = 'click to copy';
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const value = el.textContent;
        copyToClipboard(value).then(() => {
          const note = document.createElement('div');
          note.className = 'term-line term-info term-copied';
          note.textContent = 'copied to clipboard';
          termOut.appendChild(note);
        });
      });
      termOut.appendChild(el);
      return el;
    };

    const echo = (value) => {
      const el = document.createElement('div');
      el.className = 'term-line term-echo';
      const arrow = document.createElement('span');
      arrow.className = 'term-arrow';
      arrow.textContent = '>';
      el.appendChild(arrow);
      el.appendChild(document.createTextNode(value));
      termOut.appendChild(el);
    };

    const renderContactMenu = () => {
      contactMenuEl = document.createElement('div');
      contactMenuEl.className = 'contact-menu';
      CONTACTS.forEach((c, i) => {
        const item = document.createElement('div');
        item.className = 'contact-item' + (i === contactIndex ? ' active' : '');
        const ind = document.createElement('span');
        ind.className = 'ind';
        ind.textContent = i === contactIndex ? '>' : ' ';
        const label = document.createElement('span');
        label.textContent = c.label;
        item.appendChild(ind);
        item.appendChild(label);
        item.addEventListener('mouseenter', () => {
          if (mode !== 'contact-select') return;
          contactIndex = i;
          refreshContactMenu();
        });
        item.addEventListener('click', () => {
          if (mode !== 'contact-select') return;
          contactIndex = i;
          selectContact();
        });
        contactMenuEl.appendChild(item);
      });
      const hint = document.createElement('div');
      hint.className = 'term-hint';
      hint.textContent = '↑↓ navigate · enter select · esc cancel';
      contactMenuEl.appendChild(hint);
      termOut.appendChild(contactMenuEl);
    };

    const refreshContactMenu = () => {
      if (!contactMenuEl) return;
      const items = contactMenuEl.querySelectorAll('.contact-item');
      items.forEach((item, i) => {
        const active = i === contactIndex;
        item.classList.toggle('active', active);
        const ind = item.querySelector('.ind');
        if (ind) ind.textContent = active ? '>' : ' ';
      });
    };

    const closeContactMenu = () => {
      if (contactMenuEl) {
        const hint = contactMenuEl.querySelector('.term-hint');
        if (hint) hint.remove();
      }
      contactMenuEl = null;
    };

    const runContact = (c) => {
      if (c.display) {
        line(c.display, 'term-info');
      } else {
        window.open(c.url, '_blank', 'noopener,noreferrer');
        line('opened ' + c.label, 'term-info');
      }
    };

    const selectContact = () => {
      runContact(CONTACTS[contactIndex]);
      closeContactMenu();
      mode = 'idle';
    };

    const normalizePhone = (s) => s.replace(/[^0-9]/g, '');
    const phoneDigits = CONTACTS
      .filter((c) => c.label === 'phone' && c.display)
      .map((c) => normalizePhone(c.display));

    const CONTACT_ALIASES = {
      'phone number': 'phone',
      'phone#': 'phone',
      'number': 'phone',
    };

    const findContactShortcut = (cmd) => {
      const alias = CONTACT_ALIASES[cmd];
      const label = alias || cmd;
      const direct = CONTACTS.find((c) => c.label === label);
      if (direct) return direct;
      const digits = normalizePhone(cmd);
      if (digits.length >= 7 && phoneDigits.includes(digits)) {
        return CONTACTS.find((c) => c.label === 'phone');
      }
      return null;
    };

    const HELP_LINES = [
      ['available commands:', 'term-info'],
      ['  resume              — open resume + prompt to download', 'term-info'],
      ['  contact             — show contact methods', 'term-info'],
      ['  github              — open github profile', 'term-info'],
      ['  theme / toggle      — toggle light / dark', 'term-info'],
      ['  light / dark        — set theme directly', 'term-info'],
      ['  help                — show this menu', 'term-info'],
      ['  clear               — clear the terminal', 'term-info'],
      ['shortcuts (skip the contact menu):', 'term-info'],
      ['  linkedin, instagram, email, phone', 'term-info'],
      ['tips:', 'term-info'],
      ['  · click any terminal output to copy it to your clipboard', 'term-info'],
      ['  · click the nav buttons to run their command instantly', 'term-info'],
      ['  · click the coin to flip it', 'term-info'],
    ];

    const runHelp = () => {
      HELP_LINES.forEach(([text, cls]) => line(text, cls));
    };

    const triggerResumeDownload = () => {
      const a = document.createElement('a');
      a.href = RESUME_URL;
      a.download = 'steven-mai-resume.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
    };

    const runCommand = (raw) => {
      const cmd = raw.trim().toLowerCase();
      echo(raw);
      if (cmd === '') return;
      if (cmd === 'resume') {
        window.open(RESUME_URL, '_blank', 'noopener,noreferrer');
        line('download resume? [y/n]', 'term-prompt');
        mode = 'confirm-resume';
      } else if (cmd === 'contact') {
        contactIndex = 0;
        renderContactMenu();
        mode = 'contact-select';
      } else if (cmd === 'github') {
        window.open(GITHUB_URL, '_blank', 'noopener,noreferrer');
        line('opened github', 'term-info');
        mode = 'idle';
      } else if (cmd === 'clear') {
        termOut.innerHTML = '';
        contactMenuEl = null;
        mode = 'idle';
      } else if (cmd === 'help') {
        runHelp();
        mode = 'idle';
      } else if (cmd === 'dark' || cmd === 'light') {
        setTheme(cmd);
        line(cmd + ' mode', 'term-info');
        mode = 'idle';
      } else if (cmd === 'theme' || cmd === 'toggle') {
        const next = getTheme() === 'light' ? 'dark' : 'light';
        setTheme(next);
        line(next + ' mode', 'term-info');
        mode = 'idle';
      } else {
        const shortcut = findContactShortcut(cmd);
        if (shortcut) {
          runContact(shortcut);
          mode = 'idle';
        } else {
          line('command not found: ' + cmd, 'term-error');
          mode = 'idle';
        }
      }
    };

    const handleResumeConfirm = (raw) => {
      const v = raw.trim().toLowerCase();
      echo(raw);
      if (v === 'y' || v === 'yes') {
        triggerResumeDownload();
        line('downloaded resume.pdf', 'term-info');
      } else {
        line('cancelled', 'term-info');
      }
      mode = 'idle';
    };

    termInput.addEventListener('input', syncMirror);

    termInput.addEventListener('keydown', (e) => {
      if (mode === 'contact-select') {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          contactIndex = (contactIndex + 1) % CONTACTS.length;
          refreshContactMenu();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          contactIndex = (contactIndex - 1 + CONTACTS.length) % CONTACTS.length;
          refreshContactMenu();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          selectContact();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          line('cancelled', 'term-info');
          closeContactMenu();
          mode = 'idle';
        } else if (e.key.length === 1) {
          e.preventDefault();
        }
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const val = termInput.value;
        termInput.value = '';
        syncMirror();
        if (mode === 'confirm-resume') {
          handleResumeConfirm(val);
        } else {
          runCommand(val);
        }
      }
    });

    termRoot.addEventListener('click', () => focusInput());

    const executeCmd = (cmd) => {
      if (mode !== 'idle') {
        closeContactMenu();
        mode = 'idle';
      }
      termInput.value = '';
      syncMirror();
      runCommand(cmd);
      focusInput();
    };

    document.querySelectorAll('.links a[data-cmd]').forEach((a) => {
      a.addEventListener('click', (e) => {
        e.preventDefault();
        executeCmd(a.dataset.cmd);
      });
    });

    const helpBtn = document.getElementById('help-toggle');
    if (helpBtn) {
      helpBtn.addEventListener('click', () => executeCmd('help'));
    }

    focusInput();
  }
})();
