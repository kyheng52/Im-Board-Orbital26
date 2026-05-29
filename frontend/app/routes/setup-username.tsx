import { useState } from "react"
import { doc, setDoc, getDoc } from "firebase/firestore"
import { db } from "../firebase"
import { useAuth } from "../authContext"
import { useNavigate } from "react-router"

export default function SetupUsername() {
  const [username, setUsername] = useState("")
  const [error, setError] = useState("")
  const { user } = useAuth()
  const navigate = useNavigate()

  async function handleSubmit() {
    if (!username.trim()) {
      setError("Username cannot be empty")
      return
    }

    try {
      // Check if username is taken
      const usernameDoc = await getDoc(doc(db, "usernames", username))
      if (usernameDoc.exists()) {
        setError("Username is already taken")
        return
      }

      // Save to users collection
      await setDoc(doc(db, "users", user!.uid), {
        username,
        email: user!.email ?? "",
        profilePicture: "",
        exp: 0,
        gamesPlayed: 0,
        createdAt: new Date(),
      })

      // Reserve username in usernames collection
      await setDoc(doc(db, "usernames", username), { uid: user!.uid })

      navigate("/")
    } catch (err: any) {
      setError(err.message)
    }
  }

  return (
    <div>
      <h1>Choose a Username</h1>

      <input
        type="text"
        placeholder="Username"
        value={username}
        onChange={e => setUsername(e.target.value)}
      />

      {error && <p>{error}</p>}

      <button onClick={handleSubmit}>Continue</button>
    </div>
  )
}