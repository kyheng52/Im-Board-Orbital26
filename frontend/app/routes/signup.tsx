import { useState } from "react"
import { createUserWithEmailAndPassword, signInWithPopup } from "firebase/auth"
import { auth, googleProvider } from "../firebase"
import { useNavigate, Link } from "react-router"

export default function Signup() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  async function handleEmailSignup() {
    setLoading(true)
    setError("")
    try {
      await createUserWithEmailAndPassword(auth, email, password)
      navigate("/setup-username")
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogleSignup() {
    setLoading(true)
    setError("")
    try {
      await signInWithPopup(auth, googleProvider)
      navigate("/setup-username")
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="pyramid-decoration"></div>

      <div className="papyrus-card fade-in" style={{ maxWidth: "500px", width: "100%", zIndex: 1 }}>
        <h1 className="egyptian-title">Camel Up</h1>

        <p style={{
          textAlign: "center",
          color: "var(--hieroglyph)",
          marginBottom: "32px",
          fontSize: "18px",
          fontStyle: "italic"
        }}>
          🏜️ Begin your journey through the desert sands 🏜️
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <input
            type="email"
            placeholder="📜 Your Email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            className="egyptian-input"
            disabled={loading}
          />

          <input
            type="password"
            placeholder="🔑 Choose a Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="egyptian-input"
            disabled={loading}
            onKeyPress={(e) => e.key === 'Enter' && handleEmailSignup()}
          />

          {error && <div className="error-message">{error}</div>}

          <button
            onClick={handleEmailSignup}
            className="egyptian-button"
            disabled={loading}
          >
            {loading ? "⏳ Creating Account..." : "Sign Up"}
          </button>

          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            margin: "8px 0"
          }}>
            <div style={{ flex: 1, height: "2px", background: "var(--gold-dark)" }}></div>
            <span style={{ color: "var(--hieroglyph)", fontWeight: 600 }}>OR</span>
            <div style={{ flex: 1, height: "2px", background: "var(--gold-dark)" }}></div>
          </div>

          <button
            onClick={handleGoogleSignup}
            className="egyptian-button egyptian-button-turquoise"
            disabled={loading}
          >
            {loading ? "⏳ Creating Account..." : "Sign Up with Google"}
          </button>

          <div className="hieroglyph-border" style={{ marginTop: "12px" }}>
            <p style={{
              textAlign: "center",
              color: "var(--hieroglyph)",
              fontSize: "16px"
            }}>
              Already part of the caravan? <Link to="/login">Login</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}