import type { ArtKind } from '../data/mockData';

/** Ilustraciones vectoriales simples de productos (sin imágenes externas). */
export function ProductArt({ kind, color, size = 96, label }: { kind: ArtKind; color: string; size?: number; label: string }) {
  const light = isLight(color);
  const stroke = light ? '#9A9A9A' : '#111';
  const shade = light ? '#DADADA' : '#555';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      // Sin etiqueta = decorativa (p. ej. dentro de un botón que ya tiene nombre): se oculta a lectores de pantalla.
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {kind === 'overear' && (
        <g>
          <path d="M22 58V46a28 28 0 0 1 56 0v12" fill="none" stroke={color} strokeWidth="7" strokeLinecap="round" />
          <path d="M22 58V46a28 28 0 0 1 56 0v12" fill="none" stroke={stroke} strokeWidth="1" opacity=".5" />
          <rect x="12" y="52" width="20" height="30" rx="9" fill={color} stroke={stroke} strokeWidth="1.2" />
          <rect x="68" y="52" width="20" height="30" rx="9" fill={color} stroke={stroke} strokeWidth="1.2" />
          <rect x="17" y="58" width="6" height="18" rx="3" fill={shade} />
          <rect x="77" y="58" width="6" height="18" rx="3" fill={shade} />
        </g>
      )}
      {kind === 'earbuds' && (
        <g>
          <rect x="18" y="52" width="64" height="34" rx="16" fill={color} stroke={stroke} strokeWidth="1.2" />
          <line x1="20" y1="64" x2="80" y2="64" stroke={shade} strokeWidth="1.5" />
          <ellipse cx="36" cy="34" rx="11" ry="13" fill={color} stroke={stroke} strokeWidth="1.2" />
          <ellipse cx="64" cy="34" rx="11" ry="13" fill={color} stroke={stroke} strokeWidth="1.2" />
          <circle cx="36" cy="34" r="4" fill={shade} />
          <circle cx="64" cy="34" r="4" fill={shade} />
        </g>
      )}
      {kind === 'watch' && (
        <g>
          <rect x="38" y="6" width="24" height="88" rx="6" fill={color} stroke={stroke} strokeWidth="1.2" />
          <rect x="26" y="26" width="48" height="48" rx="11" fill="#111" stroke={stroke} strokeWidth="1.5" />
          <text x="50" y="47" textAnchor="middle" fill="#fff" fontSize="13" fontFamily="Arial" fontWeight="700">10</text>
          <text x="50" y="62" textAnchor="middle" fill="#fff" fontSize="13" fontFamily="Arial" fontWeight="700">08</text>
        </g>
      )}
      {kind === 'mouse' && (
        <g>
          <rect x="30" y="14" width="40" height="72" rx="20" fill={color} stroke={stroke} strokeWidth="1.5" />
          <line x1="50" y1="14" x2="50" y2="40" stroke={stroke} strokeWidth="1.2" />
          <rect x="47" y="22" width="6" height="11" rx="3" fill={shade} />
        </g>
      )}
    </svg>
  );
}

function isLight(hex: string): boolean {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 180;
}
