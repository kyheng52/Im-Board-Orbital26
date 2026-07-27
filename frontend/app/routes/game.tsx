import { useState, useEffect, useRef } from "react"
import { useParams, useSearchParams, useNavigate } from "react-router"
import { doc, getDoc } from "firebase/firestore"
import { db } from "../firebase"
import { useAuth } from "../authContext"
import { useSocket } from "../socketContext"
import ProtectedRoute from "~/protectedRoute"
import { PyramidIcon } from "~/components/PyramidIcon"
import { useVoiceChat } from "../useVoiceChat"

export default function Game() {
  const { roomId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const isBotMode = searchParams.get("mode") === "bots"
  const botDifficulty = searchParams.get("difficulty") || "medium"
  const botGameStarted = useRef(false)
  const { user } = useAuth()
  const [username, setUsername] = useState("")
  const [board, setBoard] = useState<string[][]>(Array(17).fill(null).map(() => []))
  const [availableDice, setAvailableDice] = useState<string[]>(["yellow", "green", "purple", "red", "blue"])
  const [isRolling, setIsRolling] = useState(false)
  const [lastRoll, setLastRoll] = useState<{ color: string; value: number } | null>(null)
  const [isMyTurn, setIsMyTurn] = useState(false)
  const [currentTurnSocketId, setCurrentTurnSocketId] = useState<string | null>(null)
  const [showYourTurn, setShowYourTurn] = useState(false)
  const [playerCoins, setPlayerCoins] = useState<Record<string, { username: string; coins: number; uid?: string | null }>>({})
  const [bettingCards, setBettingCards] = useState<Record<string, number[]>>({})
  const [playerBets, setPlayerBets] = useState<Record<string, Array<{ color: string; value: number }>>>({})
  const [showBettingCards, setShowBettingCards] = useState(false)
  const [showCoinAnimation, setShowCoinAnimation] = useState(false)
  const [overallBets, setOverallBets] = useState<{ winner: Array<{ socketId: string; color: string }>; loser: Array<{ socketId: string; color: string }> }>({ winner: [], loser: [] })
  const [showOverallBets, setShowOverallBets] = useState(false)
  const [spectatorTiles, setSpectatorTiles] = useState<Record<string, { owner: string; type: "oasis" | "mirage" }>>({})
  const [showTilePlacement, setShowTilePlacement] = useState(false)
  const [selectedTileType, setSelectedTileType] = useState<"oasis" | "mirage" | null>(null)
  const [moveNotifications, setMoveNotifications] = useState<Array<{
    id: number; actorName: string; action: string; color?: string; value?: number; betType?: string; tileType?: string
  }>>([])
  const notifIdRef = useRef(0)
  const [roundEndData, setRoundEndData] = useState<{ winningCamel: string; playerResults: Record<string, { bets: any[]; coinsWon: number; newTotal: number }> } | null>(null)
  const [gameOverData, setGameOverData] = useState<{ winningCamel: string; playerStandings: Array<{ socketId: string; username: string; coins: number }> } | null>(null)
  const [disconnectedPlayers, setDisconnectedPlayers] = useState<Record<string, { username: string; timeRemaining: number }>>({})
  const [gameEndedData, setGameEndedData] = useState<{ reason: string; message: string } | null>(null)
  const totalSpaces = 17
  const { socket } = useSocket()
  // start voice chat as soon as we know who's logged in and what room we're in
  const voiceChat = useVoiceChat(roomId, !!user)

  // Appends a notification to the list and removes it automatically after 3.5 seconds.
  function addNotification(notif: { actorName: string; action: string; color?: string; value?: number; betType?: string; tileType?: string }) {
    const id = notifIdRef.current++
    setMoveNotifications(prev => [...prev.slice(-3), { ...notif, id }])
    setTimeout(() => setMoveNotifications(prev => prev.filter(n => n.id !== id)), 3500)
  }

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

  useEffect(() => {
    if (!socket || !username) return

    // Syncs board, dice pool, and turn state when a full game state update arrives from the server
    const handleUpdateGameState = ({ board, availableDice, currentTurnSocketId: turnId }: any) => {
      if (board) setBoard(board)
      if (availableDice) setAvailableDice(availableDice)
      setCurrentTurnSocketId(turnId)
      setIsMyTurn(turnId === socket.id)
    }

    // Triggers the roll animation, updates the board after a delay, and shows round end results if the leg finished
    const handleDiceRolled = ({ color, value, board, availableDice, roundOver, roundResults, moveInfo }: any) => {
      if (moveInfo && moveInfo.actorId !== socket.id) {
        addNotification({ actorName: moveInfo.actorName, action: "rolled", color, value })
      }
      setIsRolling(true)
      setLastRoll({ color, value })

      setTimeout(() => {
        if (board) setBoard(board)
        if (availableDice) setAvailableDice(availableDice)
        setIsRolling(false)

        if (roundOver && roundResults) {
          setRoundEndData(roundResults)
          setTimeout(() => setRoundEndData(null), 4000)
        }
      }, 1000)
    }

    // Updates whose turn it is and briefly shows the turn indicator overlay for the local player
    const handleTurnUpdate = ({ currentTurnSocketId: turnId }: any) => {
      setCurrentTurnSocketId(turnId)
      if (turnId === socket.id) {
        setIsMyTurn(true)
        setShowYourTurn(true)
        setTimeout(() => setShowYourTurn(false), 2000)
      } else {
        setIsMyTurn(false)
      }
    }

    // Displays an alert when the server rejects a roll or bet action.
    const handleRollError = ({ message }: { message: string }) => {
      alert(message)
    }

    // Refreshes the coin totals for all players in the scoreboard.
    const handleCoinsUpdate = ({ playerCoins }: { playerCoins: Record<string, { username: string; coins: number; uid?: string | null }> }) => {
      setPlayerCoins(playerCoins)
    }

    // Updates the betting card display and shows a notification when another player places a bet
    const handleBettingCardsUpdate = ({ bettingCards, playerBets, moveInfo }: any) => {
      setBettingCards(bettingCards)
      setPlayerBets(playerBets)
      if (moveInfo && moveInfo.actorId !== socket.id) {
        addNotification({ actorName: moveInfo.actorName, action: "bet", color: moveInfo.color })
      }
    }

    // Stores the final game results so the game over overlay can render.
    const handleGameOver = ({ winningCamel, playerStandings }: { winningCamel: string; playerStandings: Array<{ socketId: string; username: string; coins: number }> }) => {
      setGameOverData({ winningCamel, playerStandings })
    }

    // Updates the overall bets display and shows a notification when another player makes a permanent bet.
    const handleOverallBetsUpdate = ({ overallBets, moveInfo }: any) => {
      setOverallBets(overallBets)
      if (moveInfo && moveInfo.actorId !== socket.id) {
        addNotification({ actorName: moveInfo.actorName, action: "overallBet", color: moveInfo.color, betType: moveInfo.betType })
      }
    }

    // Updates the spectator tiles on the board and shows a notification when another player places one.
    const handleSpectatorTilesUpdate = ({ spectatorTiles, moveInfo }: any) => {
      setSpectatorTiles(spectatorTiles || {})
      if (moveInfo && moveInfo.actorId !== socket.id) {
        addNotification({ actorName: moveInfo.actorName, action: "placeTile", tileType: moveInfo.tileType })
      }
    }

    // Shows a notification when a camel lands on a spectator tile and gets bumped.
    const handleSpectatorTileTriggered = ({ ownerName, camel, tileType }: any) => {
      addNotification({ actorName: ownerName, action: "tileEffect", color: camel, tileType })
    }

    // Adds a player to the disconnected list and starts showing their reconnection countdown.
    const handlePlayerDisconnected = ({ uid, username, timeRemaining }: any) => {
      console.log(`Player ${username} disconnected, ${timeRemaining}s to reconnect`)
      setDisconnectedPlayers(prev => ({
        ...prev,
        [uid]: { username, timeRemaining }
      }))
    }

    // Updates the remaining reconnection time for a disconnected player.
    const handleDisconnectionUpdate = ({ uid, timeRemaining }: any) => {
      setDisconnectedPlayers(prev => {
        if (!prev[uid]) return prev
        return {
          ...prev,
          [uid]: { ...prev[uid], timeRemaining }
        }
      })
    }

    // Removes a player from the disconnected list when they successfully rejoin
    const handlePlayerReconnected = ({ uid, username }: any) => {
      console.log(`Player ${username} reconnected`)
      setDisconnectedPlayers(prev => {
        const newState = { ...prev }
        delete newState[uid]
        return newState
      })
      addNotification({ actorName: username, action: "reconnected" })
    }

    // Removes a player from the disconnected list when the server drops them from the game
    const handlePlayerRemoved = ({ uid, username, reason }: any) => {
      console.log(`Player ${username} removed: ${reason}`)
      setDisconnectedPlayers(prev => {
        const newState = { ...prev }
        delete newState[uid]
        return newState
      })
      addNotification({ actorName: username, action: "removed" })
    }

    // Shows the game ended overlay and navigates back to home after 5 seconds.
    const handleGameEnded = ({ reason, message }: any) => {
      console.log(`Game ended: ${reason} - ${message}`)
      setGameEndedData({ reason, message })
      setTimeout(() => {
        navigate("/home")
      }, 5000)
    }

    // Emits the join event and kicks off bot mode on first connect if applicable.
    const joinCurrentRoom = () => {
      socket.emit("joinRoom", { roomId, username })
      if (isBotMode && !botGameStarted.current) {
        botGameStarted.current = true
        setTimeout(() => socket.emit("startBotGame", { roomId, difficulty: botDifficulty }), 150)
      }
    }

    socket.on("updateGameState", handleUpdateGameState)
    socket.on("diceRolled", handleDiceRolled)
    socket.on("turnUpdate", handleTurnUpdate)
    socket.on("rollError", handleRollError)
    socket.on("coinsUpdate", handleCoinsUpdate)
    socket.on("bettingCardsUpdate", handleBettingCardsUpdate)
    socket.on("gameOver", handleGameOver)
    socket.on("overallBetsUpdate", handleOverallBetsUpdate)
    socket.on("spectatorTilesUpdate", handleSpectatorTilesUpdate)
    socket.on("spectatorTileTriggered", handleSpectatorTileTriggered)
    socket.on("playerDisconnected", handlePlayerDisconnected)
    socket.on("disconnectionUpdate", handleDisconnectionUpdate)
    socket.on("playerReconnected", handlePlayerReconnected)
    socket.on("playerRemoved", handlePlayerRemoved)
    socket.on("gameEnded", handleGameEnded)
    socket.on("connect", joinCurrentRoom)

    if (socket.connected) {
      joinCurrentRoom()
    }

    return () => {
      socket.off("updateGameState", handleUpdateGameState)
      socket.off("diceRolled", handleDiceRolled)
      socket.off("turnUpdate", handleTurnUpdate)
      socket.off("rollError", handleRollError)
      socket.off("coinsUpdate", handleCoinsUpdate)
      socket.off("bettingCardsUpdate", handleBettingCardsUpdate)
      socket.off("gameOver", handleGameOver)
      socket.off("overallBetsUpdate", handleOverallBetsUpdate)
      socket.off("spectatorTilesUpdate", handleSpectatorTilesUpdate)
      socket.off("spectatorTileTriggered", handleSpectatorTileTriggered)
      socket.off("playerDisconnected", handlePlayerDisconnected)
      socket.off("disconnectionUpdate", handleDisconnectionUpdate)
      socket.off("playerReconnected", handlePlayerReconnected)
      socket.off("playerRemoved", handlePlayerRemoved)
      socket.off("gameEnded", handleGameEnded)
      socket.off("connect", joinCurrentRoom)
    }
  }, [socket, roomId, username, navigate])


  // Emits the roll dice event and shows the coin gain animation briefly.
  function handleRollDice() {
    socket?.emit("rollDice", { roomId })
    setShowBettingCards(false)
    setShowCoinAnimation(true)
    setTimeout(() => setShowCoinAnimation(false), 1500)
  }

  // Emits the take betting card event for the chosen color and closes the card picker
  function handleTakeBettingCard(color: string) {
    socket?.emit("takeBettingCard", { roomId, color })
    setShowBettingCards(false)
  }

  // Emits the overall bet event with the chosen type and color, then closes the overall bet panel
  function handleTakeOverallBet(type: "winner" | "loser", color: string) {
    socket?.emit("overallBet", { roomId, type, color })
    setShowOverallBets(false)
  }

  // Returns true if a spectator tile could legally be placed on this track space right now.
  function isValidTilePlacement(index: number) {
    if (!selectedTileType) return false
    if (index === 0 || index === totalSpaces - 1) return false
    if ((board[index]?.length || 0) > 0) return false
    const ownTilePosition = Object.entries(spectatorTiles).find(([, tile]) => tile.owner === socket?.id)?.[0]
    for (const posStr of Object.keys(spectatorTiles)) {
      if (posStr === ownTilePosition) continue
      if (Math.abs(Number(posStr) - index) <= 1) return false
    }
    return true
  }

  // Emits the place spectator tile event for the chosen type and position, then resets the picker.
  function handlePlaceSpectatorTile(position: number) {
    if (!selectedTileType || !isValidTilePlacement(position)) return
    socket?.emit("placeSpectatorTile", { roomId, position, tileType: selectedTileType })
    setShowTilePlacement(false)
    setSelectedTileType(null)
  }


  // Calculate circular position for each tile
  const getCircularPosition = (index: number) => {
    const angle = (270 + (index * 360) / totalSpaces) * (Math.PI / 180)
    const radius = 35 // percentage from center
    const x = 50 + Math.cos(angle) * radius
    const y = 50 + Math.sin(angle) * radius
    return { x, y }
  }

  return (
    <ProtectedRoute>
      <div style={{
        minHeight: "100vh",
        padding: "20px",
        background: "transparent",
        position: "relative",
        overflow: "auto"
      }}>
        {/* Pyramid decorations */}
        <div style={{
          position: "fixed",
          bottom: 0,
          left: "10%",
          width: 0,
          height: 0,
          borderLeft: "100px solid transparent",
          borderRight: "100px solid transparent",
          borderBottom: "150px solid rgba(212, 165, 116, 0.2)",
          pointerEvents: "none",
          zIndex: 0
        }}></div>
        <div style={{
          position: "fixed",
          bottom: 0,
          right: "10%",
          width: 0,
          height: 0,
          borderLeft: "120px solid transparent",
          borderRight: "120px solid transparent",
          borderBottom: "180px solid rgba(212, 165, 116, 0.2)",
          pointerEvents: "none",
          zIndex: 0
        }}></div>

        <div style={{ position: "relative", zIndex: 1, maxWidth: "1400px", margin: "0 auto" }}>
          {/* Header */}
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginBottom: "20px",
            gap: "20px",
            flexWrap: "wrap"
          }}>
            {/* Room Code */}
            <div className="papyrus-card" style={{ flex: "1", minWidth: "200px" }}>
              <h2 style={{
                fontFamily: "'Cinzel', serif",
                fontSize: "24px",
                color: "var(--gold-darker)",
                margin: 0,
                textAlign: "center"
              }}>
                Room: {roomId?.toUpperCase()}
              </h2>
              {isBotMode && (
                <p style={{
                  fontSize: "12px",
                  color: "var(--hieroglyph)",
                  textAlign: "center",
                  margin: "6px 0 0 0",
                  textTransform: "uppercase",
                  letterSpacing: "1px"
                }}>
                  Bots on {botDifficulty} difficulty
                </p>
              )}
            </div>

            {/* Voice Chat */}
            <div className="papyrus-card" style={{ minWidth: "220px", textAlign: "center" }}>
              <h3 style={{
                fontFamily: "'Cinzel', serif",
                fontSize: "14px",
                color: "var(--hieroglyph-dark)",
                margin: "0 0 10px 0",
                textTransform: "uppercase",
                letterSpacing: "1px"
              }}>
                Voice Chat
              </h3>
              {voiceChat.error ? (
                <div style={{ fontSize: "12px", color: "var(--terracotta-dark)" }}>
                  {voiceChat.error}
                </div>
              ) : (
                <button
                  onClick={voiceChat.toggleMute}
                  disabled={!voiceChat.joined}
                  className="egyptian-button"
                  style={{
                    fontSize: "14px",
                    padding: "10px 20px",
                    background: voiceChat.muted ? "var(--terracotta-dark)" : "var(--turquoise-dark)",
                    borderColor: voiceChat.muted ? "var(--terracotta-dark)" : "var(--turquoise-dark)"
                  }}
                >
                  {voiceChat.connecting
                    ? "Connecting..."
                    : !voiceChat.joined
                      ? "Not connected"
                      : voiceChat.muted
                        ? "Unmute"
                        : "Mute"}
                </button>
              )}
            </div>

            {/* Player Coins */}
            <div className="papyrus-card" style={{
              background: "var(--gold-dark)",
              border: "4px solid var(--gold-darker)",
              minWidth: "300px"
            }}>
              <h3 style={{
                fontFamily: "'Cinzel', serif",
                fontSize: "16px",
                color: "var(--hieroglyph-dark)",
                margin: "0 0 12px 0",
                textAlign: "center",
                textTransform: "uppercase",
                letterSpacing: "2px"
              }}>
                Players
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {Object.entries(playerCoins).map(([socketId, data]) => {
                  const isSpeaking = !!data.uid && voiceChat.speakingUids.includes(data.uid)
                  return (
                    <div
                      key={socketId}
                      style={{
                        background: socket?.id === socketId
                          ? "var(--turquoise-dark)"
                          : "rgba(255, 255, 255, 0.6)",
                        padding: "10px 16px",
                        borderRadius: "8px",
                        border: isSpeaking
                          ? "3px solid #2ecc71"
                          : socket?.id === socketId ? "3px solid var(--turquoise-dark)" : "2px solid var(--gold-darker)",
                        boxShadow: isSpeaking ? "0 0 10px 2px rgba(46, 204, 113, 0.6)" : "none",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        transition: "box-shadow 0.15s ease, border-color 0.15s ease"
                      }}
                    >
                      <span style={{
                        fontWeight: "bold",
                        color: socket?.id === socketId ? "white" : "var(--hieroglyph-dark)",
                        fontSize: "14px",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px"
                      }}>
                        {isSpeaking && (
                          <span style={{
                            width: "8px",
                            height: "8px",
                            borderRadius: "50%",
                            background: "#2ecc71",
                            animation: "speakPulse 1s ease-in-out infinite",
                            flexShrink: 0
                          }} />
                        )}
                        {data.username} {socket?.id === socketId ? "(You)" : ""}
                      </span>
                      <span style={{
                        fontSize: "18px",
                        fontWeight: "bold",
                        color: socket?.id === socketId ? "white" : "var(--gold-darker)",
                        fontFamily: "'Cinzel', serif"
                      }}>
                        {data.coins} <img src="/coin.png" alt="coin" style={{ width: "16px", height: "16px", objectFit: "contain", verticalAlign: "middle" }} />
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Game Ended Overlay */}
          {gameEndedData && (
            <div style={{
              position: "fixed",
              top: 0, left: 0, right: 0, bottom: 0,
              background: "rgba(0,0,0,0.85)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 3500
            }}>
              <div style={{
                background: "var(--terracotta-dark)",
                border: "6px solid var(--terracotta-dark)",
                borderRadius: "24px",
                padding: "48px 64px",
                textAlign: "center",
                boxShadow: "0 16px 48px rgba(0,0,0,0.6)",
                minWidth: "400px"
              }}>
                <img src="/warning.png" alt="warning" style={{ width: "56px", height: "56px", objectFit: "contain", marginBottom: "16px" }} />
                <h2 style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: "36px",
                  color: "white",
                  margin: "0 0 16px 0"
                }}>
                  Game Ended
                </h2>
                <p style={{
                  fontSize: "18px",
                  color: "white",
                  marginBottom: "24px",
                  lineHeight: "1.5"
                }}>
                  {gameEndedData.message}
                </p>
                <p style={{
                  fontSize: "14px",
                  color: "rgba(255,255,255,0.8)",
                  fontStyle: "italic"
                }}>
                  Returning to home in 5 seconds...
                </p>
              </div>
            </div>
          )}

          {/* Disconnected Players Overlay */}
          {Object.keys(disconnectedPlayers).length > 0 && (
            <div style={{
              position: "fixed",
              top: "20px",
              right: "20px",
              background: "rgba(204, 85, 0, 0.95)",
              border: "4px solid var(--terracotta-dark)",
              borderRadius: "16px",
              padding: "20px 24px",
              boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
              zIndex: 2000,
              minWidth: "280px"
            }}>
              <h3 style={{
                fontFamily: "'Cinzel', serif",
                fontSize: "18px",
                color: "white",
                margin: "0 0 16px 0",
                textAlign: "center",
                textTransform: "uppercase",
                letterSpacing: "1px"
              }}>
                Players Disconnected
              </h3>
              {Object.entries(disconnectedPlayers).map(([uid, data]) => (
                <div
                  key={uid}
                  style={{
                    background: "rgba(255,255,255,0.15)",
                    borderRadius: "10px",
                    padding: "12px 16px",
                    marginBottom: "10px",
                    border: "2px solid rgba(255,255,255,0.3)"
                  }}
                >
                  <div style={{
                    fontWeight: "bold",
                    fontSize: "16px",
                    color: "white",
                    marginBottom: "6px",
                    fontFamily: "'Cinzel', serif"
                  }}>
                    {data.username}
                  </div>
                  <div style={{
                    fontSize: "14px",
                    color: "rgba(255,255,255,0.9)",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px"
                  }}>
                    <span>Reconnecting: {data.timeRemaining}s</span>
                  </div>
                  {data.timeRemaining <= 10 && (
                    <div style={{
                      marginTop: "6px",
                      fontSize: "12px",
                      color: "#ffeb3b",
                      fontWeight: "bold"
                    }}>
                      Removing soon!
                    </div>
                  )}
                </div>
              ))}
              <div style={{
                marginTop: "12px",
                padding: "8px",
                background: "rgba(255,255,255,0.1)",
                borderRadius: "8px",
                fontSize: "12px",
                color: "rgba(255,255,255,0.8)",
                textAlign: "center",
                fontStyle: "italic"
              }}>
                Game continues if they reconnect
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {gameOverData && (
            <div style={{
              position: "fixed",
              top: 0, left: 0, right: 0, bottom: 0,
              background: "rgba(0,0,0,0.75)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 3000
            }}>
              <div style={{
                background: "var(--gold-dark)",
                border: "6px solid var(--gold-darker)",
                borderRadius: "24px",
                padding: "48px 64px",
                textAlign: "center",
                boxShadow: "0 16px 48px rgba(0,0,0,0.6)",
                minWidth: "400px"
              }}>
                <img src="/trophy.png" alt="trophy" style={{ width: "56px", height: "56px", objectFit: "contain", marginBottom: "8px" }} />
                <h2 style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: "36px",
                  color: "var(--hieroglyph-dark)",
                  margin: "0 0 4px 0"
                }}>
                  GAME OVER
                </h2>
                <div style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: "16px",
                  color: "var(--hieroglyph)",
                  marginBottom: "28px"
                }}>
                  The {gameOverData.winningCamel.toUpperCase()} camel crossed the finish line!
                </div>

                <div style={{
                  background: "var(--turquoise-dark)",
                  borderRadius: "12px",
                  padding: "16px 24px",
                  marginBottom: "20px",
                  border: "3px solid var(--turquoise-dark)"
                }}>
                  <div style={{ fontSize: "24px", fontWeight: "bold", color: "white", fontFamily: "'Cinzel', serif" }}>
                    1st: {gameOverData.playerStandings[0]?.username}
                  </div>
                  <div style={{ fontSize: "20px", color: "white" }}>
                    {gameOverData.playerStandings[0]?.coins} <img src="/coin.png" alt="coin" style={{ width: "18px", height: "18px", objectFit: "contain", verticalAlign: "middle" }} />
                  </div>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {gameOverData.playerStandings.slice(1).map((player, index) => (
                    <div key={player.socketId} style={{
                      background: "rgba(255,255,255,0.7)",
                      borderRadius: "10px",
                      padding: "10px 20px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      border: player.socketId === socket?.id ? "3px solid var(--turquoise-dark)" : "2px solid var(--gold-darker)"
                    }}>
                      <span style={{ fontFamily: "'Cinzel', serif", fontWeight: "bold", fontSize: "14px" }}>
                        {["2nd", "3rd", "4th", "5th"][index]}: {player.username}{player.socketId === socket?.id ? " (You)" : ""}
                      </span>
                      <span style={{ fontWeight: "bold", fontSize: "16px" }}>
                        {player.coins} <img src="/coin.png" alt="coin" style={{ width: "16px", height: "16px", objectFit: "contain", verticalAlign: "middle" }} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Coin Gain Animation */}
          {showCoinAnimation && (
            <div style={{
              position: "fixed",
              top: "35%",
              left: "50%",
              transform: "translateX(-50%)",
              fontSize: "36px",
              fontWeight: "bold",
              color: "#FFD700",
              textShadow: "2px 2px 4px rgba(0,0,0,0.5)",
              animation: "coinFloat 1.5s ease-out forwards",
              zIndex: 2000,
              pointerEvents: "none"
            }}>
              +1 <img src="/coin.png" alt="coin" style={{ width: "28px", height: "28px", objectFit: "contain", verticalAlign: "middle" }} />
            </div>
          )}

          {/* Round End Popup */}
          {roundEndData && (
            <div style={{
              position: "fixed",
              top: 0, left: 0, right: 0, bottom: 0,
              background: "rgba(0,0,0,0.6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1500
            }}>
              <div style={{
                background: "var(--gold-dark)",
                border: "6px solid var(--gold-darker)",
                borderRadius: "20px",
                padding: "40px 60px",
                textAlign: "center",
                boxShadow: "0 12px 40px rgba(0,0,0,0.5)",
                minWidth: "360px"
              }}>
                <img src="/trophy.png" alt="trophy" style={{ width: "48px", height: "48px", objectFit: "contain", marginBottom: "8px" }} />
                <h2 style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: "28px",
                  color: "var(--hieroglyph-dark)",
                  margin: "0 0 8px 0"
                }}>
                  Round Over!
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {Object.entries(roundEndData.playerResults).map(([socketId, result]) => (
                    <div key={socketId} style={{
                      background: "rgba(255,255,255,0.7)",
                      borderRadius: "10px",
                      padding: "10px 20px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      border: socketId === socket?.id ? "3px solid var(--turquoise-dark)" : "2px solid var(--gold-darker)"
                    }}>
                      <span style={{ fontWeight: "bold", fontFamily: "'Cinzel', serif", fontSize: "14px" }}>
                        {playerCoins[socketId]?.username ?? socketId}{socketId === socket?.id ? " (You)" : ""}
                      </span>
                      <span style={{ fontWeight: "bold", fontSize: "16px", color: result.coinsWon >= 0 ? "green" : "red" }}>
                        {result.coinsWon >= 0 ? `+${result.coinsWon}` : result.coinsWon} <img src="/coin.png" alt="coin" style={{ width: "16px", height: "16px", objectFit: "contain", verticalAlign: "middle" }} />
                      </span>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: "20px", fontSize: "14px", color: "var(--hieroglyph)", fontStyle: "italic" }}>
                  Next round starting automatically...
                </div>
              </div>
            </div>
          )}

          {/* Your Turn Popup */}
          {showYourTurn && (
            <div style={{
              position: "fixed",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              background: "var(--gold-dark)",
              color: "var(--hieroglyph-dark)",
              padding: "40px 80px",
              borderRadius: "20px",
              border: "6px solid var(--gold-darker)",
              fontSize: "48px",
              fontWeight: "bold",
              fontFamily: "'Cinzel', serif",
              zIndex: 1000,
              boxShadow: "0 12px 40px rgba(0, 0, 0, 0.5)",
              textAlign: "center"
            }}>
              YOUR TURN!
            </div>
          )}

          {/* Turn Indicator */}
          <div style={{
            padding: "16px 32px",
            margin: "0 0 20px 0",
            background: isMyTurn
              ? "var(--turquoise-dark)"
              : currentTurnSocketId?.startsWith("bot_")
                ? "#6a0dad"
                : "var(--terracotta-dark)",
            color: "white",
            borderRadius: "12px",
            border: isMyTurn
              ? "4px solid var(--turquoise-dark)"
              : currentTurnSocketId?.startsWith("bot_")
                ? "4px solid #4a0080"
                : "4px solid var(--terracotta-dark)",
            fontWeight: "bold",
            textAlign: "center",
            fontSize: "20px",
            fontFamily: "'Cinzel', serif",
            boxShadow: "0 6px 16px rgba(0, 0, 0, 0.3)",
            textShadow: "2px 2px 4px rgba(0, 0, 0, 0.3)"
          }}>
            {isMyTurn
              ? "Your Turn!"
              : currentTurnSocketId?.startsWith("bot_")
                ? "Bot is thinking..."
                : "Waiting for Other Racers"}
          </div>

          {/* Circular Race Track */}
          <div style={{
            position: "relative",
            width: "700px",
            height: "700px",
            margin: "40px auto",
            background: "rgba(255, 215, 0, 0.05)",
            borderRadius: "50%"
          }}>
            {/* Center Pyramid */}
            <div style={{
              position: "absolute",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              textAlign: "center"
            }}>
              <PyramidIcon />
            </div>

            {/* Circular Path */}
            <svg style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              pointerEvents: "none"
            }}>
              <circle
                cx="50%"
                cy="50%"
                r="245"
                fill="none"
                stroke="var(--gold-dark)"
                strokeWidth="6"
                strokeDasharray="15 8"
              />
            </svg>

            {/* Track Tiles */}
            {board && Array.from({ length: totalSpaces }).map((_, index) => {
              const pos = getCircularPosition(index)
              const camelsHere = board[index] || []
              const tileHere = spectatorTiles[index]
              const placeable = showTilePlacement && selectedTileType && isMyTurn && isValidTilePlacement(index)

              return (
                <div
                  key={index}
                  onClick={placeable ? () => handlePlaceSpectatorTile(index) : undefined}
                  style={{
                    position: "absolute",
                    left: `${pos.x}%`,
                    top: `${pos.y}%`,
                    transform: "translate(-50%, -50%)",
                    width: "70px",
                    height: "70px",
                    background: index === 0
                      ? "var(--turquoise-dark)"
                      : "var(--sand-dark)",
                    border: placeable
                      ? "4px dashed #2ecc71"
                      : `4px solid ${index === 0 ? "var(--turquoise-dark)" : "var(--gold-dark)"}`,
                    borderRadius: "12px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: placeable
                      ? "0 0 0 4px rgba(46, 204, 113, 0.4)"
                      : "0 4px 8px rgba(0, 0, 0, 0.3), inset 0 2px 4px rgba(255, 255, 255, 0.3)",
                    cursor: placeable ? "pointer" : "default",
                    zIndex: 10
                  }}
                >
                  {/* Spectator Tile Marker, green dot for oasis, red dot for mirage */}
                  {tileHere && (
                    <div
                      title={`${tileHere.type === "oasis" ? "Oasis" : "Mirage"} tile, placed by ${playerCoins[tileHere.owner]?.username ?? "Unknown"}`}
                      style={{
                        position: "absolute",
                        bottom: "-10px",
                        right: "-10px",
                        width: "26px",
                        height: "26px",
                        borderRadius: "50%",
                        background: tileHere.type === "oasis" ? "#2ecc71" : "#e74c3c",
                        border: "2px solid white",
                        boxShadow: "0 2px 4px rgba(0, 0, 0, 0.4)",
                        zIndex: 20
                      }}
                    />
                  )}
                  {/* Tile Number */}
                  <div style={{
                    position: "absolute",
                    top: "-10px",
                    left: "50%",
                    transform: "translateX(-50%)",
                    fontSize: "14px",
                    fontWeight: "bold",
                    color: "var(--hieroglyph-dark)",
                    background: "var(--papyrus)",
                    border: "2px solid var(--gold-dark)",
                    borderRadius: "50%",
                    width: "28px",
                    height: "28px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: "'Cinzel', serif",
                    boxShadow: "0 2px 4px rgba(0, 0, 0, 0.2)"
                  }}>
                    {index}
                  </div>

                  {/* Camels */}
                  {camelsHere.length > 0 && (
                    <div style={{
                      display: "flex",
                      flexDirection: index === 0 ? "row" : "column-reverse",
                      gap: index === 0 ? "4px" : "2px",
                      alignItems: "center",
                      justifyContent: "center",
                      flexWrap: index === 0 ? "wrap" : "nowrap",
                      maxWidth: "100%",
                      padding: "4px"
                    }}>
                      {camelsHere.map((camelColor, camelIndex) => (
                        <span
                          key={camelIndex}
                          style={{
                            backgroundColor: camelColor,
                            padding: index === 0 ? "2px 4px" : "2px",
                            borderRadius: "6px",
                            border: "2px solid #333",
                            boxShadow: "0 2px 4px rgba(0, 0, 0, 0.3)",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center"
                          }}
                        >
                          <img src="/cartoon-camel.png" alt="" style={{ width: index === 0 ? "14px" : "18px", height: index === 0 ? "14px" : "18px", objectFit: "contain" }} />
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Controls Section */}
          <div className="papyrus-card" style={{ maxWidth: "900px", margin: "0 auto" }}>
            {/* Dice Pool */}
            <div style={{
              background: "rgba(139, 69, 19, 0.1)",
              padding: "24px",
              borderRadius: "12px",
              border: "3px solid var(--desert)",
              marginBottom: "24px"
            }}>
              <h3 style={{
                fontFamily: "'Cinzel', serif",
                fontSize: "22px",
                color: "var(--hieroglyph-dark)",
                marginBottom: "16px",
                textAlign: "center"
              }}>
                Dice Pool ({availableDice.length} remaining)
              </h3>

              <div style={{
                display: "flex",
                gap: "12px",
                justifyContent: "center",
                flexWrap: "wrap",
                marginBottom: "16px"
              }}>
                {availableDice.map((color, index) => (
                  <div
                    key={index}
                    style={{
                      width: "60px",
                      height: "60px",
                      backgroundColor: color,
                      borderRadius: "12px",
                      border: "4px solid #333",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      boxShadow: "0 4px 8px rgba(0, 0, 0, 0.3)",
                      filter: "brightness(1.1)"
                    }}
                  >
                    <img src="/cartoon-camel.png" alt="" style={{ width: "32px", height: "32px", objectFit: "contain" }} />
                  </div>
                ))}
              </div>

              {lastRoll && !isRolling && (
                <div style={{
                  textAlign: "center",
                  padding: "12px",
                  background: "rgba(255, 255, 255, 0.8)",
                  borderRadius: "8px",
                  border: "2px solid var(--gold)",
                  marginBottom: "16px"
                }}>
                  <strong style={{ fontFamily: "'Cinzel', serif", fontSize: "16px" }}>
                    Last Roll: <img src="/cartoon-camel.png" alt="" style={{ width: "18px", height: "18px", objectFit: "contain", verticalAlign: "middle" }} /> {lastRoll.color.toUpperCase()} rolled a {lastRoll.value}!
                  </strong>
                </div>
              )}

              {/* Action Buttons */}
              <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  onClick={handleRollDice}
                  disabled={isRolling || !isMyTurn}
                  className="egyptian-button"
                  style={{ fontSize: "18px", padding: "16px 32px" }}
                >
                  {isRolling ? "Rolling..." : !isMyTurn ? "Not Your Turn" : "Roll Dice"}
                </button>

                <button
                  onClick={() => { setShowBettingCards(!showBettingCards); setShowOverallBets(false); setShowTilePlacement(false); setSelectedTileType(null) }}
                  disabled={!isMyTurn}
                  className="egyptian-button egyptian-button-turquoise"
                  style={{ fontSize: "18px", padding: "16px 32px" }}
                >
                  {showBettingCards ? "Hide Cards" : "Place Bet"}
                </button>

                <button
                  onClick={() => { setShowOverallBets(!showOverallBets); setShowBettingCards(false); setShowTilePlacement(false); setSelectedTileType(null) }}
                  disabled={!isMyTurn}
                  className="egyptian-button"
                  style={{ fontSize: "18px", padding: "16px 32px", background: "var(--terracotta-dark)", borderColor: "var(--terracotta-dark)" }}
                >
                  {showOverallBets ? "Hide Overall" : "Overall Bet"}
                </button>

                <button
                  onClick={() => { setShowTilePlacement(!showTilePlacement); setShowBettingCards(false); setShowOverallBets(false); setSelectedTileType(null) }}
                  disabled={!isMyTurn}
                  className="egyptian-button"
                  style={{ fontSize: "18px", padding: "16px 32px", background: "#8e44ad", borderColor: "#8e44ad" }}
                >
                  {showTilePlacement ? "Hide Tile" : "Spectator Tile"}
                </button>
              </div>
            </div>

            {/* Betting Cards Section */}
            {showBettingCards && isMyTurn && (
              <div style={{
                background: "rgba(255, 215, 0, 0.1)",
                padding: "24px",
                borderRadius: "12px",
                border: "3px solid var(--gold)",
                marginBottom: "24px"
              }}>
                <h3 style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: "22px",
                  color: "var(--gold-darker)",
                  marginBottom: "16px",
                  textAlign: "center"
                }}>
                  Choose Your Bet
                </h3>
                <div style={{ display: "flex", gap: "16px", flexWrap: "wrap", justifyContent: "center" }}>
                  {Object.entries(bettingCards).map(([color, values]) => (
                    <div key={color} style={{
                      background: "var(--papyrus)",
                      padding: "16px",
                      borderRadius: "12px",
                      border: "3px solid var(--gold-dark)",
                      minWidth: "120px",
                      textAlign: "center"
                    }}>
                      <div style={{
                        fontSize: "14px",
                        fontWeight: "bold",
                        color: "var(--hieroglyph-dark)",
                        marginBottom: "12px",
                        textTransform: "uppercase",
                        fontFamily: "'Cinzel', serif"
                      }}>
                        {color}
                      </div>
                      {values.length > 0 ? (
                        <button
                          onClick={() => handleTakeBettingCard(color)}
                          style={{
                            width: "80px",
                            height: "100px",
                            backgroundColor: color,
                            border: "3px solid #333",
                            borderRadius: "8px",
                            cursor: "pointer",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "8px",
                            fontWeight: "bold",
                            color: "white",
                            textShadow: "1px 1px 2px black",
                            transition: "transform 0.2s",
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.05)"}
                          onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
                        >
                          <img src="/cartoon-camel.png" alt="" style={{ width: "28px", height: "28px", objectFit: "contain" }} />
                          <div style={{ fontSize: "28px", fontWeight: "bold" }}>{values[0]}</div>
                          <img src="/coin.png" alt="coin" style={{ width: "18px", height: "18px", objectFit: "contain" }} />
                        </button>
                      ) : (
                        <div style={{
                          width: "80px",
                          height: "100px",
                          backgroundColor: "#ccc",
                          border: "3px solid #999",
                          borderRadius: "8px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "14px",
                          color: "#666",
                          fontStyle: "italic"
                        }}>
                          All taken
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Overall Bets Panel */}
            {showOverallBets && isMyTurn && (
              <div style={{
                background: "rgba(204, 85, 0, 0.08)",
                padding: "24px",
                borderRadius: "12px",
                border: "3px solid var(--terracotta)",
                marginBottom: "24px"
              }}>
                <h3 style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: "22px",
                  color: "var(--terracotta-dark)",
                  marginBottom: "6px",
                  textAlign: "center"
                }}>
                  Overall Race Bet
                </h3>

                {(["winner", "loser"] as const).map(type => (
                  <div key={type} style={{ marginBottom: type === "winner" ? "20px" : 0 }}>
                    <div style={{
                      fontFamily: "'Cinzel', serif",
                      fontWeight: "bold",
                      fontSize: "16px",
                      color: "var(--hieroglyph-dark)",
                      marginBottom: "12px",
                      textAlign: "center"
                    }}>
                      {type === "winner" ? "Overall Winner" : "Overall Loser"}
                    </div>
                    <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
                      {["yellow", "green", "purple", "red", "blue"].map(color => {
                        const totalBets = overallBets[type].filter(b => b.color === color).length;
                        const myBets = overallBets[type].filter(b => b.socketId === socket?.id && b.color === color).length;
                        return (
                          <button
                            key={color}
                            onClick={() => handleTakeOverallBet(type, color)}
                            style={{
                              width: "80px",
                              padding: "12px 8px",
                              backgroundColor: color,
                              border: myBets > 0 ? "4px solid white" : "3px solid #333",
                              borderRadius: "10px",
                              cursor: "pointer",
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              gap: "6px",
                              boxShadow: myBets > 0 ? "0 0 0 3px var(--gold-darker)" : "0 3px 6px rgba(0,0,0,0.3)",
                              transition: "transform 0.15s"
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.08)"}
                            onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
                          >
                            <img src="/cartoon-camel.png" alt="" style={{ width: "22px", height: "22px", objectFit: "contain" }} />
                            <span style={{ fontSize: "11px", fontWeight: "bold", color: "white", textShadow: "1px 1px 2px black", textTransform: "uppercase" }}>{color}</span>
                            {totalBets > 0 && (
                              <span style={{ fontSize: "11px", background: "rgba(0,0,0,0.5)", color: "white", borderRadius: "4px", padding: "1px 5px" }}>
                                {totalBets} bet{totalBets > 1 ? "s" : ""}
                              </span>
                            )}
                            {myBets > 0 && (
                              <span style={{ fontSize: "11px", background: "var(--gold)", color: "var(--hieroglyph-dark)", borderRadius: "4px", padding: "1px 5px", fontWeight: "bold" }}>
                                You
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Spectator Tile Panel */}
            {showTilePlacement && isMyTurn && (
              <div style={{
                background: "rgba(142, 68, 173, 0.08)",
                padding: "24px",
                borderRadius: "12px",
                border: "3px solid #8e44ad",
                marginBottom: "24px"
              }}>
                <h3 style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: "22px",
                  color: "#8e44ad",
                  marginBottom: "6px",
                  textAlign: "center"
                }}>
                  Place a Spectator Tile
                </h3>
                <p style={{
                  textAlign: "center",
                  fontSize: "13px",
                  color: "var(--hieroglyph)",
                  fontStyle: "italic",
                  marginBottom: "16px"
                }}>
                  {selectedTileType
                    ? "Now click a highlighted space on the track to place it."
                    : "Choose a tile side, then pick a space on the track."}
                  {" "}Landing camels get bumped an extra space and you earn a coin.
                </p>
                <div style={{ display: "flex", gap: "16px", justifyContent: "center" }}>
                  <button
                    onClick={() => setSelectedTileType(selectedTileType === "oasis" ? null : "oasis")}
                    style={{
                      width: "140px",
                      padding: "16px",
                      borderRadius: "10px",
                      border: selectedTileType === "oasis" ? "4px solid white" : "3px solid #333",
                      background: "#2ecc71",
                      color: "white",
                      fontWeight: "bold",
                      cursor: "pointer",
                      boxShadow: selectedTileType === "oasis" ? "0 0 0 3px var(--gold-darker)" : "0 3px 6px rgba(0,0,0,0.3)"
                    }}
                  >
                    <div style={{
                      width: "20px",
                      height: "20px",
                      borderRadius: "50%",
                      background: "#2ecc71",
                      border: "2px solid white",
                      margin: "0 auto 4px auto"
                    }} />
                    Oasis
                    <div style={{ fontSize: "12px", fontWeight: "normal" }}>+1 forward</div>
                  </button>
                  <button
                    onClick={() => setSelectedTileType(selectedTileType === "mirage" ? null : "mirage")}
                    style={{
                      width: "140px",
                      padding: "16px",
                      borderRadius: "10px",
                      border: selectedTileType === "mirage" ? "4px solid white" : "3px solid #333",
                      background: "#8e44ad",
                      color: "white",
                      fontWeight: "bold",
                      cursor: "pointer",
                      boxShadow: selectedTileType === "mirage" ? "0 0 0 3px var(--gold-darker)" : "0 3px 6px rgba(0,0,0,0.3)"
                    }}
                  >
                    <div style={{
                      width: "20px",
                      height: "20px",
                      borderRadius: "50%",
                      background: "#e74c3c",
                      border: "2px solid white",
                      margin: "0 auto 4px auto"
                    }} />
                    Mirage
                    <div style={{ fontSize: "12px", fontWeight: "normal" }}>-1 backward</div>
                  </button>
                </div>
              </div>
            )}

            {/* Your Bets */}
            {playerBets[socket?.id || ""] && playerBets[socket.id].length > 0 && (
              <div style={{
                background: "rgba(64, 224, 208, 0.1)",
                padding: "20px",
                borderRadius: "12px",
                border: "3px solid var(--turquoise)"
              }}>
                <h3 style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: "18px",
                  color: "var(--turquoise-dark)",
                  marginBottom: "12px",
                  textAlign: "center"
                }}>
                  Your Bets This Round
                </h3>
                <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
                  {playerBets[socket.id].map((bet, index) => (
                    <div
                      key={index}
                      style={{
                        background: "var(--papyrus)",
                        padding: "12px 20px",
                        borderRadius: "8px",
                        border: "3px solid var(--gold)",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        fontWeight: "bold",
                        fontSize: "16px",
                        fontFamily: "'Cinzel', serif"
                      }}
                    >
                      <span style={{ backgroundColor: bet.color, padding: "2px 8px", borderRadius: "4px", color: "white", textShadow: "1px 1px 2px black" }}>{bet.color.toUpperCase()}</span>: {bet.value} <img src="/coin.png" alt="coin" style={{ width: "14px", height: "14px", objectFit: "contain", verticalAlign: "middle" }} />
                    </div>
                  ))}
                </div>
              </div>
            )}
            {/* Your Overall Bets Summary */}
            {(overallBets.winner.some(b => b.socketId === socket?.id) || overallBets.loser.some(b => b.socketId === socket?.id)) && (
              <div style={{
                background: "rgba(204, 85, 0, 0.08)",
                padding: "20px",
                borderRadius: "12px",
                border: "3px solid var(--terracotta)",
                marginTop: "16px"
              }}>
                <h3 style={{
                  fontFamily: "'Cinzel', serif",
                  fontSize: "18px",
                  color: "var(--terracotta-dark)",
                  marginBottom: "12px",
                  textAlign: "center"
                }}>
                  Your Overall Bets
                </h3>
                <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
                  {overallBets.winner.filter(b => b.socketId === socket?.id).map((bet, i) => (
                    <div key={`w-${i}`} style={{
                      background: "var(--papyrus)",
                      padding: "8px 16px",
                      borderRadius: "8px",
                      border: "3px solid var(--gold)",
                      fontWeight: "bold",
                      fontSize: "14px",
                      fontFamily: "'Cinzel', serif"
                    }}>
                      Winner: <span style={{ backgroundColor: bet.color, padding: "2px 8px", borderRadius: "4px", color: "white", textShadow: "1px 1px 2px black" }}>{bet.color.toUpperCase()}</span>
                    </div>
                  ))}
                  {overallBets.loser.filter(b => b.socketId === socket?.id).map((bet, i) => (
                    <div key={`l-${i}`} style={{
                      background: "var(--papyrus)",
                      padding: "8px 16px",
                      borderRadius: "8px",
                      border: "3px solid var(--terracotta)",
                      fontWeight: "bold",
                      fontSize: "14px",
                      fontFamily: "'Cinzel', serif"
                    }}>
                      Loser: <span style={{ backgroundColor: bet.color, padding: "2px 8px", borderRadius: "4px", color: "white", textShadow: "1px 1px 2px black" }}>{bet.color.toUpperCase()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Move Notifications */}
      {moveNotifications.length > 0 && (
        <div style={{
          position: "fixed",
          right: "20px",
          top: "120px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
          zIndex: 1200,
          width: "260px",
          pointerEvents: "none"
        }}>
          {moveNotifications.map(notif => (
            <div
              key={notif.id}
              style={{
                background: "var(--papyrus)",
                border: "3px solid var(--gold-dark)",
                borderRadius: "12px",
                padding: "12px 14px",
                boxShadow: "0 6px 18px rgba(0,0,0,0.4)",
                animation: "slideInRight 0.3s ease-out"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "5px" }}>
                {notif.color && (
                  <span style={{
                    backgroundColor: notif.color,
                    borderRadius: "6px",
                    padding: "2px 6px",
                    border: "2px solid rgba(0,0,0,0.25)",
                    display: "inline-flex",
                    alignItems: "center"
                  }}>
                    <img src="/cartoon-camel.png" alt="" style={{ width: "16px", height: "16px", objectFit: "contain" }} />
                  </span>
                )}
                <span style={{
                  fontFamily: "'Cinzel', serif",
                  fontWeight: "bold",
                  fontSize: "13px",
                  color: "var(--hieroglyph-dark)"
                }}>
                  {notif.actorName}
                </span>
              </div>
              <div style={{ fontSize: "12px", color: "var(--hieroglyph)", fontStyle: "italic" }}>
                {notif.action === "rolled" && `rolled the ${notif.color} camel, moved ${notif.value}`}
                {notif.action === "bet" && `placed a bet on ${notif.color}`}
                {notif.action === "overallBet" && `overall ${notif.betType} bet on ${notif.color}`}
                {notif.action === "placeTile" && `placed a ${notif.tileType} tile on the track`}
                {notif.action === "tileEffect" && `'s ${notif.tileType} tile bumped the ${notif.color} camel, +1 coin`}
                {notif.action === "reconnected" && `reconnected to the game`}
                {notif.action === "removed" && `was removed from the game`}
              </div>
            </div>
          ))}
        </div>
      )}
    </ProtectedRoute>
  )
}
