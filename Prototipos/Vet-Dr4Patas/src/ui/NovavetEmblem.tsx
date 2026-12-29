export default function NovavetEmblem({ size = 44, className = '', label = '4P' }: { size?: number; className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Emblema Dr. 4 Patas & Consultório Veterinário de Mogadouro"
    >
      <rect x="8" y="8" width="104" height="104" rx="28" fill="#1e293b" stroke="#7c1d34" strokeWidth="3.5" />
      <circle cx="40" cy="40" r="8" fill="#fda4af" />
      <circle cx="54" cy="32" r="8" fill="#fda4af" />
      <circle cx="68" cy="32" r="8" fill="#fda4af" />
      <circle cx="82" cy="40" r="8" fill="#fda4af" />
      <circle cx="60" cy="68" r="24" fill="#7c1d34" stroke="#ffffff" strokeWidth="2" />
      <text
        x="60"
        y="75"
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
