export function PyramidIcon() {
  return (
    <svg width="120" height="120" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Main pyramid body */}
      <path
        d="M60 20 L110 100 L10 100 Z"
        fill="#D4A574"
        stroke="#B8860B"
        strokeWidth="2"
      />

      {/* Left side shading */}
      <path
        d="M60 20 L10 100 L60 70 Z"
        fill="#C19A6B"
        opacity="0.7"
      />

      {/* Right side highlight */}
      <path
        d="M60 20 L110 100 L60 70 Z"
        fill="#E8C07D"
        opacity="0.5"
      />

      {/* Stone blocks detail */}
      <line x1="35" y1="60" x2="85" y2="60" stroke="#B8860B" strokeWidth="1" opacity="0.5" />
      <line x1="30" y1="75" x2="90" y2="75" stroke="#B8860B" strokeWidth="1" opacity="0.5" />
      <line x1="20" y1="90" x2="100" y2="90" stroke="#B8860B" strokeWidth="1" opacity="0.5" />

      {/* Entrance */}
      <rect x="52" y="85" width="16" height="15" fill="#3E2723" stroke="#2C1810" strokeWidth="1" />

      {/* Sun above pyramid */}
      <circle cx="60" cy="10" r="6" fill="#FFD700" opacity="0.8" />
    </svg>
  )
}
