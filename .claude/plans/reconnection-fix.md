# Reconnection Fix Implementation Plan

## Problem Analysis

### Current Issues
1. **Socket ID mismatch on reconnect**: When a player disconnects and reconnects, they get a new `socket.id`, but all game state (`playerCoins`, `playerBets`, `players` array) is keyed by the old socket ID
2. **Game freezes**: If a player disconnects during their turn, the game waits indefinitely for the old socket ID to act
3. **No timeout mechanism**: No automatic turn skip or player removal after disconnection
4. **Lost state**: Reconnecting players lose their coins, bets, and position in turn order

### Requirements
1. 30-second reconnection grace period
2. After timeout: remove player entirely (lose all coins/bets)
3. During grace period on their turn: wait full 30s before auto-skipping
4. Show countdown timer to other players
5. Bot mode: if human player disconnects, end game immediately
6. Multiple disconnects: reset timer to 30s each time

## Architecture Approach

### 1. Track Players by Firebase UID Instead of Socket ID

**Current structure:**
- `rooms.js`: tracks `{uid, username, socketId}` ✓ (already has UID)
- `gameState.js`: tracks everything by `socketId` ✗ (problematic)

**Solution:**
- Add UID tracking to game state
- Create a mapping layer: `socketIdToUid` and `uidToSocketId`
- Keep existing keys (socketId) for backwards compatibility during migration
- Add helper functions to resolve current socketId from UID

### 2. Disconnection State Tracking

Add to `gameState.js`:
```javascript
disconnectedPlayers: {
  // Map of uid -> {socketId (old), username, disconnectTime, timeoutId}
}
```

### 3. Socket Event Flow

#### On Disconnect (`socket.on("disconnect")`):
1. Find player's UID from `rooms` registry
2. If in bot mode and it's the human player → emit `gameEnded` to room
3. Otherwise:
   - Move player data to `disconnectedPlayers` with timestamp
   - Set 30s timeout timer
   - Broadcast `playerDisconnected` event with {uid, username, timeRemaining: 30}
   - If it was their turn: keep turn index, start turn timeout

#### On Reconnect (`socket.on("joinRoom")`):
1. Check if UID exists in `disconnectedPlayers`
2. If yes (reconnecting):
   - Clear the timeout timer
   - Migrate all game state from old socketId to new socketId:
     - Update `players` array
     - Migrate `playerCoins[oldSocketId]` → `playerCoins[newSocketId]`
     - Migrate `playerBets[oldSocketId]` → `playerBets[newSocketId]`
     - Migrate `playerNames[oldSocketId]` → `playerNames[newSocketId]`
     - Update `overallBets` arrays (replace socketId in bet objects)
   - Remove from `disconnectedPlayers`
   - Broadcast `playerReconnected` event
   - Send full game state to reconnected player
   - If it was their turn: emit `turnUpdate`

#### On Timeout (30s expires):
1. Remove player completely:
   - Remove from `players` array
   - Delete their coins, bets, names
   - Remove their overall bets
   - Remove from `disconnectedPlayers`
2. If it was their turn: advance to next player
3. Adjust `currentTurnIndex` if needed (account for removed player)
4. Broadcast `playerRemoved` event with {uid, username, reason: "timeout"}
5. Check if game should end (not enough players)

### 4. Frontend Updates

Add to `game.tsx`:
- State for disconnected players: `disconnectedPlayers: {uid: {username, timeRemaining}}`
- Socket listener for `playerDisconnected`, `playerReconnected`, `playerRemoved`, `gameEnded`
- Visual indicator overlay showing disconnected players with countdown
- Update player list to show "Reconnecting..." status

Add to `lobby.tsx`:
- Handle `gameEnded` event (show message, navigate back to home)

### 5. New Backend Functions

In `gameState.js`:
```javascript
- migratePlayerSocketId(roomId, oldSocketId, newSocketId)
- markPlayerDisconnected(roomId, uid, oldSocketId)
- handlePlayerReconnect(roomId, uid, newSocketId)
- removeDisconnectedPlayer(roomId, uid)
- getDisconnectedPlayers(roomId)
- isPlayerDisconnected(roomId, uid)
```

In `rooms.js`:
```javascript
- getPlayerBySocketId(socketId) // returns {uid, username, roomId}
- getPlayerByUid(roomId, uid)
```

### 6. New Socket Events

**Server → Client:**
- `playerDisconnected` - {uid, username, timeRemaining}
- `playerReconnected` - {uid, username}
- `playerRemoved` - {uid, username, reason}
- `gameEnded` - {reason, message}
- `disconnectionUpdate` - {uid, timeRemaining} (periodic updates every 5s)

**Client → Server:**
- (none new, handled in existing `joinRoom`)

### 7. Timer Management

- Use `setTimeout` for 30s timeout
- Store `timeoutId` in `disconnectedPlayers` so it can be cleared on reconnect
- Send periodic updates (every 5s) with remaining time via `disconnectionUpdate` event
- Use `setInterval` to broadcast countdown updates

## Implementation Order

1. **Add UID tracking to gameState** (addPlayer, initGame modifications)
2. **Create helper functions** (migrate, mark disconnected, etc.)
3. **Update disconnect handler** in `index.js`
4. **Update joinRoom handler** to detect and handle reconnections
5. **Add timeout logic** with player removal
6. **Add frontend listeners** and UI indicators
7. **Test scenarios**:
   - Disconnect during own turn
   - Disconnect during other's turn
   - Reconnect before timeout
   - Timeout expires
   - Bot mode disconnect
   - Multiple disconnects/reconnects

## Files to Modify

### Backend:
- `/backend/src/socket/gameState.js` - Add disconnection tracking, migration functions
- `/backend/src/socket/rooms.js` - Add helper to get player by socketId
- `/backend/src/socket/index.js` - Update disconnect/joinRoom handlers

### Frontend:
- `/frontend/app/routes/game.tsx` - Add disconnection UI and event handlers
- `/frontend/app/routes/lobby.tsx` - Handle game ended event

## Edge Cases to Handle

1. Player disconnects, timeout expires, then they try to reconnect → treat as new player (rejected or spectator)
2. Player disconnects twice within 30s → reset timer each time
3. All players disconnect → game should be cleaned up
4. Bot's turn when human disconnects in bot mode → end immediately, don't wait for bot
5. Player A disconnects, Player B disconnects while A is in grace period → track both independently
6. Round ends while player is disconnected → they miss round rewards, but stay in game if they reconnect
7. Game ends while player is disconnected → remove them from final standings? Or show their last known coins?

## Testing Checklist

- [ ] Single player disconnect/reconnect preserves coins and bets
- [ ] Disconnect during own turn, reconnect, can continue
- [ ] Disconnect timeout removes player and advances turn
- [ ] Bot mode human disconnect ends game immediately
- [ ] Multiple disconnects reset timer
- [ ] UI shows countdown correctly
- [ ] Reconnected player sees current game state
- [ ] Turn order preserved after migration
- [ ] Overall bets preserved through reconnection
