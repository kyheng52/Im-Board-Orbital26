import { useState } from "react"
import { doc, setDoc, getDoc } from "firebase/firestore"
import { db } from "../firebase"
import { useAuth } from "../authContext"
import { useNavigate } from "react-router"

export default function SetupUsername() {
  const [username, setUsername] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const { user } = useAuth()
  const navigate = useNavigate()

  // Validates the username, checks Firestore for uniqueness, saves the user record, and navigates home.
  async function handleSubmit() {
    if (!username.trim()) {
      setError("Username cannot be empty")
      return
    }

    setLoading(true)
    setError("")

    try {
      // Check if username is taken
      const usernameDoc = await getDoc(doc(db, "usernames", username))
      if (usernameDoc.exists()) {
        setError("Username is already taken")
        setLoading(false)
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
      setLoading(false)
    }
  }

  return (
    <div className="auth-container setup-username-page">
      <div className="pyramid-decoration"></div>

      <div className="papyrus-card fade-in" style={{ maxWidth: "500px", width: "100%", zIndex: 1 }}>
        <h1 className="egyptian-title">Choose a username</h1>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <input
            type="text"
            placeholder="Enter Your Username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            className="egyptian-input"
            disabled={loading}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            autoFocus
          />

          {error && <div className="error-message">{error}</div>}

          <button
            onClick={handleSubmit}
            className="egyptian-button"
            disabled={loading || !username.trim()}
          >
            {loading ? "Confirming..." : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  )
}