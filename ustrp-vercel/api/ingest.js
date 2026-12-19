import { timingSafeEqual, randomUUID } from "node:crypto";
import { redis, cleanSnapshot } from "../lib/radar.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const expected = process.env.RADAR_TOKEN;
  const actual = String(req.headers.authorization || "");
  const wanted = expected ? "Bearer " + expected : "";
  if (!wanted || Buffer.byteLength(actual) !== Buffer.byteLength(wanted) ||
      !timingSafeEqual(Buffer.from(actual), Buffer.from(wanted))) {
    return res.status(401).json({ ok: false });
  }
  const body = req.body;
  if (!body || String(body.universeId) !== "10788857008" ||
      typeof body.serverId !== "string" || !body.serverId || body.serverId.length > 100 ||
      !Array.isArray(body.flights)) return res.status(400).json({ ok: false });
  try {
    const snapshot = cleanSnapshot(body);
    // Keep a public identifier stable for the lifetime of this server.
    const key = "ustrp:server:" + body.serverId;
    const previous = await redis(["GET", key]);
    snapshot.publicId = previous ? JSON.parse(previous).publicId : randomUUID();
    await redis(["SET", key, JSON.stringify(snapshot), "EX", 30]);
    await redis(["ZADD", "ustrp:servers", snapshot.updatedAt, body.serverId]);
    return res.status(200).json({ ok: true, received: snapshot.flights.length });
  } catch {
    return res.status(503).json({ ok: false, error: "Veri deposuna erişilemiyor." });
  }
}
