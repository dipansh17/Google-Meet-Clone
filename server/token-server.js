require("dotenv").config({ path: require("path").join(__dirname, "..", ".env.local") });

if (!globalThis.crypto?.getRandomValues) {
  globalThis.crypto = require("node:crypto").webcrypto;
}

const express = require("express");
const cors = require("cors");
const { AccessToken, RoomServiceClient } = require("livekit-server-sdk");

const app = express();
const port = process.env.PORT || process.env.TOKEN_SERVER_PORT || 3001;
const buildDirectory = require("path").join(__dirname, "..", "build");
const apiKey = process.env.LIVEKIT_API_KEY || "devkey";
const apiSecret = process.env.LIVEKIT_API_SECRET || "secret";
const liveKitUrl = process.env.LIVEKIT_URL || "";
const liveKitHost = process.env.LIVEKIT_API_HOST
  || liveKitUrl.replace(/^wss:\/\//, "https://").replace(/^ws:\/\//, "http://")
  || "http://localhost:7880";
const roomService = new RoomServiceClient(liveKitHost, apiKey, apiSecret);

app.use(cors({ origin: true }));
app.use(express.json());

const makeRoomCode = () => {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const part = (length) => Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  return `${part(3)}-${part(4)}-${part(3)}`;
};

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.post("/api/rooms/create", async (_request, response) => {
  try {
    let roomName;
    let existing;

    do {
      roomName = makeRoomCode();
      existing = await roomService.listRooms([roomName]);
    } while (existing.length > 0);

    const hostIdentity = `host-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await roomService.createRoom({
      name: roomName,
      emptyTimeout: 300,
      maxParticipants: 20,
      metadata: JSON.stringify({ hostIdentity, createdAt: Date.now() }),
    });

    const token = new AccessToken(apiKey, apiSecret, {
      identity: hostIdentity,
      name: "Meeting host",
      attributes: { role: "host", admissionStatus: "admitted" },
    });
    token.addGrant({ roomJoin: true, room: roomName, roomAdmin: true, canPublish: true, canSubscribe: true, canPublishData: true });

    response.json({ roomName, hostIdentity, token: await token.toJwt() });
  } catch (error) {
    response.status(500).json({ error: error.message || "Could not create room." });
  }
});

app.post("/api/rooms/:roomName/host-token", async (request, response) => {
  const roomName = request.params.roomName;
  const hostIdentity = String(request.body?.hostIdentity || "").trim();

  try {
    const rooms = await roomService.listRooms([roomName]);
    if (!rooms.length) return response.status(404).json({ error: "This meeting does not exist or has ended." });

    let metadata = {};
    try { metadata = JSON.parse(rooms[0].metadata || "{}"); } catch (_error) {}
    if (!hostIdentity || metadata.hostIdentity !== hostIdentity) {
      return response.status(403).json({ error: "You are not the host of this meeting." });
    }

    const token = new AccessToken(apiKey, apiSecret, {
      identity: hostIdentity,
      name: "Meeting host",
      attributes: { role: "host", admissionStatus: "admitted" },
    });
    token.addGrant({ roomJoin: true, room: roomName, roomAdmin: true, canPublish: true, canSubscribe: true, canPublishData: true });
    response.json({ token: await token.toJwt() });
  } catch (error) {
    response.status(500).json({ error: error.message || "Could not authorize host." });
  }
});

app.post("/api/rooms/check", async (request, response) => {
  const roomName = String(request.body?.roomName || "").trim().toLowerCase();

  try {
    const rooms = await roomService.listRooms([roomName]);
    if (!rooms.length) return response.status(404).json({ exists: false, error: "This meeting does not exist or has ended." });
    response.json({ exists: true, roomName });
  } catch (error) {
    response.status(500).json({ exists: false, error: error.message || "Could not verify room." });
  }
});

app.post("/api/rooms/join", async (request, response) => {
  const roomName = String(request.body?.roomName || "").trim().toLowerCase();

  try {
    const rooms = await roomService.listRooms([roomName]);
    if (!rooms.length) return response.status(404).json({ error: "This meeting does not exist or has ended." });

    const participantIdentity = `guest-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const token = new AccessToken(apiKey, apiSecret, {
      identity: participantIdentity,
      name: "Meetify Guest",
      attributes: { role: "guest", admissionStatus: "waiting" },
    });
    token.addGrant({ roomJoin: true, room: roomName, canPublish: false, canSubscribe: true, canPublishData: true });

    response.json({ token: await token.toJwt(), participantIdentity });
  } catch (error) {
    response.status(500).json({ error: error.message || "Could not join room." });
  }
});

app.post("/api/rooms/:roomName/participants/:participantIdentity/admit", async (request, response) => {
  const { roomName, participantIdentity } = request.params;

  try {
    await roomService.updateParticipant(roomName, participantIdentity, {
      attributes: { role: "guest", admissionStatus: "admitted" },
      permission: {
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
        canPublishSources: [1, 2, 3, 4],
      },
    });
    response.json({ admitted: true });
  } catch (error) {
    response.status(500).json({ error: error.message || "Could not admit participant." });
  }
});

app.post("/api/rooms/:roomName/participants/:participantIdentity/reject", async (request, response) => {
  const { roomName, participantIdentity } = request.params;

  try {
    await roomService.removeParticipant(roomName, participantIdentity);
    response.json({ rejected: true });
  } catch (error) {
    response.status(500).json({ error: error.message || "Could not reject participant." });
  }
});

app.get("/api/rooms/:roomName/participants", async (request, response) => {
  const { roomName } = request.params;

  try {
    const participants = await roomService.listParticipants(roomName);
    response.json({
      participants: participants.map((participant) => ({
        identity: participant.identity,
        name: participant.name || participant.identity,
        attributes: participant.attributes || {},
        state: participant.state,
      })),
    });
  } catch (error) {
    response.status(404).json({ participants: [], error: error.message || "Meeting not found." });
  }
});

app.get("/health", (_request, response) => {
  response.status(200).json({ status: "ok", liveKitHost });
});

app.use(express.static(buildDirectory));
app.get("/{*splat}", (_request, response) => {
  response.sendFile(require("path").join(buildDirectory, "index.html"));
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Meetify LiveKit server listening on 0.0.0.0:${port}`);
});
