import { createContext, useContext, useEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import createSocket from "./socket"
import { useAuth } from "./authContext"

interface SocketContextType {
  socket: any | null
  isConnected: boolean
}

const SocketContext = createContext<SocketContextType>({ socket: null, isConnected: false })

// Manages a single socket connection tied to the authenticated user, sharing it through context.
export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<any | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const { user } = useAuth()
  const socketRef = useRef<any | null>(null)

  useEffect(() => {
    if (!user) {
      console.log("No user, not creating socket")
      return
    }

    let mounted = true

    // Creates the socket and attaches connect and disconnect handlers, then stores it in state.
    async function setupSocket() {
      try {
        console.log("Creating socket for authenticated user")
        const sock = await createSocket()
        if (!mounted) {
          sock.disconnect()
          return
        }

        sock.on("connect", () => {
          console.log("Socket connected:", sock.id)
          setIsConnected(true)
        })

        sock.on("disconnect", () => {
          console.log("Socket disconnected")
          setIsConnected(false)
        })

        socketRef.current = sock
        setSocket(sock)
      } catch (err) {
        console.error("Failed to connect socket:", err)
      }
    }

    setupSocket()

    return () => {
      mounted = false
      if (socketRef.current) {
        console.log("Cleaning up socket connection")
        socketRef.current.disconnect()
        socketRef.current = null
      }
    }
  }, [user])

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  )
}

// Returns the socket instance and connection status from context.
export function useSocket() {
  return useContext(SocketContext)
}
