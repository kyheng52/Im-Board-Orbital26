const COLORS = ["yellow", "green", "purple", "red", "blue"];
const DICE_VALUES = [1, 1, 2, 2, 3, 3];

// Creates a deep copy of the game state so simulations do not alter the real state
function cloneState(state) {
    return {
        board: state.board.map(tile => [...tile]),
        availableDice: [...state.availableDice],
        rolledDice: [...state.rolledDice],
        players: [...state.players],
        currentTurnIndex: state.currentTurnIndex,
        playerCoins: { ...state.playerCoins },
        playerNames: { ...state.playerNames },
        bettingCards: Object.fromEntries(
            Object.entries(state.bettingCards).map(([k, v]) => [k, [...v]])
        ),
        playerBets: Object.fromEntries(
            Object.entries(state.playerBets).map(([k, v]) => [k, [...v]])
        ),
        roundStartCoins: { ...state.roundStartCoins },
        overallBets: {
            winner: state.overallBets.winner.map(b => ({ ...b })),
            loser: state.overallBets.loser.map(b => ({ ...b }))
        },
        spectatorTiles: Object.fromEntries(
            Object.entries(state.spectatorTiles || {}).map(([pos, tile]) => [pos, { ...tile }])
        )
    };
}

// Mirrors applySpectatorTileEffect in gameState.js: bumps the top camel of a stack that
// landed exactly on a spectator tile one further space, paying the tile's owner a coin.
function applySpectatorTileEffect(state, position, tile) {
    const stack = state.board[position];
    if (stack.length === 0) return;

    const bumpedCamel = stack.pop();
    state.playerCoins[tile.owner] = (state.playerCoins[tile.owner] || 0) + 1;

    const lastIndex = state.board.length - 1;
    const bumpedPos = tile.type === "oasis"
        ? Math.min(position + 1, lastIndex)
        : Math.max(position - 1, 0);

    if (tile.type === "oasis") {
        state.board[bumpedPos].push(bumpedCamel);
    } else {
        state.board[bumpedPos].unshift(bumpedCamel);
    }
}

// Returns the board position and stack index of a camel matching the given color
function findCamelPosition(board, color) {
    for (let pos = 0; pos < board.length; pos++) {
        const idx = board[pos].indexOf(color);
        if (idx !== -1) return { position: pos, stackIndex: idx };
    }
    return null;
}

// Returns true if any camel has reached the final tile on the board.
function isGameOver(board) {
    return board[board.length - 1].length > 0;
}

// Scores all round bets, resets the dice pool, and resets betting cards for the next leg.
function applyEndRound(state) {
    const ranking = [];
    for (let pos = state.board.length - 1; pos >= 0; pos--) {
        for (let i = state.board[pos].length - 1; i >= 0; i--) {
            ranking.push(state.board[pos][i]);
        }
    }
    const first = ranking[0] ?? null;
    const second = ranking[1] ?? null;

    for (const pid of state.players) {
        for (const bet of (state.playerBets[pid] || [])) {
            if (bet.color === first) {
                state.playerCoins[pid] = (state.playerCoins[pid] || 0) + bet.value;
            } else if (bet.color === second) {
                state.playerCoins[pid] = (state.playerCoins[pid] || 0) + 1;
            } else {
                state.playerCoins[pid] = (state.playerCoins[pid] || 0) - 1;
            }
        }
        state.roundStartCoins[pid] = state.playerCoins[pid] || 0;
    }

    state.availableDice = [...COLORS];
    state.rolledDice = [];
    state.playerBets = {};
    COLORS.forEach(c => { state.bettingCards[c] = [5, 3, 2, 2]; });
    state.spectatorTiles = {};
}

// Picks a random die, moves the matching camel, rewards the roller with a coin, and advances the turn.
function applyRollDice(state, playerId) {
    if (state.availableDice.length === 0) return;

    const randomIndex = Math.floor(Math.random() * state.availableDice.length);
    const selectedColor = state.availableDice[randomIndex];
    const diceValue = DICE_VALUES[Math.floor(Math.random() * DICE_VALUES.length)];

    const camelInfo = findCamelPosition(state.board, selectedColor);
    if (camelInfo) {
        const { position: currentPos, stackIndex } = camelInfo;
        const newPos = Math.min(currentPos + diceValue, state.board.length - 1);
        if (currentPos === 0) {
            const ci = state.board[0].indexOf(selectedColor);
            if (ci !== -1) {
                state.board[0].splice(ci, 1);
                state.board[newPos].push(selectedColor);
            }
        } else {
            const camelsToMove = state.board[currentPos].splice(stackIndex);
            state.board[newPos].push(...camelsToMove);
        }

        const tile = state.spectatorTiles && state.spectatorTiles[newPos];
        if (tile && newPos !== currentPos) {
            applySpectatorTileEffect(state, newPos, tile);
        }
    }

    state.availableDice.splice(randomIndex, 1);
    state.rolledDice.push(selectedColor);
    state.playerCoins[playerId] = (state.playerCoins[playerId] || 0) + 1;
    state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length;

    if (state.availableDice.length === 0 && !isGameOver(state.board)) {
        applyEndRound(state);
    }
}

function applyTakeBettingCard(state, playerId, color) {
    if (!state.bettingCards[color] || state.bettingCards[color].length === 0) return false;
    const cardValue = state.bettingCards[color].shift();
    if (!state.playerBets[playerId]) state.playerBets[playerId] = [];
    state.playerBets[playerId].push({ color, value: cardValue });
    state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length;
    return true;
}

// Simulates the rest of the round with random rolls and returns the coin change for the bot
function simulateToRoundEnd(state, botId) {
    const sim = cloneState(state);
    const startCoins = sim.playerCoins[botId] || 0;
    let steps = 0;

    while (sim.availableDice.length > 0 && !isGameOver(sim.board) && steps < 30) {
        const roller = sim.players[sim.currentTurnIndex];
        applyRollDice(sim, roller);
        steps++;
    }

    return (sim.playerCoins[botId] || 0) - startCoins;
}

// Returns a list of valid actions the current player can take this turn.
function getAvailableActions(state) {
    const actions = [];
    if (state.availableDice.length > 0) {
        actions.push({ type: 'roll' });
    }
    for (const color of COLORS) {
        if (state.bettingCards[color] && state.bettingCards[color].length > 0) {
            actions.push({ type: 'bet', color });
        }
    }
    return actions;
}

// chance the bot just picks a random legal move instead of running the numbers,
// this is basically the whole difference between easy/medium/hard bots
const MISTAKE_CHANCE = {
    easy: 0.5,
    medium: 0.2,
    hard: 0
};

// Uses Monte Carlo sampling to find the action with the highest average coin gain for the bot.
// difficulty controls how often it ignores that and just does something random instead
function selectBestAction(state, botId, difficulty = "hard", iterations = 600) {
    const actions = getAvailableActions(state);
    if (actions.length === 0) return { type: 'roll' };
    if (actions.length === 1) return actions[0];

    const mistakeChance = MISTAKE_CHANCE[difficulty] ?? 0;
    if (mistakeChance > 0 && Math.random() < mistakeChance) {
        return actions[Math.floor(Math.random() * actions.length)];
    }

    const scores = new Array(actions.length).fill(0);
    const counts = new Array(actions.length).fill(0);
    const samplesPerAction = Math.floor(iterations / actions.length);

    for (let ai = 0; ai < actions.length; ai++) {
        const action = actions[ai];
        for (let i = 0; i < samplesPerAction; i++) {
            const sim = cloneState(state);

            if (action.type === 'roll') {
                applyRollDice(sim, botId);
            } else {
                const ok = applyTakeBettingCard(sim, botId, action.color);
                if (!ok) break;
            }

            const score = simulateToRoundEnd(sim, botId);
            scores[ai] += score;
            counts[ai]++;
        }
    }

    let bestIndex = 0;
    let bestAvg = -Infinity;
    for (let i = 0; i < actions.length; i++) {
        const avg = counts[i] > 0 ? scores[i] / counts[i] : -Infinity;
        if (avg > bestAvg) {
            bestAvg = avg;
            bestIndex = i;
        }
    }

    return actions[bestIndex];
}

module.exports = { selectBestAction, cloneState };
