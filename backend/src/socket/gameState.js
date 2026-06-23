const gameStates = {};

const COLORS = ["yellow", "green", "purple", "red", "blue"];
const DICE_VALUES = [1, 1, 2, 2, 3, 3];
const BOT_PREFIX = "bot_";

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
        bettingCards[color] = [5, 3, 2, 2]; // Available cards for each color
    });

    gameStates[roomId] = {
        board, // Array of positions, each position is array of camels (bottom to top)
        availableDice: [...COLORS],
        rolledDice: [],
        players: [], // Array of player socketIds
        currentTurnIndex: 0, // Index into players array
        playerCoins: {}, // Map of socketId -> coin count
        playerNames: {}, // Map of socketId -> username
        bettingCards, // Map of color -> array of available card values [5, 3, 2]
        playerBets: {}, // Map of socketId -> array of {color, value} bets taken this round
        roundStartCoins: {}, // Snapshot of coins at the start of each round
        overallBets: { winner: [], loser: [] }, // Permanent bets on overall race winner/loser
        playerUids: {}, // Map of socketId -> Firebase UID
        uidToSocketId: {}, // Map of Firebase UID -> current socketId
        disconnectedPlayers: {} // Map of uid -> {socketId (old), username, disconnectTime, timeoutId, intervalId}
    };
}

function addPlayer(roomId, socketId, username, uid = null) {
    if (!gameStates[roomId]) return;
    if (!gameStates[roomId].players.includes(socketId)) {
        gameStates[roomId].players.push(socketId);
        gameStates[roomId].playerCoins[socketId] = 3; // Start with 3 coins
        gameStates[roomId].roundStartCoins[socketId] = 3;
        gameStates[roomId].playerNames[socketId] = username;
        if (uid) {
            gameStates[roomId].playerUids[socketId] = uid;
            gameStates[roomId].uidToSocketId[uid] = socketId;
        }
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

    // Check if there are dice left to roll this leg
    if (state.availableDice.length === 0) {
        return { error: "No dice left to roll this leg" };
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

    // Move to next player's turn
    state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length;

    // Reward the roller with 1 coin
    state.playerCoins[socketId] += 1;

    // Check win condition: any camel at or beyond the last tile
    const gameOver = state.board[state.board.length - 1].length > 0;

    // Check if round is over (all dice rolled)
    const roundOver = state.availableDice.length === 0;

    let roundResults = null;
    if (roundOver || gameOver) {
        roundResults = endRound(roomId);
    }

    let gameResults = null;
    if (gameOver) {
        gameResults = endGame(roomId);
    }

    return {
        color: selectedColor,
        value: diceValue,
        board: state.board,
        availableDice: state.availableDice,
        rolledDice: state.rolledDice,
        currentTurnSocketId: getCurrentTurnSocketId(roomId),
        roundOver,
        roundResults,
        gameOver,
        gameResults,
        actorId: socketId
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
        roundResults,
        actorId: socketId,
        cardColor: color
    };
}

function takeOverallBet(roomId, socketId, type, color) {
    if (!gameStates[roomId]) return null;
    const state = gameStates[roomId];

    if (getCurrentTurnSocketId(roomId) !== socketId) {
        return { error: "Not your turn" };
    }
    if (type !== "winner" && type !== "loser") {
        return { error: "Invalid bet type" };
    }
    if (!COLORS.includes(color)) {
        return { error: "Invalid color" };
    }

    state.overallBets[type].push({ socketId, color });
    state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length;

    return {
        overallBets: state.overallBets,
        currentTurnSocketId: getCurrentTurnSocketId(roomId)
    };
}

function getOverallBets(roomId) {
    if (!gameStates[roomId]) return null;
    return gameStates[roomId].overallBets;
}

function endGame(roomId) {
    if (!gameStates[roomId]) return null;
    const state = gameStates[roomId];

    // Build full camel ranking from the board
    const camelRanking = [];
    for (let pos = state.board.length - 1; pos >= 0; pos--) {
        for (let i = state.board[pos].length - 1; i >= 0; i--) {
            camelRanking.push(state.board[pos][i]);
        }
    }

    const overallWinner = camelRanking[0] ?? null;
    const overallLoser = camelRanking[camelRanking.length - 1] ?? null;
    const OVERALL_PAYOUTS = [8, 5, 3, 2, 1];

    // Score overall winner bets in placement order
    let correctWinnerCount = 0;
    for (const bet of state.overallBets.winner) {
        if (bet.color === overallWinner) {
            state.playerCoins[bet.socketId] += OVERALL_PAYOUTS[correctWinnerCount] ?? 1;
            correctWinnerCount++;
        } else {
            state.playerCoins[bet.socketId] -= 1;
        }
    }

    // Score overall loser bets in placement order
    let correctLoserCount = 0;
    for (const bet of state.overallBets.loser) {
        if (bet.color === overallLoser) {
            state.playerCoins[bet.socketId] += OVERALL_PAYOUTS[correctLoserCount] ?? 1;
            correctLoserCount++;
        } else {
            state.playerCoins[bet.socketId] -= 1;
        }
    }

    // Sort players by coins descending
    const playerStandings = state.players
        .map(socketId => ({
            socketId,
            username: state.playerNames[socketId],
            coins: state.playerCoins[socketId]
        }))
        .sort((a, b) => b.coins - a.coins);

    return {
        winningCamel: overallWinner,
        losingCamel: overallLoser,
        playerStandings
    };
}

function endRound(roomId) {
    if (!gameStates[roomId]) return null;

    const state = gameStates[roomId];

    // Build full camel ranking: furthest position first, top of stack first within a tile
    const ranking = [];
    for (let pos = state.board.length - 1; pos >= 0; pos--) {
        for (let i = state.board[pos].length - 1; i >= 0; i--) {
            ranking.push(state.board[pos][i]);
        }
    }
    const firstPlace = ranking[0] ?? null;
    const secondPlace = ranking[1] ?? null;

    const results = {
        winningCamel: firstPlace,
        winningPosition: firstPlace ? state.board.findIndex(tile => tile.includes(firstPlace)) : -1,
        playerResults: {}
    };

    // Calculate scores for each player
    for (const socketId of state.players) {
        const playerBets = state.playerBets[socketId] || [];
        let betCoins = 0;

        for (const bet of playerBets) {
            if (bet.color === firstPlace) {
                betCoins += bet.value;   // 1st place: full card value
            } else if (bet.color === secondPlace) {
                betCoins += 1;           // 2nd place: earn 1
            } else {
                betCoins -= 1;           // 3rd–5th place: lose 1
            }
        }

        state.playerCoins[socketId] += betCoins;
        const totalGained = state.playerCoins[socketId] - (state.roundStartCoins[socketId] || 0);
        results.playerResults[socketId] = {
            bets: playerBets,
            coinsWon: totalGained,
            newTotal: state.playerCoins[socketId]
        };
        // Snapshot for next round
        state.roundStartCoins[socketId] = state.playerCoins[socketId];
    }

    // Reset for next round
    state.availableDice = [...COLORS];
    state.rolledDice = [];
    state.playerBets = {};

    // Reset betting cards
    COLORS.forEach((color) => {
        state.bettingCards[color] = [5, 3, 2, 2];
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

function addBot(roomId, botIndex, botName) {
    if (!gameStates[roomId]) return null;
    const botId = `${BOT_PREFIX}${botIndex}`;
    if (!gameStates[roomId].players.includes(botId)) {
        gameStates[roomId].players.push(botId);
        gameStates[roomId].playerCoins[botId] = 3;
        gameStates[roomId].roundStartCoins[botId] = 3;
        gameStates[roomId].playerNames[botId] = botName;
    }
    return botId;
}

function isBotTurn(roomId) {
    const currentId = getCurrentTurnSocketId(roomId);
    return currentId !== null && currentId.startsWith(BOT_PREFIX);
}

function migratePlayerSocketId(roomId, oldSocketId, newSocketId, uid) {
    if (!gameStates[roomId]) return false;
    const state = gameStates[roomId];

    // Update players array
    const playerIndex = state.players.indexOf(oldSocketId);
    if (playerIndex !== -1) {
        state.players[playerIndex] = newSocketId;
    }

    // Migrate player data
    if (state.playerCoins[oldSocketId] !== undefined) {
        state.playerCoins[newSocketId] = state.playerCoins[oldSocketId];
        delete state.playerCoins[oldSocketId];
    }

    if (state.playerNames[oldSocketId] !== undefined) {
        state.playerNames[newSocketId] = state.playerNames[oldSocketId];
        delete state.playerNames[oldSocketId];
    }

    if (state.roundStartCoins[oldSocketId] !== undefined) {
        state.roundStartCoins[newSocketId] = state.roundStartCoins[oldSocketId];
        delete state.roundStartCoins[oldSocketId];
    }

    if (state.playerBets[oldSocketId] !== undefined) {
        state.playerBets[newSocketId] = state.playerBets[oldSocketId];
        delete state.playerBets[oldSocketId];
    }

    // Migrate overall bets
    state.overallBets.winner.forEach(bet => {
        if (bet.socketId === oldSocketId) bet.socketId = newSocketId;
    });
    state.overallBets.loser.forEach(bet => {
        if (bet.socketId === oldSocketId) bet.socketId = newSocketId;
    });

    // Update UID mappings
    if (state.playerUids[oldSocketId] !== undefined) {
        delete state.playerUids[oldSocketId];
    }
    state.playerUids[newSocketId] = uid;
    state.uidToSocketId[uid] = newSocketId;

    return true;
}

function markPlayerDisconnected(roomId, uid, socketId, username) {
    if (!gameStates[roomId]) return null;
    const state = gameStates[roomId];

    state.disconnectedPlayers[uid] = {
        socketId,
        username,
        disconnectTime: Date.now(),
        timeoutId: null,
        intervalId: null
    };

    return state.disconnectedPlayers[uid];
}

function isPlayerDisconnected(roomId, uid) {
    if (!gameStates[roomId]) return false;
    return gameStates[roomId].disconnectedPlayers[uid] !== undefined;
}

function getDisconnectedPlayer(roomId, uid) {
    if (!gameStates[roomId]) return null;
    return gameStates[roomId].disconnectedPlayers[uid] || null;
}

function clearDisconnectionTimers(roomId, uid) {
    if (!gameStates[roomId] || !gameStates[roomId].disconnectedPlayers[uid]) return;

    const disconnected = gameStates[roomId].disconnectedPlayers[uid];
    if (disconnected.timeoutId) {
        clearTimeout(disconnected.timeoutId);
    }
    if (disconnected.intervalId) {
        clearInterval(disconnected.intervalId);
    }
}

function removeDisconnectedPlayer(roomId, uid) {
    if (!gameStates[roomId]) return null;
    const state = gameStates[roomId];

    const disconnected = state.disconnectedPlayers[uid];
    if (!disconnected) return null;

    // Clear timers
    clearDisconnectionTimers(roomId, uid);

    const oldSocketId = disconnected.socketId;
    const username = disconnected.username;

    // Find player index for turn adjustment
    const playerIndex = state.players.indexOf(oldSocketId);

    // Remove from players array
    if (playerIndex !== -1) {
        state.players.splice(playerIndex, 1);

        // Adjust current turn index if necessary
        if (state.currentTurnIndex >= state.players.length && state.players.length > 0) {
            state.currentTurnIndex = 0;
        } else if (state.currentTurnIndex > playerIndex) {
            state.currentTurnIndex--;
        }
    }

    // Remove player data
    delete state.playerCoins[oldSocketId];
    delete state.playerNames[oldSocketId];
    delete state.roundStartCoins[oldSocketId];
    delete state.playerBets[oldSocketId];
    delete state.playerUids[oldSocketId];
    delete state.uidToSocketId[uid];

    // Remove overall bets
    state.overallBets.winner = state.overallBets.winner.filter(bet => bet.socketId !== oldSocketId);
    state.overallBets.loser = state.overallBets.loser.filter(bet => bet.socketId !== oldSocketId);

    // Remove from disconnected players
    delete state.disconnectedPlayers[uid];

    return { uid, username, oldSocketId, playerIndex };
}

function getDisconnectedPlayers(roomId) {
    if (!gameStates[roomId]) return {};
    return gameStates[roomId].disconnectedPlayers;
}

function isHumanPlayer(socketId) {
    return !socketId.startsWith(BOT_PREFIX);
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
    getPlayerBets,
    takeOverallBet,
    getOverallBets,
    addBot,
    isBotTurn,
    migratePlayerSocketId,
    markPlayerDisconnected,
    isPlayerDisconnected,
    getDisconnectedPlayer,
    clearDisconnectionTimers,
    removeDisconnectedPlayer,
    getDisconnectedPlayers,
    isHumanPlayer
};