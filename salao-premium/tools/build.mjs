#!/usr/bin/env node
/* Gera uma prévia ISOLADA para um único cliente em dist/<slug>/.
   Uso: node tools/build.mjs <slug>
   • Copia somente o núcleo do site + a pasta desse cliente (como ./cliente/).
     Nenhum dado, logo ou foto de outro estabelecimento entra no pacote.
   • Verifica pendências: campos de exemplo, nome vazio, arquivos ausentes e
     arquivos não usados na pasta do cliente.
   A pasta gerada pode ser publicada como site estático (Vercel, Netlify etc.). */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const slug = process.argv[2];
if (!slug || !/^[a-z0-9-]+$/.test(slug) || slug.startsWith("_")) {
  console.error("Uso: node tools/build.mjs <slug>   (pasta existente em clientes/)");
  process.exit(1);
}
const src = join(root, "clientes", slug);
if (!existsSync(join(src, "config.js"))) { console.error(`clientes/${slug}/config.js não encontrado.`); process.exit(1); }

const C = (await import(pathToFileURL(join(src, "config.js")).href + `?t=${Date.now()}`)).default;

/* ---------- Verificações ---------- */
const errors = [], warns = [];
if (!C.marca?.nome?.trim()) errors.push("marca.nome está vazio.");
const used = new Set();
const walk = v => {
  if (typeof v === "string" && /\.(webp|jpe?g|png|svg|avif|gif)$/i.test(v) && !/^(https?:|data:)/.test(v)) used.add(v.replace(/^\.\//, ""));
  else if (Array.isArray(v)) v.forEach(walk);
  else if (v && typeof v === "object") Object.values(v).forEach(walk);
};
walk(C);
for (const f of used) if (!existsSync(join(src, f))) errors.push(`Arquivo não encontrado: clientes/${slug}/${f}`);
const all = [];
const list = d => readdirSync(d).forEach(n => { const p = join(d, n); statSync(p).isDirectory() ? list(p) : all.push(relative(src, p).split("\\").join("/")); });
list(src);
const unused = all.filter(f => f !== "config.js" && !f.endsWith(".gitkeep") && !used.has(f));
if (unused.length) warns.push(`Arquivos não usados (não serão publicados): ${unused.join(", ")}`);
const text = JSON.stringify(C);
if (/nome da profissional|nome real|nome da cliente/i.test(text)) warns.push("Ainda há nomes de exemplo em profissionais/depoimentos.");
if (!C.contato?.whatsapp) warns.push("WhatsApp vazio: o agendamento não enviará mensagem.");
if (!C.endereco?.linha1) warns.push("Endereço vazio: o mapa não será exibido.");
if (!(C.horarios || []).length) warns.push("Horários de funcionamento não informados.");
if (!C.redes?.instagram) warns.push("Instagram não informado.");
if (!C.previa?.selo) warns.push("Selo de prévia desativado: lembre-se de não apresentar como site oficial.");

// Garante que nenhum outro cliente vaze para esta prévia (nome, telefone, @)
for (const other of readdirSync(join(root, "clientes"))) {
  if (other === slug || other.startsWith("_") || other === "exemplo") continue;
  const p = join(root, "clientes", other, "config.js");
  if (!existsSync(p)) continue;
  const O = (await import(pathToFileURL(p).href)).default;
  const marks = [O.marca?.nome, O.contato?.whatsapp, O.contato?.email, O.redes?.instagram, O.endereco?.linha1].filter(v => v && String(v).length > 3);
  for (const m of marks) if (text.toLowerCase().includes(String(m).toLowerCase())) errors.push(`Dado do cliente "${other}" encontrado nesta configuração: ${m}`);
}

warns.forEach(w => console.warn("⚠  " + w));
if (errors.length) { errors.forEach(e => console.error("✖  " + e)); console.error("Build cancelado."); process.exit(1); }

/* ---------- Cópia ---------- */
const out = join(root, "dist", slug);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const d of ["css", "js", "vendor"]) cpSync(join(root, d), join(out, d), { recursive: true });
mkdirSync(join(out, "cliente"), { recursive: true });
cpSync(join(src, "config.js"), join(out, "cliente", "config.js"));
for (const f of used) { mkdirSync(dirname(join(out, "cliente", f)), { recursive: true }); cpSync(join(src, f), join(out, "cliente", f)); }

let html = readFileSync(join(root, "index.html"), "utf8");
html = html.replace("window.__CLIENTE_DIR__ = null;", 'window.__CLIENTE_DIR__ = "cliente/";');
const nome = C.marca.nome.replace(/[<>&"]/g, "");
html = html.replace("<title>Prévia</title>", `<title>${nome}${C.marca.segmento ? " · " + C.marca.segmento.replace(/[<>&"]/g, "") : ""}</title>`);
writeFileSync(join(out, "index.html"), html);
// Evita indexação também no nível do servidor (Vercel)
writeFileSync(join(out, "vercel.json"), JSON.stringify({ headers: [{ source: "/(.*)", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }] }, null, 2));
writeFileSync(join(out, "robots.txt"), "User-agent: *\nDisallow: /\n");

console.log(`✔  Prévia gerada em dist/${slug}/ (${used.size} imagens). Teste: npx serve dist/${slug}`);
