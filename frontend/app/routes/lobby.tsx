import { useEffect, useState } from "react"
import { useParams, useNavigate } from "react-router"
import { doc, getDoc } from "firebase/firestore"
import { db } from "../firebase"
import { useAuth } from "../authContext"
import { useSocket } from "../socketContext"
import ProtectedRoute from "~/protectedRoute"

export default function Lobby() {
  const { roomId } = useParams()
  const navigate = useNavigate()
  const [players, setPlayers] = useState<{ username: string; socketId: string }[]>([])
  const { socket } = useSocket()
  const { user } = useAuth()
  const [username, setUsername] = useState("")
  const isBotMode = typeof window !== "undefined"
    && new URLSearchParams(window.location.search).get("mode") === "bots"

  useEffect(() => {
    async function fetchUsername() {
      if (!user) return
      try {
        const userDoc = await getDoc(doc(db, "users", user.uid))
        if (userDoc.exists()) {
          setUsername(userDoc.data().username)
        } else {
          console.error("Lobby: no username document found for uid:", user.uid)
        }
      } catch (err) {
        console.error("Lobby: failed to fetch username:", err)
      }
    }
    fetchUsername()
  }, [user])

  useEffect(() => {
    if (!socket || !username) {
      console.log("Lobby: waiting for socket and username to be ready")
      return
    }

    console.log("Lobby: socket is ready, setting up handlers")

    const handleRoomUpdate = ({ players }: { players: { username: string; socketId: string }[] }) => {
      console.log("Room update received:", players)
      setPlayers(players)
    }

    const handleStartGameBroadcast = () => {
      console.log("Start game broadcast received, navigating to game")
      navigate(`/game/${roomId}`)
    }

    const handleJoinError = ({ message }: { message: string }) => {
      console.error("Join error:", message)
      alert(message)
      navigate("/home")
    }

    const joinCurrentRoom = () => {
      console.log("Joining room:", roomId, "as", username)
      socket.emit("joinRoom", { roomId, username })
    }

    socket.on("roomUpdate", handleRoomUpdate)
    socket.on("startGame", handleStartGameBroadcast)
    socket.on("joinError", handleJoinError)
    socket.on("connect", joinCurrentRoom)

    if (socket.connected) {
      console.log("Socket already connected, joining room immediately")
      joinCurrentRoom()
    } else {
      console.log("Socket not connected yet, waiting for connect event")
    }

    return () => {
      socket.off("roomUpdate", handleRoomUpdate)
      socket.off("startGame", handleStartGameBroadcast)
      socket.off("joinError", handleJoinError)
      socket.off("connect", joinCurrentRoom)
    }
  }, [socket, roomId, username, navigate])

  function handleStartGame() {
    if (!socket) {
      console.error("Socket not connected")
      return
    }
    if (isBotMode) {
      socket.emit("startBotGame", { roomId })
    } else {
      socket.emit("startGame", { roomId })
    }
  }

  return (
    <ProtectedRoute>
      <div className="auth-container">
        {/* Decorative pyramids */}
        <div style={{
          position: "fixed",
          bottom: 0,
          left: "8%",
          width: 0,
          height: 0,
          borderLeft: "100px solid transparent",
          borderRight: "100px solid transparent",
          borderBottom: "150px solid rgba(212, 165, 116, 0.3)",
          pointerEvents: "none",
          zIndex: 0
        }}></div>
        <div style={{
          position: "fixed",
          bottom: 0,
          right: "8%",
          width: 0,
          height: 0,
          borderLeft: "120px solid transparent",
          borderRight: "120px solid transparent",
          borderBottom: "180px solid rgba(212, 165, 116, 0.3)",
          pointerEvents: "none",
          zIndex: 0
        }}></div>

        <div className="papyrus-card fade-in" style={{ maxWidth: "800px", width: "100%", zIndex: 1 }}>
          <h1 style={{
            fontFamily: "'Cinzel', serif",
            fontSize: "48px",
            fontWeight: "bold",
            color: "var(--gold-darker)",
            textAlign: "center",
            margin: "0 0 32px 0",
            textShadow: "3px 3px 6px rgba(0, 0, 0, 0.3), 0 0 30px rgba(255, 215, 0, 0.4)",
            letterSpacing: "3px"
          }}>
            🎪 The Gathering Tent 🎪
          </h1>

          {/* Room Code Display */}
          <div style={{
            background: "linear-gradient(135deg, var(--gold) 0%, var(--gold-dark) 100%)",
            padding: "32px",
            borderRadius: "16px",
            border: "6px solid var(--gold-darker)",
            marginBottom: "40px",
            boxShadow: "0 12px 30px rgba(0, 0, 0, 0.4), inset 0 4px 12px rgba(255, 255, 255, 0.3)",
            position: "relative",
            overflow: "hidden"
          }}>
            <div style={{ position: "relative", zIndex: 1 }}>
              <p style={{
                fontSize: "18px",
                fontWeight: 600,
                color: "var(--hieroglyph-dark)",
                textAlign: "center",
                margin: "0 0 16px 0",
                textTransform: "uppercase",
                letterSpacing: "3px",
                fontFamily: "'Cinzel', serif"
              }}>
                🔑 Sacred Room Code 🔑
              </p>
              <p style={{
                fontSize: "64px",
                fontWeight: "bold",
                color: "var(--hieroglyph-dark)",
                textAlign: "center",
                margin: "0 0 16px 0",
                fontFamily: "'Cinzel', serif",
                letterSpacing: "12px",
                textShadow: "3px 3px 6px rgba(0, 0, 0, 0.3)"
              }}>
                {roomId?.toUpperCase()}
              </p>
              <p style={{
                fontSize: "15px",
                color: "var(--hieroglyph-dark)",
                textAlign: "center",
                margin: 0,
                fontStyle: "italic",
                fontWeight: 500
              }}>
                📜 Share this code to summon your companions 📜
              </p>
            </div>
          </div>

          {/* Players Section */}
          <div style={{
            background: "linear-gradient(135deg, rgba(64, 224, 208, 0.15) 0%, rgba(64, 224, 208, 0.05) 100%)",
            padding: "32px",
            borderRadius: "16px",
            border: "4px solid var(--turquoise)",
            marginBottom: "32px",
            boxShadow: "0 8px 20px rgba(0, 0, 0, 0.2)"
          }}>
            <h2 style={{
              fontSize: "32px",
              color: "var(--turquoise-dark)",
              marginBottom: "28px",
              textAlign: "center",
              fontFamily: "'Cinzel', serif",
              textShadow: "2px 2px 4px rgba(0, 0, 0, 0.2)"
            }}>
              🐪 Racers Assembled 🐪
            </h2>

            {players.length === 0 ? (
              <div style={{
                textAlign: "center",
                padding: "48px 24px",
                background: "rgba(255, 255, 255, 0.5)",
                borderRadius: "12px",
                border: "2px dashed var(--turquoise)"
              }}>
                <div style={{ fontSize: "64px", marginBottom: "16px" }}>⏳</div>
                <p style={{
                  fontSize: "22px",
                  marginBottom: "12px",
                  color: "var(--hieroglyph)",
                  fontWeight: 600
                }}>
                  The desert is quiet...
                </p>
                <p style={{
                  fontSize: "16px",
                  fontStyle: "italic",
                  color: "var(--hieroglyph)"
                }}>
                  Awaiting brave souls to join the caravan
                </p>
              </div>
            ) : (
              <>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "20px",
                  marginBottom: "24px"
                }}>
                  {players.map((player, index) => (
                    <div
                      key={index}
                      className="fade-in"
                      style={{
                        background: "linear-gradient(135deg, var(--papyrus) 0%, var(--sand-light) 100%)",
                        padding: "24px",
                        borderRadius: "12px",
                        border: "4px solid var(--gold-dark)",
                        textAlign: "center",
                        boxShadow: "0 6px 16px rgba(0, 0, 0, 0.25)",
                        transition: "transform 0.3s ease",
                        cursor: "default",
                        animationDelay: `${index * 0.1}s`
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.transform = "translateY(-4px)"}
                      onMouseLeave={(e) => e.currentTarget.style.transform = "translateY(0)"}
                    >
                      <div style={{
                        fontSize: "48px",
                        marginBottom: "12px",
                        filter: "drop-shadow(0 2px 4px rgba(0, 0, 0, 0.3))"
                      }}>
                        🐫
                      </div>
                      <p style={{
                        fontSize: "20px",
                        fontWeight: "bold",
                        color: "var(--hieroglyph-dark)",
                        margin: 0,
                        wordBreak: "break-word",
                        fontFamily: "'Cinzel', serif"
                      }}>
                        {player.username}
                      </p>
                      <div style={{
                        marginTop: "8px",
                        padding: "4px 12px",
                        background: "var(--gold)",
                        borderRadius: "12px",
                        display: "inline-block",
                        fontSize: "12px",
                        fontWeight: "bold",
                        color: "var(--hieroglyph-dark)"
                      }}>
                        READY
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{
                  padding: "16px",
                  background: "linear-gradient(135deg, var(--gold) 0%, var(--gold-dark) 100%)",
                  borderRadius: "12px",
                  textAlign: "center",
                  border: "3px solid var(--gold-darker)",
                  boxShadow: "0 4px 12px rgba(0, 0, 0, 0.2)"
                }}>
                  <p style={{
                    fontSize: "20px",
                    fontWeight: "bold",
                    color: "var(--hieroglyph-dark)",
                    margin: 0,
                    fontFamily: "'Cinzel', serif"
                  }}>
                    👥 {players.length} Racer{players.length !== 1 ? 's' : ''} Ready for Glory
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Start Game Button */}
          <button
            onClick={handleStartGame}
            disabled={!socket || (!isBotMode && players.length < 2)}
            className="egyptian-button"
            style={{
              width: "100%",
              fontSize: "24px",
              padding: "24px",
              textTransform: "uppercase",
              letterSpacing: "2px"
            }}
          >
            {!socket
              ? "🔌 Connecting to the Oracle..."
              : isBotMode
                ? "🤖 Begin Solo Race vs Bots! 🤖"
                : players.length < 2
                  ? "⏳ Gathering More Racers..."
                  : "🏁 Begin the Great Race! 🏁"}
          </button>

          {!isBotMode && players.length < 2 && (
            <div style={{
              marginTop: "20px",
              padding: "20px",
              background: "rgba(255, 215, 0, 0.1)",
              borderRadius: "12px",
              border: "3px dashed var(--gold-dark)",
              textAlign: "center"
            }}>
              <p style={{
                fontSize: "16px",
                color: "var(--hieroglyph)",
                margin: 0,
                fontWeight: 600
              }}>
                💡 At least 2 brave souls are needed to start the race
              </p>
            </div>
          )}

          {/* Footer */}
          <div style={{
            marginTop: "32px",
            textAlign: "center",
            padding: "16px",
            background: "rgba(64, 224, 208, 0.05)",
            borderRadius: "12px",
            border: "2px dashed var(--turquoise)"
          }}>
            <p style={{
              fontSize: "15px",
              color: "var(--hieroglyph)",
              margin: 0,
              fontStyle: "italic"
            }}>
              🏜️ The sands shift, the camels grow restless... 🏜️
            </p>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  )
}
