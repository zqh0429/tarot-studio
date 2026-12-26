// Share visibility tracking across mounted ornaments and the letter constellation.
let watcher;
export function watchArtwork(node) {
  if (!globalThis.IntersectionObserver) return () => {};
  watcher ??= new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.toggleAttribute('data-art-asleep', !entry.isIntersecting);
    }
  });
  watcher.observe(node);
  return () => watcher.unobserve(node);
}

const twin = (width, line) =>
  line + `<g transform="translate(${width} 0) scale(-1 1)">${line}</g>`;

// A drawn stem curls back on itself around a small enamel cabochon.
const petals = Array.from({length:12}, (_,i) =>
  `<path transform="rotate(${i*30})" d="M0-7Q-11-17 0-29Q11-17 0-7Z"/>`
).join('');
const tendril = `
  <path d="M11 178C49 177 59 133 93 126C136 116 153 151 211 127S277 53 332 61
    M39 168C70 140 87 139 116 144C212 160 240 124 275 85
    M87 128C61 139 39 124 52 110C64 99 82 115 68 120C61 123 60 116 63 115
    M120 128C159 137 161 88 192 88C225 88 213 123 197 111C187 104 199 96 202 103
    M170 133C200 125 241 94 247 67C251 44 230 44 231 58Q232 65 239 60"/>
  <path class="enamelLeaf" d="M14 178Q33 146 58 148Q49 165 14 178Z
    M92 143Q66 146 62 169Q80 167 92 143Z
    M96 125Q80 106 90 91Q106 111 96 125Z
    M127 130Q147 111 143 84Q126 99 127 130Z
    M182 131Q231 108 238 73Q207 88 182 131Z
    M196 140Q227 115 256 132Q228 142 196 140Z"/>
  <path stroke-width=".85" d="M15 178L47 154M89 146L69 163M97 127L91 98M127 130L140 96M186 129L229 88M196 140L241 131"/>
  <g class="iris" transform="translate(112 128) rotate(-13)">
    <path class="enamelBud" d="M0 6Q-25 2-25-11Q-15-13-8-7Q-21-28 0-38Q21-28 8-7Q15-13 25-11Q25 2 0 6Z"/>
    <path d="M0 4Q-14-14 0-30Q14-14 0 4M-14-26Q-25-24-8-7L0 3 8-7Q25-24 14-26"/>
    <circle r="4" class="pearl"/>
  </g>
  <g class="bells">
    <path d="M101 130C77 67 155 73 149 105M97 98Q85 89 72 103M109 89Q121 89 118 99"/>
    <path class="pearl" d="M62 110C66 94 84 100 82 117Q76 112 71 116Q69 108 62 110Z
      M107 111C107 93 128 92 129 110Q124 107 118 114Q113 107 107 111Z
      M140 117C137 98 156 99 161 113Q153 112 151 118Q146 113 140 117Z"/>
    <path class="enamelLeaf" d="M103 130Q111 105 132 121Q118 128 103 130Z"/>
  </g>
  <g class="sunflower" transform="translate(112 106) rotate(-8)" stroke-width="1.1">
    <g fill="#efc366" fill-opacity=".85">${petals}</g>
    <circle r="12" fill="#975322"/>
    <circle r="7" stroke="#f9da83" stroke-width="2" stroke-dasharray=".7 4"/>
    <circle r="2" class="pearl"/>
  </g>
  <path d="M69 149v27m87-32v36" stroke-width=".9"/>
  <path class="enamelBud" d="M69 170l3 6-3 6-3-6ZM156 174l3 6-3 6-3-6Z"/>
  <g class="pendant">
    <path d="M112 143v21m0 15v15" stroke-width=".9"/>
    <path class="enamelBud" d="M112 160l5 11-5 10-5-10Z"/>
    <circle class="pearl" cx="112" cy="195" r="2.2"/>
  </g>
  <circle class="pearl" cx="177" cy="102" r="2.4"/>
  <circle class="pearl" cx="44" cy="141" r="2.5"/>`;

const star = 'M0-10Q1-1 7 0Q1 1 0 10Q-1 1-7 0Q-1-1 0-10Z';
const moon = `
  <circle r="26" fill="var(--panel)" stroke-width="2"/>
  <circle r="22" fill="var(--back-ink)"/>
  <path fill="#f9df9f" stroke="none" d="M-1-15A15 15 0 1 0 13 9A15 15 0 0 1-1-15Z"/>
  <path fill="#fff6ca" stroke="none" transform="translate(7 -6) scale(.7)" d="${star}"/>
  <circle fill="#f5cf89" cx="13" cy="1" r="1.1"/>`;

const rays = Array.from({length:29}, (_,i) => `
  <path transform="rotate(${(i-14)*5} 400 198)" d="M400 29V${i%2?46:56}M397 60L400 ${i%2?49:65}L403 60"
    stroke-width="${i%2?1.25:.9}"/>`).join('');

const dial = `
  <path fill="var(--vellum)" d="M218 198A182 182 0 0 1 582 198"/>
  <path d="M218 198A182 182 0 0 1 582 198M229 198A171 171 0 0 1 571 198M264 198A136 136 0 0 1 536 198"/>
  <path d="M223 198A177 177 0 0 1 577 198" stroke-width="3" stroke-dasharray=".5 8"/>
  <g opacity=".76">${rays}</g>
  ${twin(800,tendril)}
  <g transform="translate(400 43)">${moon}</g>`;

const nimbus = `
  <path d="M221 160C266 114 263 8 400 8S534 114 579 160M249 127A164 164 0 0 1 551 127" />
  <circle cx="400" cy="86" r="69" stroke-dasharray="1 8" stroke-width="3"/>
  <circle cx="400" cy="86" r="61"/>
  ${twin(800,`<path d="M341 70C265 184 260 31 176 99C130 135 168 173 197 146C211 132 193 116 182 128
       M340 79C282 163 264 104 224 103C189 103 157 146 185 153"/>
    <path class="enamelLeaf" d="M226 103Q279 92 298 123Q275 118 226 103ZM189 90Q206 63 241 77Q222 91 189 90Z"/>
    <circle class="pearl" cx="183" cy="128" r="4"/>`)}
  <g transform="translate(400 86) scale(1.95)">${moon}</g>`;

export function fanCrown(daily=false) {
  const art=document.createElement('div');
  art.className='fanCrown';
  art.setAttribute('aria-hidden','true');
  art.innerHTML=`<svg viewBox="0 0 800 300" width="800" height="300" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
    ${daily?nimbus+twin(800,`<g transform="translate(0 62)">${tendril}</g>`):dial}
  </svg><i></i><i></i><i></i>`;
  return art;
}
