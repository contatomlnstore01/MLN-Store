/* ==========================================================================
   CONFIGURAÇÃO DO CLIENTE: modelo de demonstração
   --------------------------------------------------------------------------
   Este é o ÚNICO arquivo a editar para personalizar uma prévia.
   Regras:
   • Preencha só com informações reais e confirmadas do estabelecimento.
   • Campo vazio ("" ou []) = o bloco correspondente não aparece no site.
   • Nunca copie dados de outro cliente. Para uma nova prévia, use
     `node tools/novo-cliente.mjs <slug>`, que parte do modelo em branco.
   • Caminhos de imagem são relativos a esta pasta (ex.: "fotos/x.webp").
   ========================================================================== */

export default {
  /* Identidade ------------------------------------------------------------ */
  marca: {
    nome: "Salão Prévia",          // nome exibido no site
    nomeCurto: "Salão Prévia",       // usado no cabeçalho em telas pequenas
    logo: "",                     // ex.: "logo.svg" (fundo transparente). Vazio = logotipo tipográfico
    logoClaro: true,              // true se a logo for clara (para fundo escuro)
    segmento: "Salão de beleza",  // ex.: "Salão de beleza", "Studio de cabelo", "Espaço de beleza"
    cidade: "",                   // ex.: "Campinas · SP". Aparece no topo do hero
  },

  /* Paleta (qualquer cor CSS). O secador 3D também usa estas cores --------- */
  cores: {
    fundo: "#0b0a0b",       // preto sofisticado
    superficie: "#151214",  // cartões e blocos
    texto: "#f4ede6",       // texto principal
    suave: "#a99f98",       // texto secundário
    rose: "#d9a39a",        // rosa rosé (destaque principal)
    champagne: "#e8d2b0",   // champagne (detalhes)
    metal: "#c9a27e",       // metálico (linhas, ícones, botões)
    cabelo: ["#3a2219", "#b07a52", "#ecc9a0"], // mechas do hero: raiz, meio, pontas
    secador: "#141214",     // corpo do secador 3D
  },

  /* Tipografia (Google Fonts). Troque pelos nomes de outras famílias --------- */
  fontes: {
    titulos: "Cormorant Garamond",
    texto: "Manrope",
  },

  /* Hero ------------------------------------------------------------------ */
  hero: {
    titulo: "A arte de <em>revelar</em> a sua melhor versão",
    subtitulo: "Cabelo, cor e cuidado em um espaço pensado para você desacelerar.",
    // Imagens de fundo do hero (alternam automaticamente). Fotos horizontais, 1600 a 2000 px.
    imagens: ["fotos/hero-01.webp", "fotos/hero-02.webp", "fotos/hero-03.webp", "fotos/hero-04.webp"],
    frases: ["Corte", "Cor", "Cuidado"],   // palavras que aparecem durante a rolagem
  },

  /* Apresentação do salão -------------------------------------------------- */
  sobre: {
    titulo: "Um espaço feito para <em>você</em>",
    textos: [
      "Aqui, cada atendimento começa com uma conversa: entender o que você deseja é o primeiro passo para um resultado que combine com a sua rotina e a sua personalidade.",
      "Técnica, produtos selecionados e atenção a cada detalhe, do primeiro café ao último fio no lugar.",
    ],
    imagens: ["fotos/espaco.webp", "fotos/espaco-2.webp"],
    // Números só se forem reais. Ex.: [{ valor: "12", rotulo: "anos de história" }]
    destaques: [],
  },

  /* Serviços: preco e duracao são opcionais (deixe "" para ocultar) -------- */
  servicos: [
    { nome: "Cortes & Escova", descricao: "Cortes femininos, escovas modeladas e finalizações para o dia a dia ou ocasiões especiais.", imagem: "fotos/servico-cortes.webp", preco: "", duracao: "" },
    { nome: "Coloração", descricao: "Mechas, iluminados, tonalização e coloração global com diagnóstico personalizado.", imagem: "fotos/servico-coloracao.webp", preco: "", duracao: "" },
    { nome: "Tratamentos", descricao: "Hidratação, nutrição e reconstrução para devolver força, brilho e maciez aos fios.", imagem: "fotos/servico-tratamentos.webp", preco: "", duracao: "" },
    { nome: "Manicure & Pedicure", descricao: "Cuidado completo para mãos e pés, com esmaltação tradicional ou em gel.", imagem: "fotos/servico-unhas.webp", preco: "", duracao: "" },
    { nome: "Maquiagem", descricao: "Produções para eventos, noivas e ensaios, valorizando a beleza natural.", imagem: "fotos/servico-maquiagem.webp", preco: "", duracao: "" },
    { nome: "Terapia Capilar", descricao: "Cuidados com o couro cabeludo e protocolos de bem-estar para os fios.", imagem: "fotos/servico-terapia.webp", preco: "", duracao: "" },
  ],

  /* Galeria de resultados -------------------------------------------------- */
  galeria: [
    { imagem: "fotos/galeria-01.webp", legenda: "Ondas e iluminado" },
    { imagem: "fotos/galeria-02.webp", legenda: "Cachos definidos" },
    { imagem: "fotos/galeria-03.webp", legenda: "Cor fantasia" },
    { imagem: "fotos/galeria-04.webp", legenda: "Morena iluminada" },
    { imagem: "fotos/galeria-05.webp", legenda: "Colorido vibrante" },
    { imagem: "fotos/galeria-06.webp", legenda: "Corte bob" },
    { imagem: "fotos/galeria-07.webp", legenda: "Nail design" },
    { imagem: "fotos/galeria-08.webp", legenda: "Escova modelada" },
  ],

  /* Profissionais: use nomes e fotos reais. Vazio = seção oculta ----------- */
  profissionais: [
    { nome: "Nome da profissional", funcao: "Hair stylist", foto: "fotos/equipe-01.webp", instagram: "" },
    { nome: "Nome da profissional", funcao: "Colorista", foto: "fotos/equipe-02.webp", instagram: "" },
    { nome: "Nome da profissional", funcao: "Maquiadora", foto: "fotos/equipe-03.webp", instagram: "" },
  ],

  /* Depoimentos: SOMENTE avaliações reais (ex.: copiadas do Google, com fonte).
     Vazio = mostra um espaço reservado elegante, sem texto inventado. ------- */
  depoimentos: [
    // { texto: "...", autor: "Nome", fonte: "Google", nota: 5 },
  ],

  /* Contato e agendamento --------------------------------------------------- */
  contato: {
    whatsapp: "",          // só números, com DDI e DDD. Ex.: "5511999999999"
    telefone: "",          // exibição. Ex.: "(11) 99999-9999"
    email: "",
    mensagemWhatsapp: "Olá! Vi o site e gostaria de agendar um horário.",
  },

  /* Localização (o mapa é gerado a partir do endereço) ---------------------- */
  endereco: {
    linha1: "",            // ex.: "Rua Exemplo, 123, Sala 4"
    linha2: "",            // ex.: "Centro · Cidade/UF · 00000-000"
    mapa: "",              // opcional: texto de busca do mapa (se vazio, usa o endereço)
  },

  /* Horários: deixe a lista vazia se ainda não tiver a informação ----------- */
  horarios: [
    // { dias: "Terça a sexta", horas: "9h às 19h" },
    // { dias: "Sábado", horas: "8h às 17h" },
    // { dias: "Domingo e segunda", horas: "Fechado" },
  ],

  /* Redes sociais (URLs completas ou @usuario no Instagram) ----------------- */
  redes: {
    instagram: "",         // ex.: "@seusalao"
    facebook: "",
    tiktok: "",
    // Fotos exibidas no bloco do Instagram (padrão: as da galeria)
    fotosInstagram: [],
  },

  /* Ajustes da prévia ------------------------------------------------------- */
  previa: {
    // Selo discreto informando que é uma prévia, e não o site oficial.
    selo: "Prévia conceitual",
  },
};
