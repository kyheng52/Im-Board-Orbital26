import { useEffect, useState, useRef } from "react"
import { useParams, useSearchParams, useNavigate } from "react-router"
import createSocket from "../socket"
import ProtectedRoute from "~/protectedRoute"

export default function Lobby() {
  const { roomId } = useParams()
  const [searchParams] = useSearchParams()
  const username = searchParams.get("username")
  const navigate = useNavigate()
  const [players, setPlayers] = useState<{ username: string; socketId: string }[]>([])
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

        const handleRoomUpdate = ({ players }: { players: { username: string; socketId: string }[] }) => {
          setPlayers(players)
        }

        const handleStartGameBroadcast = () => {
          navigate(`/game/${roomId}?username=${username}`)
        }

        const joinCurrentRoom = () => {
          socket.emit("joinRoom", { roomId, username })
        }

        socket.on("roomUpdate", handleRoomUpdate)
        socket.on("startGame", handleStartGameBroadcast)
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

  function handleStartGame() {
    socketRef.current?.emit("startGame", { roomId })
  }

  return (
    <ProtectedRoute>
      <div>
        <h1>Lobby</h1>
        <p>Room Code: <strong>{roomId}</strong></p>
        <p>Share this code with your friends!</p>
        <h2>Players</h2>
        {players.map((player, index) => (
          <p key={index}>{player.username}</p>
        ))}
        <button onClick={handleStartGame}>Start Game</button>
      </div>
    </ProtectedRoute>
  )
}