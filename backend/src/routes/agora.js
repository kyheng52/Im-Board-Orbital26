const express = require("express");
const { RtcTokenBuilder, RtcRole } = require("agora-token");
const admin = require("../firebaseAdmin");

const router = express.Router();

const APP_ID = process.env.AGORA_APP_ID;
const APP_CERTIFICATE = process.env.AGORA_APP_CERTIFICATE;

// how long a token stays valid for, in seconds. an hour felt like a safe bet,
// client refetches a new one before this runs out
const TOKEN_LIFETIME = 3600;

// GET /api/agora/token?roomId=xyz
// gives back a fresh agora token for the given room so the frontend can join the voice channel.
// the room id doubles as the agora channel name, keeps things simple.
router.get("/token", async (req, res) => {
  if (!APP_ID || !APP_CERTIFICATE) {
    // most likely someone forgot to fill in the certificate in .env
    console.log("AGORA_APP_ID or AGORA_APP_CERTIFICATE missing, cant make a token");
    return res.status(500).json({ error: "Voice chat is not set up on the server yet" });
  }

  const roomId = req.query.roomId;
  if (!roomId) {
    return res.status(400).json({ error: "roomId is required" });
  }

  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing auth token" });
  }

  try {
    const idToken = authHeader.slice("Bearer ".length);
    const decoded = await admin.auth().verifyIdToken(idToken);
    const uid = decoded.uid;

    const now = Math.floor(Date.now() / 1000);
    const privilegeExpireTime = now + TOKEN_LIFETIME;

    // using the firebase uid as the agora account so we don't need to keep a
    // separate mapping of user -> numeric agora id anywhere
    const token = RtcTokenBuilder.buildTokenWithUserAccount(
      APP_ID,
      APP_CERTIFICATE,
      roomId,
      uid,
      RtcRole.PUBLISHER,
      privilegeExpireTime,
      privilegeExpireTime
    );

    res.json({
      token,
      appId: APP_ID,
      uid,
      channel: roomId
    });
  } catch (err) {
    console.log("failed to build agora token:", err.message);
    res.status(401).json({ error: "Invalid auth token" });
  }
});

module.exports = router;
