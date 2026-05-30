import { createContext, useContext, useEffect, useState } from "react"
import { onAuthStateChanged } from "firebase/auth"
import type { User } from "firebase/auth"
import { auth } from "./firebase"

interface AuthContextType {
  user: User | null
  // true while Firebase is resolving the persisted session on first load;
  // consumers should show a loading state instead of flashing the login page.
  loading: boolean
}

// Default to loading:true so consumers don't briefly render the unauthenticated
// state before Firebase resolves the persisted session.
const AuthContext = createContext<AuthContextType>({ user: null, loading: true })

// Wraps the app (or a subtree) and keeps auth state in sync with Firebase.
// Must be an ancestor of any component that calls useAuth().
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // onAuthStateChanged fires immediately with the current user (or null),
    // then on every subsequent sign-in / sign-out. Returning the unsubscribe
    // function cleans up the listener when the provider unmounts.
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser)
      setLoading(false)
    })
    return unsubscribe
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

// Hook for consuming auth state anywhere inside AuthProvider.
// AuthContext is determined during runtime. Value of AuthContext depends on whats inside AuthContext.Provider
export function useAuth() {
  return useContext(AuthContext)
}