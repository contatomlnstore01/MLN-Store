/**
 * Playlist em ordem fixa.
 * Coloque os arquivos em:
 *   public/audio/   (mp3)
 *   public/covers/  (jpg/png/webp — quadrado, ~600px)
 * Use apenas arquivos que você tem autorização para usar.
 */
export interface Faixa {
  titulo: string;
  artista: string;
  arquivo: string;
  capa: string;
}

export const playlist: Faixa[] = [
  { titulo: 'Always Been You', artista: 'Chris Grey', arquivo: '/audio/always-been-you.mp3', capa: '/covers/always-been-you.jpg' },
  { titulo: 'Let the World Burn', artista: 'Chris Grey', arquivo: '/audio/let-the-world-burn.mp3', capa: '/covers/let-the-world-burn.jpg' },
  { titulo: 'Give Me Your Love', artista: 'Chris Grey', arquivo: '/audio/give-me-your-love.mp3', capa: '/covers/give-me-your-love.jpg' },
  { titulo: 'Legendary Lovers', artista: 'Katy Perry', arquivo: '/audio/legendary-lovers.mp3', capa: '/covers/legendary-lovers.jpg' },
];
