/* =========================================================
   Rubro Detail Studio · interações
   ========================================================= */
(() => {
  'use strict';

  /* ---------- Configuração ----------
     Coloque o número da empresa abaixo (DDI + DDD + número,
     só dígitos, ex.: '5511999999999'). Todos os botões com
     [data-wa] usam este número e a mensagem do atributo data-wa.
     Vazio = o WhatsApp abre com a mensagem pronta para o
     visitante escolher o contato (modo demonstração). */
  const CONFIG = {
    whatsapp: '',
    hours: { // 0 = domingo ... 6 = sábado  →  [abre, fecha] em horas
      1: [8, 18], 2: [8, 18], 3: [8, 18], 4: [8, 18], 5: [8, 18], 6: [8, 14]
    }
  };

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Links de WhatsApp com mensagem ---------- */
  $$('[data-wa]').forEach((a) => {
    const msg = a.dataset.wa;
    a.href = `https://wa.me/${CONFIG.whatsapp}${msg ? `?text=${encodeURIComponent(msg)}` : ''}`;
  });

  /* ---------- Ano no rodapé ---------- */
  const ano = $('#ano');
  if (ano) ano.textContent = new Date().getFullYear();

  /* ---------- Header: transparência, blur e ocultar ao rolar ---------- */
  const header = $('.header');
  const waFloat = $('.wa-float');
  const nav = $('#menu');
  let lastY = window.scrollY;

  const onScrollHeader = () => {
    const y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 24);
    const menuOpen = nav.classList.contains('is-open');
    header.classList.toggle('is-hidden', !menuOpen && y > 600 && y > lastY + 4);
    if (y < lastY - 4) header.classList.remove('is-hidden');
    waFloat.classList.toggle('is-visible', y > window.innerHeight * 0.6);
    lastY = y;
  };

  /* ---------- Menu mobile ---------- */
  const burger = $('.burger');
  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    document.body.classList.toggle('is-locked', open);
    if (open) header.classList.remove('is-hidden');
  };
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  $$('a', nav).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); burger.focus(); }
  });
  window.matchMedia('(min-width: 980px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

  /* ---------- Link ativo no menu ---------- */
  const links = $$('.nav__link');
  const sections = links.map((l) => $(l.getAttribute('href'))).filter(Boolean);
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      links.forEach((l) => {
        const active = l.getAttribute('href') === `#${en.target.id}`;
        l.classList.toggle('is-active', active);
        if (active) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => spy.observe(s));

  /* ---------- Títulos: quebra em palavras para animação ---------- */
  $$('.split').forEach((el) => {
    let i = 0;
    const walk = (node) => {
      [...node.childNodes].forEach((child) => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(' '); return; }
            const w = document.createElement('span');
            w.className = 'w';
            const inner = document.createElement('span');
            inner.textContent = part;
            inner.style.setProperty('--i', i++);
            w.append(inner);
            frag.append(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) {
          walk(child);
        }
      });
    };
    el.setAttribute('aria-label', el.textContent.trim());
    walk(el);
    $$('.w', el).forEach((w) => w.setAttribute('aria-hidden', 'true'));
  });

  /* ---------- Scroll reveal ---------- */
  const revealEls = $$('.reveal, .split');
  // escalonamento dentro de grids
  $$('.services__grid, .results__grid, .diff__grid, .reviews__grid, .process__list, .contact__list').forEach((g) => {
    $$(':scope > .reveal', g).forEach((el, idx) => el.style.setProperty('--d', `${(idx % 4) * 0.09}s`));
  });
  if ('IntersectionObserver' in window && !reduced.matches) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in'));
  }

  /* ---------- Parallax discreto ---------- */
  const heroMedia = $('.hero__media');
  const parallaxEls = $$('[data-parallax]');
  let ticking = false;
  const parallax = () => {
    ticking = false;
    if (reduced.matches) return;
    const y = window.scrollY;
    const vh = window.innerHeight;
    if (y < vh * 1.2) heroMedia.style.transform = `translate3d(0, ${y * 0.28}px, 0)`;
    parallaxEls.forEach((el) => {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      const offset = (r.top + r.height / 2 - vh / 2) * -parseFloat(el.dataset.parallax);
      el.style.transform = `translate3d(0, ${offset}px, 0)`;
    });
  };

  window.addEventListener('scroll', () => {
    onScrollHeader();
    if (!ticking) { ticking = true; requestAnimationFrame(parallax); }
  }, { passive: true });
  onScrollHeader();
  parallax();

  /* ---------- Brilho que segue o cursor nos cards ---------- */
  if (window.matchMedia('(hover: hover)').matches) {
    $$('.card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    });
  }

  /* ---------- Comparador antes / depois ---------- */
  const setupCompare = (root) => {
    const frame = $('.ba__frame', root);
    const range = $('.ba__range', root);
    const set = (pct) => {
      const v = Math.max(0, Math.min(100, pct));
      root.style.setProperty('--pos', `${v}%`);
      range.value = Math.round(v);
    };
    const fromEvent = (e) => {
      const r = frame.getBoundingClientRect();
      set(((e.clientX - r.left) / r.width) * 100);
    };
    let dragging = false;
    let startX = 0;
    let startY = 0;
    frame.addEventListener('pointerdown', (e) => {
      dragging = true; startX = e.clientX; startY = e.clientY;
      if (e.pointerType === 'mouse') { frame.setPointerCapture(e.pointerId); fromEvent(e); }
    });
    frame.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') { fromEvent(e); return; } // hover no desktop
      if (!dragging) return;
      // no toque, só arrasta se o gesto for horizontal (permite rolar a página)
      if (Math.abs(e.clientX - startX) > Math.abs(e.clientY - startY)) fromEvent(e);
    });
    const end = () => { dragging = false; };
    frame.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse' && Math.abs(e.clientX - startX) < 6) fromEvent(e); end(); });
    frame.addEventListener('pointercancel', end);
    frame.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !root.classList.contains('ba--modal')) set(50); });
    range.addEventListener('input', () => set(+range.value));
    frame.addEventListener('click', () => range.focus({ preventScroll: true }));
    return set;
  };

  const items = $$('.results__grid .ba');
  items.forEach(setupCompare);

  /* ---------- Modal de imagens ampliadas ---------- */
  const modal = $('#modal');
  const modalBa = $('.ba--modal', modal);
  const setModalPos = setupCompare(modalBa);
  const mAfter = $('#modal-after');
  const mBefore = $('#modal-before');
  const mTitle = $('#modal-title');
  const mCount = $('#modal-count');
  let current = 0;
  let lastFocus = null;

  const show = (i) => {
    current = (i + items.length) % items.length;
    const it = items[current];
    const afterImg = $('.ba__after', it);
    const beforeImg = $('.ba__before img', it);
    mAfter.src = it.dataset.after; mAfter.alt = afterImg.alt;
    mBefore.src = it.dataset.before; mBefore.alt = beforeImg.alt;
    mTitle.textContent = it.dataset.title;
    mCount.textContent = `${current + 1} / ${items.length}`;
    setModalPos(50);
  };
  const open = (i) => {
    lastFocus = document.activeElement;
    show(i);
    if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
    document.body.classList.add('is-locked');
  };
  const close = () => {
    if (typeof modal.close === 'function') modal.close(); else modal.removeAttribute('open');
  };
  modal.addEventListener('close', () => {
    document.body.classList.remove('is-locked');
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  });

  items.forEach((it, i) => {
    $('.ba__zoom', it).addEventListener('click', () => open(i));
    $('.ba__frame', it).addEventListener('dblclick', () => open(i));
  });
  $('.modal__close', modal).addEventListener('click', close);
  $$('.modal__arrow', modal).forEach((b) => b.addEventListener('click', () => show(current + Number(b.dataset.dir))));
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); }); // clique no fundo
  modal.addEventListener('keydown', (e) => {
    if (e.target.matches('.ba__range')) return;
    if (e.key === 'ArrowRight') show(current + 1);
    if (e.key === 'ArrowLeft') show(current - 1);
  });

  /* ---------- Status de funcionamento (horário demonstrativo) ---------- */
  const status = $('#status');
  if (status) {
    const now = new Date();
    const h = now.getHours() + now.getMinutes() / 60;
    const slot = CONFIG.hours[now.getDay()];
    const isOpen = !!slot && h >= slot[0] && h < slot[1];
    status.textContent = isOpen ? 'Aberto agora' : 'Fechado agora · responderemos no próximo horário';
    status.classList.add(isOpen ? 'is-open' : 'is-closed');
    status.hidden = false;
  }
})();
