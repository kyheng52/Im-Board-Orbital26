import { useState } from "react";
import { useParams } from "react-router";

export default function Game() {
  const { roomId } = useParams();
  const [camelPosition, setCamelPosition] = useState(0);
  const totalSpaces = 8;

  function handleMove() {
    if (camelPosition < totalSpaces - 1) {
      setCamelPosition(camelPosition + 1);
    }
  }

  return (
    <div>
      <h1>Game Room: {roomId}</h1>
      <div style={{ display: "flex", gap: "8px", margin: "16px 0" }}>
        {Array.from({ length: totalSpaces }).map((_, index) => (
          <div
            key={index}
            style={{
              width: "60px",
              height: "60px",
              border: "2px solid black",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {camelPosition === index ? "🐪" : ""}
          </div>
        ))}
      </div>
      <button onClick={handleMove}>Move Camel</button>
    </div>
  );
}