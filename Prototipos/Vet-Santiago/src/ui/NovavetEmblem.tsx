export default function NovavetEmblem({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Emblema VetSantiago Bragança"
    >
      <circle cx="60" cy="60" r="54" fill="#142822" stroke="#c59428" strokeWidth="3.5" />
      <circle cx="60" cy="60" r="44" stroke="rgba(224,184,74,0.35)" strokeWidth="1.5" />
      <circle cx="60" cy="60" r="25" fill="#1e5245" stroke="#e0b84a" strokeWidth="2" />
      <text
        x="60"
        y="67"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="Georgia, serif"
        fontWeight="700"
        fontSize="20"
      >
        VS
      </text>
    </svg>
  );
}
