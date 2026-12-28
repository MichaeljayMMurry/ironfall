// IRONFALL // Protocol - Real-Time 1v1 Multiplayer Signaling & Relay Server
// Run locally or deploy to any Node.js host (Render, Railway, Fly.io, VPS):
//   cd server && npm install && npm start
// Then enter ws://localhost:8080 (or wss://your-host.example.com) in the game's Multiplayer menu.

const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = parseInt(process.env.PORT || '8080', 10);
const VALID_MAPS = ['industrial', 'desert', 'snow', 'village', 'coastal'];

const rooms = new Map(); // code -> Room
const clients = new Map(); // ws -> { id, callsign, roomCode, team, ready, mechId }

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? makeCode() : code;
}

function send(ws, payload) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(payload));
}

function publicRoomsList() {
  const list = [];
  for (const room of rooms.values()) {
    if (!room.isPublic || room.status === 'in_match') continue;
    list.push({
      code: room.code,
      name: room.name,
      mapId: room.mapId,
      hasPassword: Boolean(room.password),
      players: room.players.length,
      maxPlayers: 2,
      host: room.players[0]?.callsign || 'PILOT'
    });
  }
  return list;
}

function roomSnapshot(room) {
  return {
    code: room.code,
    name: room.name,
    mapId: room.mapId,
    isPublic: room.isPublic,
    hasPassword: Boolean(room.password),
    status: room.status,
    hostId: room.hostId,
    players: room.players.map(p => ({
      id: p.id,
      callsign: p.callsign,
      team: p.team,
      mechId: p.mechId,
      ready: p.ready
    }))
  };
}

function broadcastRoom(room, payload, excludeWs = null) {
  for (const p of room.players) {
    if (p.ws !== excludeWs) send(p.ws, payload);
  }
}

function leaveCurrentRoom(ws) {
  const c = clients.get(ws);
  if (!c || !c.roomCode) return;
  const room = rooms.get(c.roomCode);
  c.roomCode = null;
  c.ready = false;
  if (!room) return;
  room.players = room.players.filter(p => p.ws !== ws);
  if (room.players.length === 0) {
    rooms.delete(room.code);
  } else {
    room.hostId = room.players[0].id;
    room.status = 'lobby';
    broadcastRoom(room, { type: 'room_update', room: roomSnapshot(room) });
    broadcastRoom(room, { type: 'peer_left', peerId: c.id });
  }
}

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: clients.size }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('IRONFALL // Protocol WebSocket Relay Online\n');
});

const wss = new WebSocketServer({ server });

wss.on('connection', ws => {
  const client = {
    id: `p_${Math.random().toString(36).slice(2, 10)}`,
    callsign: 'PILOT',
    mechId: 'kr01',
    team: 'blue',
    ready: false,
    roomCode: null,
    ws
  };
  clients.set(ws, client);
  send(ws, { type: 'welcome', id: client.id, rooms: publicRoomsList() });

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    switch (msg.type) {
      case 'list_rooms':
        send(ws, { type: 'rooms_list', rooms: publicRoomsList() });
        break;

      case 'create_room': {
        leaveCurrentRoom(ws);
        const code = makeCode();
        client.callsign = String(msg.callsign || 'HOST').slice(0, 16).toUpperCase();
        client.mechId = String(msg.mechId || 'kr01');
        client.team = 'blue';
        client.ready = true;
        client.roomCode = code;
        const mapId = VALID_MAPS.includes(msg.mapId) ? msg.mapId : 'industrial';
        const room = {
          code,
          name: String(msg.name || `${client.callsign}'S MATCH`).slice(0, 28).toUpperCase(),
          mapId,
          isPublic: msg.isPublic !== false,
          password: msg.password ? String(msg.password).slice(0, 24) : '',
          status: 'lobby',
          hostId: client.id,
          players: [client]
        };
        rooms.set(code, room);
        send(ws, { type: 'room_joined', room: roomSnapshot(room), yourId: client.id });
        break;
      }

      case 'join_room': {
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) return send(ws, { type: 'error', message: `Room ${code} not found.` });
        if (room.players.length >= 2) return send(ws, { type: 'error', message: 'Room is full (2/2).' });
        if (room.password && room.password !== String(msg.password || '')) {
          return send(ws, { type: 'error', message: 'Incorrect room password.' });
        }
        leaveCurrentRoom(ws);
        client.callsign = String(msg.callsign || 'PILOT').slice(0, 16).toUpperCase();
        client.mechId = String(msg.mechId || 'kr01');
        client.team = room.players[0].team === 'blue' ? 'red' : 'blue';
        client.ready = false;
        client.roomCode = code;
        room.players.push(client);
        send(ws, { type: 'room_joined', room: roomSnapshot(room), yourId: client.id });
        broadcastRoom(room, { type: 'room_update', room: roomSnapshot(room) }, ws);
        break;
      }

      case 'leave_room':
        leaveCurrentRoom(ws);
        send(ws, { type: 'left_room', rooms: publicRoomsList() });
        break;

      case 'set_ready': {
        const room = rooms.get(client.roomCode);
        if (!room) return;
        client.ready = Boolean(msg.ready);
        if (msg.mechId) client.mechId = String(msg.mechId);
        broadcastRoom(room, { type: 'room_update', room: roomSnapshot(room) });
        break;
      }

      case 'start_match': {
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id) return;
        if (room.players.length < 2) {
          return send(ws, { type: 'error', message: 'Need 2 players connected to start.' });
        }
        if (!room.players.every(p => p.ready)) {
          return send(ws, { type: 'error', message: 'Both pilots must be READY.' });
        }
        room.status = 'in_match';
        broadcastRoom(room, { type: 'match_start', room: roomSnapshot(room) });
        break;
      }

      // Real-time combat packet relay (position, torso yaw, fire, hit, destruction)
      case 'state':
      case 'fire':
      case 'hit':
      case 'destruct':
      case 'chat': {
        const room = rooms.get(client.roomCode);
        if (!room) return;
        broadcastRoom(room, { ...msg, from: client.id }, ws);
        break;
      }

      default:
        break;
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(ws);
    clients.delete(ws);
  });
});

server.listen(PORT, () => {
  console.log(`IRONFALL Multiplayer Relay listening on ws://0.0.0.0:${PORT}`);
});
