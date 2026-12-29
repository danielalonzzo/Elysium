export default function NovavetEmblem({ size = 44, className = '', label = 'NM' }: { size?: number; className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Emblema Veterinário Macedo de Cavaleiros & Alfândega da Fé"
    >
      <rect x="8" y="8" width="104" height="104" rx="26" fill="#123c2b" stroke="#b36a2e" strokeWidth="3" />
      <path d="M26 78 L60 28 L94 78 Z" fill="rgba(232,168,107,0.18)" stroke="#e8a86b" strokeWidth="2" />
      <circle cx="60" cy="64" r="22" fill="#174d38" stroke="#ffffff" strokeWidth="2" />
      <text
        x="60"
        y="71"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="system-ui, sans-serif"
        fontWeight="900"
        fontSize="18"
      >
        {label}
      </text>
    </svg>
  );
}
