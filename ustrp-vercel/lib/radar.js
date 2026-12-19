export async function redis(command) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("Redis is not configured");
  const response = await fetch(url, {
    method: "POST",
    headers: { authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok || data.error) throw new Error("Redis request failed");
  return data.result;
}

const text = (value, limit) => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").slice(0, limit);
const num = value => Number.isFinite(Number(value)) ? Number(value) : 0;
export function cleanSnapshot(body) {
  const flights = body.flights.slice(0, 80).filter(f => f && [f.x, f.y, f.z].every(v => typeof v === "number" && Number.isFinite(v))).map(f => ({
    id: text(f.id, 80), callsign: text(f.callsign || "USTRP UÇAĞI", 32),
    type: text(f.type || "Uçak", 42), x: f.x, y: f.y, z: f.z,
    altitudeFt: Math.max(0, Math.round(num(f.altitudeFt))),
    speedKt: Math.max(0, Math.round(num(f.speedKt))),
    heading: ((num(f.heading) % 360) + 360) % 360,
    nearestAirport: text(f.nearestAirport || "—", 48),
    airportDistanceNm: Math.max(0, num(f.airportDistanceNm)),
  }));
  const airports = (Array.isArray(body.airports) ? body.airports : []).slice(0, 30)
    .filter(a => a && Number.isFinite(a.x) && Number.isFinite(a.z))
    .map(a => ({ id: text(a.id, 12), name: text(a.name, 48), x: a.x, z: a.z }));
  return { updatedAt: Date.now(), flights, airports };
}
