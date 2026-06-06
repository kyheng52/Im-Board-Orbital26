//This is a temporary implementation of the game state to show the implementation of the multiplayer
//Full game logic will be completed later

const gameStates = {};

const COLORS = ["yellow", "green", "purple", "red", "blue"];
const DICE_VALUES = [1, 1, 2, 2, 3, 3]; // Two sides each of 1, 2, 3

function initGame(roomId) {
    // Initialize board with 17 positions (0-16)
    // board is an array where each index represents a position
    // and each position has an array of camels (bottom to top)
    const board = Array(17).fill(null).map(() => []);

    // All camels start at position 0, but NOT stacked
    // We'll handle position 0 specially - camels are separate there
    COLORS.forEach((color) => {
        board[0].push(color);
    });

    // Initialize betting cards: each color has [5, 3, 2] tokens
    const bettingCards = {};
    COLORS.forEach((color) => {
        bettingCards[color] = [5, 3, 2]; // Available cards for each color
    });

    gameStates[roomId] = {
        board, // Array of positions, each position is array of camels (bottom to top)
        availableDice: [...COLORS],
        rolledDice: [],
        players: [], // Array of player socketIds
        currentTurnIndex: 0, // Index into players array
        playersWhoRolledThisRound: [], // Track who has rolled in current dice round
        playerCoins: {}, // Map of socketId -> coin count
        playerNames: {}, // Map of socketId -> username
        bettingCards, // Map of color -> array of available card values [5, 3, 2]
        playerBets: {} // Map of socketId -> array of {color, value} bets taken this round
    };
}

function addPlayer(roomId, socketId, username) {
    if (!gameStates[roomId]) return;
    if (!gameStates[roomId].players.includes(socketId)) {
        gameStates[roomId].players.push(socketId);
        gameStates[roomId].playerCoins[socketId] = 3; // Start with 3 coins
        gameStates[roomId].playerNames[socketId] = username;
    }
}

function getPlayerCoins(roomId) {
    if (!gameStates[roomId]) return {};
    const coins = {};
    for (const socketId of gameStates[roomId].players) {
        coins[socketId] = {
            username: gameStates[roomId].playerNames[socketId],
            coins: gameStates[roomId].playerCoins[socketId] || 0
        };
    }
    return coins;
}

function removePlayer(roomId, socketId) {
    if (!gameStates[roomId]) return;
    const index = gameStates[roomId].players.indexOf(socketId);
    if (index !== -1) {
        gameStates[roomId].players.splice(index, 1);
    }
}

function getCurrentTurnSocketId(roomId) {
    if (!gameStates[roomId] || gameStates[roomId].players.length === 0) return null;
    return gameStates[roomId].players[gameStates[roomId].currentTurnIndex];
}

function findCamelPosition(board, color) {
    for (let pos = 0; pos < board.length; pos++) {
        const indexInStack = board[pos].indexOf(color);
        if (indexInStack !== -1) {
            return { position: pos, stackIndex: indexInStack };
        }
    }
    return null;
}

function rollDice(roomId, socketId) {
    if (!gameStates[roomId]) return null;

    const state = gameStates[roomId];

    // Check if it's this player's turn
    const currentTurnPlayer = getCurrentTurnSocketId(roomId);
    if (currentTurnPlayer !== socketId) {
        return { error: "Not your turn" };
    }

    // Check if this player has already rolled this round
    if (state.playersWhoRolledThisRound.includes(socketId)) {
        return { error: "You already rolled this round" };
    }

    // If all dice have been rolled, reset for new round
    if (state.availableDice.length === 0) {
        state.availableDice = [...COLORS];
        state.rolledDice = [];
        state.playersWhoRolledThisRound = [];
    }

    // Pick a random die from available dice
    const randomIndex = Math.floor(Math.random() * state.availableDice.length);
    const selectedColor = state.availableDice[randomIndex];

    // Roll the die (pick a random value from DICE_VALUES)
    const diceValue = DICE_VALUES[Math.floor(Math.random() * DICE_VALUES.length)];

    // Find the camel and its position
    const camelInfo = findCamelPosition(state.board, selectedColor);

    if (camelInfo) {
        const { position: currentPos, stackIndex } = camelInfo;
        const newPos = Math.min(currentPos + diceValue, state.board.length - 1);

        // Special handling: If at position 0, only move the selected camel (no stacking at start)
        if (currentPos === 0) {
            // Remove only the selected camel from position 0
            const camelIndex = state.board[0].indexOf(selectedColor);
            if (camelIndex !== -1) {
                state.board[0].splice(camelIndex, 1);
                // Place it on top of any stack at new position
                state.board[newPos].push(selectedColor);
            }
        } else {
            // Normal stacking behavior: move selected camel and all above it
            const camelsToMove = state.board[currentPos].splice(stackIndex);
            // Place them on top of the stack at new position
            state.board[newPos].push(...camelsToMove);
        }
    }

    // Remove the die from available pool and add to rolled
    state.availableDice.splice(randomIndex, 1);
    state.rolledDice.push(selectedColor);

    // Mark this player as having rolled this round
    state.playersWhoRolledThisRound.push(socketId);

    // Move to next player's turn
    state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length;

    // If all players have rolled this round, reset for next round
    if (state.playersWhoRolledThisRound.length === state.players.length) {
        state.playersWhoRolledThisRound = [];
    }

    // Check if round is over (all dice rolled) AFTER movement is complete
    const roundOver = state.availableDice.length === 0;

    let roundResults = null;
    if (roundOver) {
        // Call endRound AFTER all movement is done
        roundResults = endRound(roomId);
    }

    return {
        color: selectedColor,
        value: diceValue,
        board: state.board,
        availableDice: state.availableDice,
        rolledDice: state.rolledDice,
        currentTurnSocketId: getCurrentTurnSocketId(roomId),
        roundOver,
        roundResults
    };
}

function getGameState(roomId) {
    return gameStates[roomId] || null;
}

function startGame(roomId) {
    if (!gameStates[roomId]) return null;

    // Randomize starting player
    const numPlayers = gameStates[roomId].players.length;
    if (numPlayers > 0) {
        gameStates[roomId].currentTurnIndex = Math.floor(Math.random() * numPlayers);
    }

    return {
        currentTurnSocketId: getCurrentTurnSocketId(roomId)
    };
}

function resetGame(roomId) {
    delete gameStates[roomId];
}

function takeBettingCard(roomId, socketId, color) {
    if (!gameStates[roomId]) return null;

    const state = gameStates[roomId];

    // Check if it's this player's turn
    const currentTurnPlayer = getCurrentTurnSocketId(roomId);
    if (currentTurnPlayer !== socketId) {
        return { error: "Not your turn" };
    }

    // Check if there are cards available for this color
    if (!state.bettingCards[color] || state.bettingCards[color].length === 0) {
        return { error: "No cards available for this color" };
    }

    // Take the first available card (highest value)
    const cardValue = state.bettingCards[color].shift();

    // Initialize player bets array if not exists
    if (!state.playerBets[socketId]) {
        state.playerBets[socketId] = [];
    }

    // Add the card to player's bets
    state.playerBets[socketId].push({ color, value: cardValue });

    // Move to next player's turn
    state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length;

    // Check if round is over (all dice rolled)
    const roundOver = state.availableDice.length === 0;

    let roundResults = null;
    if (roundOver) {
        roundResults = endRound(roomId);
    }

    return {
        bettingCards: state.bettingCards,
        playerBets: state.playerBets,
        currentTurnSocketId: getCurrentTurnSocketId(roomId),
        roundOver,
        roundResults
    };
}

function endRound(roomId) {
    if (!gameStates[roomId]) return null;

    const state = gameStates[roomId];

    // Find the winning camel (furthest from tile 0, and if tied, the one on top)
    let winningPosition = -1;
    let winningCamel = null;

    for (let pos = state.board.length - 1; pos >= 0; pos--) {
        if (state.board[pos].length > 0) {
            winningPosition = pos;
            // The camel on top is the last one in the array
            winningCamel = state.board[pos][state.board[pos].length - 1];
            break;
        }
    }

    const results = {
        winningCamel,
        winningPosition,
        playerResults: {}
    };

    // Calculate scores for each player
    for (const socketId of state.players) {
        const playerBets = state.playerBets[socketId] || [];
        let coinsWon = 0;

        for (const bet of playerBets) {
            if (bet.color === winningCamel) {
                // Correct bet: gain tokens
                coinsWon += bet.value;
            } else {
                // Wrong bet: lose 1 token
                coinsWon -= 1;
            }
        }

        state.playerCoins[socketId] += coinsWon;
        results.playerResults[socketId] = {
            bets: playerBets,
            coinsWon,
            newTotal: state.playerCoins[socketId]
        };
    }

    // Reset for next round
    state.availableDice = [...COLORS];
    state.rolledDice = [];
    state.playersWhoRolledThisRound = [];
    state.playerBets = {};

    // Reset betting cards
    COLORS.forEach((color) => {
        state.bettingCards[color] = [5, 3, 2];
    });

    // DON'T reset board - camels stay in their positions for next round

    return results;
}

function getBettingCards(roomId) {
    if (!gameStates[roomId]) return null;
    return gameStates[roomId].bettingCards;
}

function getPlayerBets(roomId) {
    if (!gameStates[roomId]) return null;
    return gameStates[roomId].playerBets;
}

module.exports = {
    initGame,
    rollDice,
    getGameState,
    resetGame,
    addPlayer,
    removePlayer,
    getCurrentTurnSocketId,
    startGame,
    getPlayerCoins,
    takeBettingCard,
    getBettingCards,
    getPlayerBets
};