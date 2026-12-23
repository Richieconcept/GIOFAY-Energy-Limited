/* GIOFAY Energy Limited: menu, home page interactions and the contact form. */
{
  const find = (selector, root = document) => root.querySelector(selector);
  const findAll = (selector, root = document) => [...root.querySelectorAll(selector)];

  /* Mobile menu ----------------------------------------------------------- */
  const burger = find('.burger');
  const nav = find('.nav');

  const setMenu = (open) => {
    nav.classList.toggle('open', open);
    document.body.classList.toggle('locked', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };

  burger.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  findAll('a', nav).forEach((link) => link.addEventListener('click', () => setMenu(false)));
  matchMedia('(min-width: 1041px)').addEventListener('change', () => setMenu(false));

  /* Services submenu (hover works in CSS; this adds click and keyboard) ----- */
  const group = find('.has-sub');
  const caret = find('.caret');

  const setSubmenu = (open) => {
    group.classList.toggle('open', open);
    caret.setAttribute('aria-expanded', open);
  };

  caret.addEventListener('click', () => setSubmenu(!group.classList.contains('open')));
  document.addEventListener('click', (event) => {
    if (!group.contains(event.target)) setSubmenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (nav.classList.contains('open')) burger.focus();
    setSubmenu(false);
    setMenu(false);
  });

  /* Home: service panels open on hover or keyboard focus -------------------- */
  const panels = findAll('.panel');
  const openPanel = (chosen) => panels.forEach((panel) => panel.classList.toggle('open', panel === chosen));
  panels.forEach((panel) => {
    panel.addEventListener('pointerenter', () => openPanel(panel));
    panel.addEventListener('focus', () => openPanel(panel));
  });

  /* Home: the job pipeline fills as it moves up the screen ------------------ */
  const run = find('.run');
  if (run && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let waiting = false;
    const fill = () => {
      waiting = false;
      const box = run.getBoundingClientRect();
      const start = innerHeight * 0.88;
      const distance = innerHeight * 0.45 + box.height * 0.5;
      const progress = Math.min(1, Math.max(0.04, (start - box.top) / distance));
      run.style.setProperty('--p', progress.toFixed(3));
    };
    const request = () => {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(fill);
    };
    addEventListener('scroll', request, { passive: true });
    addEventListener('resize', request);
    fill();
  }

  /* Services: highlight the section being read ------------------------------ */
  const jumps = findAll('.jump a');
  if (jumps.length) {
    const watcher = new IntersectionObserver((entries) => {
      entries.filter((entry) => entry.isIntersecting).forEach((entry) => {
        jumps.forEach((link) => link.classList.toggle('now', link.hash === `#${entry.target.id}`));
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    findAll('.service').forEach((section) => watcher.observe(section));
  }

  /* Contact form ------------------------------------------------------------ */
  const form = find('#enquiry');
  if (form) {
    const note = find('#form-note');
    const button = find('button[type="submit"]', form);
    const COMPANY_EMAIL = 'giofayenergy@gmail.com';

    const rules = {
      name: (value) => (value ? '' : 'Enter your name.'),
      email: (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : 'Enter an email address we can reply to, such as name@company.com.'),
      phone: (value) => (!value || value.replace(/\D/g, '').length >= 7 ? '' : 'Enter the full phone number, or leave it empty.'),
      message: (value) => (value.length >= 10 ? '' : 'Tell us a little about the job.'),
    };

    const check = (id) => {
      const field = form.elements[id];
      const problem = rules[id](field.value.trim());
      field.setAttribute('aria-invalid', Boolean(problem));
      find(`#${id}-error`).textContent = problem;
      return !problem;
    };

    Object.keys(rules).forEach((id) => {
      form.elements[id].addEventListener('input', () => {
        if (form.elements[id].getAttribute('aria-invalid') === 'true') check(id);
      });
    });

    const asText = () => {
      const value = (id) => form.elements[id].value.trim();
      return [
        `Name: ${value('name')}`,
        `Company: ${value('company') || 'Not given'}`,
        `Email: ${value('email')}`,
        `Phone: ${value('phone') || 'Not given'}`,
        `Service: ${value('service')}`,
        '',
        value('message'),
      ].join('\n');
    };

    const showNote = (kind, text) => {
      note.hidden = false;
      note.dataset.kind = kind;
      note.replaceChildren(Object.assign(document.createElement('p'), { textContent: text }));
      note.focus();
    };

    /* If the server cannot take the message, the visitor keeps what they typed
       and can send it from their own email instead. */
    const offerEmail = () => {
      const text = asText();
      showNote('problem', `Your message has not been sent. Open it in your email app, or copy it and send it to ${COMPANY_EMAIL}.`);

      const actions = Object.assign(document.createElement('div'), { className: 'actions' });
      const mail = Object.assign(document.createElement('a'), {
        className: 'btn btn-red',
        textContent: 'Open in email',
        href: `mailto:${COMPANY_EMAIL}?subject=${encodeURIComponent('Enquiry: ' + form.elements.service.value)}&body=${encodeURIComponent(text)}`,
      });
      const copy = Object.assign(document.createElement('button'), {
        className: 'btn btn-line',
        type: 'button',
        textContent: 'Copy message',
      });
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(text);
          copy.textContent = 'Message copied';
        } catch {
          copy.textContent = 'Copy is blocked in this browser';
        }
      });
      actions.append(mail, copy);
      note.append(actions);
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const wrong = Object.keys(rules).filter((id) => !check(id));
      if (wrong.length) {
        form.elements[wrong[0]].focus();
        return;
      }

      button.disabled = true;
      button.textContent = 'Sending…';
      try {
        const response = await fetch(form.getAttribute('action'), { method: 'POST', body: new FormData(form) });
        const result = await response.json();
        if (!response.ok || result.sent !== true) throw new Error('Message was not accepted');
        form.reset();
        showNote('sent', 'Your message has been sent. We will reply to the email address you gave.');
      } catch {
        offerEmail();
      } finally {
        button.disabled = false;
        button.textContent = 'Send message';
      }
    });
  }

  /* Footer year ------------------------------------------------------------- */
  find('#year').textContent = new Date().getFullYear();
}
