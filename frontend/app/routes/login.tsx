import { useState } from "react"
import { signInWithEmailAndPassword, signInWithPopup } from "firebase/auth"
import { auth, googleProvider } from "../firebase"
import { useNavigate, Link } from "react-router"

export default function Login() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const navigate = useNavigate()

  async function handleEmailLogin() {
    try {
      await signInWithEmailAndPassword(auth, email, password)
      navigate("/")
    } catch (err: any) {
      setError(err.message)
    }
  }
  //Connection to firebase takes time, so make it an async operation

  async function handleGoogleLogin() {
    try {
      await signInWithPopup(auth, googleProvider)
      navigate("/")
    } catch (err: any) {
      setError(err.message)
    }
  }
  //Google sign-in popup

  return (
    <div>
      <h1>Login</h1>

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

      <button onClick={handleEmailLogin}>Login</button>
      <button onClick={handleGoogleLogin}>Login with Google</button>

      <p>Don't have an account? <Link to="/signup">Sign up</Link></p>
    </div>
  )
}