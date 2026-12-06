/* ==========================================================================
   Template premium para salões · montagem da página a partir do config.js
   Não é preciso editar este arquivo para personalizar uma prévia.
   ========================================================================== */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* Pasta do cliente: numa prévia gerada pelo build é sempre "./cliente/".
   Em desenvolvimento, ?cliente=<slug> escolhe a pasta em clientes/. */
function clientDir() {
  if (window.__CLIENTE_DIR__) return window.__CLIENTE_DIR__;
  const slug = new URLSearchParams(location.search).get("cliente") || "exemplo";
  if (!/^[a-z0-9-]+$/.test(slug)) return "clientes/exemplo/";
  return `clientes/${slug}/`;
}

const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* Permite apenas <em> e <br> nos títulos do config. */
const rich = (s = "") => esc(s).replace(/&lt;(\/?)(em|br)&gt;/g, "<$1$2>");
const has = v => Array.isArray(v) ? v.length > 0 : Boolean(v && String(v).trim());
const icon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${id}"/></svg>`;

let C;       // config
let DIR;     // pasta do cliente
const asset = p => (p && !/^(https?:|data:|\/)/.test(p) ? DIR + p : p);

/* --------------------------------------------------------------------------
   Inicialização
   -------------------------------------------------------------------------- */
(async function init() {
  DIR = clientDir();
  try {
    C = (await import(`../${DIR}config.js`)).default;
  } catch (err) {
    document.body.innerHTML = `<p style="padding:40px;font-family:sans-serif;color:#fff">Não foi possível carregar <code>${esc(DIR)}config.js</code>. Confira o nome da pasta do cliente.</p>`;
    console.error(err);
    return;
  }

  applyTheme();
  renderBrand();
  renderHero();
  renderAbout();
  renderServices();
  renderGallery();
  renderTeam();
  renderTestimonials();
  renderBooking();
  renderLocation();
  renderSocial();
  renderFooter();
  setupWhatsApp();
  setupMenu();
  setupReveal();
  setupLightbox();
  setupCursor();
  setupScroll();
  checkConfig();

  // Some com o loader assim que as fontes estiverem prontas (ou após 1,5 s)
  await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
  document.body.classList.remove("is-loading");
  requestAnimationFrame(() => document.body.classList.add("ready"));

  startHero3D();
})();

/* --------------------------------------------------------------------------
   Tema: cores, fontes, título, favicon
   -------------------------------------------------------------------------- */
function applyTheme() {
  const c = C.cores || {};
  const map = { fundo: "--bg", superficie: "--surface", texto: "--ink", suave: "--mute", rose: "--rose", champagne: "--champ", metal: "--metal" };
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(map)) if (c[k]) root.setProperty(v, c[k]);
  if (c.fundo) $('meta[name="theme-color"]').content = c.fundo;

  const f = C.fontes || {};
  const fams = [f.titulos, f.texto].filter(Boolean);
  if (fams.length) {
    const q = fams.map(n => `family=${encodeURIComponent(n).replace(/%20/g, "+")}:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400;1,500`).join("&");
    const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: `https://fonts.googleapis.com/css2?${q}&display=swap` });
    document.head.append(link);
    if (f.titulos) root.setProperty("--serif", `"${f.titulos}",Georgia,serif`);
    if (f.texto) root.setProperty("--sans", `"${f.texto}",system-ui,-apple-system,"Segoe UI",sans-serif`);
  }

  const m = C.marca || {};
  document.title = [m.nome, m.segmento].filter(Boolean).join(" · ");
  const desc = document.createElement("meta");
  desc.name = "description";
  desc.content = (C.hero?.subtitulo || "").replace(/<[^>]+>/g, "");
  document.head.append(desc);

  // Favicon com as iniciais (substituído pela logo, se houver)
  const fav = document.createElement("link");
  fav.rel = "icon";
  if (m.logo) fav.href = asset(m.logo);
  else {
    const ini = initials(m.nome);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="${c.fundo || "#0b0a0b"}"/><circle cx="32" cy="32" r="29" fill="none" stroke="${c.metal || "#c9a27e"}" stroke-width="1.5"/><text x="32" y="41" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="26" fill="${c.champagne || "#e8d2b0"}">${esc(ini)}</text></svg>`;
    fav.href = "data:image/svg+xml," + encodeURIComponent(svg);
  }
  document.head.append(fav);
}

function initials(name = "") {
  const w = name.split(/\s+/).filter(x => x && !/^(de|da|do|das|dos|e|&)$/i.test(x));
  return (w.length > 1 ? w[0][0] + w[w.length - 1][0] : (w[0] || "S").slice(0, 2)).toUpperCase();
}

function renderBrand() {
  const m = C.marca || {};
  for (const el of $$("[data-brand]")) {
    if (m.logo) el.innerHTML = `<img src="${esc(asset(m.logo))}" alt="${esc(m.nome)}">`;
    else el.innerHTML = `<span class="mono">${esc(initials(m.nome))}</span><span>${esc(m.nome)}</span>`;
  }
}

/* --------------------------------------------------------------------------
   Seções
   -------------------------------------------------------------------------- */
function renderHero() {
  const h = C.hero || {}, m = C.marca || {};
  $("[data-hero-eyebrow]").textContent = [m.segmento, m.cidade].filter(Boolean).join(" · ") || m.nome;
  $("[data-hero-title]").innerHTML = rich(h.titulo || m.nome);
  $("[data-hero-sub]").innerHTML = rich(h.subtitulo || "");
  setupHeroSlides([...(h.imagens || []), h.imagemFallback].filter(has));
  const words = (h.frases || []).slice(0, 4);
  $("[data-hero-words]").innerHTML = words.map(w => `<li>${esc(w)}</li>`).join("");
}

/* Imagens de fundo do hero (troca automática a cada 7 s) */
function setupHeroSlides(list) {
  const box = $("[data-hero-slides]");
  list = [...new Set(list)].slice(0, 6);
  if (!list.length) return;
  box.innerHTML = list.map((src, i) => `<div class="slide${i ? "" : " on"}" style="background-image:url('${esc(asset(src))}')"></div>`).join("");
  if (list.length < 2) return;
  const slides = $$(".slide", box);
  const dots = document.createElement("div");
  dots.className = "hero-dots";
  dots.innerHTML = list.map((_, i) => `<button aria-label="Imagem ${i + 1}" class="${i ? "" : "on"}"></button>`).join("");
  $(".hero-sticky").append(dots);
  const btns = $$("button", dots);
  let cur = 0, timer;
  const go = n => {
    slides[cur].classList.remove("on"); btns[cur].classList.remove("on");
    cur = (n + slides.length) % slides.length;
    slides[cur].classList.add("on"); btns[cur].classList.add("on");
    clearInterval(timer);
    timer = setInterval(() => { if (!document.hidden && scrollY < innerHeight * 3) go(cur + 1); }, 7000);
  };
  btns.forEach((b, i) => b.addEventListener("click", () => go(i)));
  go(0);
}

function renderAbout() {
  const s = C.sobre || {};
  $("[data-about-title]").innerHTML = rich(s.titulo || "");
  $("[data-about-text]").innerHTML = (s.textos || []).map(t => `<p>${rich(t)}</p>`).join("");
  const imgs = (s.imagens || []).filter(has);
  const media = $("[data-about-media]");
  if (!imgs.length) media.remove();
  else {
    media.classList.add("reveal");
    media.innerHTML = imgs.slice(0, 2).map((src, i) =>
      `<figure class="m${i + 1}"><img src="${esc(asset(src))}" alt="Ambiente do salão" loading="lazy"></figure>`).join("") +
      (imgs.length > 1 ? `<span class="ring" aria-hidden="true"></span>` : "");
    if (imgs.length === 1) media.querySelector("figure").style.inset = "0";
  }
  $("[data-about-stats]").innerHTML = (s.destaques || []).filter(d => has(d.valor)).map(d =>
    `<div><dt>${esc(d.valor)}</dt><dd>${esc(d.rotulo)}</dd></div>`).join("");
}

function renderServices() {
  const list = C.servicos || [];
  const grid = $("[data-services]");
  if (!list.length) { $("#servicos").remove(); return; }
  grid.innerHTML = list.map((s, i) => {
    const meta = [s.duracao && `<span>${esc(s.duracao)}</span>`, s.preco && `<span>${esc(s.preco)}</span>`].filter(Boolean).join("");
    return `<article class="service reveal" style="transition-delay:${(i % 3) * 90}ms">
      ${s.imagem ? `<img src="${esc(asset(s.imagem))}" alt="" loading="lazy">` : ""}
      <div class="service-body">
        <span class="service-num">${String(i + 1).padStart(2, "0")}</span>
        <h3>${esc(s.nome)}</h3>
        <p>${esc(s.descricao)}</p>
        <div class="service-meta">${meta}</div>
        <a class="service-link" href="#agendar" data-service="${esc(s.nome)}">Agendar ${icon("arrow")}</a>
      </div>
    </article>`;
  }).join("");
  grid.addEventListener("click", e => {
    const a = e.target.closest("[data-service]");
    if (a) { const sel = $("#bk-servico"); sel.value = a.dataset.service; }
  });
}

function renderGallery() {
  const list = (C.galeria || []).filter(g => has(g.imagem));
  if (!list.length) { $("#galeria").remove(); $$('a[href="#galeria"]').forEach(a => a.remove()); return; }
  $("[data-gallery]").innerHTML = list.map((g, i) =>
    `<button class="gallery-item reveal" data-lb="${i}" aria-label="Ampliar ${esc(g.legenda || "foto")}">
      <figure><img src="${esc(asset(g.imagem))}" alt="${esc(g.legenda || "")}" loading="lazy">
      ${g.legenda ? `<figcaption>${esc(g.legenda)}</figcaption>` : ""}</figure>
    </button>`).join("");
}

function renderTeam() {
  const list = C.profissionais || [];
  if (!list.length) { $$('[data-if="profissionais"]').forEach(el => el.remove()); return; }
  $("[data-team]").innerHTML = list.map((p, i) => `
    <article class="member reveal" style="transition-delay:${i * 100}ms">
      <div class="member-photo">${p.foto ? `<img src="${esc(asset(p.foto))}" alt="${esc(p.nome)}" loading="lazy">` : ""}</div>
      <h3>${esc(p.nome)}</h3>
      <p>${esc(p.funcao)}</p>
      ${p.instagram ? `<a href="${esc(igUrl(p.instagram))}" target="_blank" rel="noopener">${icon("ig")} ${esc(igHandle(p.instagram))}</a>` : ""}
    </article>`).join("");
}

function renderTestimonials() {
  const list = (C.depoimentos || []).filter(d => has(d.texto));
  const box = $("[data-testimonials]");
  const stars = n => `<div class="stars">${icon("star").repeat(Math.max(0, Math.min(5, n || 0)))}</div>`;
  if (!list.length) {
    // Espaço reservado: nunca exibimos depoimentos inventados.
    box.innerHTML = `<div class="quote-empty reveal">${stars(5)}
      <p>Espaço reservado para as avaliações reais das clientes do ${esc(C.marca?.nome || "salão")}.</p>
      <small>As avaliações publicadas no Google ou no Instagram podem ser exibidas aqui, com a fonte.</small></div>`;
    return;
  }
  box.innerHTML = `<div class="quotes reveal">${list.map((d, i) => `
    <figure class="quote${i ? "" : " on"}">
      <blockquote>${esc(d.texto)}</blockquote>
      ${d.nota ? stars(d.nota) : ""}
      <cite>${esc(d.autor)}${d.fonte ? ` · ${esc(d.fonte)}` : ""}</cite>
    </figure>`).join("")}
    ${list.length > 1 ? `<div class="quote-dots">${list.map((_, i) => `<button aria-label="Depoimento ${i + 1}" class="${i ? "" : "on"}"></button>`).join("")}</div>` : ""}
  </div>`;
  if (list.length < 2) return;
  let cur = 0, timer;
  const quotes = $$(".quote", box), dots = $$(".quote-dots button", box);
  const go = n => {
    quotes[cur].classList.remove("on"); dots[cur].classList.remove("on");
    cur = (n + quotes.length) % quotes.length;
    quotes[cur].classList.add("on"); dots[cur].classList.add("on");
    clearInterval(timer); timer = setInterval(() => go(cur + 1), 7000);
  };
  dots.forEach((d, i) => d.addEventListener("click", () => go(i)));
  go(0);
}

function renderHours(target) {
  const list = (C.horarios || []).filter(h => has(h.dias));
  if (!list.length) return "";
  return `<h3>${icon("clock")} Horário de funcionamento</h3><ul>${list.map(h => `<li><span>${esc(h.dias)}</span><span>${esc(h.horas)}</span></li>`).join("")}</ul>`;
}

function renderBooking() {
  $("[data-hours]").innerHTML = renderHours();
  const sel = $("#bk-servico");
  sel.innerHTML = `<option value="" disabled selected>Selecione</option>` +
    (C.servicos || []).map(s => `<option>${esc(s.nome)}</option>`).join("") + `<option>Outro / avaliação</option>`;
  const date = $("#bk-data");
  date.min = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

  const form = $("[data-booking]"), note = $("[data-booking-note]");
  form.addEventListener("submit", e => {
    e.preventDefault();
    const fd = new FormData(form);
    let ok = true;
    for (const name of ["nome", "servico", "data"]) {
      const el = form.elements[name];
      const bad = !String(fd.get(name) || "").trim();
      el.classList.toggle("invalid", bad);
      if (bad) ok = false;
    }
    if (!ok) { note.textContent = "Preencha nome, serviço e data para continuar."; return; }
    const d = new Date(fd.get("data") + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
    const msg = [
      `Olá! Gostaria de agendar um horário no ${C.marca?.nome || "salão"}.`,
      ``, `*Nome:* ${fd.get("nome")}`, `*Serviço:* ${fd.get("servico")}`, `*Data:* ${d}`, `*Período:* ${fd.get("periodo")}`,
      fd.get("obs") ? `*Observações:* ${fd.get("obs")}` : "",
    ].filter((l, i) => l !== "" || i === 1).join("\n");
    const url = waUrl(msg);
    if (!url) { note.textContent = "O número de WhatsApp do salão ainda não foi configurado nesta prévia."; return; }
    note.textContent = "Abrindo o WhatsApp…";
    window.open(url, "_blank", "noopener");
  });
}

function renderLocation() {
  const e = C.endereco || {}, ct = C.contato || {};
  const rows = [];
  if (has(e.linha1)) rows.push(`<div class="info-row">${icon("pin")}<div><strong>Endereço</strong>${esc(e.linha1)}${e.linha2 ? `<br>${esc(e.linha2)}` : ""}</div></div>`);
  else rows.push(`<div class="info-row">${icon("pin")}<div><strong>Endereço</strong><span class="info-pending">A confirmar com o salão</span></div></div>`);
  if (has(ct.telefone) || has(ct.whatsapp)) {
    const tel = ct.telefone || formatPhone(ct.whatsapp);
    rows.push(`<div class="info-row">${icon("phone")}<div><strong>Telefone</strong><a href="tel:+${esc(onlyDigits(ct.whatsapp || ct.telefone))}">${esc(tel)}</a></div></div>`);
  }
  if (has(ct.email)) rows.push(`<div class="info-row">${icon("mail")}<div><strong>E-mail</strong><a href="mailto:${esc(ct.email)}">${esc(ct.email)}</a></div></div>`);
  const hours = (C.horarios || []).filter(h => has(h.dias));
  if (hours.length) rows.push(`<div class="info-row">${icon("clock")}<div><strong>Horários</strong>${hours.map(h => `${esc(h.dias)}: ${esc(h.horas)}`).join("<br>")}</div></div>`);
  const q = e.mapa || [e.linha1, e.linha2].filter(Boolean).join(", ");
  if (q) rows.push(`<a class="btn btn-ghost" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}" target="_blank" rel="noopener">Como chegar ${icon("arrow")}</a>`);
  $("[data-location]").innerHTML = rows.join("");

  const map = $("[data-map]");
  if (q) {
    // O mapa só é carregado quando a seção se aproxima da tela
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      map.innerHTML = `<iframe title="Mapa: ${esc(C.marca?.nome)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(q)}&output=embed"></iframe>`;
    }, { rootMargin: "600px" });
    io.observe(map);
  } else {
    map.innerHTML = `<div class="map-empty"><div>${icon("pin")}O mapa aparece aqui assim que o endereço for informado.</div></div>`;
  }
}

function renderSocial() {
  const r = C.redes || {};
  const links = [];
  if (has(r.instagram)) links.push(`<a class="btn btn-primary btn-sm" href="${esc(igUrl(r.instagram))}" target="_blank" rel="noopener">${icon("ig")} ${esc(igHandle(r.instagram))}</a>`);
  if (has(r.tiktok)) links.push(`<a class="btn btn-ghost btn-sm" href="${esc(r.tiktok)}" target="_blank" rel="noopener">${icon("tt")} TikTok</a>`);
  if (has(r.facebook)) links.push(`<a class="btn btn-ghost btn-sm" href="${esc(r.facebook)}" target="_blank" rel="noopener">${icon("fb")} Facebook</a>`);
  $("[data-social-links]").innerHTML = links.join("");
  if (!has(r.instagram)) $("[data-social-title]").innerHTML = "Acompanhe nas <em>redes</em>";

  const photos = (has(r.fotosInstagram) ? r.fotosInstagram : (C.galeria || []).map(g => g.imagem)).filter(has).slice(0, 6);
  if (!photos.length && !links.length) { $("#redes").remove(); return; }
  const href = has(r.instagram) ? igUrl(r.instagram) : null;
  $("[data-social-grid]").innerHTML = photos.map((src, i) =>
    href ? `<a class="reveal" style="transition-delay:${i * 70}ms" href="${esc(href)}" target="_blank" rel="noopener" aria-label="Abrir Instagram"><img src="${esc(asset(src))}" alt="" loading="lazy"></a>`
         : `<a class="reveal" style="transition-delay:${i * 70}ms" href="#galeria" aria-label="Ver galeria"><img src="${esc(asset(src))}" alt="" loading="lazy"></a>`).join("");
}

function renderFooter() {
  const m = C.marca || {}, ct = C.contato || {}, e = C.endereco || {}, r = C.redes || {};
  $("[data-footer-tag]").innerHTML = rich(C.hero?.subtitulo || "");
  const rows = [];
  if (has(e.linha1)) rows.push(`<span>${esc(e.linha1)}${e.linha2 ? `<br>${esc(e.linha2)}` : ""}</span>`);
  if (has(ct.whatsapp)) rows.push(`<a href="${esc(waUrl(ct.mensagemWhatsapp))}" target="_blank" rel="noopener">WhatsApp ${esc(ct.telefone || formatPhone(ct.whatsapp))}</a>`);
  if (has(ct.email)) rows.push(`<a href="mailto:${esc(ct.email)}">${esc(ct.email)}</a>`);
  if (has(r.instagram)) rows.push(`<a href="${esc(igUrl(r.instagram))}" target="_blank" rel="noopener">Instagram ${esc(igHandle(r.instagram))}</a>`);
  $("[data-footer-contact]").innerHTML = rows.join("");
  $("[data-footer-copy]").textContent = `© ${new Date().getFullYear()} ${m.nome || ""}`;
  const selo = C.previa?.selo;
  if (selo) {
    $("[data-preview-badge]").textContent = selo;
    $("[data-footer-preview]").textContent = `${selo}: demonstração de layout, não é o site oficial do estabelecimento.`;
  }
}

/* --------------------------------------------------------------------------
   Contato
   -------------------------------------------------------------------------- */
const onlyDigits = s => String(s || "").replace(/\D/g, "");
function waUrl(text) {
  const n = onlyDigits(C.contato?.whatsapp);
  if (n.length < 10) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(text || "")}`;
}
function formatPhone(raw) {
  const d = onlyDigits(raw).replace(/^55/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return raw || "";
}
const igHandle = s => "@" + String(s).replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/[@/]/g, "");
const igUrl = s => /^https?:/.test(s) ? s : `https://instagram.com/${String(s).replace(/^@/, "")}`;

function setupWhatsApp() {
  // Sem número configurado, os botões levam ao formulário de agendamento.
  const url = waUrl(C.contato?.mensagemWhatsapp);
  const float = $(".wa-float");
  if (url) Object.assign(float, { href: url, target: "_blank", rel: "noopener" });
}

/* --------------------------------------------------------------------------
   Interações
   -------------------------------------------------------------------------- */
function setupMenu() {
  const btn = $(".menu-btn");
  const toggle = open => {
    document.body.classList.toggle("menu-open", open);
    btn.setAttribute("aria-expanded", open);
  };
  btn.addEventListener("click", () => toggle(!document.body.classList.contains("menu-open")));
  $$(".nav a").forEach(a => a.addEventListener("click", () => toggle(false)));
}

function setupReveal() {
  const io = new IntersectionObserver(entries => {
    for (const en of entries) if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  $$(".reveal").forEach(el => io.observe(el));
}

function setupLightbox() {
  const lb = $("[data-lightbox]");
  const items = (C.galeria || []).filter(g => has(g.imagem));
  if (!items.length) return;
  const img = $("img", lb), cap = $("figcaption", lb);
  let cur = 0, last;
  const show = i => {
    cur = (i + items.length) % items.length;
    img.src = asset(items[cur].imagem); img.alt = items[cur].legenda || "";
    cap.textContent = items[cur].legenda || "";
  };
  const close = () => { lb.hidden = true; document.body.style.overflow = ""; last?.focus(); };
  $("[data-gallery]").addEventListener("click", e => {
    const b = e.target.closest("[data-lb]");
    if (!b) return;
    last = b; show(+b.dataset.lb); lb.hidden = false; document.body.style.overflow = "hidden"; $(".lb-close", lb).focus();
  });
  $(".lb-close", lb).onclick = close;
  $(".lb-prev", lb).onclick = () => show(cur - 1);
  $(".lb-next", lb).onclick = () => show(cur + 1);
  lb.addEventListener("click", e => { if (e.target === lb) close(); });
  addEventListener("keydown", e => {
    if (lb.hidden) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") show(cur - 1);
    if (e.key === "ArrowRight") show(cur + 1);
  });
  let sx = 0;
  lb.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener("touchend", e => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1)); });
}

function setupCursor() {
  if (!matchMedia("(hover:hover) and (pointer:fine)").matches || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  const c = document.createElement("div");
  c.className = "cursor";
  document.body.append(c);
  let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
  addEventListener("pointermove", e => { x = e.clientX; y = e.clientY; c.classList.add("on"); }, { passive: true });
  document.addEventListener("pointerleave", () => c.classList.remove("on"));
  addEventListener("pointerover", e => c.classList.toggle("big", !!e.target.closest("a,button,.service,.gallery-item")), { passive: true });
  (function loop() {
    cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
    c.style.transform = `translate3d(${cx}px,${cy}px,0)`;
    requestAnimationFrame(loop);
  })();
}

/* Rolagem: cabeçalho, progresso do hero, palavras e botão flutuante */
let heroProgress = 0;
const heroListeners = [];
function setupScroll() {
  const hero = $(".hero"), words = $$("[data-hero-words] li");
  let ticking = false;
  const update = () => {
    ticking = false;
    const y = scrollY, vh = innerHeight;
    const span = Math.max(1, hero.offsetHeight - vh);
    heroProgress = Math.min(1, Math.max(0, y / span));
    document.body.classList.toggle("scrolled-hero", y > 40);
    $(".topbar").classList.toggle("scrolled", y > 40);
    document.body.classList.toggle("show-float", y > vh * 0.8);
    document.body.classList.toggle("at-end", y + vh > document.documentElement.scrollHeight - 160);
    if (words.length) {
      const idx = Math.min(words.length - 1, Math.floor(heroProgress * words.length * 0.999));
      words.forEach((w, i) => w.classList.toggle("on", i === idx));
    }
    heroListeners.forEach(fn => fn(heroProgress));
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener("resize", update);
  update();
}

/* --------------------------------------------------------------------------
   Secador 3D (carregado à parte para não atrasar o restante da página)
   -------------------------------------------------------------------------- */
async function startHero3D() {
  const canvas = $(".hero-canvas");
  const ok = (() => {
    try { const g = document.createElement("canvas").getContext("webgl2"); return !!g; } catch { return false; }
  })();
  if (!ok) { document.body.classList.add("no-webgl"); return; }
  try {
    const { createDryerScene } = await import("./dryer.js");
    const scene = createDryerScene(canvas, {
      cores: C.cores || {},
      marca: C.marca?.nome || "",
      reducedMotion: matchMedia("(prefers-reduced-motion:reduce)").matches,
    });
    heroListeners.push(p => scene.setProgress(p));
    scene.setProgress(heroProgress);
  } catch (err) {
    console.error("3D indisponível:", err);
    document.body.classList.add("no-webgl");
  }
}

/* Avisos no console para quem está montando a prévia */
function checkConfig() {
  const warn = [];
  if (!has(C.contato?.whatsapp)) warn.push("WhatsApp não informado (o agendamento não envia mensagem).");
  if (!has(C.endereco?.linha1)) warn.push("Endereço não informado (mapa oculto).");
  if (!has(C.horarios)) warn.push("Horários de funcionamento não informados.");
  if (!has(C.redes?.instagram)) warn.push("Instagram não informado.");
  if ((C.profissionais || []).some(p => /nome da profissional/i.test(p.nome))) warn.push("Profissionais ainda com nomes de exemplo.");
  if (warn.length) console.info("%cPrévia: itens a completar\n• " + warn.join("\n• "), "color:#d9a39a");
}
