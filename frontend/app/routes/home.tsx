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
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    async function fetchUsername() {
      if (!user) return
      const userDoc = await getDoc(doc(db, "users", user.uid))
      if (userDoc.exists()) {
        setUsername(userDoc.data().username)
      }
    }
    fetchUsername()
  }, [user])

  function roomCreate() {
    if (!username) {
      setError("Username not loaded yet, please wait")
      return
    }
    setError("")
    const newRoomId = Math.random().toString(36).substring(2, 8)
    navigate(`/lobby/${newRoomId}?username=${username}`)
  }

  function roomCreateWithBots() {
    if (!username) {
      setError("Username not loaded yet, please wait")
      return
    }
    setError("")
    const newRoomId = Math.random().toString(36).substring(2, 8)
    navigate(`/game/${newRoomId}?mode=bots`)
  }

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
              🐪 CAMEL UP 🐪
            </h1>

            <div style={{
              display: "inline-block",
              background: "linear-gradient(135deg, var(--gold) 0%, var(--gold-dark) 100%)",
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

            <p style={{
              fontSize: "18px",
              color: "var(--hieroglyph)",
              fontStyle: "italic",
              marginTop: "12px"
            }}>
              🏜️ May your camels race swiftly across the sands 🏜️
            </p>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
            {/* Create Room Section */}
            <div style={{
              background: "linear-gradient(135deg, rgba(255, 215, 0, 0.15) 0%, rgba(255, 215, 0, 0.05) 100%)",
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
              }}>
                🏛️
              </div>

              <div style={{ position: "relative", zIndex: 1 }}>
                <h2 style={{
                  fontSize: "28px",
                  color: "var(--gold-darker)",
                  marginBottom: "12px",
                  textAlign: "center",
                  fontFamily: "'Cinzel', serif",
                  textShadow: "2px 2px 4px rgba(0, 0, 0, 0.2)"
                }}>
                  🎪 Start a New Race
                </h2>
                <p style={{
                  textAlign: "center",
                  color: "var(--hieroglyph)",
                  marginBottom: "24px",
                  fontSize: "16px",
                  lineHeight: "1.6"
                }}>
                  Create your own racing grounds and invite fellow travelers<br/>
                  to compete for glory and fortune
                </p>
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
                  ✨ Create Race Room ✨
                </button>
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
                  🤖 Play vs Bots (Solo) 🤖
                </button>
              </div>
            </div>

            {/* Divider */}
            <div style={{
              display: "flex",
              alignItems: "center",
              gap: "16px"
            }}>
              <div style={{ flex: 1, height: "3px", background: "linear-gradient(90deg, transparent, var(--gold-dark), transparent)" }}></div>
              <span style={{
                fontSize: "24px",
                color: "var(--gold-darker)",
                fontWeight: "bold",
                fontFamily: "'Cinzel', serif"
              }}>
                OR
              </span>
              <div style={{ flex: 1, height: "3px", background: "linear-gradient(90deg, transparent, var(--gold-dark), transparent)" }}></div>
            </div>

            {/* Join Room Section */}
            <div style={{
              background: "linear-gradient(135deg, rgba(64, 224, 208, 0.15) 0%, rgba(64, 224, 208, 0.05) 100%)",
              padding: "32px",
              borderRadius: "16px",
              border: "4px solid var(--turquoise)",
              boxShadow: "0 8px 20px rgba(0, 0, 0, 0.2), inset 0 2px 8px rgba(255, 255, 255, 0.2)",
              position: "relative",
              overflow: "hidden"
            }}>
              {/* Decorative corner */}
              <div style={{
                position: "absolute",
                top: 0,
                left: 0,
                fontSize: "80px",
                opacity: 0.1,
                transform: "rotate(-15deg) translate(-20%, -20%)"
              }}>
                🐫
              </div>

              <div style={{ position: "relative", zIndex: 1 }}>
                <h2 style={{
                  fontSize: "28px",
                  color: "var(--turquoise-dark)",
                  marginBottom: "12px",
                  textAlign: "center",
                  fontFamily: "'Cinzel', serif",
                  textShadow: "2px 2px 4px rgba(0, 0, 0, 0.2)"
                }}>
                  🔑 Join an Existing Race
                </h2>
                <p style={{
                  textAlign: "center",
                  color: "var(--hieroglyph)",
                  marginBottom: "24px",
                  fontSize: "16px",
                  lineHeight: "1.6"
                }}>
                  Have a room code? Enter the sacred symbols<br/>
                  to join the caravan of champions
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <input
                    placeholder="Enter Room Code"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    className="egyptian-input"
                    disabled={!username}
                    onKeyPress={(e) => e.key === 'Enter' && roomJoin()}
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
                    🚪 Enter Race Room 🚪
                  </button>
                </div>
              </div>
            </div>

            {error && <div className="error-message">{error}</div>}

            {/* Footer Info */}
            <div style={{
              marginTop: "12px",
              padding: "20px",
              background: "rgba(255, 215, 0, 0.05)",
              borderRadius: "12px",
              border: "2px dashed var(--gold-dark)",
              textAlign: "center"
            }}>
              <p style={{
                fontSize: "15px",
                color: "var(--hieroglyph)",
                margin: "0 0 8px 0",
                fontWeight: 600
              }}>
                🏆 Race Rules 🏆
              </p>
              <p style={{
                fontSize: "14px",
                color: "var(--hieroglyph)",
                margin: 0,
                lineHeight: "1.6",
                fontStyle: "italic"
              }}>
                Roll dice to move camels • Place bets to earn coins<br/>
                The camel that travels furthest wins the round!
              </p>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  )
}
