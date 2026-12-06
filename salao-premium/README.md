# Template premium de prévias para salões de beleza

Site de demonstração com um **secador profissional em 3D** (Three.js) no hero, feito para ser personalizado rapidamente para cada salão prospectado.

- Preto, rosé, champagne e detalhes metálicos (paleta 100% configurável)
- Hero com imagens de fundo que se alternam (transição suave com aproximação lenta).
- Secador 3D procedural: flutua, gira, inclina-se, sopra partículas e ondas de ar, movimenta mechas de cabelo com física enquanto um pente metálico as penteia, acompanha o cursor/toque e reage à rolagem. O nome do salão aparece gravado no corpo do secador.
- Seções: hero, o salão, serviços, galeria (com lightbox), profissionais, depoimentos, agendamento pelo WhatsApp, localização com mapa, redes sociais e rodapé.
- Site estático: HTML, CSS e JS, sem etapa de compilação para rodar.

## Estrutura

```
salao-premium/
├── index.html              página (não precisa editar)
├── css/style.css           estilos (usa as cores do config)
├── js/app.js               monta as seções a partir do config
├── js/dryer.js             cena 3D do secador
├── vendor/three.min.js     Three.js r187 (somente os módulos usados, ~140 KB gzip)
├── clientes/
│   ├── _modelo/            MODELO EM BRANCO: ponto de partida de cada cliente
│   └── exemplo/            demonstração com fotos ilustrativas ("Seu Salão")
└── tools/
    ├── novo-cliente.mjs    cria a pasta de um cliente a partir do modelo em branco
    └── build.mjs           gera a prévia isolada de um cliente em dist/<slug>/
```

## Fluxo para uma nova prévia

```bash
cd salao-premium
node tools/novo-cliente.mjs studio-bella     # 1. cria clientes/studio-bella/ (em branco)
#  2. coloque logo e fotos em clientes/studio-bella/fotos/
#  3. preencha clientes/studio-bella/config.js
python3 -m http.server 8000                  # 4. visualize em http://localhost:8000/?cliente=studio-bella
node tools/build.mjs studio-bella            # 5. gera dist/studio-bella/ pronto para publicar
```

Publique **somente a pasta `dist/<slug>/`** (por exemplo, como um projeto próprio na Vercel). Ela contém apenas o núcleo do site e os arquivos daquele cliente: nenhum outro salão vai junto, e o parâmetro `?cliente=` deixa de ter efeito.

## O que personalizar (tudo em `config.js`)

| Item | Campo |
|---|---|
| Nome do estabelecimento | `marca.nome`, `marca.segmento`, `marca.cidade` |
| Logotipo | `marca.logo` (SVG/PNG com fundo transparente; vazio = logotipo tipográfico com monograma) |
| Paleta de cores | `cores` (fundo, rosé, champagne, metal, cor do secador e das mechas) |
| Tipografia | `fontes.titulos`, `fontes.texto` (nomes do Google Fonts) |
| Fotografias | `hero.imagens` (fundo do hero, alternam sozinhas), `sobre.imagens`, `servicos[].imagem`, `galeria`, `profissionais[].foto` |
| Serviços e descrições | `servicos` (preço e duração são opcionais) |
| WhatsApp | `contato.whatsapp` (só números com DDI e DDD, ex.: `5511999999999`) |
| Instagram e outras redes | `redes.instagram`, `redes.facebook`, `redes.tiktok` |
| Endereço e mapa | `endereco.linha1`, `endereco.linha2` (o mapa é gerado automaticamente) |
| Horários | `horarios` |

**Campo vazio = bloco oculto.** Endereço, horários, números de destaque, preços e redes só aparecem quando preenchidos.

## Regras comerciais embutidas

- **Nada inventado.** O modelo em branco não traz contatos, endereço, horários, preços, números ou depoimentos. Sem depoimentos reais, a seção mostra um espaço reservado neutro, nunca textos fictícios.
- **Não é o site oficial.** Um selo discreto ("Prévia conceitual", em `previa.selo`) e uma nota no rodapé deixam isso claro. As páginas têm `noindex` e a prévia gerada inclui `robots.txt` e um cabeçalho `X-Robots-Tag` para não aparecer em buscadores.
- **Sem proposta comercial na interface.** O site não exibe preços de desenvolvimento nem ofertas.
- **Isolamento entre clientes.** `novo-cliente.mjs` parte sempre do modelo em branco (nunca da pasta de outro salão), e `build.mjs` copia apenas os arquivos daquele cliente e **cancela o build** se encontrar nome, telefone, e-mail, Instagram ou endereço de outro cliente na configuração.
- O build também avisa sobre pendências: nomes de exemplo, WhatsApp/endereço/horários vazios, imagens ausentes ou não usadas.

## Fotos

As fotos de `clientes/exemplo/fotos/` são ilustrativas (Unsplash, licença livre) e servem só para a demonstração do modelo. Para cada salão, prefira as fotos reais do Instagram ou do próprio estabelecimento, com autorização. Recomendações: WebP ou JPG, 900 a 1600 px de largura, até cerca de 250 KB cada.

## Desempenho do 3D

- Celulares: resolução até 1,5×, menos partículas e mechas, modelo com menos polígonos.
- A resolução baixa automaticamente se a taxa de quadros cair.
- A animação pausa quando o hero sai da tela ou a aba fica oculta.
- `prefers-reduced-motion`: movimento mais lento e contido.
- Sem WebGL: o hero mantém as imagens de fundo, sem o 3D.
