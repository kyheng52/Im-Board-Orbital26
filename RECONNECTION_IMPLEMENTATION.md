# Reconnection Feature Implementation

## Overview
Implemented a 30-second reconnection grace period for disconnected players with automatic player removal after timeout.

## Features Implemented

### Backend Changes

#### 1. Game State Tracking (`backend/src/socket/gameState.js`)
- Added UID tracking: `playerUids`, `uidToSocketId`, `disconnectedPlayers`
- New functions:
  - `migratePlayerSocketId()` - Migrates all player data from old socket ID to new one
  - `markPlayerDisconnected()` - Marks player as disconnected with timestamp
  - `isPlayerDisconnected()` - Checks if player is disconnected
  - `getDisconnectedPlayer()` - Gets disconnection data
  - `clearDisconnectionTimers()` - Clears timeout and interval timers
  - `removeDisconnectedPlayer()` - Removes player completely after timeout
  - `getDisconnectedPlayers()` - Returns all disconnected players
  - `isHumanPlayer()` - Checks if player is human (not bot)

#### 2. Room Management (`backend/src/socket/rooms.js`)
- New helper functions:
  - `getPlayerBySocketId()` - Find player and room by socket ID
  - `getPlayerByUid()` - Find player by Firebase UID
  - `getRoomIdBySocketId()` - Get room ID for a socket

#### 3. Socket Handler (`backend/src/socket/index.js`)
- **Disconnect Handler**: 
  - Detects bot mode and ends game immediately if human disconnects
  - Marks player as disconnected with 30s timeout
  - Broadcasts `playerDisconnected` event with countdown
  - Sets up interval to broadcast countdown updates every 5s
  - Sets timeout to remove player after 30s
  - Handles turn advancement if disconnected player was active

- **Join Room Handler (Reconnection)**:
  - Detects if player is reconnecting by checking `disconnectedPlayers`
  - Migrates all game state from old socket ID to new socket ID
  - Preserves coins, bets, turn order, overall bets
  - Clears disconnection timers
  - Broadcasts `playerReconnected` event
  - Sends full game state to reconnected player

### Frontend Changes (`frontend/app/routes/game.tsx`)

#### 1. State Management
- Added `disconnectedPlayers` state to track disconnected players with countdown
- Added `gameEndedData` state for game termination overlay

#### 2. Socket Event Handlers
- `playerDisconnected` - Shows disconnection overlay with countdown
- `disconnectionUpdate` - Updates countdown timer every 5s
- `playerReconnected` - Removes player from disconnected list, shows notification
- `playerRemoved` - Removes player from disconnected list, shows notification
- `gameEnded` - Shows game ended overlay, navigates to home after 5s

#### 3. UI Components
- **Disconnected Players Overlay** (top-right):
  - Shows username and countdown timer
  - Warning indicator when < 10s remaining
  - Multiple players supported
  
- **Game Ended Overlay** (fullscreen):
  - Shows reason and message
  - Auto-redirects to home after 5s
  
- **Notifications**:
  - Added "reconnected" and "removed" action types

## Behavior

### Normal Multiplayer Mode
1. Player disconnects → 30s grace period starts
2. Countdown displayed to other players
3. Game continues normally
4. If player reconnects within 30s:
   - All data restored (coins, bets, turn)
   - Game continues seamlessly
5. If 30s expires:
   - Player removed from game
   - Turn advances if it was their turn
   - Game continues with remaining players

### Bot Mode (1 Human + 3 Bots)
1. If human player disconnects:
   - Game ends immediately
   - No grace period
   - Message: "The player has disconnected. Game ended."

### Edge Cases Handled
- Multiple disconnections from same player → timer resets to 30s each time
- Disconnect during player's turn → full 30s wait before auto-skipping
- All players disconnect → game ends
- Only 1 player remaining after removal → game ends
- Socket ID migration preserves all game state

## New Socket Events

### Server → Client
- `playerDisconnected` - `{uid, username, timeRemaining}`
- `disconnectionUpdate` - `{uid, timeRemaining}` (every 5s)
- `playerReconnected` - `{uid, username}`
- `playerRemoved` - `{uid, username, reason}`
- `gameEnded` - `{reason, message}`

### Client → Server
- No new events (uses existing `joinRoom` for reconnection)

## Testing Scenarios

To test the implementation:

1. **Basic Reconnection**:
   - Start a game with 2+ players
   - Close one player's browser tab
   - Other players see countdown
   - Reopen tab within 30s
   - Player rejoins with all data intact

2. **Timeout Removal**:
   - Disconnect and wait full 30s
   - Player should be removed
   - Turn should advance

3. **Bot Mode**:
   - Start bot game (1 human + 3 bots)
   - Close browser tab
   - Game should end immediately

4. **During Turn**:
   - Disconnect during your turn
   - Reconnect
   - Should still be your turn

5. **Multiple Disconnects**:
   - Disconnect, wait 15s, reconnect
   - Disconnect again immediately
   - Timer should reset to 30s

## Files Modified

### Backend
- `/backend/src/socket/gameState.js` - Core game state and reconnection logic
- `/backend/src/socket/rooms.js` - Room management helpers
- `/backend/src/socket/index.js` - Socket event handlers

### Frontend
- `/frontend/app/routes/game.tsx` - Game UI and event handlers

## Constants
- `RECONNECTION_TIMEOUT` = 30000ms (30 seconds)
- `COUNTDOWN_INTERVAL` = 5000ms (5 seconds)
