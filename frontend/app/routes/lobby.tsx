import { useParams, useSearchParams } from "react-router";

export default function Lobby() {
    const {roomId} = useParams();
    const [searchParams] = useSearchParams();
    const username = searchParams.get("username");

    return (
        <div>
            <h1>Lobby</h1>
            <p>Room Code: <strong>{roomId}</strong></p>
            <p>Share this code with your friends!</p>
            <h2>Players</h2>
            <p>{username} (you)</p>
        </div>
    );
}