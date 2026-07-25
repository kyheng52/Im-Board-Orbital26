import { useState, useEffect } from "react"
import { useNavigate } from "react-router"
import { doc, getDoc } from "firebase/firestore"
import { db } from "../firebase"
import { useAuth } from "../authContext"
import ProtectedRoute from "../protectedRoute"

export default function Home() {
  const [username, setUsername] = useState("")
  const [roomCode, setRoomCode] = useState("")
  const [error, setError] = useState("")
  const [botDifficulty, setBotDifficulty] = useState<"easy" | "medium" | "hard">("medium")
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    // Loads the username from Firestore for the currently signed in user.
    async function fetchUsername() {
      if (!user) return
      const userDoc = await getDoc(doc(db, "users", user.uid))
      if (userDoc.exists()) {
        setUsername(userDoc.data().username)
      }
    }
    fetchUsername()
  }, [user])

  // Generates a random room code and navigates to the lobby for a multiplayer game
  function roomCreate() {
    if (!username) {
      setError("Username not loaded yet, please wait")
      return
    }
    setError("")
    const newRoomId = Math.random().toString(36).substring(2, 8)
    navigate(`/lobby/${newRoomId}?username=${username}`)
  }

  // Generates a random room code and navigates directly to the game page in solo bot mode
  function roomCreateWithBots() {
    if (!username) {
      setError("Username not loaded yet, please wait")
      return
    }
    setError("")
    const newRoomId = Math.random().toString(36).substring(2, 8)
    navigate(`/game/${newRoomId}?mode=bots&difficulty=${botDifficulty}`)
  }

  // Navigates to the lobby using the room code the user typed in.
  function roomJoin() {
    if (!username) {
      setError("Username not loaded yet, please wait")
      return
    }
    if (!roomCode) {
      setError("Please enter a room code")
      return
    }
    setError("")
    navigate(`/lobby/${roomCode.toLowerCase()}?username=${username}`)
  }

  return (
    <ProtectedRoute>
      <div className="auth-container">
        {/* Decorative pyramids */}
        <div style={{
          position: "fixed",
          bottom: 0,
          left: "5%",
          width: 0,
          height: 0,
          borderLeft: "120px solid transparent",
          borderRight: "120px solid transparent",
          borderBottom: "180px solid rgba(212, 165, 116, 0.3)",
          pointerEvents: "none",
          zIndex: 0
        }}></div>
        <div style={{
          position: "fixed",
          bottom: 0,
          right: "5%",
          width: 0,
          height: 0,
          borderLeft: "100px solid transparent",
          borderRight: "100px solid transparent",
          borderBottom: "150px solid rgba(212, 165, 116, 0.3)",
          pointerEvents: "none",
          zIndex: 0
        }}></div>

        <div className="papyrus-card fade-in" style={{ maxWidth: "700px", width: "100%", zIndex: 1 }}>
          {/* Title */}
          <div style={{
            textAlign: "center",
            marginBottom: "40px"
          }}>
            <h1 style={{
              fontFamily: "'Cinzel', serif",
              fontSize: "56px",
              fontWeight: "bold",
              color: "var(--gold-darker)",
              margin: "0 0 16px 0",
              textShadow: "3px 3px 6px rgba(0, 0, 0, 0.3), 0 0 30px rgba(255, 215, 0, 0.4)",
              letterSpacing: "4px"
            }}>
              CAMEL UP
            </h1>

            <div style={{
              display: "inline-block",
              background: "var(--gold-dark)",
              padding: "16px 40px",
              borderRadius: "12px",
              border: "4px solid var(--gold-darker)",
              boxShadow: "0 6px 16px rgba(0, 0, 0, 0.3), inset 0 2px 8px rgba(255, 255, 255, 0.3)",
              marginBottom: "8px"
            }}>
              <p style={{
                fontSize: "28px",
                fontWeight: "bold",
                color: "var(--hieroglyph-dark)",
                margin: 0,
                fontFamily: "'Cinzel', serif",
                textShadow: "1px 1px 2px rgba(0, 0, 0, 0.2)"
              }}>
                Welcome, {username || "..."}
              </p>
            </div>

          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
            {/* Create Room Section */}
            <div style={{
              background: "rgba(255, 215, 0, 0.1)",
              padding: "32px",
              borderRadius: "16px",
              border: "4px solid var(--gold)",
              boxShadow: "0 8px 20px rgba(0, 0, 0, 0.2), inset 0 2px 8px rgba(255, 255, 255, 0.2)",
              position: "relative",
              overflow: "hidden"
            }}>
              {/* Decorative corner */}
              <div style={{
                position: "absolute",
                top: 0,
                right: 0,
                fontSize: "80px",
                opacity: 0.1,
                transform: "rotate(15deg) translate(20%, -20%)"
              }} />

              <div style={{ position: "relative", zIndex: 1 }}>
                <h2 style={{
                  fontSize: "28px",
                  color: "var(--gold-darker)",
                  marginBottom: "12px",
                  textAlign: "center",
                  fontFamily: "'Cinzel', serif",
                  textShadow: "2px 2px 4px rgba(0, 0, 0, 0.2)"
                }}>
                  Start a New Race
                </h2>
                <button
                  onClick={roomCreate}
                  className="egyptian-button"
                  disabled={!username}
                  style={{
                    width: "100%",
                    fontSize: "20px",
                    padding: "18px"
                  }}
                >
                  Create Race Room
                </button>

                {/* Bot difficulty, only used when the button below gets clicked */}
                <div style={{ marginTop: "16px", marginBottom: "4px" }}>
                  <p style={{
                    fontSize: "13px",
                    color: "var(--hieroglyph)",
                    textAlign: "center",
                    margin: "0 0 8px 0",
                    textTransform: "uppercase",
                    letterSpacing: "1px",
                    fontWeight: 600
                  }}>
                    Bot Difficulty
                  </p>
                  <div style={{ display: "flex", gap: "8px" }}>
                    {(["easy", "medium", "hard"] as const).map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setBotDifficulty(level)}
                        style={{
                          flex: 1,
                          padding: "10px",
                          borderRadius: "8px",
                          border: botDifficulty === level ? "3px solid var(--gold-darker)" : "2px solid var(--gold)",
                          background: botDifficulty === level ? "var(--gold-dark)" : "rgba(255, 255, 255, 0.5)",
                          color: "var(--hieroglyph-dark)",
                          fontFamily: "'Cinzel', serif",
                          fontWeight: "bold",
                          fontSize: "13px",
                          textTransform: "capitalize",
                          cursor: "pointer"
                        }}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={roomCreateWithBots}
                  className="egyptian-button egyptian-button-turquoise"
                  disabled={!username}
                  style={{
                    width: "100%",
                    fontSize: "20px",
                    padding: "18px",
                    marginTop: "12px"
                  }}
                >
                  Play vs Bots (Solo)
                </button>
              </div>
            </div>

            {/* Divider */}
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: "16px"
            }}>
              <div style={{ flex: 1, height: "3px", background: "var(--gold-dark)" }}></div>
              <span style={{
                fontSize: "24px",
                color: "var(--gold-darker)",
                fontWeight: "bold",
                fontFamily: "'Cinzel', serif"
              }}>
                OR
              </span>
              <div style={{ flex: 1, height: "3px", background: "var(--gold-dark)" }}></div>
            </div>

            {/* Join Room Section */}
            <div style={{
              background: "rgba(64, 224, 208, 0.1)",
              padding: "32px",
              borderRadius: "16px",
              border: "4px solid var(--turquoise)",
              boxShadow: "0 8px 20px rgba(0, 0, 0, 0.2), inset 0 2px 8px rgba(255, 255, 255, 0.2)",
              position: "relative",
              overflow: "hidden"
            }}>
              <div style={{ position: "relative", zIndex: 1 }}>
                <h2 style={{
                  fontSize: "28px",
                  color: "var(--turquoise-dark)",
                  marginBottom: "12px",
                  textAlign: "center",
                  fontFamily: "'Cinzel', serif",
                  textShadow: "2px 2px 4px rgba(0, 0, 0, 0.2)"
                }}>
                  Join an Existing Race
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <input
                    placeholder="Enter Room Code"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    className="egyptian-input"
                    disabled={!username}
                    onKeyDown={(e) => e.key === 'Enter' && roomJoin()}
                    style={{
                      textAlign: "center",
                      fontSize: "24px",
                      letterSpacing: "6px",
                      fontWeight: "bold",
                      fontFamily: "'Cinzel', serif",
                      padding: "20px"
                    }}
                    maxLength={6}
                  />
                  <button
                    onClick={roomJoin}
                    className="egyptian-button egyptian-button-turquoise"
                    disabled={!username || !roomCode}
                    style={{
                      width: "100%",
                      fontSize: "20px",
                      padding: "18px"
                    }}
                  >
                    Enter Race Room
                  </button>
                </div>
              </div>
            </div>

            {error && <div className="error-message">{error}</div>}

          </div>
        </div>
      </div>
    </ProtectedRoute>
  )
}
