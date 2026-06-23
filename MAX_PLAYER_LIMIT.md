# Maximum Player Limit Implementation

## Summary
Added a maximum limit of 8 players per game room.

## Changes Made

### Backend (`backend/src/socket/index.js`)

1. **Added constant:**
   ```javascript
   const MAX_PLAYERS_PER_ROOM = 8;
   ```

2. **Added validation in `joinRoom` handler (line 144-155):**
   - Before allowing a new player to join, checks if room already has 8 players
   - Existing players (reconnecting) are allowed regardless of count
   - New players are rejected if room is full
   - Emits `joinError` event with error message

3. **Logic:**
   ```javascript
   if (!existingPlayer && currentPlayers.length >= MAX_PLAYERS_PER_ROOM) {
     console.log(`[JOIN REJECTED] Room ${roomId} is full`);
     socket.emit("joinError", {
       message: `Room is full. Maximum ${MAX_PLAYERS_PER_ROOM} players allowed.`
     });
     return;
   }
   ```

### Frontend (`frontend/app/routes/lobby.tsx`)

1. **Added `joinError` event handler:**
   - Listens for `joinError` event from backend
   - Displays error message in alert dialog
   - Redirects user back to home page

2. **Handler implementation:**
   ```javascript
   const handleJoinError = ({ message }: { message: string }) => {
     console.error("Join error:", message)
     alert(message)
     navigate("/home")
   }
   ```

## Behavior

### When Room Has < 8 Players:
- ✅ New players can join normally
- ✅ Room shows updated player list
- ✅ Game can start when ready

### When Room Has 8 Players:
- ❌ 9th player attempting to join is rejected
- 📢 User sees alert: "Room is full. Maximum 8 players allowed."
- 🔙 User is redirected to home page
- 📝 Backend logs: `[JOIN REJECTED] Room {roomId} is full (8/8 players)`

### Reconnection (Important):
- ✅ Existing players can always reconnect, even if room appears "full"
- This prevents players from being locked out after disconnection
- Check uses `existingPlayer` to identify reconnecting users by UID

## Testing

To test the 8-player limit:

1. **Create a room** and note the room code
2. **Open 8 browser windows** (incognito/private)
3. **Join the room with 8 different accounts**
4. **Try to join with a 9th player** → Should see "Room is full" error
5. **Disconnect one player** (close window)
6. **Try to join with 9th player again** → Should still be rejected (disconnected player counts until timeout)
7. **Reconnect the disconnected player** → Should work (reconnection allowed)

## Files Modified

- ✅ `/backend/src/socket/index.js` - Added MAX_PLAYERS_PER_ROOM constant and validation
- ✅ `/frontend/app/routes/lobby.tsx` - Added joinError handler

## Notes

- The limit is enforced at the socket connection level before player data is added
- Disconnected players still count toward the limit during their 30s grace period
- Bot mode (1 human + 3 bots) counts bots toward the 8-player limit
- The check happens BEFORE adding the player to prevent race conditions
