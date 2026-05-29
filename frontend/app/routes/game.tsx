import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router";
import socket from "../socket";
import ProtectedRoute from "~/protectedRoute";

export default function Game() {
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const username = searchParams.get("username");
  const [camelPosition, setCamelPosition] = useState(0);
  const totalSpaces = 8;
  const hasJoined = useRef(false);

  useEffect(() => {
    // Sync initial game state sent by server when joining
    const handleUpdateGameState = ({ gameState }: { gameState: { camelPosition: number } }) => {
      if (gameState) setCamelPosition(gameState.camelPosition);
    };

    // Keep all players in sync whenever the camel moves
    const handleCamelMoved = ({ camelPosition }: { camelPosition: number }) => {
      setCamelPosition(camelPosition);
    };

    const joinCurrentRoom = () => {
      socket.emit("joinRoom", { roomId, username });
    };

    if (!hasJoined.current) {
      hasJoined.current = true;
      joinCurrentRoom();
      // Rejoin automatically if the socket reconnects
      socket.on("connect", joinCurrentRoom);
    }

    socket.on("updateGameState", handleUpdateGameState);
    socket.on("camelMoved", handleCamelMoved);

    return () => {
      socket.off("connect", joinCurrentRoom);
      socket.off("updateGameState", handleUpdateGameState);
      socket.off("camelMoved", handleCamelMoved);
    };
  }, []);

  function handleMove() {
    // Delegate movement to the server so all clients stay in sync
    socket.emit("moveCamel", { roomId });
  }

  return (
    <ProtectedRoute>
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
      </ProtectedRoute>
  );
}