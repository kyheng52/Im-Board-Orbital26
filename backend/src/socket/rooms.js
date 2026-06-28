const rooms = {};

// Adds a player to a room, or updates their socket ID if they already exist in the room.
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

// Removes a player from any room they are in using their socket ID, and deletes the room if it becomes empty.
function leaveRoom(socketId) {
    for (const roomId in rooms) {
        rooms[roomId] = rooms[roomId].filter(player => player.socketId !== socketId);
        if (rooms[roomId].length === 0) {
            delete rooms[roomId];
        }
    }
}

// Returns the list of players currently in a room.
function getPlayers(roomId) {
    return rooms[roomId] || [];
}

// Searches all rooms for a player by socket ID and returns their data along with the room ID.
function getPlayerBySocketId(socketId) {
    for (const roomId in rooms) {
        const player = rooms[roomId].find(p => p.socketId === socketId);
        if (player) {
            return { ...player, roomId };
        }
    }
    return null;
}

// Returns a player in a specific room matched by their Firebase UID.
function getPlayerByUid(roomId, uid) {
    if (!rooms[roomId]) return null;
    return rooms[roomId].find(p => p.uid === uid) || null;
}

// Searches all rooms for a socket ID and returns the ID of the room it belongs to.
function getRoomIdBySocketId(socketId) {
    for (const roomId in rooms) {
        if (rooms[roomId].find(p => p.socketId === socketId)) {
            return roomId;
        }
    }
    return null;
}

module.exports = { joinRoom, leaveRoom, getPlayers, getPlayerBySocketId, getPlayerByUid, getRoomIdBySocketId }
