/**
 * ─────────────────────────────────────────────────────────────
 *  PARA VITÓRIA · ARQUIVO DE PERSONALIZAÇÃO
 * ─────────────────────────────────────────────────────────────
 *  Pedro: todos os textos do site estão aqui.
 *  Troque apenas o que está entre aspas / crases.
 *
 *  • Textos marcados com  [PEDRO: ...]  são espaços reservados
 *    para você escrever com as suas palavras.
 *  • Para DESTACAR uma palavra (brilho vinho/dourado), coloque-a
 *    entre asteriscos:  "eu *sempre* soube"
 *  • Cada item de uma lista ( [ ... ] ) vira um parágrafo.
 * ─────────────────────────────────────────────────────────────
 */

export const personalizacao = {
  nome: 'Vitória',
  autor: 'Pedro',

  /** Início do relacionamento (AAAA-MM-DD), meia-noite no fuso abaixo. */
  dataInicio: '2026-05-29',
  fusoHorario: 'America/Sao_Paulo',

  /* ── ABERTURA ─────────────────────────────────────────── */
  abertura: {
    frase: 'Um jardim inteiro para alguém especial.',
    titulo: 'Para Vitória',
    botao: 'Entrar na nossa história',
  },

  /* ── PRIMEIRA SEÇÃO (logo após a abertura) ───────────────── */
  boasVindas: {
    sobretitulo: 'Um lugar feito com cuidado',
    titulo: 'Bem-vinda ao seu jardim',
    texto:
      'Cada flor daqui foi escolhida a partir do que você um dia contou gostar: lírios, tulipas, margaridas, girassóis, lavanda e jacinto-uva. Role devagar.',
  },

  /* ── DECLARAÇÃO PRINCIPAL ────────────────────────────── */
  declaracao: {
    sobretitulo: 'Declaração',
    titulo: 'Palavras de Pedro',
    /** true = o primeiro parágrafo aparece com efeito de digitação */
    efeitoDigitacao: true,
    paragrafos: [
      '[PEDRO: escreva aqui a abertura da sua declaração. Use *asteriscos* para destacar palavras.]',
      '[PEDRO: segundo parágrafo — o que você quer que ela saiba.]',
      '[PEDRO: terceiro parágrafo — pode apagar ou adicionar quantos quiser.]',
    ],
    assinatura: '— Pedro',
  },

  /* ── JARDIM INTERATIVO ───────────────────────────────── */
  jardim: {
    sobretitulo: 'O jardim dela',
    titulo: 'Toque em uma flor',
    dica: 'Cada uma guarda um pequeno bilhete.',
  },

  /* ── CARTAS ──────────────────────────────────────────── */
  cartas: {
    sobretitulo: 'Correspondência',
    titulo: 'Três cartas fechadas',
    dica: 'Toque em um envelope para abrir.',
    lista: [
      {
        rotulo: 'Carta 01',
        titulo: 'O que você significa',
        paragrafos: [
          '[PEDRO: escreva aqui a Carta 01 — o que a Vitória significa para você.]',
          '[PEDRO: adicione ou remova parágrafos à vontade.]',
        ],
        assinatura: 'Pedro',
      },
      {
        rotulo: 'Carta 02',
        titulo: 'O que sinto por você',
        paragrafos: ['[PEDRO: escreva aqui a Carta 02 — o que você sente por ela.]'],
        assinatura: 'Pedro',
      },
      {
        rotulo: 'Carta 03',
        titulo: 'Uma mensagem especial',
        paragrafos: ['[PEDRO: escreva aqui a Carta 03 — uma mensagem especial.]'],
        assinatura: 'Pedro',
      },
    ],
  },

  /* ── CONTADOR ────────────────────────────────────────── */
  contador: {
    sobretitulo: 'Desde 29 de maio de 2026',
    titulo: 'Nosso tempo juntos',
  },

  /* ── LINHA DO TEMPO ──────────────────────────────────── */
  linhaDoTempo: {
    sobretitulo: 'Nossa história',
    titulo: 'Momentos',
    /**
     * Adicione quantos momentos quiser. `foto` é opcional:
     * coloque o arquivo em /public/images/ e escreva por ex. '/images/praia.jpg'.
     */
    momentos: [
      {
        data: '29 · 05 · 2026',
        titulo: 'O começo',
        texto: '[PEDRO: conte como foi este dia, se quiser.]',
        foto: '',
      },
      {
        data: '[PEDRO: data]',
        titulo: '[PEDRO: título da lembrança]',
        texto: '[PEDRO: uma lembrança, um momento importante ou um pequeno acontecimento.]',
        foto: '',
      },
      {
        data: '[PEDRO: data]',
        titulo: '[PEDRO: título da lembrança]',
        texto: '[PEDRO: outra lembrança.]',
        foto: '',
      },
    ] as { data: string; titulo: string; texto: string; foto?: string }[],
  },

  /* ── SURPRESA FINAL ──────────────────────────────────── */
  surpresa: {
    introducao: 'Antes de você ir, tem mais uma coisa.',
    botao: 'Revelar surpresa',
    /** Mensagem final — cada item é uma linha/parágrafo. */
    mensagem: [
      '[PEDRO: escreva aqui a sua mensagem final.]',
      '[PEDRO: a última frase aparece em destaque, com *brilho*.]',
    ],
    assinatura: 'Com amor, Pedro',
  },

  /* ── CONFIGURAÇÕES VISUAIS ───────────────────────────── */
  visual: {
    /** Volume inicial do player (0 a 1). */
    volumeInicial: 0.7,
    /** Quantidade base de pétalas caindo (o site reduz em celulares mais fracos). */
    petalasBase: 14,
    /** Permite o botão discreto "pular" durante a abertura. */
    permitirPularAbertura: true,
  },
};

export type Personalizacao = typeof personalizacao;
