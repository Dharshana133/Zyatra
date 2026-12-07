const OWM_KEY = import.meta.env.VITE_OPENWEATHER_API_KEY || "";

// In-memory cache: avoid refetching the same coord within 10 minutes
const cache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * Fetch live weather from OpenWeatherMap for a given lat/lon.
 * Returns the same shape as simulateWeather() for drop-in compatibility:
 * { temp, rain, humidity, condition, description }
 */
export async function fetchLiveWeather(lat, lon) {
  if (!OWM_KEY || !lat || !lon) return null;

  const cacheKey = `${lat.toFixed(2)}_${lon.toFixed(2)}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${OWM_KEY}&units=metric`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`OWM HTTP ${res.status}`);
    const json = await res.json();

    const temp   = Math.round(json.main.temp);
    const humidity = json.main.humidity;
    const rain   = json.rain?.["1h"] ?? json.rain?.["3h"] ?? 0;
    const owmMain = json.weather[0]?.main ?? "Clear";
    const owmDesc = json.weather[0]?.description ?? "clear sky";

    // Map OWM condition to our app's condition labels
    let condition, description;
    if (owmMain === "Rain" || owmMain === "Drizzle") {
      const mm = rain;
      if (mm > 7.5) {
        condition = "Heavy Rain";
        description = "Heavy rainfall — outdoor visits not recommended";
      } else if (mm > 2.5) {
        condition = "Moderate Rain";
        description = "Intermittent moderate rainfall, carry an umbrella";
      } else {
        condition = "Light Rain";
        description = "Light showers expected, mostly manageable outdoors";
      }
    } else if (owmMain === "Thunderstorm") {
      condition = "Thunderstorm";
      description = "Thunderstorm warning — avoid open outdoor heritage sites";
    } else if (owmMain === "Clouds") {
      condition = json.clouds?.all > 75 ? "Overcast" : "Partly Cloudy";
      description = json.clouds?.all > 75 ? "Overcast skies, pleasant for sightseeing" : "Partly cloudy, good visibility";
    } else if (owmMain === "Haze" || owmMain === "Mist" || owmMain === "Fog") {
      condition = "Hazy";
      description = "Low visibility due to haze or mist";
    } else if (temp > 38) {
      condition = "Extreme Heat";
      description = "Intense heat — visit early morning or evening only";
    } else if (temp > 32) {
      condition = "Hot & Sunny";
      description = "Hot sunny conditions, stay hydrated";
    } else {
      condition = "Pleasant";
      description = owmDesc.charAt(0).toUpperCase() + owmDesc.slice(1);
    }

    const data = { temp, rain, humidity, condition, description, live: true };
    cache.set(cacheKey, { ts: Date.now(), data });
    return data;
  } catch (err) {
    console.warn("OpenWeatherMap fetch failed:", err.message);
    return null;
  }
}
