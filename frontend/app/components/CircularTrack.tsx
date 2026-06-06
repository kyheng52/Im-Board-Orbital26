interface CircularTrackProps {
  board: string[][]
  totalSpaces: number
  getCamelEmoji: (color: string) => string
}

export function CircularTrack({ board, totalSpaces, getCamelEmoji }: CircularTrackProps) {
  // Calculate position for each tile on the circle
  const getPosition = (index: number) => {
    // Start from top (270 degrees) and go clockwise
    const angle = (270 + (index * 360) / totalSpaces) * (Math.PI / 180)
    const radius = 280 // Distance from center
    const x = 50 + Math.cos(angle) * radius // Center at 50%, then offset by radius
    const y = 50 + Math.sin(angle) * radius

    return { x, y, angle: angle * (180 / Math.PI) }
  }

  return (
    <div style={{
      position: "relative",
      width: "700px",
      height: "700px",
      margin: "40px auto",
      background: "radial-gradient(circle, rgba(255, 215, 0, 0.1) 0%, transparent 70%)",
      borderRadius: "50%"
    }}>
      {/* Center Pyramid */}
      <div style={{
        position: "absolute",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        fontSize: "80px",
        filter: "drop-shadow(0 4px 8px rgba(0, 0, 0, 0.3))"
      }}>
        🏛️
      </div>

      {/* Circular Path Line */}
      <svg
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none"
        }}
      >
        <circle
          cx="50%"
          cy="50%"
          r="280"
          fill="none"
          stroke="var(--gold-dark)"
          strokeWidth="4"
          strokeDasharray="10 5"
        />
      </svg>

      {/* Track Tiles */}
      {Array.from({ length: totalSpaces }).map((_, index) => {
        const pos = getPosition(index)
        const camels = board[index] || []

        return (
          <div
            key={index}
            style={{
              position: "absolute",
              left: `${pos.x}%`,
              top: `${pos.y}%`,
              transform: "translate(-50%, -50%)",
              width: "70px",
              height: "70px",
              background: index === 0
                ? "linear-gradient(135deg, var(--turquoise) 0%, var(--turquoise-dark) 100%)"
                : "linear-gradient(135deg, var(--sand) 0%, var(--sand-dark) 100%)",
              border: `4px solid ${index === 0 ? "var(--turquoise-dark)" : "var(--gold-dark)"}`,
              borderRadius: "12px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 4px 8px rgba(0, 0, 0, 0.3), inset 0 2px 4px rgba(255, 255, 255, 0.3)",
              zIndex: 10
            }}
          >
            {/* Tile Number */}
            <div style={{
              position: "absolute",
              top: "-8px",
              left: "50%",
              transform: "translateX(-50%)",
              fontSize: "12px",
              fontWeight: "bold",
              color: "var(--gold-darker)",
              background: "var(--papyrus)",
              border: "2px solid var(--gold-dark)",
              borderRadius: "50%",
              width: "24px",
              height: "24px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: "'Cinzel', serif",
              boxShadow: "0 2px 4px rgba(0, 0, 0, 0.2)"
            }}>
              {index}
            </div>

            {/* Camels Display */}
            {camels.length > 0 && (
              <div style={{
                display: "flex",
                flexDirection: index === 0 ? "row" : "column-reverse",
                gap: index === 0 ? "4px" : "2px",
                alignItems: "center",
                justifyContent: "center",
                flexWrap: index === 0 ? "wrap" : "nowrap",
                maxWidth: "100%",
                padding: "4px"
              }}>
                {camels.map((camelColor, camelIndex) => (
                  <span
                    key={camelIndex}
                    style={{
                      backgroundColor: camelColor,
                      padding: index === 0 ? "2px 4px" : "2px",
                      borderRadius: "6px",
                      fontSize: index === 0 ? "14px" : "18px",
                      border: "2px solid #333",
                      boxShadow: "0 2px 4px rgba(0, 0, 0, 0.3)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center"
                    }}
                    title={`${camelColor} camel`}
                  >
                    {getCamelEmoji(camelColor)}
                  </span>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
