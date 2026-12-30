// The mountain scene. Its colors come from styles.css, so it changes between day and night.

// The drawing below is fixed text with nothing you typed in it, so it's safe to add as code.
export function scene() {
  const holder = document.createElement('div');
  holder.innerHTML = `
    <svg class="scene" viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect width="400" height="190" fill="var(--sky)"/>
      <g class="night-only" fill="var(--orb)">
        <circle cx="30" cy="70" r="1.5"/><circle cx="118" cy="38" r="2"/><circle cx="160" cy="72" r="1.2"/>
        <circle cx="205" cy="24" r="1.5"/><circle cx="318" cy="36" r="2"/><circle cx="372" cy="64" r="1.4"/>
        <circle cx="345" cy="92" r="1.2"/><circle cx="20" cy="26" r="1.2"/><circle cx="286" cy="70" r="1.3"/>
      </g>
      <circle cx="72" cy="54" r="17" fill="var(--orb)"/>
      <circle class="night-only" cx="80" cy="49" r="15" fill="var(--sky)"/>
      <g class="day-only" fill="#fff">
        <ellipse cx="330" cy="50" rx="30" ry="8"/><ellipse cx="318" cy="44" rx="14" ry="8"/>
      </g>
      <path d="M0 130 L70 78 L140 128 L310 72 L400 118 V190 H0Z" fill="var(--far)"/>
      <path d="M60 170 L232 38 L390 170Z" fill="var(--mountain)"/>
      <path d="M232 38 L197 65 L212 63 L223 71 L238 62 L252 70 L265 66Z" fill="var(--snow)"/>
      <path d="M0 150 Q100 122 210 146 T400 138 V190 H0Z" fill="var(--hill)"/>
      <path d="M134 182 C156 168 262 170 254 150 C248 134 196 134 204 116 C210 102 238 98 232 44"
        fill="none" stroke="var(--trail)" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 9"/>
      <path d="M0 176 Q110 156 220 176 T400 168 V190 H0Z" fill="var(--front)"/>
      <path d="M36 172 l8 -20 8 20z M56 170 l6 -15 6 15z M334 168 l8 -20 8 20z M356 170 l6 -15 6 15z" fill="var(--tree)"/>
      <path d="M232 40 V16" stroke="var(--text)" stroke-width="2"/>
      <path d="M233 16 l20 6 -20 6z" fill="var(--flag)"/>
    </svg>`;
  return holder.firstElementChild;
}
