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
      aria-label="Emblema VetCantarias Bragança"
    >
      <rect x="6" y="6" width="108" height="108" rx="30" fill="#3b2d6b" stroke="#0f8a65" strokeWidth="3.5" />
      <circle cx="42" cy="40" r="8" fill="#6ee7b7" />
      <circle cx="60" cy="34" r="8" fill="#6ee7b7" />
      <circle cx="78" cy="40" r="8" fill="#6ee7b7" />
      <circle cx="60" cy="68" r="24" fill="#0f8a65" stroke="#ffffff" strokeWidth="2" />
      <text
        x="60"
        y="75"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="system-ui, sans-serif"
        fontWeight="900"
        fontSize="18"
      >
        VC
      </text>
    </svg>
  );
}
