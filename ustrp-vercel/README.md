# USTRP Flight Radar

Vercel üzerinde çalışan uçuş takip sitesi. API, Upstash Redis üzerinden Roblox sunucularının son uçuş bilgilerini toplar. Veriler 30 saniye sonra güncelliğini yitirir.

## Yayınlama

1. Bu klasörü bir Git deposuna ekleyip Vercel'de **Add New → Project** ile içe aktar. Framework olarak **Other** seç.
2. Projenin **Storage** bölümünden Upstash Redis oluştur ve projeye bağla. Ücretsiz plan mevcutsa onu seç. Bağlantı değişkenleri Vercel tarafından eklenir.
3. Vercel projesinin Environment Variables bölümüne `RADAR_TOKEN` adlı güçlü, rastgele bir değer ekle. Aynı değeri Roblox Creator Dashboard'da `USTRP_RADAR_TOKEN` adlı Secret olarak tanımla. Secret için izin verilen alan adı olarak yayımlanan Vercel adresinin alan adını seç.
4. Projeyi yeniden dağıt. Açılan Vercel adresini not et.
5. Roblox'taki ServerScriptService/USTRP_RadarTelemetry scriptinde `INGEST_URL` değerini `https://SENIN-PROJEN.vercel.app/api/ingest` olarak değiştir. HTTP Requests ayarını aç, scripti etkinleştir ve oyunu yayımla.

Scriptin kaynak dosyası `roblox/USTRP_RadarTelemetry.server.lua` içindedir. Roblox projesinde ReplicatedStorage/USTRP altında Config ve Airfields modüllerini kullanır.

## Adresler

- `/` uçuş takip ekranı
- `/api/flights` güncel uçuş listesi
- `/api/ingest` Roblox sunucusunun gönderim adresi

Site bağlantı kurulana kadar DEMO verisi gösterir. Canlı uçuşlar geldiğinde CANLI yazar.
