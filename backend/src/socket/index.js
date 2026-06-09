const { joinRoom, leaveRoom, getPlayers } = require("./rooms");
const { initGame, rollDice, getGameState, addPlayer, startGame, getCurrentTurnSocketId, getPlayerCoins, takeBettingCard, getBettingCards, getPlayerBets } = require("./gameState");
const admin = require("../firebaseAdmin");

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

      if (isNewPlayer) {
        io.to(roomId).emit("roomUpdate", { players });
      } else {
        socket.emit("roomUpdate", { players });
      }

      // Initialize game when first player joins
      if (players.length === 1) {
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

    socket.on("rollDice", ({ roomId }) => {
      const result = rollDice(roomId, socket.id);

      if (result && result.error) {
        // Send error only to the player who tried to roll
        socket.emit("rollError", { message: result.error });
      } else if (result !== null) {
        // Broadcast successful roll to all players
        io.to(roomId).emit("diceRolled", result);

        // Notify about turn change
        if (result.currentTurnSocketId) {
          io.to(roomId).emit("turnUpdate", { currentTurnSocketId: result.currentTurnSocketId });
        }

        // If round is over, update coins and betting cards
        // (Don't emit roundEnd separately - it's handled in diceRolled event)
        if (result.roundOver && result.roundResults) {
          // Update coins for all players
          const playerCoins = getPlayerCoins(roomId);
          io.to(roomId).emit("coinsUpdate", { playerCoins });

          // Send updated betting cards and bets
          const bettingCards = getBettingCards(roomId);
          const playerBets = getPlayerBets(roomId);
          io.to(roomId).emit("bettingCardsUpdate", { bettingCards, playerBets });
        }
      }
    });

    socket.on("takeBettingCard", ({ roomId, color }) => {
      const result = takeBettingCard(roomId, socket.id, color);

      if (result && result.error) {
        socket.emit("rollError", { message: result.error });
      } else if (result !== null) {
        // Broadcast updated betting cards and bets to all players
        io.to(roomId).emit("bettingCardsUpdate", {
          bettingCards: result.bettingCards,
          playerBets: result.playerBets
        });

        // Notify about turn change
        if (result.currentTurnSocketId) {
          io.to(roomId).emit("turnUpdate", { currentTurnSocketId: result.currentTurnSocketId });
        }

        // If round is over (rare case when taking last card ends round)
        if (result.roundOver && result.roundResults) {
          // Send the round results
          io.to(roomId).emit("roundEnd", result.roundResults);

          // Update coins for all players
          const playerCoins = getPlayerCoins(roomId);
          io.to(roomId).emit("coinsUpdate", { playerCoins });

          // Send updated betting cards and bets
          const bettingCards = getBettingCards(roomId);
          const playerBets = getPlayerBets(roomId);
          io.to(roomId).emit("bettingCardsUpdate", { bettingCards, playerBets });
        }
      }
    });

    socket.on("disconnect", () => {
      leaveRoom(socket.id);
      console.log("Player disconnected:", socket.id);
    });
  });
}

module.exports = { initSocket };