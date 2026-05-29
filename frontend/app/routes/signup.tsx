import { useState } from "react"
import { createUserWithEmailAndPassword, signInWithPopup } from "firebase/auth"
import { doc, setDoc, getDoc } from "firebase/firestore"
import { auth, googleProvider, db } from "../firebase"
import { useNavigate, Link } from "react-router"

export default function Signup() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [username, setUsername] = useState("")
  const [error, setError] = useState("")
  const navigate = useNavigate()

  async function saveUsername(uid: string, username: string, email: string) {
    // Check if username is taken
    const usernameDoc = await getDoc(doc(db, "usernames", username))
    if (usernameDoc.exists()) {
      throw new Error("Username is already taken")
    }

    // Save to users collection
    await setDoc(doc(db, "users", uid), {
      username,
      email,
      profilePicture: "",
      exp: 0,
      gamesPlayed: 0,
      createdAt: new Date(),
    })

    // Save to usernames collection
    await setDoc(doc(db, "usernames", username), { uid })
  }

  async function handleEmailSignup() {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password)
      await saveUsername(userCredential.user.uid, username, email)
      navigate("/")
    } catch (err: any) {
      setError(err.message)
    }
  }

  async function handleGoogleSignup() {
    try {
      const userCredential = await signInWithPopup(auth, googleProvider)
      await saveUsername(userCredential.user.uid, username, userCredential.user.email ?? "")
      navigate("/")
    } catch (err: any) {
      setError(err.message)
    }
  }

  return (
    <div>
      <h1>Sign Up</h1>

      <input
        type="text"
        placeholder="Username"
        value={username}
        onChange={e => setUsername(e.target.value)}
      />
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