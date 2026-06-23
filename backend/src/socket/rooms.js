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

function getPlayerBySocketId(socketId) {
    for (const roomId in rooms) {
        const player = rooms[roomId].find(p => p.socketId === socketId);
        if (player) {
            return { ...player, roomId };
        }
    }
    return null;
}

function getPlayerByUid(roomId, uid) {
    if (!rooms[roomId]) return null;
    return rooms[roomId].find(p => p.uid === uid) || null;
}

function getRoomIdBySocketId(socketId) {
    for (const roomId in rooms) {
        if (rooms[roomId].find(p => p.socketId === socketId)) {
            return roomId;
        }
    }
    return null;
}

module.exports = { joinRoom, leaveRoom, getPlayers, getPlayerBySocketId, getPlayerByUid, getRoomIdBySocketId }
