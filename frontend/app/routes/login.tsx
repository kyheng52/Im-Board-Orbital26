import { useState } from "react"
import { signInWithEmailAndPassword, signInWithPopup } from "firebase/auth"
import { doc, getDoc } from "firebase/firestore"
import { auth, googleProvider, db } from "../firebase"
import { useNavigate, Link } from "react-router"

export default function Login() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  //Checks if user already has a username set up. Redirects to home page if yes, setup-username page if otherwise
  async function redirectBasedOnUsername(uid: string) {
    const userDoc = await getDoc(doc(db, "users", uid))
    if (userDoc.exists()) {
      navigate("/")
    } else {
      navigate("/setup-username")
    }
  }

  async function handleEmailLogin() {
    setLoading(true)
    setError("")
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password)
      await redirectBasedOnUsername(userCredential.user.uid)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogleLogin() {
    setLoading(true)
    setError("")
    try {
      const userCredential = await signInWithPopup(auth, googleProvider)
      await redirectBasedOnUsername(userCredential.user.uid)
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
          🐪 Welcome back to the race of the pharaohs 🐪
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
            placeholder="🔑 Your Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="egyptian-input"
            disabled={loading}
            onKeyPress={(e) => e.key === 'Enter' && handleEmailLogin()}
          />

          {error && <div className="error-message">{error}</div>}

          <button
            onClick={handleEmailLogin}
            className="egyptian-button"
            disabled={loading}
          >
            {loading ? "⏳ Loading..." : "Login"}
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
            onClick={handleGoogleLogin}
            className="egyptian-button egyptian-button-turquoise"
            disabled={loading}
          >
            {loading ? "⏳ Loading..." : "Login with Google"}
          </button>

          <div className="hieroglyph-border" style={{ marginTop: "12px" }}>
            <p style={{
              textAlign: "center",
              color: "var(--hieroglyph)",
              fontSize: "16px"
            }}>
              New to the caravan? <Link to="/signup">Join the Race</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}