/** Original ornamental geometry: a field of observation, never a data chart. */
export function FocusGeometry({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 320"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      <g
        stroke="currentColor"
        strokeWidth="0.7"
        opacity="0.45"
        className="geometry-orbit"
      >
        <circle cx="160" cy="160" r="146" strokeDasharray="2 7" />
        <circle cx="160" cy="160" r="130" />
        <circle cx="160" cy="160" r="112" />
        {Array.from({ length: 8 }, (_, i) => (
          <ellipse
            key={i}
            cx="160"
            cy="160"
            rx="49"
            ry="111"
            transform={`rotate(${i * 22.5} 160 160)`}
          />
        ))}
        <path d="M14 160H306M160 14V306M57 57L263 263M57 263L263 57" />
      </g>
      <g stroke="currentColor" strokeWidth="1.2">
        <path d="M54 160Q160 57 266 160Q160 263 54 160Z" />
        <path d="M66 160Q160 85 254 160Q160 235 66 160Z" opacity="0.4" />
        <circle cx="160" cy="160" r="49" />
        <circle cx="160" cy="160" r="39" opacity="0.45" />
        <path
          d="M160 133L186 151L176 181H144L134 151Z"
          fill="currentColor"
          fillOpacity="0.12"
        />
        <path d="M160 133V111M186 151L207 145M176 181L189 199M144 181L131 199M134 151L113 145" />
        <circle cx="30" cy="160" r="4" fill="currentColor" />
        <circle cx="290" cy="160" r="4" fill="currentColor" />
        <circle cx="160" cy="30" r="4" />
        <circle cx="160" cy="290" r="4" />
      </g>
    </svg>
  );
}
