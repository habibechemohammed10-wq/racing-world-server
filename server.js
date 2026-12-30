
const http = require("http");
const WebSocket = require("ws");
const crypto = require("crypto");

const server = http.createServer(function(req, res) {
    res.writeHead(200, {
        "Content-Type": "text/plain"
    });
    res.end("RACING WORLD ONLINE SERVER IS ONLINE!");
});

const wss = new WebSocket.Server({
    server: server
});

const players = new Map();
const rooms = new Map();

function send(ws, data) {
    if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(data));
    }
}

function broadcastRoom(roomId, data) {
    const room = rooms.get(roomId);

    if (!room) return;

    room.forEach(function(id) {
        const player = players.get(id);

        if (player) {
            send(player.ws, data);
        }
    });
}

wss.on("connection", function(ws) {

    const id = "RW" +
        crypto.randomBytes(5).toString("hex").toUpperCase();

    players.set(id, {
        ws: ws,
        name: "Player",
        room: null
    });

    send(ws, {
        type: "welcome",
        playerId: id,
        message: "Welcome to Racing World Online"
    });

    ws.on("message", function(raw) {

        let msg;

        try {
            msg = JSON.parse(raw.toString());
        } catch (e) {
            send(ws, {
                type: "error",
                message: "Invalid message"
            });
            return;
        }

        const player = players.get(id);

        if (!player) return;

        if (msg.type === "setName") {

            if (typeof msg.name !== "string") return;

            player.name = msg.name.substring(0, 20);

            send(ws, {
                type: "profile",
                playerId: id,
                name: player.name
            });
        }

        if (msg.type === "joinRoom") {

            const roomId = String(
                msg.roomId || "ROOM1"
            ).substring(0, 20);

            if (player.room) {
                const oldRoom = rooms.get(player.room);

                if (oldRoom) {
                    oldRoom.delete(id);
                }
            }

            if (!rooms.has(roomId)) {
                rooms.set(roomId, new Set());
            }

            rooms.get(roomId).add(id);

            player.room = roomId;

            broadcastRoom(roomId, {
                type: "playerJoined",
                playerId: id,
                name: player.name
            });
        }

        if (msg.type === "chat") {

            if (!player.room) return;

            const message = String(
                msg.message || ""
            ).substring(0, 300);

            if (!message.trim()) return;

            broadcastRoom(player.room, {
                type: "chat",
                playerId: id,
                name: player.name,
                message: message
            });
        }

        if (msg.type === "ping") {
            send(ws, {
                type: "pong"
            });
        }

    });

    ws.on("close", function() {

        const player = players.get(id);

        if (player && player.room) {

            const roomId = player.room;
            const room = rooms.get(roomId);

            if (room) {

                room.delete(id);

                broadcastRoom(roomId, {
                    type: "playerLeft",
                    playerId: id
                });

                if (room.size === 0) {
                    rooms.delete(roomId);
                }
            }
        }

        players.delete(id);

    });

});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", function() {
    console.log(
        "RACING WORLD ONLINE SERVER RUNNING ON PORT " + PORT
    );
});
