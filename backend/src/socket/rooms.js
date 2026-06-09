const rooms = {};

function joinRoom(roomId, uid, username, socketId) {
    if (!rooms[roomId]) {
        rooms[roomId] = [];
    }
    const existingPlayer = rooms[roomId].find(player => player.uid === uid);
    if (existingPlayer) {
        existingPlayer.socketId = socketId;
        return false;
    } else {
        rooms[roomId].push({ uid, username, socketId });
        return true;
    }
}
//Stores key of roomId, with value of players information in an object. Each player's information contains a username and their socketId

function leaveRoom(socketId) {
    for (const roomId in rooms) {
        rooms[roomId] = rooms[roomId].filter(player => player.socketId !== socketId);
        if (rooms[roomId].length === 0) {
            delete rooms[roomId];
        }
    }
}
//Removes a player by their socketId from the room1

function getPlayers(roomId) {
    return rooms[roomId] || [];
}

module.exports = { joinRoom, leaveRoom, getPlayers }
