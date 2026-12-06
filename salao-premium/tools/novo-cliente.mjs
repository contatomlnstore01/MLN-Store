#!/usr/bin/env node
/* Cria a pasta de um novo cliente a partir do MODELO EM BRANCO.
   Uso: node tools/novo-cliente.mjs <slug>      ex.: node tools/novo-cliente.mjs studio-bella
   Parte sempre de clientes/_modelo (sem logo, contatos ou fotos de outro salão). */
import { cpSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const slug = process.argv[2];
if (!slug || !/^[a-z0-9-]+$/.test(slug) || slug.startsWith("_")) {
  console.error("Informe um identificador em minúsculas, sem espaços. Ex.: node tools/novo-cliente.mjs studio-bella");
  process.exit(1);
}
const dest = join(root, "clientes", slug);
if (existsSync(dest)) { console.error(`A pasta clientes/${slug} já existe.`); process.exit(1); }
cpSync(join(root, "clientes", "_modelo"), dest, { recursive: true });
console.log(`Criado: clientes/${slug}/
Próximos passos:
  1. Coloque logo e fotos em clientes/${slug}/fotos/
  2. Preencha clientes/${slug}/config.js somente com dados reais do salão
  3. Visualize: http://localhost:8000/?cliente=${slug}
  4. Gere a prévia isolada: node tools/build.mjs ${slug}`);
