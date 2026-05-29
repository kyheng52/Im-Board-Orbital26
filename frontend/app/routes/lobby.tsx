import { useEffect, useState, useRef } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router";
import socket from "../socket";
import ProtectedRoute from "~/protectedRoute";

export default function Lobby() {
    const {roomId} = useParams();
    const [searchParams] = useSearchParams();
    const username = searchParams.get("username");
    const navigate = useNavigate();
    const [players, setPlayers] = useState<{ username: string; socketId: string }[]>([]);

    const hasJoined = useRef(false);

    useEffect(() => {
        const handleRoomUpdate = ({ players }: { players: { username: string; socketId: string }[] }) => {
            setPlayers(players);
        };
        //When server sends a roomUpdate event, update the players state with the new list

        const handleStartGameBroadcast = () => {
            navigate(`/game/${roomId}?username=${username}`);
        };
        //When server broadcasts startGame, navigate all players to the game page

        const joinCurrentRoom = () => {
            socket.emit("joinRoom", { roomId, username });
        };
        //emits joinRoom to the server with the player's roomId and username

        if (!hasJoined.current) {
            hasJoined.current = true;
            joinCurrentRoom();
            socket.on("connect", joinCurrentRoom);
        }
        //If player has not joined, mark them as joined, and emits joinRoom to the server
        //If socket disconnects and reconnects, automatically rejoin the room

        socket.on("roomUpdate", handleRoomUpdate);
        socket.on("startGame", handleStartGameBroadcast);

        return () => {
            socket.off("connect", joinCurrentRoom);
            socket.off("roomUpdate", handleRoomUpdate);
            socket.off("startGame", handleStartGameBroadcast);
        };
    }, []);

    function handleStartGame() {
        //Emit startGame to server so it broadcasts to all players in the room
        socket.emit("startGame", { roomId });
    }

    return (
        <ProtectedRoute>
            <div>
                <h1>Lobby</h1>
                <p>Room Code: <strong>{roomId}</strong></p>
                <p>Share this code with your friends!</p>
                <h2>Players</h2>
                {players.map((player, index) => (
                    <p key={index}>{player.username}</p>
                ))}
                <button onClick={handleStartGame}>Start Game</button>
            </div>
        </ProtectedRoute>
    );
}