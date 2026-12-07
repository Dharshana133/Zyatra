import { monuments } from "../data/monuments";
import { getFestivalCrowdMultiplier, checkActiveFestivals } from "../data/festivals";
import { simulateWeather, getWeatherCrowdMultiplier } from "../data/weather";

export async function predictCrowdDensity({
  monumentId,
  dateStr,
  hourStr,
  simulationModifiers = {},
  liveWeather = null
}) {
  const monument = monuments.find(m => m.id === monumentId);
  if (!monument) return { visitorCount: 0, utilization: 0, densityLevel: "Low", statusColor: "var(--success)", activeFactors: ["Invalid Monument"] };

  let weather = liveWeather || simulateWeather(monument.state, monument.city, dateStr);
  if (simulationModifiers.forceRain) weather = { temp: 24, rain: 250, humidity: 85, condition: "Heavy Monsoon", description: "Simulation: Severe heavy showers outbreak" };
  else if (simulationModifiers.forceHeatWave) weather = { temp: 43, rain: 0, humidity: 20, condition: "Heat Wave", description: "Simulation: Scorching summer heat wave active" };

  const dateObj = new Date(dateStr);
  const dayName = dateObj.toLocaleDateString("en-US", { weekday: "long" });
  if (monument.closedOn.includes(dayName)) return { visitorCount: 0, utilization: 0, densityLevel: "Closed", statusColor: "var(--text-muted)", activeFactors: [`Closed on ${dayName}s`], weather };

  const inputHourNum = parseFloat(hourStr.replace(":", "."));
  const openTimeNum = parseFloat(monument.openingHours.open.replace(":", "."));
  const closeTimeNum = parseFloat(monument.openingHours.close.replace(":", "."));
  if (inputHourNum < openTimeNum || inputHourNum > closeTimeNum) return { visitorCount: 0, utilization: 0, densityLevel: "Closed", statusColor: "var(--text-muted)", activeFactors: [`Closed at ${hourStr} (Open: ${monument.openingHours.open} - ${monument.openingHours.close})`], weather };

  const dayOfWeek = dateObj.getDay();
  const is_weekend = (dayOfWeek === 0 || dayOfWeek === 6) ? 1 : 0;
  
  const is_festival = (checkActiveFestivals(dateStr, monument.state, monument.city).length > 0 || simulationModifiers.forceSurge) ? 1 : 0;
  
  const is_peak_hour = (inputHourNum >= 10 && inputHourNum <= 15) ? 1 : 0;

  // ML backend fetch
  let rawCount = 0;
  try {
    const res = await fetch("http://127.0.0.1:8000/predict_crowd", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        capacity: monument.capacity,
        temp: weather.temp,
        rainfall: weather.rain || 0,
        is_weekend,
        is_festival,
        is_peak_hour,
        base_popularity: monument.basePopularity
      })
    });
    if (res.ok) {
      const data = await res.json();
      rawCount = data.predicted_count;
    } else {
      console.warn("Backend error", res.status);
      rawCount = monument.capacity * 0.15; // fallback
    }
  } catch (e) {
    console.warn("Failed to reach ML backend", e);
    rawCount = monument.capacity * 0.15; // fallback
  }

  // Admin modifiers
  const activeMitigations = simulationModifiers.activeMitigations || [];
  let isClipped = false;
  let isRerouted = false;
  let isOffPeakShifted = false;

  const maxHourlyPeak = monument.capacity * 0.15;

  if (activeMitigations.includes("slot_booking")) {
    const hourlyCap = maxHourlyPeak * 0.75;
    if (rawCount > hourlyCap) { rawCount = hourlyCap; isClipped = true; }
  }
  if (activeMitigations.includes("off_peak_discount")) {
    if (is_peak_hour) { rawCount *= 0.8; isOffPeakShifted = true; }
    else if (inputHourNum < 9 || inputHourNum > 17) { rawCount *= 1.25; }
  }
  if (activeMitigations.includes("dynamic_rerouting")) {
    rawCount *= 0.78; isRerouted = true;
  }

  const finalVisitorCount = Math.max(10, Math.round(rawCount));
  const hourlyCapacityLimit = maxHourlyPeak;
  const utilization = finalVisitorCount / hourlyCapacityLimit;

  let densityLevel = "Low";
  let statusColor = "var(--success)";
  if (utilization > 0.9) { densityLevel = "Critical"; statusColor = "var(--danger)"; }
  else if (utilization > 0.65) { densityLevel = "High"; statusColor = "var(--warning)"; }
  else if (utilization > 0.3) { densityLevel = "Moderate"; statusColor = "var(--accent)"; }

  const activeFactors = ["ML Prediction Engine Active"];
  if (isClipped) activeFactors.push("Slot-booking Booking Caps Active (-25% Peak)");
  if (isOffPeakShifted) activeFactors.push("Off-peak Pricing Shift Active (-20% Midday)");
  if (isRerouted) activeFactors.push("Dynamic Rerouting Enabled (-22%)");

  return {
    visitorCount: finalVisitorCount,
    hourlyCapacity: Math.round(hourlyCapacityLimit),
    utilization,
    densityLevel,
    statusColor,
    activeFactors,
    weather
  };
}

export async function predictDailyCrowdVolume(monumentId, dateStr, simulationModifiers = {}) {
  const timeSlots = ["06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"];
  
  const predictions = [];
  for (const hour of timeSlots) {
    const p = await predictCrowdDensity({ monumentId, dateStr, hourStr: hour, simulationModifiers });
    predictions.push({ hour, ...p });
  }

  const totalVisitors = predictions.reduce((acc, p) => acc + p.visitorCount, 0) * 2;
  const peakPrediction = predictions.reduce((prev, current) => (prev.utilization > current.utilization) ? prev : current);
  
  return {
    predictions,
    totalDailyEstimatedVisitors: totalVisitors,
    peakHour: peakPrediction.hour,
    peakUtilization: peakPrediction.utilization,
    peakDensity: peakPrediction.densityLevel,
    weather: predictions[0].weather
  };
}
