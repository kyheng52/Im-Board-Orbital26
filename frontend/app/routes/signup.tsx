import { useState } from "react"
import { createUserWithEmailAndPassword, signInWithPopup } from "firebase/auth"
import { auth, googleProvider } from "../firebase"
import { useNavigate, Link } from "react-router"

export default function Signup() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const navigate = useNavigate()

  async function handleEmailSignup() {
    try {
      await createUserWithEmailAndPassword(auth, email, password)
      navigate("/setup-username")
    } catch (err: any) {
      setError(err.message)
    }
  }


  async function handleGoogleSignup() {
    try {
      await signInWithPopup(auth, googleProvider)
      navigate("/setup-username")
    } catch (err: any) {
      setError(err.message)
    }
  }

  return (
    <div>
      <h1>Sign Up</h1>

      <input
        type="email"
        placeholder="Email"
        value={email}
        onChange={e => setEmail(e.target.value)}
      />
      <input
        type="password"
        placeholder="Password"
        value={password}
        onChange={e => setPassword(e.target.value)}
      />

      {error && <p>{error}</p>}

      <button onClick={handleEmailSignup}>Sign Up</button>
      <button onClick={handleGoogleSignup}>Sign Up with Google</button>

      <p>Already have an account? <Link to="/login">Login</Link></p>
    </div>
  )
}