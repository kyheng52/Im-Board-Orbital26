import { io } from "socket.io-client"
import { auth } from "./firebase"

// Fetches a fresh auth token from the current user and opens an authenticated socket connection to the server.
async function createSocket() {
  const user = auth.currentUser
  if (!user) {
    throw new Error("User not logged in")
  }

  const token = await user.getIdToken()

  return io("http://localhost:3001", {
    auth: { token }
  })
}

export default createSocket