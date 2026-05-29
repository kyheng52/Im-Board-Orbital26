import { useState, useEffect } from "react"
import { useNavigate } from "react-router"
import { doc, getDoc } from "firebase/firestore"
import { db } from "../firebase"
import { useAuth } from "../authContext"
import ProtectedRoute from "../protectedRoute"

export default function Home() {
  const [username, setUsername] = useState("")
  const [roomCode, setRoomCode] = useState("")
  const [error, setError] = useState("")
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    async function fetchUsername() {
      if (!user) return
      const userDoc = await getDoc(doc(db, "users", user.uid))
      if (userDoc.exists()) {
        setUsername(userDoc.data().username)
      }
    }
    fetchUsername()
  }, [user])

  function roomCreate() {
    if (!username) {
      setError("Username not loaded yet, please wait")
      return
    }
    setError("")
    const newRoomId = Math.random().toString(36).substring(2, 8)
    navigate(`/lobby/${newRoomId}?username=${username}`)
  }

  function roomJoin() {
    if (!username) {
      setError("Username not loaded yet, please wait")
      return
    }
    if (!roomCode) {
      setError("Please enter a room code")
      return
    }
    setError("")
    navigate(`/lobby/${roomCode}?username=${username}`)
  }

  return (
    <ProtectedRoute>
      <div>
        <h1>Camel Up</h1>
        <p>Welcome, {username}!</p>

        <button onClick={roomCreate}>Create Room</button>

        <input
          placeholder="Enter Room Code"
          value={roomCode}
          onChange={(e) => setRoomCode(e.target.value)}
        />
        <button onClick={roomJoin}>Join Room</button>

        {error && <p style={{ color: "red" }}>{error}</p>}
      </div>
    </ProtectedRoute>
  )
}
