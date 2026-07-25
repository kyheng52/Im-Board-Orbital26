require("dotenv").config({ quiet: true });

const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io")
const { initSocket } = require("./socket/index")
const agoraRoutes = require("./routes/agora")

const app = express();
const server = http.createServer(app);

// same origins as the socket.io cors below, just for the regular http routes
app.use(cors({
    origin: ["http://localhost:5173", "http://localhost:5174"]
}));
app.use(express.json());

app.use("/api/agora", agoraRoutes);

const io = new Server(server, {
    cors: {
        origin: ["http://localhost:5173", "http://localhost:5174"],
        methods: ["GET", "POST"]
    }
});

initSocket(io);

const PORT = 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});