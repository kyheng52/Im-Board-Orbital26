import { useState } from "react"
import { useNavigate, useSearchParams } from "react-router"
import ProtectedRoute from "../protectedRoute"

export default function Home() {
  const [username, setUsername] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  function roomCreate() {
    if (!username) {
      setError("Please enter a username before creating a room")
      return;
    }
    setError("");
    const newRoomId = Math.random().toString(36).substring(2, 8);
    navigate(`/lobby/${newRoomId}?username=${username}`);
  }
  //Creates random alphanumeric 6 charater room code, routes the user to the room lobby

  function roomJoin() {
    if (!username) {
      setError("Please enter a username");
      return;
    }
    if (!roomCode) {
      setError("Please enter a room code");
      return;
    }
    setError("");
    navigate(`/lobby/${roomCode}?username=${username}`);
  }
  //routes the player to the room lobby

  return (
    <ProtectedRoute>
      <div>
        <h1>Camel Up</h1>
        <input
          placeholder="Enter username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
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
  );

}
