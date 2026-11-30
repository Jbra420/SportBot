/**
 * Prisma halo: original ornamental geometry (seed-of-life petals, orbits and a
 * prism splitting a beam into five rays). Decoration only, never a data chart.
 */
export function FocusGeometry({ className = "" }: { className?: string }) {
  const petals = Array.from({ length: 6 }, (_, i) => {
    const angle = (i * Math.PI) / 3;
    return { cx: 160 + 56 * Math.cos(angle), cy: 160 + 56 * Math.sin(angle) };
  });
  const rays = ["#ffc857", "#ff4fd8", "#8b6cff", "#39e6ff", "#42f5b3"];
  return (
    <svg
      viewBox="0 0 320 320"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      <g
        className="geometry-orbit"
        stroke="#a9a4d6"
        strokeWidth="0.6"
        opacity="0.5"
      >
        <circle cx="160" cy="160" r="150" strokeDasharray="1 6" />
        <circle cx="160" cy="160" r="132" />
        <circle cx="160" cy="160" r="112" strokeDasharray="3 9" />
      </g>
      <g
        className="geometry-petals"
        stroke="#8b6cff"
        strokeWidth="0.8"
        opacity="0.55"
      >
        <circle cx="160" cy="160" r="56" />
        {petals.map((p) => (
          <circle key={`${p.cx}-${p.cy}`} cx={p.cx} cy={p.cy} r="56" />
        ))}
      </g>
      <line
        x1="40"
        y1="176"
        x2="140"
        y2="160"
        stroke="#edebff"
        strokeWidth="2"
        strokeLinecap="round"
        className="geometry-beam"
      />
      <polygon
        points="160,118 196,182 124,182"
        fill="rgba(237,235,255,.05)"
        stroke="#edebff"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <g strokeWidth="2.4" strokeLinecap="round">
        {rays.map((color, i) => (
          <line
            key={color}
            className="geometry-ray"
            style={{ animationDelay: `${i * 0.15}s` }}
            x1="174"
            y1="158"
            x2="300"
            y2={104 + i * 26}
            stroke={color}
          />
        ))}
      </g>
    </svg>
  );
}
