/* Lume Odontologia · scripts do site
   Edite as constantes abaixo para adaptar o site a uma clínica real. */
{
  // Número do WhatsApp da clínica: código do país + DDD + número, só dígitos.
  const WHATSAPP = '5511900000000';

  const ICONS = {
    orto: '<path d="M4 9c0-2 1.5-3 3-3h10c1.5 0 3 1 3 3v6c0 2-1.5 3-3 3H7c-1.5 0-3-1-3-3V9Z"/><path d="M4 12h16M8 9v6M12 9v6M16 9v6"/>',
    impl: '<path d="M8 4c1.4-1 2.7-1 4 0 1.3-1 2.6-1 4 0 1.5 1.3 1 3.7 0 5H8c-1-1.3-1.5-3.7 0-5Z"/><path d="M9 12h6M9.5 15h5M10 18h4M11 21h2"/>',
    clar: '<path d="M12 3v2M12 19v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M3 12h2M19 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/><circle cx="12" cy="12" r="4"/>',
    endo: '<path d="M7 4c1.7-1.2 3.3-1.2 5 0 1.7-1.2 3.3-1.2 5 0 2 1.7 1.4 5-.3 8L15 20c-.4 1-1.6 1-1.8-.2L12.5 15h-1l-.7 4.8c-.2 1.2-1.4 1.2-1.8.2L7.3 12C5.6 9 5 5.7 7 4Z"/><path d="M12 7v6"/>',
    perio: '<path d="M3 13c3-2 6-2 9 0s6 2 9 0"/><path d="M7 12V6.5C7 5 8 4 9.3 4s2.2 1 2.2 2.5V13M12.5 13V6.5C12.5 5 13.4 4 14.7 4S17 5 17 6.5V12"/><path d="M5 17c2.5 1.5 4.5 2 7 2s4.5-.5 7-2"/>',
    pedi: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2"/><path d="M9 9.5h.01M15 9.5h.01"/>',
    prot: '<path d="M3 10c0-2 2-4 9-4s9 2 9 4c0 4-3 8-9 8s-9-4-9-8Z"/><path d="M7 10v2.5M10.3 10v3M13.7 10v3M17 10v2.5"/>',
    harm: '<path d="M12 3c-4 0-6.5 3.2-6.5 7.3 0 4.9 3.2 9.7 6.5 10.7 3.3-1 6.5-5.8 6.5-10.7C18.5 6.2 16 3 12 3Z"/><path d="M9 15c1.8 1.2 4.2 1.2 6 0M9.5 9.5h.01M14.5 9.5h.01"/>'
  };

  const SPECIALTIES = [
    {id:'orto', name:'Ortodontia', text:'Corrige a posição dos dentes e o encaixe da mordida, melhorando função, higiene e estética.', items:['Aparelhos fixos metálicos e estéticos','Alinhadores transparentes','Acompanhamento para crianças e adultos']},
    {id:'impl', name:'Implantodontia', text:'Repõe dentes perdidos com implantes que devolvem firmeza para mastigar e segurança para sorrir.', items:['Implantes unitários e múltiplos','Planejamento com tomografia','Enxertos quando indicados']},
    {id:'clar', name:'Clareamento dental', text:'Clareia o tom dos dentes com técnicas supervisionadas, respeitando a sensibilidade de cada paciente.', items:['Clareamento em consultório','Clareamento caseiro com moldeira','Avaliação prévia obrigatória']},
    {id:'endo', name:'Endodontia', text:'O tratamento de canal trata a polpa do dente inflamada ou infectada, aliviando a dor e preservando o dente.', items:['Tratamento e retratamento de canal','Localizador apical e instrumentação moderna','Anestesia com conforto']},
    {id:'perio', name:'Periodontia', text:'Cuida da gengiva e das estruturas que sustentam os dentes, prevenindo sangramento, retração e perdas.', items:['Limpeza e raspagem profunda','Tratamento de gengivite e periodontite','Manutenção periódica']},
    {id:'pedi', name:'Odontopediatria', text:'Atendimento dedicado a bebês, crianças e adolescentes, com abordagem lúdica e muita paciência.', items:['Primeira consulta do bebê','Prevenção e orientação aos pais','Ambiente acolhedor para os pequenos']},
    {id:'prot', name:'Prótese dentária', text:'Reabilita dentes desgastados ou ausentes com próteses confortáveis, funcionais e de aparência natural.', items:['Coroas e facetas','Próteses fixas e removíveis','Protocolos sobre implantes']},
    {id:'harm', name:'Harmonização orofacial', text:'Procedimentos para equilíbrio estético e funcional da face, realizados por profissional habilitado.', items:['Avaliação facial individual','Indicação conservadora','Conforme normas do CFO'], note:'Disponível conforme habilitação do profissional responsável.'}
  ];

  const TEAM = [
    {img:'prof-1', name:'Dra. Helena Duarte', esp:'Ortodontia', alt:'Retrato ilustrativo de dentista de jaleco verde'},
    {img:'prof-2', name:'Dr. Rafael Moura', esp:'Implantodontia e Prótese', alt:'Retrato ilustrativo de dentista de jaleco branco'},
    {img:'prof-3', name:'Dra. Camila Rocha', esp:'Odontopediatria', alt:'Retrato ilustrativo de dentista sorrindo ao ar livre'},
    {img:'prof-4', name:'Dr. Lucas Andrade', esp:'Endodontia e Periodontia', alt:'Retrato ilustrativo de dentista de pijama cirúrgico azul'}
  ];

  const GALLERY = [
    {img:'recepcao', cat:'recepcao', t:'Recepção', d:'Espaço amplo, iluminado e tranquilo', wide:true},
    {img:'consultorio-1', cat:'consultorios', t:'Consultório principal', d:'Ergonomia e conforto para tratamentos longos'},
    {img:'equipamento-1', cat:'equipamentos', t:'Diagnóstico por imagem', d:'Exames digitais com leitura imediata'},
    {img:'consultorio-2', cat:'consultorios', t:'Consultório individual', d:'Privacidade em cada atendimento'},
    {img:'atendimento', cat:'ambiente', t:'Atendimento', d:'Tudo explicado com calma, na tela'},
    {img:'recepcao-2', cat:'recepcao', t:'Balcão de atendimento', d:'Acolhimento do primeiro ao último passo'},
    {img:'equipamento-2', cat:'equipamentos', t:'Planejamento digital', d:'Simulação e análise em conjunto'},
    {img:'consultorio-3', cat:'consultorios', t:'Sala de procedimentos', d:'Biossegurança e organização'}
  ];

  const FAQ = [
    ['Como faço para agendar uma avaliação?', 'Você pode usar o formulário desta página, chamar no WhatsApp ou ligar. A equipe retorna para confirmar o dia e o horário disponíveis. A solicitação só vira agendamento depois dessa confirmação.'],
    ['O que acontece na primeira consulta?', 'Conversamos sobre o que você procura, fazemos um exame clínico completo e, se necessário, pedimos exames de imagem. Ao final, explicamos as opções de tratamento sem pressa.'],
    ['Vocês atendem convênios?', 'Atendemos particular e trabalhamos com alguns planos odontológicos. Como a cobertura varia, confirme com a nossa equipe antes da consulta, informando o nome do seu plano.'],
    ['Recebo o orçamento antes de começar o tratamento?', 'Sim. Após a avaliação, você recebe por escrito as etapas, o prazo estimado e os valores, e decide com calma. Nenhum procedimento é iniciado sem a sua autorização.'],
    ['Quais são as formas de pagamento?', 'Aceitamos Pix, cartões de débito e crédito, com opções de parcelamento conforme o tratamento. Os detalhes são apresentados junto com o plano de tratamento.'],
    ['A partir de que idade a criança deve ir ao dentista?', 'A recomendação é a primeira consulta com o nascimento dos primeiros dentes, ou até o primeiro ano de vida. Assim orientamos os pais sobre higiene, alimentação e prevenção.'],
    ['Tenho medo de dentista. Como vocês podem ajudar?', 'É mais comum do que parece. Explicamos cada passo antes de fazer, combinamos sinais para pausas e usamos anestesia sempre que indicado. Você pode nos contar sobre o seu receio já no agendamento.'],
    ['E se eu precisar remarcar ou cancelar?', 'Sem problemas. Pedimos apenas que avise com pelo menos 24 horas de antecedência pelo WhatsApp ou telefone, para que outro paciente possa usar o horário.']
  ];

  // Depoimentos reais: adicione objetos {texto, nome, origem}. Publique apenas com autorização do paciente.
  const REVIEWS = [];

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  /* Render: especialidades */
  $('#cards').innerHTML = SPECIALTIES.map((s, i) => `
    <article class="card rv" style="--rd:${(i % 4) * 70}ms">
      <span class="card__ic" aria-hidden="true"><svg viewBox="0 0 24 24">${ICONS[s.id]}</svg></span>
      <h3>${s.name}</h3>
      <p>${s.text}</p>
      <ul>${s.items.map(it => `<li>${it}</li>`).join('')}</ul>
      ${s.note ? `<small>${s.note}</small>` : ''}
      <a class="btn" href="#agendamento" data-esp="${s.name}" aria-label="Agendar avaliação de ${s.name}">Agendar avaliação <span aria-hidden="true">→</span></a>
    </article>`).join('');

  $('#f-esp').insertAdjacentHTML('beforeend',
    SPECIALTIES.map(s => `<option>${s.name}</option>`).join('') +
    '<option>Avaliação geral / não sei ainda</option>');

  /* Render: equipe */
  $('#team').innerHTML = TEAM.map((p, i) => `
    <article class="pro rv" style="--rd:${i * 80}ms">
      <div class="pro__img">
        <img src="img/${p.img}.webp" alt="${p.alt}" width="600" height="720" loading="lazy" decoding="async">
        <span class="pro__tag">Perfil demonstrativo</span>
      </div>
      <div class="pro__body">
        <h3>${p.name}</h3>
        <p class="pro__esp">${p.esp}</p>
        <p class="pro__cro"><span>CRO-UF</span><b>nº a preencher</b></p>
      </div>
    </article>`).join('');

  /* Render: galeria */
  $('#gallery').innerHTML = GALLERY.map(g => `
    <figure class="ph rv${g.wide ? ' ph--wide' : ''}" data-cat="${g.cat}"${g.wide ? ' data-wide' : ''}>
      <img src="img/${g.img}.webp" alt="${g.t}: ${g.d}" width="1100" height="800" loading="lazy" decoding="async">
      <figcaption><b>${g.t}</b><span>${g.d}</span></figcaption>
    </figure>`).join('');

  /* Render: FAQ */
  $('#faqs').innerHTML = FAQ.map(([q, a]) => `
    <details class="qa rv"><summary>${q}<i aria-hidden="true"></i></summary><div class="qa__a"><p>${a}</p></div></details>`).join('');

  /* Render: depoimentos reais, se houver */
  if (REVIEWS.length) {
    const list = $('#reviews');
    list.innerHTML = REVIEWS.map(r => `
      <figure class="review"><blockquote>“${esc(r.texto)}”</blockquote><figcaption><b>${esc(r.nome)}</b>${r.origem ? ' · ' + esc(r.origem) : ''}</figcaption></figure>`).join('');
    list.hidden = false;
    $('.reviews__empty').hidden = true;
  }

  /* Header sólido ao rolar + botão flutuante */
  const header = $('.header'), wa = $('.wa-float');
  const onScroll = () => {
    const y = window.scrollY;
    header.classList.toggle('is-solid', y > 24);
    wa.classList.toggle('is-on', y > window.innerHeight * .6);
  };
  window.addEventListener('scroll', onScroll, {passive: true});
  onScroll();

  /* Menu mobile */
  const burger = $('.burger'), menu = $('#menu');
  $$('.nav li').forEach((li, i) => li.style.setProperty('--i', i));
  const setMenu = open => {
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    menu.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
    header.classList.toggle('is-solid', open || window.scrollY > 24);
    if (open) $('a', menu).focus({preventScroll: true});
  };
  burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.classList.contains('is-open')) { setMenu(false); burger.focus(); }
  });
  matchMedia('(min-width:1024px)').addEventListener('change', e => { if (e.matches) setMenu(false); });

  /* Link ativo no menu */
  const links = $$('.nav li a');
  const spy = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      links.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + en.target.id));
    });
  }, {rootMargin: '-45% 0px -50% 0px'});
  ['inicio', 'clinica', 'especialidades', 'profissionais', 'estrutura', 'contato'].forEach(id => { const el = document.getElementById(id); if (el) spy.observe(el); });

  /* Scroll reveal */
  const reveal = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-in'); reveal.unobserve(en.target); } });
  }, {rootMargin: '0px 0px -8% 0px', threshold: .08});
  $$('.rv, .step').forEach(el => reveal.observe(el));

  /* Galeria: filtros */
  const tabs = $$('.tabs button');
  tabs.forEach(btn => btn.addEventListener('click', () => {
    tabs.forEach(b => b.setAttribute('aria-selected', b === btn));
    const f = btn.dataset.f;
    $$('.ph').forEach(ph => {
      const show = f === 'todos' || ph.dataset.cat === f;
      ph.classList.toggle('is-hidden', !show);
      ph.classList.toggle('ph--wide', f === 'todos' && ph.hasAttribute('data-wide'));
    });
  }));
  $('.tabs').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    next.focus(); next.click();
  });

  /* FAQ: apenas uma aberta por vez */
  const qas = $$('.qa');
  qas.forEach(d => d.addEventListener('toggle', () => { if (d.open) qas.forEach(o => { if (o !== d) o.open = false; }); }));

  /* Botões das especialidades preenchem o formulário */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-esp]');
    if (!b) return;
    $('#f-esp').value = b.dataset.esp;
    clearErr($('#f-esp'));
  });

  /* Links de WhatsApp */
  $$('[data-wa]').forEach(a => {
    a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Olá! Vim pelo site da Lume Odontologia e gostaria de mais informações.')}`;
  });

  /* Formulário */
  const form = $('#form'), status = $('#status');
  const tel = $('#f-tel');
  tel.addEventListener('input', () => {
    const d = tel.value.replace(/\D/g, '').slice(0, 11);
    let v = d;
    if (d.length > 2) v = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 6) v = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    tel.value = v;
  });
  const setErr = (el, msg) => { el.setAttribute('aria-invalid', 'true'); const e = document.getElementById(el.getAttribute('aria-describedby') || ''); if (e) e.textContent = msg; };
  const clearErr = el => { el.removeAttribute('aria-invalid'); const e = document.getElementById(el.getAttribute('aria-describedby') || ''); if (e) e.textContent = ''; };
  [['#f-nome', 'e-nome'], ['#f-tel', 'e-tel'], ['#f-esp', 'e-esp'], ['#f-ok', 'e-ok']].forEach(([s, e]) => {
    const el = $(s); el.setAttribute('aria-describedby', e);
    el.addEventListener('input', () => clearErr(el)); el.addEventListener('change', () => clearErr(el));
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    status.textContent = ''; status.className = 'form__status';
    const nome = $('#f-nome'), esp = $('#f-esp'), ok = $('#f-ok');
    const digits = tel.value.replace(/\D/g, '');
    let first = null;
    const check = (cond, el, msg) => { if (!cond) { setErr(el, msg); first = first || el; } else clearErr(el); };
    check(nome.value.trim().length >= 2, nome, 'Informe seu nome.');
    check(digits.length >= 10, tel, 'Informe um telefone com DDD.');
    check(esp.value !== '', esp, 'Escolha uma especialidade.');
    check(ok.checked, ok, 'Para continuar, aceite o uso dos dados para retorno.');
    if (first) { first.focus(); return; }

    const periodo = $('input[name=periodo]:checked', form).value;
    const obs = $('#f-obs').value.trim();
    const msg = [
      'Olá! Gostaria de solicitar uma avaliação na Lume Odontologia.',
      '',
      `*Nome:* ${nome.value.trim()}`,
      `*Telefone:* ${tel.value}`,
      `*Especialidade:* ${esp.value}`,
      `*Período preferido:* ${periodo}`,
      obs ? `*Observações:* ${obs}` : '',
      '',
      'Aguardo a confirmação de disponibilidade.'
    ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
    const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;

    status.innerHTML = 'Abrimos o WhatsApp com a sua mensagem pronta. <strong>Envie a mensagem</strong> por lá: a clínica precisa confirmar a disponibilidade antes de o horário ser reservado. Se o WhatsApp não abriu, <a target="_blank" rel="noopener">toque aqui</a>.';
    $('a', status).href = url;
    status.classList.add('ok');
    let w = null;
    try { w = window.open(url, '_blank'); } catch (_) {}
    if (w) w.opener = null; else location.href = url;
  });

  /* Modal de privacidade */
  const dlg = $('#privacy');
  $$('[data-open-privacy]').forEach(b => b.addEventListener('click', e => {
    e.preventDefault();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }));
  $$('[data-close]', dlg).forEach(b => b.addEventListener('click', () => dlg.close ? dlg.close() : dlg.removeAttribute('open')));
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });


  /* Barra de progresso de leitura */
  const bar = $('.progress');
  const onProg = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.setProperty('--p', h > 0 ? (scrollY / h).toFixed(4) : 0);
  };
  addEventListener('scroll', onProg, {passive: true}); onProg();

  /* Inclinação 3D nos cards (somente mouse/trackpad) */
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (fine && !still) {
    $$('.card, .pro, .diff, .ph').forEach(el => {
      el.classList.add('tilt');
      const max = el.classList.contains('ph') ? 5 : 8;
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.classList.add('is-tilting');
        el.style.setProperty('--ry', ((x - .5) * max * 2).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((.5 - y) * max * 2).toFixed(2) + 'deg');
        el.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (y * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', () => {
        el.classList.remove('is-tilting');
        el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg');
      });
    });
    /* Botões magnéticos */
    $$('.btn--primary').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.translate = `${((e.clientX - r.left) / r.width - .5) * 8}px ${((e.clientY - r.top) / r.height - .5) * 6}px`;
      });
      b.addEventListener('pointerleave', () => { b.style.translate = ''; });
    });
  }

  /* Contadores animados */
  const counters = new IntersectionObserver(entries => entries.forEach(en => {
    if (!en.isIntersecting) return;
    counters.unobserve(en.target);
    const el = en.target, to = +el.dataset.count, from = +(el.dataset.from || 0);
    if (still) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 1600;
    const tick = now => {
      const k = Math.min(1, (now - t0) / dur), ease = 1 - (1 - k) ** 4;
      el.textContent = Math.round(from + (to - from) * ease);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), {threshold: .6});
  $$('[data-count]').forEach(el => counters.observe(el));

  $('#year').textContent = new Date().getFullYear();
}
