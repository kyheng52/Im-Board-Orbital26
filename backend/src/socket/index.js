const { joinRoom, leaveRoom, getPlayers } = require("./rooms");
const { initGame, rollDice, getGameState, addPlayer, startGame, getCurrentTurnSocketId, getPlayerCoins, takeBettingCard, getBettingCards, getPlayerBets, takeOverallBet, getOverallBets, addBot, isBotTurn } = require("./gameState");
const { selectBestAction } = require("../game/monteCarlo");
const admin = require("../firebaseAdmin");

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
  if (result.roundOver && result.roundResults) {
    io.to(roomId).emit("coinsUpdate", { playerCoins });
    const bettingCards = getBettingCards(roomId);
    const playerBets = getPlayerBets(roomId);
    io.to(roomId).emit("bettingCardsUpdate", { bettingCards, playerBets });
  }
  if (result.gameOver && result.gameResults) {
    io.to(roomId).emit("gameOver", result.gameResults);
  }
}

function processBotTurn(io, roomId) {
  if (!isBotTurn(roomId)) return;

  const state = getGameState(roomId);
  if (!state) return;
  if (state.board[state.board.length - 1].length > 0) return; // game over

  const botId = getCurrentTurnSocketId(roomId);
  const action = selectBestAction(state, botId);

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
      const isNewPlayer = joinRoom(roomId, socket.uid, username, socket.id);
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
      addPlayer(roomId, socket.id, username);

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

    socket.on("startBotGame", ({ roomId }) => {
      const existingState = getGameState(roomId);
      if (!existingState) return;
      // Prevent double-starting if client reconnects and re-emits startBotGame
      if (existingState.players.some(id => id.startsWith("bot_"))) return;

      console.log(`Starting bot game in room ${roomId}`);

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
      leaveRoom(socket.id);
      console.log("Player disconnected:", socket.id);
    });
  });
}

module.exports = { initSocket };