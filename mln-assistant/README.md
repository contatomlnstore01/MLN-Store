# MLN Assistant — MLN Store

Bot comercial para Discord da **MLN Store**: atendimento por tickets, carrinho de compras, pagamento via Pix com
aprovação manual, painel de vendas com gráficos, promoções e cupons, moderação e avisos — tudo controlado por **um
único comando administrativo: `/painel`**.

- **Tecnologias:** Node.js 20+ (testado no 22), discord.js 14, PostgreSQL 13+ (testado no 16), Chart.js 4 + @napi-rs/canvas.
- **Idioma:** português brasileiro. Funciona no Discord para Android, iOS e computador (somente botões, menus e formulários nativos).

---

## Sumário

1. [Extrair o ZIP](#1-extrair-o-zip)
2. [Criar a aplicação no Discord](#2-criar-a-aplicação-no-discord)
3. [Configurar o token](#3-configurar-o-token)
4. [Configurar o banco de dados](#4-configurar-o-banco-de-dados)
5. [Configurar servidor, canais e cargos](#5-configurar-servidor-canais-e-cargos)
6. [Implantação (Railway, Replit, Docker, VPS)](#6-implantação)
7. [Iniciar o bot](#7-iniciar-o-bot)
8. [Verificar se está funcionando](#8-verificar-se-está-funcionando)
9. [Como usar](#como-usar) · [Permissões](#níveis-de-permissão) · [Segurança](#segurança-e-integridade) · [Backups](#backups) · [Testes](#testes) · [Limitações](#limitações-conhecidas)

---

## 1. Extrair o ZIP

Extraia `MLN-Assistant-Complete.zip`. Você terá a pasta `mln-assistant/`:

```
mln-assistant/
├── src/                 código do bot
│   ├── index.js         inicialização
│   ├── commands/        /painel (único comando)
│   ├── handlers/        botões, menus e formulários de cada módulo
│   ├── services/        regras de negócio (pedidos, vendas, moderação...)
│   ├── ui/              embeds e componentes visuais
│   ├── db/              conexão + migrations SQL
│   └── jobs/            tarefas automáticas (expiração de bans etc.)
├── scripts/             check (diagnóstico), backup e restore
├── tests/               testes automatizados
├── .env.example         modelo de variáveis de ambiente
├── Dockerfile, docker-compose.yml, railway.json, Procfile, .replit, replit.nix
└── package.json / package-lock.json
```

A pasta `node_modules` **não** vem no ZIP: a hospedagem instala as dependências automaticamente (`npm ci`).

## 2. Criar a aplicação no Discord

1. Acesse <https://discord.com/developers/applications> → **New Application** → nome `MLN Assistant`.
2. Em **Bot**:
   - Clique em **Reset Token** e copie o token (guarde com segurança — ele é a senha do bot).
   - Em **Privileged Gateway Intents**, ative **MESSAGE CONTENT INTENT** (necessário para registrar o texto das
     mensagens no histórico dos tickets). Se esquecer, o bot inicia mesmo assim, mas registra só os anexos.
3. Em **Installation** (ou OAuth2 → URL Generator), escolha os escopos `bot` e `applications.commands`.
   Convide o bot pelo link abaixo, trocando `SEU_CLIENT_ID` pelo **Application ID** (página General Information):

   ```
   https://discord.com/oauth2/authorize?client_id=SEU_CLIENT_ID&scope=bot%20applications.commands&permissions=1099780582422
   ```

   Permissões incluídas: Ver canais, Enviar mensagens, Gerenciar mensagens, Inserir links, Anexar arquivos, Ler
   histórico, Mencionar @everyone, Expulsar, Banir, Castigar membros (timeout), Gerenciar canais, Gerenciar cargos.
4. No servidor, em **Configurações do servidor › Cargos**, arraste o cargo do bot para **acima** dos cargos que ele
   precisa moderar e do cargo de cliente (exigência de hierarquia do Discord).

## 3. Configurar o token

Nunca coloque o token no código. Ele vai na variável de ambiente `DISCORD_TOKEN` — no painel da hospedagem
(Railway: aba *Variables*; Replit: *Secrets*) ou no arquivo `.env` (uso local, copie de `.env.example`).

## 4. Configurar o banco de dados

O bot precisa de um PostgreSQL. As tabelas são criadas **automaticamente** (migrations) na primeira inicialização.

| Hospedagem | Como obter o `DATABASE_URL` |
|---|---|
| Railway | No projeto: **+ New › Database › PostgreSQL**. No serviço do bot, em *Variables*, adicione `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` |
| Replit | Aba **Database** → PostgreSQL. A variável `DATABASE_URL` é criada sozinha. Defina `DATABASE_SSL=true` |
| Neon / Supabase | Copie a *connection string* do painel e defina `DATABASE_SSL=true` |
| Local / VPS | `docker compose up -d` (já sobe um Postgres) ou instale o PostgreSQL e crie um banco |

## 5. Configurar servidor, canais e cargos

Somente **uma** coisa de servidor fica em variável de ambiente: `GUILD_ID` (ID do servidor). Para copiá-lo, ative
*Configurações do usuário › Avançado › Modo desenvolvedor* e clique com o botão direito no servidor › **Copiar ID**.

**Todo o resto é configurado dentro do Discord**, pelo `/painel › Configurações` (sem editar arquivos):

1. Crie um canal de texto **privado** para a administração (ex.: `#painel-admin`, sem acesso para @everyone).
2. Nesse canal, o **dono do servidor** digita `/painel` → a Central de Controle é publicada e fixada.
3. Abra **Configurações › Assistente de configuração**:
   - **Criar estrutura automaticamente**: cria `📞・atendimento` (público, só leitura), `📜・logs`, `💰・vendas`,
     `🧾・pedidos` (privados) e a categoria `🎫 TICKETS`. Ou escolha canais existentes em **Canais**.
   - **Cargos**: vincule os cargos do Discord a cada função (Administrador, Gerente comercial, Atendente,
     Moderador, Cliente, Parceiro). Dica: configure os cargos **antes** de criar a estrutura, para que a equipe já
     receba acesso aos canais privados.
   - **Publicar painel público**: publica a mensagem fixa com os botões Serviços / Suporte / Ajuda.
4. Opcional: **Chave Pix**, **Mensagens do bot**, **Identidade visual**, **Permissões de cada função** e limites
   de tickets (em **Tickets › Limites**).

## 6. Implantação

### Railway (recomendado)

1. Crie uma conta em <https://railway.com> e um **New Project › Deploy from GitHub repo** (envie esta pasta para
   um repositório) **ou** use a CLI: `npm i -g @railway/cli && railway login && railway init && railway up` dentro de `mln-assistant/`.
2. Adicione o banco: **+ New › Database › PostgreSQL**.
3. No serviço do bot, em **Variables**: `DISCORD_TOKEN`, `GUILD_ID`, `DATABASE_URL=${{Postgres.DATABASE_URL}}`.
4. O `railway.json` já usa o `Dockerfile` e reinicia o bot automaticamente em caso de falha. Não é preciso domínio público.

### Replit

1. **Create Repl › Import** e envie os arquivos (ou importe do GitHub).
2. Em **Database**, crie um PostgreSQL. Em **Secrets**, adicione `DISCORD_TOKEN`, `GUILD_ID` e `DATABASE_SSL=true`.
3. Clique em **Run** para testar. Para ficar online 24h, use **Deploy › Reserved VM** (o plano gratuito do
   Replit desliga Repls inativos — Reserved VM é pago). O `.replit` já configura o comando e a porta do health check.

### Docker / VPS

```bash
cp .env.example .env   # preencha DISCORD_TOKEN e GUILD_ID
docker compose up -d   # sobe PostgreSQL + bot, com reinício automático
docker compose logs -f bot
```

Sem Docker: Node 20+ e PostgreSQL instalados → `npm ci --omit=dev && npm start` (use `pm2` ou `systemd` para manter online).

## 7. Iniciar o bot

```bash
npm ci          # instala dependências
npm run check   # diagnóstico: variáveis + conexão com o banco
npm start       # aplica migrations e conecta ao Discord
```

Na hospedagem o comando de início já é `npm start` / `node src/index.js`.

## 8. Verificar se está funcionando

Nos logs você deve ver:

```
[INFO] Banco de dados conectado.
[INFO] Migration aplicada: 001_init.sql        (só na primeira vez)
[INFO] Conectado ao Discord como MLN Assistant#0000
[INFO] Comando /painel registrado no servidor.
[INFO] MLN Assistant pronto.
```

No Discord: o bot aparece **online**, `/painel` aparece ao digitar `/` e, depois da configuração, o canal
`📞・atendimento` exibe o painel com três botões. Se `PORT` estiver definida, `GET /` responde
`{"status":"ok","discord":true,"database":true}`.

| Problema | Solução |
|---|---|
| `Token do Discord inválido` | Gere um novo token (Reset Token) e atualize `DISCORD_TOKEN` |
| `O bot não está no servidor GUILD_ID=...` | Convide o bot com o link do passo 2 e confira o `GUILD_ID` |
| `/painel` não aparece | Confira se o bot foi convidado com o escopo `applications.commands`; reinicie o bot |
| "O cargo do bot está abaixo..." | Arraste o cargo do bot para cima na lista de cargos |
| Erro de SSL no banco | Defina `DATABASE_SSL=true` |

---

## Como usar

### Central de Controle (`/painel`)

Mensagem permanente no canal privado da equipe, com seis módulos: **Vendas, Tickets, Promoções, Moderação, Avisos
e Configurações**. Ao escolher um módulo, ele abre **somente para quem clicou** (mensagem efêmera) com as permissões
daquela pessoa verificadas no servidor; a navegação atualiza essa mesma mensagem e todo módulo tem **Voltar ao menu**.
Assim, dois membros da equipe podem usar o painel ao mesmo tempo e um atendente nunca vê dados financeiros que
estejam abertos na tela de um administrador. A mensagem principal mostra indicadores rápidos (faturamento de hoje,
pedidos pendentes, tickets abertos) e é atualizada automaticamente a cada venda.

O ID da mensagem fica salvo no banco: após reiniciar, o bot a reencontra e atualiza. Se for apagada, ele a recria
automaticamente no mesmo canal na próxima inicialização, ou basta usar `/painel` de novo.

### Atendimento (clientes)

1. Cliente clica em **Serviços**, **Suporte** ou **Ajuda** no `📞・atendimento` → canal privado `🛍・comercial-0001`.
2. **Serviços**: *Montar carrinho* → escolhe categoria → serviço → opção → formulário específico (ex.: site pede
   empresa/segmento, objetivo, funcionalidades, referências). Pode adicionar pacotes promocionais, alterar
   quantidades, remover itens e aplicar cupom. Itens "sob orçamento" recebem valor da equipe (**Definir orçamento**).
3. **Conferir e pagar** → resumo (cliente, nº do pedido, produtos, serviços, quantidades, descontos, total, chave
   Pix) com **Copiar chave Pix**, **Já paguei** e **Voltar ao carrinho**.
4. **Já paguei** → pedido vai para *Aguardando confirmação*, a equipe é avisada no `🧾・pedidos`. **Não aprova nada.**
5. A equipe confere o Pix e clica em **Fechar ticket**:
   - ✅ **Sim, fechar — pagamento aprovado** (somente quem tem *Aprovar pagamentos*): registra pagamento, venda,
     responsável, itens; atualiza indicadores; dá o cargo de Cliente; avisa no `💰・vendas`; exclui o canal em 5 s.
   - 🔒 **Não, fechar — pagamento não aprovado**: pede motivo (opcional), não contabiliza receita, exclui o canal em 5 s.
6. **Suporte/Ajuda**: formulário (pedido + problema, ou assunto + dúvida), notificação da equipe, anexos no canal.
   A equipe tem **Assumir** e **Adicionar membro** em todos os tickets. Mensagens e anexos ficam salvos no banco.

### Vendas
Faturamento pago, pedidos, aprovados, pendentes, cancelados, clientes únicos, ticket médio, rankings de produtos,
serviços e promoções; filtros Hoje / 7 dias / 30 dias / Este mês / Este ano / Todo o período / Personalizado;
gráficos de evolução do faturamento, vendas por dia/semana/mês e distribuição por produto e por categoria;
histórico paginado; pedidos pendentes; **Catálogo** (criar/editar/ativar/desativar serviços, preços e opções).

Fórmulas: *Faturamento* = soma dos pagamentos aprovados · *Ticket médio* = faturamento ÷ pedidos aprovados ·
*Clientes atendidos* = usuários distintos com ao menos uma venda aprovada. Pendentes não entram no faturamento.

### Promoções
Criar/editar (nome, descrição, preço, serviços incluídos e quantidades, data inicial e final, limite de vendas),
ativar, desativar, excluir e ver resultados. Promoções ativas, dentro do período e do limite aparecem sozinhas na
categoria **Pacotes promocionais** do carrinho. Cada item de pedido guarda o preço contratado: editar ou excluir uma
promoção **não altera pedidos antigos**. Também há **Cupons** (percentual ou valor fixo, limite de usos, validade).

### Moderação
Castigo, Mute (timeout nativo, máximo 28 dias), Ban permanente, Ban temporário (removido automaticamente), Kick,
Remover castigo e Remover ban. Alvo por **seleção de membro** ou **ID do Discord** (ban funciona para quem não está
no servidor). Confirmação com usuário, ID, tipo, duração e motivo; DM ao usuário quando possível; log; histórico
pesquisável por ID. Bloqueia ações contra o bot, contra si mesmo, contra o dono e contra cargos iguais/superiores,
e exige que o moderador tenha a permissão nativa do Discord correspondente.

### Avisos
Tipos: Aviso geral, Promoção, Oferta especial, Novidade, Manutenção, Atualização. Título, descrição, imagem, cor,
público (nenhum, @everyone, Clientes, Parceiros, Equipe ou cargo específico), canal e botões *Ver catálogo* /
*Abrir atendimento*. Prévia exata antes do envio. `@everyone` só para quem tem essa permissão (Administrador por
padrão). Anti-spam: 1 aviso por minuto e bloqueio de aviso idêntico nas últimas 24 h; clique duplo não duplica.

## Níveis de permissão

| Função | Padrão |
|---|---|
| Proprietário | Dono do servidor + IDs em `OWNER_IDS`. Acesso total (não pode ser removido) |
| Administrador | Tudo, inclusive configurações e @everyone |
| Gerente comercial | Vendas, catálogo, aprovar pagamentos, orçamentos, promoções, tickets, avisos |
| Atendente | Tickets e suporte (**não** aprova pagamentos) |
| Moderador | Punições e histórico de moderação |
| Cliente | Apenas os próprios tickets e pedidos |

Cada capacidade pode ser redistribuída em **Configurações › Permissões de cada função**. Todas as verificações
acontecem no servidor a cada clique — esconder um botão nunca é a única proteção.

## Segurança e integridade

- Token e senha do banco só em variáveis de ambiente; os logs mascaram tokens e senhas de URLs.
- Preços sempre lidos do banco; o cliente nunca envia valores. Itens sob orçamento só recebem valor da equipe.
- Cliente não aprova pagamento, não altera carrinho alheio e não vê tickets de outros (permissões de canal + checagem no backend).
- Fechamento em **transação** com bloqueio de linha; `sales.order_id` e `payments.order_id` são `UNIQUE`: um
  pedido jamais é contabilizado duas vezes, nem com cliques simultâneos.
- Tudo é salvo **antes** de excluir o canal. Se o bot cair nos 5 s de espera, o canal é excluído ao reiniciar.
- Abertura de ticket com trava por usuário: impossível criar tickets duplicados com cliques rápidos.
- Confirmações de moderação são de uso único, expiram em 15 min e só valem para quem as iniciou.
- `audit_logs` registra alterações de configuração, catálogo, promoções, cupons, tickets, pagamentos e moderação (antes/depois).

## Backups

- `npm run backup` → gera `backups/mln-backup-AAAA-MM-DD-HH-MM.json` com todas as tabelas.
- `npm run restore -- backups/arquivo.json` → restaura em um banco vazio (`--force` para substituir).
- Recomendado também ativar os backups automáticos do provedor (Railway: aba *Backups* do Postgres; Neon/Supabase: PITR).

## Testes

```bash
# precisa de um PostgreSQL de teste (o banco é APAGADO e recriado pelos testes)
TEST_DATABASE_URL=postgres://usuario:senha@localhost:5432/mln_test npm test
```

São 27 testes: 14 de regras de negócio no PostgreSQL real e 13 de fluxos completos dos botões/menus/formulários,
executados contra um simulador da API do discord.js (os componentes passam pela validação do próprio discord.js).

## Limitações conhecidas

- **Copiar chave Pix:** o Discord não permite que bots copiem para a área de transferência. O botão envia a chave
  sozinha em uma mensagem privada, pronta para tocar e segurar (celular) ou selecionar (computador).
- **Confirmação de pagamento** é manual (por decisão de segurança). Não há integração com bancos ou provedores de
  pagamento; uma integração oficial (ex.: Mercado Pago, Efí) pode ser adicionada no futuro.
- Os módulos do painel abrem em mensagens privadas (efêmeras) — explicação na seção *Central de Controle*.
- Botões do Discord não têm cantos configuráveis; o bot usa o estilo nativo (já arredondado) em todas as plataformas.
- Formulários do Discord aceitam no máximo 5 campos; por isso o cadastro de promoções usa um campo de texto para
  os serviços incluídos (`identificador x quantidade`, um por linha — o identificador aparece no Catálogo).
- Os preços do catálogo inicial são **exemplos**: revise-os em `/painel › Vendas › Catálogo`.
