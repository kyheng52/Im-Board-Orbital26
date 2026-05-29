const { joinRoom, leaveRoom, getPlayers } = require("./rooms");
const { initGame, moveCamel, getGameState } = require("./gameState");

function initSocket(io) {
    io.on("connection", socket => {
        console.log("Player connected:", socket.id)

        socket.on("joinRoom", ({ roomId, username}) => {
            socket.join(roomId);
            const isNewPlayer = joinRoom(roomId, username, socket.id);
            //adds new player into room, and add their details into the rooms obj
            //returns false if the player already exists (e.g. rejoining from game page), to avoid a duplicate roomUpdate

            const players = getPlayers(roomId);

            if (isNewPlayer) {
                io.to(roomId).emit("roomUpdate", { players });
            } else {
                socket.emit("roomUpdate", { players });
                //send current player list only to the rejoining player, not the whole room
            }

            if (players.length === 1) {
                initGame(roomId);
            }

            const gameState = getGameState(roomId);
            socket.emit("updateGameState", { gameState });
            //Sends the current game state to the new player

            console.log(`${username} joined room ${roomId}`);
        });

        socket.on("startGame", ({ roomId }) => {
            //Broadcast to all players in the room so they all navigate to the game page
            io.to(roomId).emit("startGame");
        });

        socket.on("moveCamel", ({roomId}) => {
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