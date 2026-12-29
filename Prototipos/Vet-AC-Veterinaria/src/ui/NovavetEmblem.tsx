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
      aria-label="Emblema AC.Veterinária Bragança"
    >
      <rect x="6" y="6" width="108" height="108" rx="28" fill="#1f4e3d" stroke="#8f2d38" strokeWidth="3.5" />
      <circle cx="60" cy="60" r="40" stroke="rgba(245,185,113,0.4)" strokeWidth="2" />
      <circle cx="60" cy="60" r="25" fill="#8f2d38" stroke="#ffffff" strokeWidth="2" />
      <text
        x="60"
        y="67"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="system-ui, sans-serif"
        fontWeight="900"
        fontSize="19"
      >
        AC
      </text>
    </svg>
  );
}
