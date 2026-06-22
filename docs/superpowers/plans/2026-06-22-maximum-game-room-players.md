# Maximum Game Room Players Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Limit each multiplayer game room to 8 unique human players and show the 9th-and-later joiners the message `Game Room Full`.

**Architecture:** Enforce the cap in the backend room registry so every `joinRoom()` caller gets the same rule. Return a structured join result from `backend/src/socket/rooms.js`, and have the Socket.IO handler reject full-room joins before joining the socket room or adding the player to game state. The lobby UI listens for the rejection event and renders the message using the existing error-message styling; bot-game code remains unchanged and still adds exactly 3 bots.

**Tech Stack:** Node.js CommonJS backend, Socket.IO, React Router/React frontend, TypeScript frontend components.

---

## File Structure

- Modify `backend/src/socket/rooms.js`
  - Owns the `MAX_PLAYERS_PER_ROOM = 8` constant.
  - Keeps existing-player reconnects allowed.
  - Returns `{ success, isNewPlayer, error }` from `joinRoom()` instead of a bare boolean.
- Modify `backend/src/socket/index.js`
  - Handles failed join attempts before `socket.join(roomId)`.
  - Emits `joinRoomError` with `{ message: "Game Room Full" }` to the rejected socket.
  - Uses `joinResult.isNewPlayer` for existing lobby update behavior.
  - Leaves `startBotGame` and its three `addBot()` calls unchanged.
- Modify `frontend/app/routes/lobby.tsx`
  - Adds local `joinError` state.
  - Listens for `joinRoomError` and displays the message.
  - Clears the error on successful `roomUpdate`.
- Optionally modify `frontend/app/routes/game.tsx`
  - Add a listener for the same `joinRoomError` event and show `alert(message)` for a direct game-page join. This keeps behavior safe for users who land directly on `/game/:roomId`, but the main user-facing requirement is fulfilled in the lobby.

## Task 1: Backend room capacity rule

**Files:**
- Modify: `backend/src/socket/rooms.js`

- [ ] **Step 1: Replace `backend/src/socket/rooms.js` with structured join-result capacity logic**

Use this complete file content:

```js
const rooms = {};
const MAX_PLAYERS_PER_ROOM = 8;

function joinRoom(roomId, uid, username, socketId) {
    if (!rooms[roomId]) {
        rooms[roomId] = [];
    }

    const existingPlayer = rooms[roomId].find(player => player.uid === uid);
    if (existingPlayer) {
        existingPlayer.socketId = socketId;
        existingPlayer.username = username;
        return { success: true, isNewPlayer: false };
    }

    if (rooms[roomId].length >= MAX_PLAYERS_PER_ROOM) {
        return { success: false, error: "Game Room Full" };
    }

    rooms[roomId].push({ uid, username, socketId });
    return { success: true, isNewPlayer: true };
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

module.exports = { joinRoom, leaveRoom, getPlayers, MAX_PLAYERS_PER_ROOM }
```

- [ ] **Step 2: Sanity-check the backend room module exports**

Run:

```bash
node -e "const rooms = require('./backend/src/socket/rooms'); console.log(rooms.MAX_PLAYERS_PER_ROOM)"
```

Expected output:

```text
8
```

## Task 2: Backend Socket.IO rejection flow

**Files:**
- Modify: `backend/src/socket/index.js:82-104`

- [ ] **Step 1: Update the `joinRoom` socket handler to reject full rooms before socket join**

Replace the existing `socket.on("joinRoom", ({ roomId, username }) => { ... });` block at `backend/src/socket/index.js:82-133` with this block:

```js
    socket.on("joinRoom", ({ roomId, username }) => {
      const joinResult = joinRoom(roomId, socket.uid, username, socket.id);
      if (!joinResult.success) {
        socket.emit("joinRoomError", { message: joinResult.error });
        console.log(`[joinRoom] rejected roomId="${roomId}" username="${username}" reason="${joinResult.error}"`);
        return;
      }

      socket.join(roomId);
      const isNewPlayer = joinResult.isNewPlayer;
      const players = getPlayers(roomId);
      const socketsInRoom = io.sockets.adapter.rooms.get(roomId);
      console.log(`[joinRoom] roomId="${roomId}" username="${username}" isNewPlayer=${isNewPlayer} players=${JSON.stringify(players.map(p => p.username))} socketsInRoom=${JSON.stringify([...(socketsInRoom || [])])}`);

      // If is new player, broadcast to everyone in lobby to update players list
      // If reconnecting player, only update itself
      if (isNewPlayer) {
        io.to(roomId).emit("roomUpdate", { players });
      } else {
        socket.emit("roomUpdate", { players });
      }

      // Initialize game only when the first new player joins (not on reconnects)
      if (isNewPlayer && players.length === 1) {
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

      // Send overall bets
      const overallBets = getOverallBets(roomId);
      socket.emit("overallBetsUpdate", { overallBets });

      // Check if game has started and send current turn info
      const currentTurnSocketId = getCurrentTurnSocketId(roomId);
      if (currentTurnSocketId) {
        // Game is already in progress, notify this player about current turn
        socket.emit("turnUpdate", { currentTurnSocketId });
      }

      console.log(`${username} joined room ${roomId}, socketId: ${socket.id}`);
    });
```

- [ ] **Step 2: Confirm bot count was not changed**

Run:

```bash
rg -n "addBot\(roomId" backend/src/socket/index.js
```

Expected output still contains exactly these three lines:

```text
backend/src/socket/index.js:163:      addBot(roomId, 0, "Bot 1");
backend/src/socket/index.js:164:      addBot(roomId, 1, "Bot 2");
backend/src/socket/index.js:165:      addBot(roomId, 2, "Bot 3");
```

Line numbers may shift by a few lines after editing, but there must still be exactly 3 `addBot(roomId` matches.

## Task 3: Lobby full-room message

**Files:**
- Modify: `frontend/app/routes/lobby.tsx`

- [ ] **Step 1: Add local join error state**

In `frontend/app/routes/lobby.tsx`, after the existing username state:

```tsx
  const [username, setUsername] = useState("")
```

add:

```tsx
  const [joinError, setJoinError] = useState("")
```

- [ ] **Step 2: Add the join-room error handler**

Inside the lobby socket `useEffect`, after `handleRoomUpdate`, use this complete version of the handler section:

```tsx
    const handleRoomUpdate = ({ players }: { players: { username: string; socketId: string }[] }) => {
      console.log("Room update received:", players)
      setPlayers(players)
      setJoinError("")
    }

    const handleJoinRoomError = ({ message }: { message: string }) => {
      setJoinError(message)
    }
```

- [ ] **Step 3: Register and clean up the new Socket.IO event**

In the same `useEffect`, update listener registration from:

```tsx
    socket.on("roomUpdate", handleRoomUpdate)
    socket.on("startGame", handleStartGameBroadcast)
    socket.on("connect", joinCurrentRoom)
```

to:

```tsx
    socket.on("roomUpdate", handleRoomUpdate)
    socket.on("joinRoomError", handleJoinRoomError)
    socket.on("startGame", handleStartGameBroadcast)
    socket.on("connect", joinCurrentRoom)
```

Update cleanup from:

```tsx
      socket.off("roomUpdate", handleRoomUpdate)
      socket.off("startGame", handleStartGameBroadcast)
      socket.off("connect", joinCurrentRoom)
```

to:

```tsx
      socket.off("roomUpdate", handleRoomUpdate)
      socket.off("joinRoomError", handleJoinRoomError)
      socket.off("startGame", handleStartGameBroadcast)
      socket.off("connect", joinCurrentRoom)
```

- [ ] **Step 4: Render the error message in the lobby**

In `frontend/app/routes/lobby.tsx`, after the room code display section closes and before `{/* Players Section */}`, add:

```tsx
          {joinError && (
            <div className="error-message" style={{ marginBottom: "24px", textAlign: "center" }}>
              {joinError}
            </div>
          )}
```

The resulting JSX order should be: room code display, then optional error message, then players section.

## Task 4: Direct game-page join error handling

**Files:**
- Modify: `frontend/app/routes/game.tsx`

- [ ] **Step 1: Add a `joinRoomError` listener on the game page**

In `frontend/app/routes/game.tsx`, after the existing `handleRollError` function:

```tsx
    const handleRollError = ({ message }: { message: string }) => {
      alert(message)
    }
```

add:

```tsx
    const handleJoinRoomError = ({ message }: { message: string }) => {
      alert(message)
    }
```

- [ ] **Step 2: Register and clean up the game-page listener**

Update listener registration from:

```tsx
    socket.on("rollError", handleRollError)
    socket.on("coinsUpdate", handleCoinsUpdate)
```

to:

```tsx
    socket.on("rollError", handleRollError)
    socket.on("joinRoomError", handleJoinRoomError)
    socket.on("coinsUpdate", handleCoinsUpdate)
```

Update cleanup from:

```tsx
      socket.off("rollError", handleRollError)
      socket.off("coinsUpdate", handleCoinsUpdate)
```

to:

```tsx
      socket.off("rollError", handleRollError)
      socket.off("joinRoomError", handleJoinRoomError)
      socket.off("coinsUpdate", handleCoinsUpdate)
```

## Task 5: Verification

**Files:**
- Verify: `backend/src/socket/rooms.js`
- Verify: `backend/src/socket/index.js`
- Verify: `frontend/app/routes/lobby.tsx`
- Verify: `frontend/app/routes/game.tsx`

- [ ] **Step 1: Run frontend typecheck**

Run:

```bash
cd frontend && npm run typecheck
```

Expected result: command exits with status 0. If it fails because generated React Router types are missing or stale, capture the exact output and fix only errors introduced by this change.

- [ ] **Step 2: Run frontend build**

Run:

```bash
cd frontend && npm run build
```

Expected result: command exits with status 0.

- [ ] **Step 3: Run backend syntax/load check**

Run:

```bash
node -e "require('./backend/src/socket/rooms'); require('./backend/src/socket/gameState'); console.log('backend socket modules loaded')"
```

Expected output:

```text
backend socket modules loaded
```

Do not require `backend/src/socket/index.js` in this smoke test because it imports Firebase Admin configuration, which may depend on local credentials and environment.

- [ ] **Step 4: Verify room capacity behavior with a focused Node script**

Run:

```bash
node <<'NODE'
const { joinRoom, getPlayers, MAX_PLAYERS_PER_ROOM } = require('./backend/src/socket/rooms');
const roomId = `capacity-${Date.now()}`;

for (let i = 1; i <= MAX_PLAYERS_PER_ROOM; i++) {
  const result = joinRoom(roomId, `uid-${i}`, `Player ${i}`, `socket-${i}`);
  if (!result.success || !result.isNewPlayer) {
    throw new Error(`Expected player ${i} to join, got ${JSON.stringify(result)}`);
  }
}

const rejected = joinRoom(roomId, 'uid-9', 'Player 9', 'socket-9');
if (rejected.success || rejected.error !== 'Game Room Full') {
  throw new Error(`Expected 9th player rejection, got ${JSON.stringify(rejected)}`);
}

const reconnect = joinRoom(roomId, 'uid-1', 'Player 1', 'socket-1b');
if (!reconnect.success || reconnect.isNewPlayer !== false) {
  throw new Error(`Expected existing player reconnect to succeed, got ${JSON.stringify(reconnect)}`);
}

const players = getPlayers(roomId);
if (players.length !== MAX_PLAYERS_PER_ROOM) {
  throw new Error(`Expected ${MAX_PLAYERS_PER_ROOM} players, got ${players.length}`);
}

console.log('room capacity behavior verified');
NODE
```

Expected output:

```text
room capacity behavior verified
```

- [ ] **Step 5: Verify bot count is unchanged**

Run:

```bash
COUNT=$(rg -c "addBot\(roomId" backend/src/socket/index.js); test "$COUNT" -eq 3 && echo "bot count unchanged"
```

Expected output:

```text
bot count unchanged
```

- [ ] **Step 6: Review git diff**

Run:

```bash
git diff -- backend/src/socket/rooms.js backend/src/socket/index.js frontend/app/routes/lobby.tsx frontend/app/routes/game.tsx
```

Expected: diff only includes the max-player join logic and the `joinRoomError` UI handling. There should be no changes to the three `addBot()` calls.

## Self-Review Notes

- Spec coverage: The plan enforces 8 maximum unique human players, allows reconnects into full rooms, emits exactly `Game Room Full`, shows it in the lobby, and keeps 3 bots unchanged.
- Placeholder scan: No placeholder tasks remain; every code-edit step includes exact code snippets and verification commands.
- Type consistency: The backend join result uses `success`, `isNewPlayer`, and `error`; the socket event is consistently named `joinRoomError`; the frontend handler expects `{ message: string }`.
