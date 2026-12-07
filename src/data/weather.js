// Regional climate averages in India (derived from 1901-2017 historical data & IMD Pune griddata)
export const regionalClimate = {
  "Delhi": {
    // Months 0-11
    temps: [14, 18, 24, 31, 35, 34, 30, 29, 28, 25, 20, 15],
    rainfall: [19, 20, 15, 10, 18, 70, 230, 240, 115, 15, 5, 8],
    humidity: [65, 58, 48, 35, 32, 48, 72, 78, 70, 55, 52, 60]
  },
  "Uttar Pradesh": { // Agra / Fatehpur Sikri
    temps: [15, 19, 25, 32, 36, 35, 31, 30, 29, 26, 21, 16],
    rainfall: [15, 14, 10, 6, 12, 60, 220, 230, 110, 12, 4, 6],
    humidity: [68, 55, 45, 30, 30, 45, 75, 80, 72, 58, 55, 62]
  },
  "Rajasthan": { // Jaipur
    temps: [16, 20, 26, 32, 36, 35, 31, 29, 29, 27, 22, 17],
    rainfall: [8, 10, 5, 4, 12, 50, 180, 190, 80, 10, 3, 4],
    humidity: [55, 48, 38, 28, 28, 42, 68, 74, 66, 45, 42, 50]
  },
  "Karnataka": { // Hampi
    temps: [24, 27, 30, 32, 32, 28, 26, 26, 26, 26, 24, 23],
    rainfall: [3, 2, 8, 25, 60, 110, 150, 120, 130, 110, 35, 10],
    humidity: [52, 45, 42, 48, 55, 68, 75, 78, 76, 72, 64, 58]
  },
  "Maharashtra": { // Mumbai / Aurangabad (Ajanta & Ellora)
    temps: [24, 25, 27, 29, 30, 28, 27, 27, 27, 28, 27, 25],
    rainfall: [3, 1, 2, 2, 25, 480, 800, 550, 320, 90, 15, 2],
    humidity: [62, 64, 66, 70, 72, 82, 88, 86, 83, 76, 68, 64]
  },
  "Odisha": { // Konark
    temps: [22, 25, 28, 30, 31, 30, 29, 29, 29, 28, 25, 22],
    rainfall: [10, 22, 25, 22, 70, 210, 330, 350, 280, 160, 45, 5],
    humidity: [70, 72, 75, 78, 80, 82, 85, 86, 84, 78, 72, 68]
  },
  "Tamil Nadu": { // Thanjavur / Madurai
    temps: [25, 27, 29, 31, 33, 32, 31, 30, 29, 28, 26, 25],
    rainfall: [25, 15, 20, 45, 70, 55, 70, 90, 120, 260, 350, 140], // Peak NE monsoon in Oct-Nov-Dec
    humidity: [74, 70, 68, 70, 68, 65, 66, 68, 72, 78, 82, 79]
  },
  "West Bengal": { // Kolkata
    temps: [20, 23, 28, 31, 32, 30, 29, 29, 29, 27, 24, 20],
    rainfall: [12, 25, 32, 50, 120, 280, 380, 350, 300, 140, 25, 5],
    humidity: [66, 64, 64, 70, 74, 82, 86, 86, 85, 78, 70, 67]
  },
  "DEFAULT": { // Generic Central India
    temps: [18, 21, 27, 32, 35, 32, 28, 27, 27, 26, 22, 18],
    rainfall: [10, 12, 12, 15, 30, 150, 300, 280, 180, 50, 15, 8],
    humidity: [60, 54, 46, 38, 40, 60, 78, 82, 76, 62, 56, 60]
  }
};

// Simulate weather for a specific date and location
export function simulateWeather(state, city, dateStr) {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) {
    return { temp: 25, rain: 0, humidity: 60, condition: "Pleasant", description: "Clear skies" };
  }
  
  const month = date.getMonth(); // 0-11
  
  // Find key in regional climate
  let climate = regionalClimate[state] || regionalClimate[city] || regionalClimate["DEFAULT"];
  if (city === "Agra" || city === "Fatehpur Sikri") {
    climate = regionalClimate["Uttar Pradesh"];
  } else if (city === "Delhi") {
    climate = regionalClimate["Delhi"];
  } else if (city === "Jaipur") {
    climate = regionalClimate["Rajasthan"];
  } else if (city === "Hampi") {
    climate = regionalClimate["Karnataka"];
  } else if (city === "Mumbai" || city === "Aurangabad") {
    climate = regionalClimate["Maharashtra"];
  } else if (city === "Konark") {
    climate = regionalClimate["Odisha"];
  } else if (city === "Thanjavur" || city === "Madurai") {
    climate = regionalClimate["Tamil Nadu"];
  } else if (city === "Kolkata") {
    climate = regionalClimate["West Bengal"];
  }

  const baseTemp = climate.temps[month];
  const baseRain = climate.rainfall[month];
  const baseHumid = climate.humidity[month];

  // Introduce small pseudorandom seed variance based on date day to keep values dynamic
  const day = date.getDate();
  const tempVariance = Math.sin(day) * 3; // +/- 3 degrees
  const finalTemp = Math.round(baseTemp + tempVariance);
  
  // Predict conditions
  let condition = "Pleasant";
  let description = "Clear skies";
  let rainVal = 0;
  
  if (baseRain > 150) {
    // Monsoon season
    const isRaining = (day % 3) !== 0; // 66% chance of rain
    if (isRaining) {
      if (baseRain > 400 && (day % 5) === 0) {
        condition = "Heavy Monsoon";
        description = "Intense continuous downpour, localized waterlogging warning";
        rainVal = Math.round(baseRain / 10 + Math.random() * 20);
      } else {
        condition = "Showers";
        description = "Intermittent moderate rainfall";
        rainVal = Math.round(baseRain / 20 + Math.random() * 10);
      }
    } else {
      condition = "Overcast";
      description = "Cloudy skies and breezy";
    }
  } else if (baseTemp > 34) {
    // Summer season
    condition = "Hot & Sunny";
    description = "Intense summer heat, advisable to carry sunscreen and water";
    if (day % 8 === 0) {
      condition = "Heat Wave";
      description = "Extreme heat index. Outdoor tourist activity not recommended during afternoon hours";
    }
  } else if (baseTemp < 16) {
    // Cold / Winter season
    condition = "Cool / Foggy";
    description = "Chilly morning mist, warming up in the afternoon";
  } else {
    // Moderate season
    if (day % 10 === 0) {
      condition = "Light Drizzle";
      description = "Slight rainfall in the evening";
      rainVal = 3;
    } else {
      condition = "Pleasant";
      description = "Mild temperatures and clear sunny intervals";
    }
  }

  return {
    temp: finalTemp,
    rain: rainVal,
    humidity: baseHumid,
    condition,
    description
  };
}

// Compute weather multiplier on visitor crowds
export function getWeatherCrowdMultiplier(weather, isOutdoor) {
  const { condition, temp } = weather;
  
  // Outdoor sites are heavily impacted by weather
  if (isOutdoor) {
    if (condition === "Heavy Monsoon") return 0.35; // major outdoor drop
    if (condition === "Heat Wave") return 0.5; // afternoon empty, morning spike
    if (condition === "Showers") return 0.7; // mild drop
    if (condition === "Hot & Sunny" && temp > 38) return 0.8;
    if (condition === "Cool / Foggy") return 1.1; // pleasant day tours
    if (condition === "Pleasant") return 1.25; // prime travel weather
  } else {
    // Indoor/semi-covered sites (museums, closed palaces)
    if (condition === "Heavy Monsoon") return 1.15; // people prefer indoor museums
    if (condition === "Showers") return 1.05;
    if (condition === "Heat Wave") return 0.9; // AC spaces preferred, but overall travel is down
    if (condition === "Pleasant") return 1.1;
  }
  
  return 1.0;
}
