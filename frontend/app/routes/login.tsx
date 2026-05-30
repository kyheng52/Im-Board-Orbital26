import { useState } from "react"
import { signInWithEmailAndPassword, signInWithPopup } from "firebase/auth"
import { doc, getDoc } from "firebase/firestore"
import { auth, googleProvider, db } from "../firebase"
import { useNavigate, Link } from "react-router"

export default function Login() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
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
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password)
      await redirectBasedOnUsername(userCredential.user.uid)
    } catch (err: any) {
      setError(err.message)
    }
  }

  async function handleGoogleLogin() {
    try {
      const userCredential = await signInWithPopup(auth, googleProvider)
      await redirectBasedOnUsername(userCredential.user.uid)
    } catch (err: any) {
      setError(err.message)
    }
  }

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