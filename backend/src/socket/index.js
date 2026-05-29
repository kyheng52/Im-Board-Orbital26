const { joinRoom, leaveRoom, getPlayers } = require("./rooms");
const { initGame, moveCamel, getGameState } = require("./gameState");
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
      const isNewPlayer = joinRoom(roomId, username, socket.id);
      const players = getPlayers(roomId);

      if (isNewPlayer) {
        io.to(roomId).emit("roomUpdate", { players });
      } else {
        socket.emit("roomUpdate", { players });
      }

      if (players.length === 1) {
        initGame(roomId);
      }

      const gameState = getGameState(roomId);
      socket.emit("updateGameState", { gameState });
      console.log(`${username} joined room ${roomId}`);
    });

    socket.on("startGame", ({ roomId }) => {
      io.to(roomId).emit("startGame");
    });

    socket.on("moveCamel", ({ roomId }) => {
      const newPosition = moveCamel(roomId);
      if (newPosition !== null) {
        io.to(roomId).emit("camelMoved", { camelPosition: newPosition });
      }
    });

    socket.on("disconnect", () => {
      leaveRoom(socket.id);
      console.log("Player disconnected:", socket.id);
    });
  });
}

module.exports = { initSocket };