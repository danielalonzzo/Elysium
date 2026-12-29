export default function NovavetEmblem({ size = 44, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Emblema Centro Veterinário Dr. Jorge Façanha"
    >
      <circle cx="60" cy="60" r="54" fill="#163247" stroke="#c59428" strokeWidth="3" />
      <circle cx="60" cy="60" r="44" stroke="rgba(224,184,74,0.35)" strokeWidth="1.5" />
      {/* Duas janelas / Duas sedes unidas (inspirado em Villalobos) */}
      <path d="M28 60 H92" stroke="#c59428" strokeWidth="1.5" opacity="0.5" />
      <path d="M60 24 V96" stroke="#c59428" strokeWidth="1.5" opacity="0.5" />
      <circle cx="60" cy="60" r="24" fill="#1d3f58" stroke="#e0b84a" strokeWidth="2" />
      <text
        x="60"
        y="67"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="Georgia, serif"
        fontWeight="700"
        fontSize="22"
        letterSpacing="1"
      >
        JF
      </text>
    </svg>
  );
}
