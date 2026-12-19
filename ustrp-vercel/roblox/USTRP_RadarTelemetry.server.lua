-- Place this Script in ServerScriptService after configuring INGEST_URL
-- and the USTRP_RADAR_TOKEN secret in the Roblox Creator Dashboard.
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local INGEST_URL = "https://YOUR-WORKER.workers.dev/api/ingest"
local SECRET_NAME = "USTRP_RADAR_TOKEN"
local SEND_EVERY_SECONDS = 5

if INGEST_URL:find("YOUR-WORKER", 1, true) then
	warn("[USTRP Radar] INGEST_URL ayarlanmamış; telemetri gönderilmiyor.")
	return
end

local shared = ReplicatedStorage:WaitForChild("USTRP")
local config = require(shared:WaitForChild("Config"))
local airfields = require(shared:WaitForChild("Airfields"))

local secretOk, secretResult = pcall(function()
	return HttpService:GetSecret(SECRET_NAME):AddPrefix("Bearer ")
end)
if not secretOk then
	warn("[USTRP Radar] Roblox Secret bulunamadı: " .. tostring(secretResult))
	return
end
local authSecret = secretResult

local serverId = game.JobId
if serverId == "" then
	serverId = HttpService:GenerateGUID(false)
end

local function nearestAirfield(position)
	local nearestName = "—"
	local nearestDistance = math.huge
	for _, id in ipairs(airfields.Order) do
		local field = airfields.get(id)
		if field then
			local offset = position - field.origin
			local distanceStuds = math.sqrt(offset.X * offset.X + offset.Z * offset.Z)
			if distanceStuds < nearestDistance then
				nearestDistance = distanceStuds
				nearestName = field.icao or field.name or id
			end
		end
	end
	if nearestDistance == math.huge then
		return nearestName, 0
	end
	return nearestName, nearestDistance * config.Units.NM_PER_STUD
end

local function collectFlights()
	local flights = {}
	local folder = workspace:FindFirstChild("Aircraft")
	if not folder then
		return flights
	end

	for _, model in ipairs(folder:GetChildren()) do
		if model:IsA("Model") and model:GetAttribute("Type") and model.PrimaryPart then
			local root = model.PrimaryPart
			local callsign = model:GetAttribute("Callsign")
			if not callsign or callsign == "" then
				callsign = model.Name
			end
			local flightId = model:GetAttribute("RadarFlightId")
			if not flightId then
				flightId = HttpService:GenerateGUID(false)
				model:SetAttribute("RadarFlightId", flightId)
			end
			local speed = tonumber(model:GetAttribute("IAS")) or root.AssemblyLinearVelocity.Magnitude
			local heading = (math.deg(math.atan2(root.CFrame.LookVector.X, -root.CFrame.LookVector.Z)) + 360) % 360
			local airportName, airportDistance = nearestAirfield(root.Position)
			table.insert(flights, {
				id = flightId,
				callsign = callsign,
				type = tostring(model:GetAttribute("Type")),
				x = root.Position.X,
				y = root.Position.Y,
				z = root.Position.Z,
				heading = heading,
				altitudeFt = math.max(0, math.floor(root.Position.Y * config.Units.FT_PER_STUD + 0.5)),
				speedKt = math.max(0, math.floor(speed * config.Units.KT_PER_STUD + 0.5)),
				nearestAirport = airportName,
				airportDistanceNm = airportDistance,
			})
		end
	end
	return flights
end

local function collectAirports()
	local airports = {}
	for _, id in ipairs(airfields.Order) do
		local field = airfields.get(id)
		if field then
			table.insert(airports, {
				id = field.icao or id,
				name = field.name or id,
				x = field.origin.X,
				z = field.origin.Z,
			})
		end
	end
	return airports
end

local sending = false
local lastWarning = 0

local function sendSnapshot()
	if sending then
		return
	end
	sending = true
	local payload = {
		universeId = game.GameId,
		placeId = game.PlaceId,
		serverId = serverId,
		flights = collectFlights(),
		airports = collectAirports(),
	}

	local ok, response = pcall(function()
		return HttpService:RequestAsync({
			Url = INGEST_URL,
			Method = "POST",
			Headers = {
				["content-type"] = "application/json",
				["authorization"] = authSecret,
			},
			Body = HttpService:JSONEncode(payload),
		})
	end)

	if (not ok or not response.Success) and os.clock() - lastWarning >= 60 then
		lastWarning = os.clock()
		warn("[USTRP Radar] Siteye uçuş verisi gönderilemedi:", ok and response.StatusCode or response)
	end
	sending = false
end

task.spawn(function()
	while true do
		sendSnapshot()
		task.wait(SEND_EVERY_SECONDS)
	end
end)
