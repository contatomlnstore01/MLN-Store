/**
 * As seis flores preferidas da Vitória.
 * `bilhete` aparece no jardim interativo ao tocar na flor — Pedro pode editar.
 */
export type Especie = 'lirio' | 'tulipa' | 'margarida' | 'girassol' | 'lavanda' | 'jacinto';

export interface InfoFlor {
  especie: Especie;
  nome: string;
  nomeCientifico: string;
  nota: string;
  bilhete: string;
  cor: string;
}

export const flores: InfoFlor[] = [
  {
    especie: 'lirio',
    nome: 'Lírio',
    nomeCientifico: 'Lilium',
    nota: 'Pétalas que se curvam para fora, como quem se abre devagar.',
    bilhete: '[PEDRO: bilhete opcional do lírio]',
    cor: '#F5EDF0',
  },
  {
    especie: 'tulipa',
    nome: 'Tulipa',
    nomeCientifico: 'Tulipa',
    nota: 'Fecha à noite e se abre de novo com a luz da manhã.',
    bilhete: '[PEDRO: bilhete opcional da tulipa]',
    cor: '#D9566F',
  },
  {
    especie: 'margarida',
    nome: 'Margarida',
    nomeCientifico: 'Leucanthemum',
    nota: 'Simples à primeira vista, feita de centenas de pequenas flores.',
    bilhete: '[PEDRO: bilhete opcional da margarida]',
    cor: '#F4E9C8',
  },
  {
    especie: 'girassol',
    nome: 'Girassol',
    nomeCientifico: 'Helianthus annuus',
    nota: 'Sementes em espiral, seguindo a mesma proporção da natureza.',
    bilhete: '[PEDRO: bilhete opcional do girassol]',
    cor: '#E8B53A',
  },
  {
    especie: 'lavanda',
    nome: 'Lavanda',
    nomeCientifico: 'Lavandula',
    nota: 'O perfume fica no ar muito depois de a gente passar.',
    bilhete: '[PEDRO: bilhete opcional da lavanda]',
    cor: '#A88BD0',
  },
  {
    especie: 'jacinto',
    nome: 'Jacinto-uva',
    nomeCientifico: 'Muscari',
    nota: 'Pequenos sinos em cacho, cada um com a borda clara.',
    bilhete: '[PEDRO: bilhete opcional do jacinto-uva]',
    cor: '#5B4BC4',
  },
];
