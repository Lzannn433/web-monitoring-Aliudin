const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*", methods: ["GET","POST"] },
  transports: ['polling','websocket']
});

app.use(express.static('public'));

const MAX_DEVICE = 3;
let devices = {};
let bandwidthTimer = null;

function isLocalhost(ip) {
  return ip === '127.0.0.1' || ip === '::1';
}

function onlineCount() {
  return Object.values(devices).filter(d => d.status === 'ONLINE').length;
}

function startBandwidth() {
  if (bandwidthTimer) return;
  bandwidthTimer = setInterval(() => {
    io.emit('bandwidth', Math.floor(Math.random() * 100));
  }, 1000);
}

function stopBandwidth() {
  if (bandwidthTimer) {
    clearInterval(bandwidthTimer);
    bandwidthTimer = null;
  }
}

io.on('connection', socket => {
  const role = socket.handshake.query.dashboard === 'true' ? 'dashboard' : 'device';
  const ip = socket.handshake.address.replace('::ffff:', '');

  if (role === 'device' && isLocalhost(ip)) return;

  if (role === 'device') {
    if (!devices[ip]) {
      if (Object.keys(devices).length >= MAX_DEVICE) return socket.disconnect();
      devices[ip] = { status: 'ONLINE', count: 0 };
      io.emit('log', `📱 ${ip} ONLINE`);
    }
    devices[ip].count++;
    devices[ip].status = 'ONLINE';
  }

  if (onlineCount() > 0) startBandwidth();

  io.emit('update', devices);

  socket.on('resetDevices', () => {
    if (role === 'dashboard') {
      devices = {};
      stopBandwidth();
      io.emit('resetUI');
      io.emit('update', devices);
      io.emit('log', '🔄 RESET oleh dashboard');
    }
  });

  socket.on('disconnect', () => {
    if (role === 'device' && devices[ip]) {
      devices[ip].count--;
      if (devices[ip].count <= 0) {
        devices[ip].status = 'OFFLINE';
        io.emit('log', `❌ ${ip} OFFLINE`);
      }
    }

    if (onlineCount() === 0) stopBandwidth();

    io.emit('update', devices);
  });
});

server.listen(3000,'0.0.0.0',()=>console.log('SERVER V6 RUNNING'));
