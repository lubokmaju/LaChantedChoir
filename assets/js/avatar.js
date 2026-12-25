// Avatar ilustrasi kanak-kanak (bukan gambar sebenar — selamat untuk PDPA)
const PALET = ["#FF6B5B", "#3D7BF5", "#17A398", "#7C5CF0", "#E3920C", "#D9406F"];
export const hashStr = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const SKIN = ["#F2C9A0", "#E0A77A", "#C68650", "#8D5A3B", "#F7D7B5", "#B97A4E"];
const HAIR = ["#2B1B14", "#3B2416", "#1C1C1C", "#5A3A22", "#14100E"];
const TUD = ["#7A1F45", "#3D7BF5", "#17A398", "#7C5CF0", "#E3920C", "#1D1D2B"];
const BGS = ["#FFE3DF", "#DDE8FF", "#D9F5F0", "#ECE6FF", "#FFF1CF", "#FFE0EA"];
export function avatar(name, adult = false) {
  const h = hashStr(name), skin = SKIN[h % 6], hair = HAIR[(h >>> 3) % 5], bg = BGS[(h >>> 6) % 6];
  const robe = PALET[(h >>> 9) % 6], tud = (h >>> 12) % 5 < 2;
  const head = tud
    ? `<path d="M24 50 Q22 18 50 17 Q78 18 76 50 Q76 72 50 78 Q24 72 24 50Z" fill="${TUD[(h >>> 15) % 6]}"/><ellipse cx="50" cy="46" rx="17" ry="19" fill="${skin}"/>`
    : `<ellipse cx="50" cy="46" rx="20" ry="22" fill="${skin}"/><path d="M29 43 Q27 19 50 22 Q73 19 71 43 Q65 31 50 32 Q35 31 29 43Z" fill="${hair}"/>${adult ? "" : `<circle cx="${(h >>> 18) % 2 ? 30 : 70}" cy="30" r="6" fill="${hair}"/>`}`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="${bg}"/>
    <path d="M18 100 Q20 76 50 72 Q80 76 82 100Z" fill="${robe}"/><path d="M42 73 L50 84 L58 73Z" fill="#fff"/>
    ${head}<circle cx="43" cy="45" r="2.4" fill="#231815"/><circle cx="57" cy="45" r="2.4" fill="#231815"/>
    <circle cx="38" cy="52" r="3.4" fill="#FF8A80" opacity=".45"/><circle cx="62" cy="52" r="3.4" fill="#FF8A80" opacity=".45"/>
    <path d="M44 54 Q50 60 56 54" stroke="#7a2230" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;
}
