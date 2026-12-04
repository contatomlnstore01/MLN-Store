/** Gradientes compartilhados por todas as flores (montado uma vez no App). */
export function FlowerDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="pv-leaf" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#24462a" />
          <stop offset="1" stopColor="#6f9a5c" />
        </linearGradient>
        <linearGradient id="pv-leaf2" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#1d3a24" />
          <stop offset="1" stopColor="#557f4a" />
        </linearGradient>
        <linearGradient id="pv-leaf-sun" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#2c4f25" />
          <stop offset="1" stopColor="#7ca456" />
        </linearGradient>
        <linearGradient id="pv-lily" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#d9e6bf" />
          <stop offset="0.28" stopColor="#f7f4ec" />
          <stop offset="1" stopColor="#fffdfb" />
        </linearGradient>
        <linearGradient id="pv-lily-bud" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#8fb56f" />
          <stop offset="1" stopColor="#eef0dc" />
        </linearGradient>
        <radialGradient id="pv-lily-heart">
          <stop offset="0" stopColor="#d6e48c" stopOpacity="0.95" />
          <stop offset="1" stopColor="#d6e48c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pv-tulip-red" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#5e0d1e" />
          <stop offset="0.55" stopColor="#b4223d" />
          <stop offset="1" stopColor="#d9475d" />
        </linearGradient>
        <linearGradient id="pv-tulip-pink" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#a8416a" />
          <stop offset="0.6" stopColor="#e08aa5" />
          <stop offset="1" stopColor="#f6c4d2" />
        </linearGradient>
        <linearGradient id="pv-tulip-white" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#b9c79f" />
          <stop offset="0.45" stopColor="#efeee6" />
          <stop offset="1" stopColor="#fffcf8" />
        </linearGradient>
        <linearGradient id="pv-daisy" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ded8cc" />
          <stop offset="1" stopColor="#fffdf8" />
        </linearGradient>
        <radialGradient id="pv-daisy-c" cx="0.45" cy="0.4">
          <stop offset="0" stopColor="#ffe27a" />
          <stop offset="0.7" stopColor="#e9b52b" />
          <stop offset="1" stopColor="#b9821a" />
        </radialGradient>
        <linearGradient id="pv-sun-petal" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#c97a12" />
          <stop offset="0.45" stopColor="#efb52c" />
          <stop offset="1" stopColor="#f8d257" />
        </linearGradient>
        <radialGradient id="pv-sun-disk" cx="0.5" cy="0.45">
          <stop offset="0" stopColor="#3c2a12" />
          <stop offset="0.55" stopColor="#4d2d12" />
          <stop offset="0.85" stopColor="#6b3d14" />
          <stop offset="1" stopColor="#8a5a1d" />
        </radialGradient>
        <radialGradient id="pv-muscari" cx="0.4" cy="0.35">
          <stop offset="0" stopColor="#8f84ec" />
          <stop offset="0.6" stopColor="#5143bd" />
          <stop offset="1" stopColor="#2f237e" />
        </radialGradient>
        <radialGradient id="pv-muscari-bud" cx="0.4" cy="0.35">
          <stop offset="0" stopColor="#b3abf2" />
          <stop offset="1" stopColor="#6a5fc8" />
        </radialGradient>
        <radialGradient id="pv-glow">
          <stop offset="0" stopColor="#fff3dc" stopOpacity="1" />
          <stop offset="0.25" stopColor="#f0c98a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#9e263e" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}
