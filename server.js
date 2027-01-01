
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  origins: '*:*'
});

const pals = new Map();

app.get('/', (req, res) => {
  res.send('Cursor Party multiplayer server is running!');
});

function updateEveryone() {
  for (const [socketId] of pals) {
    const allPals = {};

    for (const [id, pal] of pals) {
      if (id !== socketId) {
        allPals[id] = {
          x: pal.x,
          y: pal.y,
          type: pal.type
        };
      }
    }

    io.to(socketId).emit('connection_established', {
      id: socketId,
      allPals: allPals
    });
  }
}

io.on('connection', (socket) => {

  socket.emit('handshake', (clientInfo) => {
    clientInfo = clientInfo || {};

    pals.set(socket.id, {
      x: clientInfo.x ?? null,
      y: clientInfo.y ?? null,
      type: clientInfo.userType || 'default'
    });

    updateEveryone();
  });

  socket.on('motion', (data) => {
    const pal = pals.get(socket.id);
    if (!pal || !data) return;

    pal.x = data.x;
    pal.y = data.y;

    socket.broadcast.emit('motion', {
      x: data.x,
      y: data.y,
      userId: socket.id,
      userType: pal.type
    });
  });

  socket.on('transform', (data) => {
    const pal = pals.get(socket.id);
    if (!pal || !data || !data.newType) return;

    pal.type = data.newType;

    socket.broadcast.emit('transform', {
      userId: socket.id,
      newType: data.newType
    });
  });

  socket.on('disconnect', () => {
    if (pals.delete(socket.id)) {
      io.emit('departure', {
        id: socket.id
      });

      updateEveryone();
    }
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Cursor Party server listening on port ${PORT}`);
});
