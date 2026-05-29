import { useState, useEffect, useRef } from "react"
import { useParams, useSearchParams } from "react-router"
import createSocket from "../socket"
import ProtectedRoute from "~/protectedRoute"

export default function Game() {
  const { roomId } = useParams()
  const [searchParams] = useSearchParams()
  const username = searchParams.get("username")
  const [camelPosition, setCamelPosition] = useState(0)
  const totalSpaces = 8
  const socketRef = useRef<any>(null)

  useEffect(() => {
    let active = true

    async function setupSocket() {
      try {
        const socket = await createSocket()
        if (!active) {
          socket.disconnect()
          return
        }
        socketRef.current = socket

        const handleUpdateGameState = ({ gameState }: { gameState: { camelPosition: number } }) => {
          if (gameState) setCamelPosition(gameState.camelPosition)
        }

        const handleCamelMoved = ({ camelPosition }: { camelPosition: number }) => {
          setCamelPosition(camelPosition)
        }

        const joinCurrentRoom = () => {
          socket.emit("joinRoom", { roomId, username })
        }

        socket.on("updateGameState", handleUpdateGameState)
        socket.on("camelMoved", handleCamelMoved)
        socket.on("connect", joinCurrentRoom)

        if (socket.connected) {
          joinCurrentRoom()
        }
      } catch (err) {
        console.error("Failed to connect socket:", err)
      }
    }

    setupSocket()

    return () => {
      active = false
      socketRef.current?.disconnect()
      socketRef.current = null
    }
  }, [])

  function handleMove() {
    socketRef.current?.emit("moveCamel", { roomId })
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
  )
}