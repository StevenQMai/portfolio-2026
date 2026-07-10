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

  const RESUME_URL = 'public/career/Steven_Mai_Resume.pdf';
  const GITHUB_URL = 'https://github.com/StevenQMai';
  const CONTACTS = [
    { label: 'linkedin', url: 'https://www.linkedin.com/in/steven-mai7/' },
    { label: 'instagram', url: 'https://www.instagram.com/realstvn/' },
    { label: 'email', display: 'stevenmai77777@gmail.com' },
    { label: 'phone', display: '470-357-8505' },
  ];

  const PICS = [
    { name: 'beanie.jpg', src: 'public/pics/beanie.jpg' },
    { name: 'childhood.jpg', src: 'public/pics/childhood.jpg' },
    { name: 'recording_booth.jpg', src: 'public/pics/recording_booth.jpg' },
  ];

  let dropPic = () => {};
  let clearPics = () => {};
  const physicsCanvas = document.getElementById('physics-canvas');

  if (physicsCanvas && typeof Matter !== 'undefined') {
    const { Engine, Render, Runner, Bodies, Body, Composite, Mouse, MouseConstraint, Events } = Matter;

    const engine = Engine.create();
    engine.gravity.y = 1;

    let vw = window.innerWidth;
    let vh = window.innerHeight;

    const render = Render.create({
      canvas: physicsCanvas,
      engine,
      options: {
        width: vw,
        height: vh,
        wireframes: false,
        background: 'transparent',
        pixelRatio: window.devicePixelRatio || 1,
      },
    });

    const wallOpts = { isStatic: true, render: { visible: false } };
    const TALL = 100000;
    const ground = Bodies.rectangle(vw / 2, vh + 30, vw * 4, 60, wallOpts);
    const leftWall = Bodies.rectangle(-30, vh / 2, 60, TALL, wallOpts);
    const rightWall = Bodies.rectangle(vw + 30, vh / 2, 60, TALL, wallOpts);
    Composite.add(engine.world, [ground, leftWall, rightWall]);

    const mouse = Mouse.create(physicsCanvas);
    const mouseConstraint = MouseConstraint.create(engine, {
      mouse,
      constraint: { stiffness: 0.15, render: { visible: false } },
    });
    Composite.add(engine.world, mouseConstraint);
    render.mouse = mouse;

    Render.run(render);
    Runner.run(Runner.create(), engine);

    window.addEventListener('resize', () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      render.canvas.width = vw;
      render.canvas.height = vh;
      render.options.width = vw;
      render.options.height = vh;
      Body.setPosition(ground, { x: vw / 2, y: vh + 30 });
      Body.setPosition(rightWall, { x: vw + 30, y: vh / 2 });
      Body.setPosition(leftWall, { x: -30, y: vh / 2 });
    });

    Events.on(engine, 'afterUpdate', () => {
      const bodies = Composite.allBodies(engine.world);
      for (const b of bodies) {
        if (b.isStatic) continue;
        const halfW = (b.bounds.max.x - b.bounds.min.x) / 2;
        const halfH = (b.bounds.max.y - b.bounds.min.y) / 2;
        let x = b.position.x;
        let y = b.position.y;
        let clamped = false;
        if (x < halfW) { x = halfW; clamped = true; }
        else if (x > vw - halfW) { x = vw - halfW; clamped = true; }
        if (y > vh - halfH) { y = vh - halfH; clamped = true; }
        if (clamped) {
          Body.setPosition(b, { x, y });
          Body.setVelocity(b, { x: b.velocity.x * -0.3, y: b.velocity.y * -0.3 });
        }
      }
    });

    const MAX_CARD_DIM = 260;

    const spawnPic = (src) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const cap = Math.min(MAX_CARD_DIM, vw * 0.5, vh * 0.6);
        const scale = Math.min(1, cap / Math.max(img.naturalWidth, img.naturalHeight));
        const w = img.naturalWidth * scale;
        const h = img.naturalHeight * scale;
        const x = w / 2 + Math.random() * Math.max(0, vw - w);
        const y = -h / 2 - 20;
        const body = Bodies.rectangle(x, y, w, h, {
          restitution: 0.35,
          friction: 0.4,
          frictionAir: 0.015,
          density: 0.002,
          angle: (Math.random() - 0.5) * 0.6,
          render: {
            sprite: {
              texture: src,
              xScale: scale,
              yScale: scale,
            },
          },
        });
        Composite.add(engine.world, body);
      };
      img.src = src;
    };

    dropPic = (src) => spawnPic(src);

    clearPics = () => {
      const bodies = Composite.allBodies(engine.world);
      for (const b of bodies) {
        if (!b.isStatic) Composite.remove(engine.world, b);
      }
    };
  }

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

    const renderPicsTree = () => {
      const tree = document.createElement('div');
      tree.className = 'term-tree';

      const root = document.createElement('div');
      root.className = 'term-line term-info';
      root.textContent = '📁 pics/';
      tree.appendChild(root);

      PICS.forEach((p, i) => {
        const isLast = i === PICS.length - 1;
        const row = document.createElement('div');
        row.className = 'term-line term-tree-row';

        const branch = document.createElement('span');
        branch.className = 'term-tree-branch';
        branch.textContent = (isLast ? '└── ' : '├── ') + '📄 ';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'term-tree-file';
        btn.textContent = p.name;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          dropPic(p.src);
          line('dropped ' + p.name, 'term-info');
        });

        row.appendChild(branch);
        row.appendChild(btn);
        tree.appendChild(row);
      });

      termOut.appendChild(tree);
    };

    const renderContactMenu = () => {
      contactMenuEl = document.createElement('div');
      contactMenuEl.className = 'contact-menu';
      const myMenu = contactMenuEl;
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
          if (contactMenuEl !== myMenu) return;
          contactIndex = i;
          refreshContactMenu();
        });
        item.addEventListener('click', () => {
          if (contactMenuEl === myMenu) {
            contactIndex = i;
            refreshContactMenu();
          }
          runContact(c);
        });
        myMenu.appendChild(item);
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
      ['  resume                                     — open resume + download prompt', 'term-info'],
      ['  contact                                    — show contact methods', 'term-info'],
      ['  pics                                       — list pics directory', 'term-info'],
      ['  github                                     — open github profile', 'term-info'],
      ['  theme / toggle                             — toggle light / dark', 'term-info'],
      ['  light / dark                               — set theme directly', 'term-info'],
      ['  help                                       — show this menu', 'term-info'],
      ['  clear                                      — clear the terminal', 'term-info'],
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
      } else if (cmd === 'pics') {
        renderPicsTree();
        mode = 'idle';
      } else if (cmd === 'clear') {
        termOut.innerHTML = '';
        contactMenuEl = null;
        clearPics();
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
          runContact(CONTACTS[contactIndex]);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          line('cancelled', 'term-info');
          closeContactMenu();
          mode = 'idle';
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

    termInput.addEventListener('blur', () => {
      setTimeout(focusInput, 0);
    });

    window.addEventListener('focus', focusInput);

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
