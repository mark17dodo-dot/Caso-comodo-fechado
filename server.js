const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const TIME_LIMIT_SEC = 600;

app.get('/health', (req, res) => res.status(200).send('OK'));
app.use(express.static(path.join(__dirname, 'public')));

const roomState = {
  players: {},
  timeLeft: TIME_LIMIT_SEC,
  gameOver: false,
  timedOut: false,
  cluesFound: [],
  solvedPuzzles: [],
  selectedSuspect: null
};

setInterval(() => {
  const connected = Object.keys(roomState.players).length;
  if (connected !== 2 || roomState.gameOver || roomState.timedOut) return;

  roomState.timeLeft = Math.max(0, roomState.timeLeft - 1);
  if (roomState.timeLeft === 0) {
    roomState.timedOut = true;
    roomState.gameOver = true;
  }
  io.emit('timer:sync', {
    timeLeft: roomState.timeLeft,
    gameOver: roomState.gameOver,
    timedOut: roomState.timedOut
  });
}, 1000);

io.on('connection', (socket) => {
  const usedSlots = new Set(Object.values(roomState.players).map(p => p.slot));
  let slot = null;
  if (!usedSlots.has(0)) slot = 0;
  else if (!usedSlots.has(1)) slot = 1;

  if (slot === null) {
    socket.emit('room:full');
    socket.disconnect(true);
    return;
  }

  roomState.players[socket.id] = {
    slot,
    name: slot === 0 ? 'Leo (P1)' : 'Maya (P2)',
    x: slot === 0 ? 1460 : 1530,
    y: 1050
  };

  socket.emit('room:init', { slot, state: roomState });
  io.emit('lobby:sync', Object.values(roomState.players));

  socket.on('player:move', ({ x, y }) => {
    const p = roomState.players[socket.id];
    if (!p || Object.keys(roomState.players).length !== 2 || roomState.gameOver) return;
    p.x = Math.max(90, Math.min(2910, Number(x) || p.x));
    p.y = Math.max(120, Math.min(2010, Number(y) || p.y));
    socket.broadcast.emit('player:moved', { id: socket.id, slot: p.slot, x: p.x, y: p.y });
  });

  socket.on('case:progress', (patch) => {
    if (Object.keys(roomState.players).length !== 2 || roomState.gameOver) return;
    if (Array.isArray(patch.cluesFound)) {
      roomState.cluesFound = Array.from(new Set([...roomState.cluesFound, ...patch.cluesFound]));
    }
    if (Array.isArray(patch.solvedPuzzles)) {
      roomState.solvedPuzzles = Array.from(new Set([...roomState.solvedPuzzles, ...patch.solvedPuzzles]));
    }
    if (typeof patch.selectedSuspect === 'number' || patch.selectedSuspect === null) {
      roomState.selectedSuspect = patch.selectedSuspect;
    }
    io.emit('case:sync', {
      cluesFound: roomState.cluesFound,
      solvedPuzzles: roomState.solvedPuzzles,
      selectedSuspect: roomState.selectedSuspect
    });
  });

  socket.on('case:finish', ({ won }) => {
    if (!won || Object.keys(roomState.players).length !== 2 || roomState.gameOver) return;
    roomState.gameOver = true;
    io.emit('case:ended', { won: true, timeLeft: roomState.timeLeft });
  });

  socket.on('case:reset', () => {
    roomState.timeLeft = TIME_LIMIT_SEC;
    roomState.gameOver = false;
    roomState.timedOut = false;
    roomState.cluesFound = [];
    roomState.solvedPuzzles = [];
    roomState.selectedSuspect = null;
    Object.values(roomState.players).forEach((p) => {
      p.x = p.slot === 0 ? 1460 : 1530;
      p.y = 1050;
    });
    io.emit('room:reset', roomState);
  });

  socket.on('disconnect', () => {
    delete roomState.players[socket.id];
    io.emit('player:left', { id: socket.id });
    io.emit('lobby:sync', Object.values(roomState.players));
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
