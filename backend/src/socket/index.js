const { joinRoom, leaveRoom, getPlayers, getPlayerBySocketId, getPlayerByUid, getRoomIdBySocketId } = require("./rooms");
const { initGame, rollDice, getGameState, addPlayer, startGame, getCurrentTurnSocketId, getPlayerCoins, takeBettingCard, getBettingCards, getPlayerBets, takeOverallBet, getOverallBets, placeSpectatorTile, getSpectatorTiles, addBot, isBotTurn, setBotDifficulty, getBotDifficulty, migratePlayerSocketId, markPlayerDisconnected, isPlayerDisconnected, getDisconnectedPlayer, clearDisconnectionTimers, removeDisconnectedPlayer, getDisconnectedPlayers, isHumanPlayer } = require("./gameState");
const { selectBestAction } = require("../game/monteCarlo");
const admin = require("../firebaseAdmin");

const RECONNECTION_TIMEOUT = 30000; // 30 seconds
const COUNTDOWN_INTERVAL = 5000; // Update every 5 seconds
const MAX_PLAYERS_PER_ROOM = 8;

// Sends the dice roll outcome to all players in the room and emits round or game end events when needed.
function broadcastRollResult(io, roomId, result) {
  const state = getGameState(roomId);
  const actorName = state?.playerNames[result.actorId] ?? "Unknown";
  io.to(roomId).emit("diceRolled", {
    ...result,
    moveInfo: { actorId: result.actorId, actorName, action: "rolled" }
  });
  if (result.currentTurnSocketId) {
    io.to(roomId).emit("turnUpdate", { currentTurnSocketId: result.currentTurnSocketId });
  }
  const playerCoins = getPlayerCoins(roomId);
  io.to(roomId).emit("coinsUpdate", { playerCoins });
  if (result.tileEffect) {
    const tileOwnerName = state?.playerNames[result.tileEffect.ownerSocketId] ?? "Unknown";
    io.to(roomId).emit("spectatorTileTriggered", { ...result.tileEffect, ownerName: tileOwnerName });
  }
  if (result.roundOver && result.roundResults) {
    io.to(roomId).emit("coinsUpdate", { playerCoins });
    const bettingCards = getBettingCards(roomId);
    const playerBets = getPlayerBets(roomId);
    io.to(roomId).emit("bettingCardsUpdate", { bettingCards, playerBets });
    io.to(roomId).emit("spectatorTilesUpdate", { spectatorTiles: getSpectatorTiles(roomId) });
  }
  if (result.gameOver && result.gameResults) {
    io.to(roomId).emit("gameOver", result.gameResults);
  }
}

// Runs a single bot turn using Monte Carlo action selection and schedules the next bot turn after a delay.
function processBotTurn(io, roomId) {
  if (!isBotTurn(roomId)) return;

  const state = getGameState(roomId);
  if (!state) return;
  if (state.board[state.board.length - 1].length > 0) return; // game over

  const botId = getCurrentTurnSocketId(roomId);
  const difficulty = getBotDifficulty(roomId);
  const action = selectBestAction(state, botId, difficulty);

  if (action.type === 'roll') {
    const result = rollDice(roomId, botId);
    if (result && !result.error) {
      broadcastRollResult(io, roomId, result);
      if (result.gameOver) return;
    }
  } else if (action.type === 'bet') {
    const result = takeBettingCard(roomId, botId, action.color);
    if (result && !result.error) {
      const state = getGameState(roomId);
      const actorName = state?.playerNames[botId] ?? "Bot";
      io.to(roomId).emit("bettingCardsUpdate", {
        bettingCards: result.bettingCards,
        playerBets: result.playerBets,
        moveInfo: { actorId: botId, actorName, action: "bet", color: result.cardColor }
      });
      if (result.currentTurnSocketId) {
        io.to(roomId).emit("turnUpdate", { currentTurnSocketId: result.currentTurnSocketId });
      }
    }
  }

  // Schedule next bot turn after a delay so the frontend can animate
  setTimeout(() => processBotTurn(io, roomId), 1500);
}

// Registers Firebase token verification middleware and all socket event handlers on the server.
function initSocket(io) {
  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error("No token provided"));
    }
    try {
      const decodedToken = await admin.auth().verifyIdToken(token);
      socket.uid = decodedToken.uid;
      next();
    } catch (err) {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    console.log(`Authenticated user connected: ${socket.uid}, socket: ${socket.id}`);

    socket.on("joinRoom", ({ roomId, username }) => {
      socket.join(roomId);
      const uid = socket.uid;

      // Check if this player was disconnected and is now reconnecting
      if (isPlayerDisconnected(roomId, uid)) {
        console.log(`[RECONNECT] Player ${username} (uid: ${uid}) is reconnecting to room ${roomId}`);

        const disconnectedData = getDisconnectedPlayer(roomId, uid);
        const oldSocketId = disconnectedData.socketId;

        // Clear the disconnection timers
        clearDisconnectionTimers(roomId, uid);

        // Migrate all game state from old socket ID to new socket ID
        migratePlayerSocketId(roomId, oldSocketId, socket.id, uid);

        // Update the rooms registry (already done by joinRoom, but this is a reconnect)
        const isNewPlayer = joinRoom(roomId, uid, username, socket.id);

        // Remove from disconnected players
        delete getGameState(roomId).disconnectedPlayers[uid];

        // Broadcast reconnection to all players
        io.to(roomId).emit("playerReconnected", { uid, username });

        // Send full game state to reconnected player
        const gameState = getGameState(roomId);
        socket.emit("updateGameState", {
          board: gameState.board,
          availableDice: gameState.availableDice,
          currentTurnSocketId: getCurrentTurnSocketId(roomId)
        });

        // Send coin updates
        const playerCoins = getPlayerCoins(roomId);
        socket.emit("coinsUpdate", { playerCoins });

        // Send betting cards and player bets
        const bettingCards = getBettingCards(roomId);
        const playerBets = getPlayerBets(roomId);
        socket.emit("bettingCardsUpdate", { bettingCards, playerBets });

        // Send overall bets
        const overallBets = getOverallBets(roomId);
        socket.emit("overallBetsUpdate", { overallBets });

        // Send spectator tiles currently on the board
        const spectatorTiles = getSpectatorTiles(roomId);
        socket.emit("spectatorTilesUpdate", { spectatorTiles });

        // If it's their turn, notify them
        const currentTurnSocketId = getCurrentTurnSocketId(roomId);
        if (currentTurnSocketId === socket.id) {
          socket.emit("turnUpdate", { currentTurnSocketId });
          io.to(roomId).emit("turnUpdate", { currentTurnSocketId });
        }

        console.log(`[RECONNECT] Successfully reconnected ${username} to room ${roomId}`);
        return;
      }

      // Check if room is full (max 8 players)
      const currentPlayers = getPlayers(roomId);
      const existingPlayer = currentPlayers.find(p => p.uid === uid);

      if (!existingPlayer && currentPlayers.length >= MAX_PLAYERS_PER_ROOM) {
        console.log(`[JOIN REJECTED] Room ${roomId} is full (${currentPlayers.length}/${MAX_PLAYERS_PER_ROOM} players)`);
        socket.emit("joinError", {
          message: `Room is full. Maximum ${MAX_PLAYERS_PER_ROOM} players allowed.`
        });
        return;
      }

      // Normal join flow (not a reconnection)
      const isNewPlayer = joinRoom(roomId, uid, username, socket.id);
      const players = getPlayers(roomId);
      const socketsInRoom = io.sockets.adapter.rooms.get(roomId);
      console.log(`[joinRoom] roomId="${roomId}" username="${username}" isNewPlayer=${isNewPlayer} players=${JSON.stringify(players.map(p => p.username))} socketsInRoom=${JSON.stringify([...(socketsInRoom || [])])}`);

      // If is new player, broadcast to everyone in lobby to update players list
      // If reconnecting player, only update itself
      if (isNewPlayer) {
        io.to(roomId).emit("roomUpdate", { players });
      } else {
        socket.emit("roomUpdate", { players });
      }

      // Initialize game only when the first new player joins (not on reconnects)
      if (isNewPlayer && players.length === 1) {
        initGame(roomId);
      }

      // Add player to game state after game is initialized
      addPlayer(roomId, socket.id, username, uid);

      const gameState = getGameState(roomId);
      socket.emit("updateGameState", {
        board: gameState.board,
        availableDice: gameState.availableDice,
        currentTurnSocketId: getCurrentTurnSocketId(roomId)
      });

      // Send coin updates to all players in the room
      const playerCoins = getPlayerCoins(roomId);
      io.to(roomId).emit("coinsUpdate", { playerCoins });

      // Send betting cards and player bets
      const bettingCards = getBettingCards(roomId);
      const playerBets = getPlayerBets(roomId);
      io.to(roomId).emit("bettingCardsUpdate", { bettingCards, playerBets });

      // Send overall bets
      const overallBets = getOverallBets(roomId);
      socket.emit("overallBetsUpdate", { overallBets });

      // Send spectator tiles currently on the board
      const spectatorTiles = getSpectatorTiles(roomId);
      socket.emit("spectatorTilesUpdate", { spectatorTiles });

      // Check if game has started and send current turn info
      const currentTurnSocketId = getCurrentTurnSocketId(roomId);
      if (currentTurnSocketId) {
        // Game is already in progress, notify this player about current turn
        socket.emit("turnUpdate", { currentTurnSocketId });
      }

      console.log(`${username} joined room ${roomId}, socketId: ${socket.id}`);
    });

    socket.on("startGame", ({ roomId }) => {
      console.log(`Starting game in room ${roomId}`);

      // First emit startGame to navigate all players to game page
      io.to(roomId).emit("startGame");

      // Give a small delay to ensure all players have navigated to game page
      // Then randomize starting player and notify about turn
      setTimeout(() => {
        const turnInfo = startGame(roomId);
        const currentTurnSocketId = turnInfo?.currentTurnSocketId;

        console.log(`Game started in room ${roomId}, first turn: ${currentTurnSocketId}`);

        if (currentTurnSocketId) {
          io.to(roomId).emit("turnUpdate", { currentTurnSocketId });
        }
      }, 500);
    });

    socket.on("startBotGame", ({ roomId, difficulty }) => {
      const existingState = getGameState(roomId);
      if (!existingState) return;
      // Prevent double-starting if client reconnects and re-emits startBotGame
      if (existingState.players.some(id => id.startsWith("bot_"))) return;

      // whatever the client sent has to be one of these three, otherwise just use medium
      const chosenDifficulty = ["easy", "medium", "hard"].includes(difficulty) ? difficulty : "medium";
      setBotDifficulty(roomId, chosenDifficulty);

      console.log(`Starting bot game in room ${roomId} on ${chosenDifficulty} difficulty`);

      addBot(roomId, 0, "Bot 1");
      addBot(roomId, 1, "Bot 2");
      addBot(roomId, 2, "Bot 3");

      io.to(roomId).emit("startGame");

      setTimeout(() => {
        const turnInfo = startGame(roomId);
        const currentTurnSocketId = turnInfo?.currentTurnSocketId;

        console.log(`Bot game started in room ${roomId}, first turn: ${currentTurnSocketId}`);

        // Send updated coins so bots appear in the scoreboard
        const playerCoins = getPlayerCoins(roomId);
        io.to(roomId).emit("coinsUpdate", { playerCoins });

        if (currentTurnSocketId) {
          io.to(roomId).emit("turnUpdate", { currentTurnSocketId });
        }

        // If first turn is a bot, kick off bot processing
        setTimeout(() => processBotTurn(io, roomId), 800);
      }, 500);
    });

    socket.on("rollDice", ({ roomId }) => {
      const result = rollDice(roomId, socket.id);

      if (result && result.error) {
        socket.emit("rollError", { message: result.error });
      } else if (result !== null) {
        broadcastRollResult(io, roomId, result);
        if (!result.gameOver) {
          setTimeout(() => processBotTurn(io, roomId), 800);
        }
      }
    });

    socket.on("takeBettingCard", ({ roomId, color }) => {
      const result = takeBettingCard(roomId, socket.id, color);

      if (result && result.error) {
        socket.emit("rollError", { message: result.error });
      } else if (result !== null) {
        const state = getGameState(roomId);
        const actorName = state?.playerNames[socket.id] ?? "Unknown";
        io.to(roomId).emit("bettingCardsUpdate", {
          bettingCards: result.bettingCards,
          playerBets: result.playerBets,
          moveInfo: { actorId: socket.id, actorName, action: "bet", color: result.cardColor }
        });
        if (result.currentTurnSocketId) {
          io.to(roomId).emit("turnUpdate", { currentTurnSocketId: result.currentTurnSocketId });
        }
        if (result.roundOver && result.roundResults) {
          io.to(roomId).emit("roundEnd", result.roundResults);
          const playerCoins = getPlayerCoins(roomId);
          io.to(roomId).emit("coinsUpdate", { playerCoins });
          const bettingCards = getBettingCards(roomId);
          const playerBets = getPlayerBets(roomId);
          io.to(roomId).emit("bettingCardsUpdate", { bettingCards, playerBets });
          io.to(roomId).emit("spectatorTilesUpdate", { spectatorTiles: getSpectatorTiles(roomId) });
        }
        setTimeout(() => processBotTurn(io, roomId), 800);
      }
    });

    socket.on("placeSpectatorTile", ({ roomId, position, tileType }) => {
      const result = placeSpectatorTile(roomId, socket.id, position, tileType);

      if (result && result.error) {
        socket.emit("rollError", { message: result.error });
      } else if (result !== null) {
        const state = getGameState(roomId);
        const actorName = state?.playerNames[socket.id] ?? "Unknown";
        io.to(roomId).emit("spectatorTilesUpdate", {
          spectatorTiles: result.spectatorTiles,
          moveInfo: { actorId: socket.id, actorName, action: "placeTile", tileType: result.tileType, position: result.position }
        });
        if (result.currentTurnSocketId) {
          io.to(roomId).emit("turnUpdate", { currentTurnSocketId: result.currentTurnSocketId });
        }
        setTimeout(() => processBotTurn(io, roomId), 800);
      }
    });

    socket.on("overallBet", ({ roomId, type, color }) => {
      const result = takeOverallBet(roomId, socket.id, type, color);

      if (result && result.error) {
        socket.emit("rollError", { message: result.error });
      } else if (result !== null) {
        const state = getGameState(roomId);
        const actorName = state?.playerNames[socket.id] ?? "Unknown";
        io.to(roomId).emit("overallBetsUpdate", {
          overallBets: result.overallBets,
          moveInfo: { actorId: socket.id, actorName, action: "overallBet", betType: type, color }
        });
        if (result.currentTurnSocketId) {
          io.to(roomId).emit("turnUpdate", { currentTurnSocketId: result.currentTurnSocketId });
        }
        setTimeout(() => processBotTurn(io, roomId), 800);
      }
    });

    socket.on("disconnect", () => {
      console.log("Player disconnected:", socket.id);

      const playerData = getPlayerBySocketId(socket.id);
      if (!playerData) {
        console.log("No player data found for disconnected socket");
        return;
      }

      const { uid, username, roomId } = playerData;
      const gameState = getGameState(roomId);

      // If no game state, just remove from lobby
      if (!gameState) {
        leaveRoom(socket.id);
        return;
      }

      // Check if this is a bot
      if (!isHumanPlayer(socket.id)) {
        return;
      }

      // Check if in bot mode (1 human + 3 bots)
      const players = gameState.players;
      const humanPlayers = players.filter(id => isHumanPlayer(id));
      const isBotMode = humanPlayers.length === 1 && players.length === 4;

      if (isBotMode) {
        // In bot mode, if the human disconnects, end the game immediately
        console.log(`[BOT MODE] Human player ${username} disconnected, ending game`);
        io.to(roomId).emit("gameEnded", {
          reason: "playerDisconnected",
          message: "The player has disconnected. Game ended."
        });
        // Don't remove from rooms yet in case they want to see the message
        return;
      }

      // Mark player as disconnected
      markPlayerDisconnected(roomId, uid, socket.id, username);
      console.log(`[DISCONNECT] Player ${username} (uid: ${uid}) marked as disconnected`);

      // Broadcast disconnection with countdown
      io.to(roomId).emit("playerDisconnected", {
        uid,
        username,
        timeRemaining: RECONNECTION_TIMEOUT / 1000
      });

      // Set up countdown interval (every 5 seconds)
      const intervalId = setInterval(() => {
        const disconnected = getDisconnectedPlayer(roomId, uid);
        if (!disconnected) {
          clearInterval(intervalId);
          return;
        }

        const elapsed = Date.now() - disconnected.disconnectTime;
        const remaining = Math.max(0, Math.ceil((RECONNECTION_TIMEOUT - elapsed) / 1000));

        if (remaining > 0) {
          io.to(roomId).emit("disconnectionUpdate", {
            uid,
            timeRemaining: remaining
          });
        }
      }, COUNTDOWN_INTERVAL);

      // Store interval ID
      gameState.disconnectedPlayers[uid].intervalId = intervalId;

      // Set up timeout for removal after 30 seconds
      const timeoutId = setTimeout(() => {
        const stillDisconnected = isPlayerDisconnected(roomId, uid);
        if (!stillDisconnected) {
          console.log(`[TIMEOUT] Player ${username} already reconnected, skipping removal`);
          return;
        }

        console.log(`[TIMEOUT] Player ${username} did not reconnect within 30s, removing from game`);

        const removalResult = removeDisconnectedPlayer(roomId, uid);
        if (!removalResult) {
          console.log(`[TIMEOUT] Failed to remove player ${username}`);
          return;
        }

        // Broadcast player removal
        io.to(roomId).emit("playerRemoved", {
          uid,
          username,
          reason: "timeout"
        });

        // Update turn if necessary
        const currentTurnSocketId = getCurrentTurnSocketId(roomId);
        if (currentTurnSocketId) {
          io.to(roomId).emit("turnUpdate", { currentTurnSocketId });
        }

        // Update coin display
        const playerCoins = getPlayerCoins(roomId);
        io.to(roomId).emit("coinsUpdate", { playerCoins });

        // Check if game should end (not enough players)
        const remainingPlayers = getGameState(roomId)?.players || [];
        const remainingHumans = remainingPlayers.filter(id => isHumanPlayer(id));

        if (remainingHumans.length === 0) {
          io.to(roomId).emit("gameEnded", {
            reason: "noPlayers",
            message: "All players have disconnected. Game ended."
          });
        } else if (remainingPlayers.length < 2) {
          io.to(roomId).emit("gameEnded", {
            reason: "notEnoughPlayers",
            message: "Not enough players to continue. Game ended."
          });
        }

        // Continue with bot turns if applicable
        setTimeout(() => processBotTurn(io, roomId), 800);
      }, RECONNECTION_TIMEOUT);

      // Store timeout ID
      gameState.disconnectedPlayers[uid].timeoutId = timeoutId;

      // Don't call leaveRoom yet, keep them in the room registry for potential reconnection
    });
  });
}

module.exports = { initSocket };