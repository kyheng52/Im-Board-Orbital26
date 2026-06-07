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
    <div className="auth-container">
      <div className="pyramid-decoration"></div>

      <div className="papyrus-card fade-in" style={{ maxWidth: "500px", width: "100%", zIndex: 1 }}>
        <h1 className="egyptian-title">Inscribe Your Name</h1>

        <p style={{
          textAlign: "center",
          color: "var(--hieroglyph)",
          marginBottom: "32px",
          fontSize: "18px",
          fontStyle: "italic"
        }}>
          📜 Let your name be written in the scrolls of history 📜
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{
            background: "rgba(255, 215, 0, 0.1)",
            padding: "16px",
            borderRadius: "8px",
            border: "2px solid var(--gold-dark)",
            marginBottom: "8px"
          }}>
            <p style={{
              fontSize: "14px",
              color: "var(--hieroglyph)",
              textAlign: "center",
              margin: 0
            }}>
              ⚠️ Choose wisely - your name will echo through the desert!
            </p>
          </div>

          <input
            type="text"
            placeholder="✨ Enter Your Username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            className="egyptian-input"
            disabled={loading}
            onKeyPress={(e) => e.key === 'Enter' && handleSubmit()}
            autoFocus
          />

          {error && <div className="error-message">{error}</div>}

          <button
            onClick={handleSubmit}
            className="egyptian-button"
            disabled={loading || !username.trim()}
          >
            {loading ? "⏳ Inscribing..." : "✍️ Seal Your Identity"}
          </button>

          <div style={{
            textAlign: "center",
            marginTop: "12px",
            padding: "12px",
            background: "rgba(64, 224, 208, 0.1)",
            borderRadius: "8px",
            border: "2px dashed var(--turquoise)"
          }}>
            <p style={{
              fontSize: "14px",
              color: "var(--hieroglyph)",
              margin: 0,
              fontStyle: "italic"
            }}>
              💡 Tip: Choose a name that strikes fear into your opponents!
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}