import { Navigate } from "react-router"
import { useAuth } from "./authContext"

// Wraps a route so only authenticated users can access it.
// Renders children when the user is signed in, redirects to /login otherwise.
export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()

  // Wait for Firebase to resolve the persisted session before making a
  // redirect decision — avoids a flash-redirect on page refresh.
  if (loading) {
    return <div>Loading...</div>
  }

  if (!user) {
    // `replace` prevents the protected route from being added to browser
    // history, which would otherwise cause a Back-button redirect loop.
    return <Navigate to="/login" replace />
  }

  return children
}