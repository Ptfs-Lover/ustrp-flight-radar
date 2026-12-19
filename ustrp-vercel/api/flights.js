import { redis } from "../lib/radar.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ ok: false });
  try {
    const now = Date.now();
    await redis(["ZREMRANGEBYSCORE", "ustrp:servers", "-inf", now - 30000]);
    const ids = await redis(["ZRANGEBYSCORE", "ustrp:servers", now - 30000, "+inf"]);
    const values = ids.length ? await redis(["MGET", ...ids.map(id => "ustrp:server:" + id)]) : [];
    const snapshots = values.filter(Boolean).map(value => JSON.parse(value)).filter(s => now - s.updatedAt < 30000);
    const airports = new Map();
    for (const s of snapshots) for (const a of s.airports) airports.set(a.id, a);
    return res.status(200).json({
      ok: true, serverCount: snapshots.length,
      updatedAt: snapshots.reduce((max, s) => Math.max(max, s.updatedAt), 0),
      flights: snapshots.flatMap(s => s.flights.map(f => ({ ...f, id: s.publicId + ":" + f.id }))),
      airports: [...airports.values()],
    });
  } catch {
    return res.status(503).json({ ok: false, error: "Veri deposuna erişilemiyor." });
  }
}
