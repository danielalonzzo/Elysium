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
      aria-label="Emblema VetCenter Bragança"
    >
      <circle cx="60" cy="60" r="54" fill="#1a3a63" stroke="#c95149" strokeWidth="3.5" />
      <rect x="52" y="28" width="16" height="64" rx="5" fill="rgba(242,155,148,0.25)" />
      <rect x="28" y="52" width="64" height="16" rx="5" fill="rgba(242,155,148,0.25)" />
      <circle cx="60" cy="60" r="24" fill="#122947" stroke="#ffffff" strokeWidth="2" />
      <text
        x="60"
        y="67"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="system-ui, sans-serif"
        fontWeight="900"
        fontSize="19"
      >
        VC
      </text>
    </svg>
  );
}
