//This is a temporary implementation of the game state to show the implementation of the multiplayer
//Full game logic will be completed later

const gameStates = {};

function initGame(roomId) {
    gameStates[roomId] = {
        camelPosition: 0
    };
}

function moveCamel(roomId) {
    if (!gameStates[roomId]) return null;
    if (gameStates[roomId].camelPosition < 7) {
        gameStates[roomId].camelPosition += 1;
    }
    return gameStates[roomId].camelPosition;
}

function getGameState(roomId) {
    return gameStates[roomId] || null;
}

function resetGame(roomId) {
    delete gameStates[roomId];
}

module.exports = { initGame, moveCamel, getGameState, resetGame };