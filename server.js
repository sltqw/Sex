const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_req, res) => res.json({ ok: true }));

const rooms = new Map();
const MAX_ROOM_SIZE = 8;
const cleanText = (value, max = 1000) =>
  String(value ?? "").replace(/[<>]/g, "").trim().slice(0, max);
const roomCode = () => crypto.randomBytes(3).toString("hex").toUpperCase();

function roomUsers(code) {
  const room = rooms.get(code);
  if (!room) return [];
  return [...room.values()].map(({ id, name }) => ({ id, name }));
}
function broadcastUsers(code) {
  io.to(code).emit("room:users", roomUsers(code));
}

io.on("connection", socket => {
  socket.on("room:create", ({ name } = {}, reply = () => {}) => {
    const safeName = cleanText(name, 24) || "Гость";
    let code;
    do { code = roomCode(); } while (rooms.has(code));
    rooms.set(code, new Map());
    joinRoom(socket, code, safeName, reply);
  });

  socket.on("room:join", ({ code, name } = {}, reply = () => {}) => {
    const normalized = cleanText(code, 6).toUpperCase();
    const safeName = cleanText(name, 24) || "Гость";
    if (!/^[A-F0-9]{6}$/.test(normalized)) return reply({ ok: false, error: "Проверьте код комнаты." });
    if (!rooms.has(normalized)) return reply({ ok: false, error: "Комната не найдена. Проверьте код." });
    if (rooms.get(normalized).size >= MAX_ROOM_SIZE) return reply({ ok: false, error: "В комнате уже максимум 8 участников." });
    joinRoom(socket, normalized, safeName, reply);
  });

  function joinRoom(client, code, name, reply) {
    if (client.data.room) leaveRoom(client);
    const room = rooms.get(code);
    if (!room || room.size >= MAX_ROOM_SIZE) return reply({ ok: false, error: "Не удалось войти в комнату." });
    room.set(client.id, { id: client.id, name });
    client.join(code);
    client.data.room = code;
    client.data.name = name;
    reply({ ok: true, code, users: roomUsers(code) });
    client.to(code).emit("room:peer-joined", { id: client.id, name });
    broadcastUsers(code);
  }

  socket.on("chat:message", ({ text } = {}) => {
    const code = socket.data.room;
    const message = cleanText(text, 1000);
    if (!code || !message) return;
    io.to(code).emit("chat:message", {
      id: crypto.randomUUID(), name: socket.data.name || "Гость",
      text: message, time: new Date().toISOString()
    });
  });

  socket.on("call:signal", ({ to, signal } = {}) => {
    const code = socket.data.room;
    if (!code || !to || !signal || typeof signal !== "object") return;
    const room = rooms.get(code);
    if (!room || !room.has(to)) return;
    io.to(to).emit("call:signal", { from: socket.id, signal });
  });

  socket.on("call:media", ({ audio, video } = {}) => {
    const code = socket.data.room;
    if (!code) return;
    socket.to(code).emit("call:media", { id: socket.id, audio: !!audio, video: !!video });
  });

  function leaveRoom(client) {
    const code = client.data.room;
    if (!code) return;
    client.to(code).emit("room:peer-left", { id: client.id, name: client.data.name });
    client.leave(code);
    const room = rooms.get(code);
    if (room) {
      room.delete(client.id);
      if (!room.size) rooms.delete(code);
      else broadcastUsers(code);
    }
    client.data.room = null;
  }
  socket.on("room:leave", () => leaveRoom(socket));
  socket.on("disconnect", () => leaveRoom(socket));
});

server.listen(PORT, "0.0.0.0", () => console.log(`Minimal Call listening on ${PORT}`));