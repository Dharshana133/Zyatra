import { monuments } from "../data/monuments";
import { predictCrowdDensity } from "./crowdEngine";

// Haversine formula to compute distance in km between two GPS coordinates
export function getDistance(coords1, coords2) {
  const R = 6371; // Earth's radius in km
  const dLat = ((coords2.lat - coords1.lat) * Math.PI) / 180;
  const dLng = ((coords2.lng - coords1.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((coords1.lat * Math.PI) / 180) *
      Math.cos((coords2.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
}

// Generate all permutations of an array (used to find conflict-free schedules)
function permute(arr) {
  if (arr.length <= 1) return [arr];
  const result = [];
  for (let i = 0; i < arr.length; i++) {
    const current = arr[i];
    const remaining = arr.slice(0, i).concat(arr.slice(i + 1));
    const remainingPerms = permute(remaining);
    for (let j = 0; j < remainingPerms.length; j++) {
      result.push([current].concat(remainingPerms[j]));
    }
  }
  return result;
}

export async function generateItinerary({
  cityQuery = "Delhi",
  startDateStr,
  durationDays = 3,
  interests = {},
  pace = "Standard", // "Relaxed" (1 spot/day), "Standard" (2 spots/day), "Fast" (3 spots/day)
  budget = "Premium"
}) {
  const query = cityQuery.trim().toLowerCase();

  // 1. Establish center coordinates from search query
  let centerCoords = { lat: 28.6139, lng: 77.2090 };
  let centerCityName = "Delhi";

  const exactCityMatch = monuments.find(m => m.city.toLowerCase() === query);
  if (exactCityMatch) {
    centerCoords = exactCityMatch.coordinates;
    centerCityName = exactCityMatch.city;
  } else {
    const fuzzyMatch = monuments.find(
      m => m.name.toLowerCase().includes(query) ||
           m.city.toLowerCase().includes(query) ||
           m.state.toLowerCase().includes(query)
    );
    if (fuzzyMatch) {
      centerCoords = fuzzyMatch.coordinates;
      centerCityName = fuzzyMatch.city;
    } else {
      // No match at all — return a clear error instead of defaulting to Delhi
      return { error: `No heritage monuments found for "${cityQuery}". Try: Coimbatore, Madurai, Mysore, Jaipur, Hampi, Agra, Delhi, Thanjavur, Khajuraho, Sanchi, Patan, Orchha.` };
    }
  }

  // 2. Sort unique cities by geographical proximity to center
  const cityDistanceList = monuments.map(m => ({
    city: m.city,
    distance: getDistance(centerCoords, m.coordinates)
  }));
  
  // Deduplicate cities keeping minimum distance
  const uniqueCitiesMap = {};
  cityDistanceList.forEach(item => {
    if (uniqueCitiesMap[item.city] === undefined || item.distance < uniqueCitiesMap[item.city]) {
      uniqueCitiesMap[item.city] = item.distance;
    }
  });

  const sortedCities = Object.entries(uniqueCitiesMap)
    .map(([city, dist]) => ({ city, dist }))
    .sort((a, b) => a.dist - b.dist)
    .map(item => item.city);

  // 3. Assemble target cities for each day
  // E.g. for a 3 day trip, we pick the top 3 closest cities (repeating if database is small)
  let targetCitiesForTrip = [];
  for (let i = 0; i < durationDays; i++) {
    const city = sortedCities[i % sortedCities.length];
    targetCitiesForTrip.push(city);
  }

  // 4. Generate permutations and select the one with 0 closed conflicts
  // Create date list
  const dateList = [];
  let dDate = new Date(startDateStr);
  for (let d = 0; d < durationDays; d++) {
    dateList.push({
      dateStr: dDate.toISOString().slice(0, 10),
      dayName: dDate.toLocaleDateString("en-US", { weekday: "long" })
    });
    dDate.setDate(dDate.getDate() + 1);
  }

  const allCityPermutations = permute(targetCitiesForTrip);
  let bestCityAssignment = targetCitiesForTrip;
  let minConflicts = Infinity;

  // Evaluate each permutation
  for (const perm of allCityPermutations) {
    let conflicts = 0;
    
    for (let d = 0; d < durationDays; d++) {
      const assignedCity = perm[d];
      const dayDate = dateList[d];
      
      // Get monuments in this city
      const cityMons = monuments.filter(m => m.city === assignedCity);
      if (cityMons.length > 0) {
        // If Taj Mahal is in the city, check if the day is Friday
        const hasClosedConflict = cityMons.some(m => m.closedOn.includes(dayDate.dayName));
        if (hasClosedConflict) {
          conflicts += 10; // high penalty
        }
      }
    }

    if (conflicts < minConflicts) {
      minConflicts = conflicts;
      bestCityAssignment = perm;
    }
    if (conflicts === 0) break; // found perfect conflict-free permutation!
  }

  // 5. Build daily schedules using the optimized city assignment
  const itineraryDays = [];
  const spotsPerDay = pace === "Relaxed" ? 1 : pace === "Standard" ? 2 : 3;

  for (let d = 0; d < durationDays; d++) {
    const assignedCity = bestCityAssignment[d];
    const dayDate = dateList[d];
    
    // Get monuments in this city sorted by interest score
    const cityMonuments = monuments
      .filter(m => m.city === assignedCity)
      .map(monument => {
        let interestScore = 0.5;
        const matchedInterestValue = interests[monument.category];
        if (matchedInterestValue !== undefined) {
          interestScore = matchedInterestValue;
        }
        const finalScore = (interestScore * 0.7) + (monument.basePopularity * 0.3);
        return { ...monument, matchScore: finalScore };
      })
      .sort((a, b) => b.matchScore - a.matchScore);

    const scheduleItems = [];
    const timeSlots = {
      1: ["09:00"],
      2: ["08:00", "16:00"],
      3: ["08:00", "13:00", "17:00"]
    }[spotsPerDay] || ["09:00", "15:00"];

    // Fill daily spots
    for (let s = 0; s < spotsPerDay; s++) {
      const preferredHour = timeSlots[s] || "09:00";
      
      if (s < cityMonuments.length) {
        // Visit standard heritage site
        const spot = cityMonuments[s];
        
        let prediction = await predictCrowdDensity({
          monumentId: spot.id,
          dateStr: dayDate.dateStr,
          hourStr: preferredHour,
          simulationModifiers: {}
        });

        let scheduledHour = preferredHour;
        let wasRescheduled = false;
        let notes = "";

        // Auto reschedule if closed or critical
        if (prediction.densityLevel === "Closed") {
          // Look for alternative open hours on same day
          const alts = ["08:00", "10:00", "16:00", "18:00"].filter(h => h !== preferredHour);
          let foundAlt = false;
          for (const altH of alts) {
            const altPred = await predictCrowdDensity({
              monumentId: spot.id,
              dateStr: dayDate.dateStr,
              hourStr: altH
            });
            if (altPred.densityLevel !== "Closed") {
              scheduledHour = altH;
              prediction = altPred;
              wasRescheduled = true;
              notes = `✨ Shifted to ${altH} (monument open hours constraints).`;
              foundAlt = true;
              break;
            }
          }
          if (!foundAlt) {
            notes = `⚠️ Closed today (${dayDate.dayName}). Suggesting outdoor viewpoint photography only.`;
          }
        } else if (prediction.densityLevel === "Critical") {
          const altHour = preferredHour === "08:00" ? "06:00" : "18:00";
          const altPred = await predictCrowdDensity({
            monumentId: spot.id,
            dateStr: dayDate.dateStr,
            hourStr: altHour
          });
          if (altPred.densityLevel !== "Closed" && altPred.utilization < prediction.utilization) {
            scheduledHour = altHour;
            prediction = altPred;
            wasRescheduled = true;
            notes = `✨ Rescheduled to ${altHour} to avoid critical crowd peaks.`;
          }
        }

        scheduleItems.push({
          type: "visit",
          monumentId: spot.id,
          name: spot.name,
          city: spot.city,
          state: spot.state,
          coordinates: spot.coordinates,
          scheduledHour,
          prediction,
          category: spot.category,
          notes,
          wasRescheduled,
          ticketPrice: spot.ticketPrice
        });

      } else {
        // If there are no more heritage sites in this city, fill slot with local popular spot!
        // Pull from the first monument's nearby list
        const refMonument = cityMonuments[0] || monuments[0];
        const localSpotIdx = s - cityMonuments.length;
        const localSpot = refMonument.nearbyPopularSpots[localSpotIdx % refMonument.nearbyPopularSpots.length];

        const mockWeatherPredict = await predictCrowdDensity({
          monumentId: refMonument.id,
          dateStr: dayDate.dateStr,
          hourStr: preferredHour
        });
        const mockWeather = mockWeatherPredict.weather;

        scheduleItems.push({
          type: "visit_local",
          name: localSpot.name,
          city: assignedCity,
          state: refMonument.state,
          scheduledHour: preferredHour,
          category: localSpot.category,
          distance: localSpot.distance,
          desc: localSpot.desc,
          prediction: {
            densityLevel: "Low",
            statusColor: "var(--success)",
            weather: mockWeather
          },
          notes: `📍 Recommended local activity near ${refMonument.name} (prevents far-distance travel).`
        });
      }
    }

    // Add travel legs between items in the day (strictly local, short distance!)
    const finalizedSchedule = [];
    for (let i = 0; i < scheduleItems.length; i++) {
      if (i > 0) {
        const prev = scheduleItems[i - 1];
        const current = scheduleItems[i];
        
        // For local spots, assume very short distance if coordinate not specified
        const distance = prev.coordinates && current.coordinates 
          ? getDistance(prev.coordinates, current.coordinates)
          : 2.5; // default local distance
          
        const travelMins = Math.max(10, Math.round((distance / 30) * 60)); // assume 30km/h local traffic

        finalizedSchedule.push({
          type: "travel",
          from: prev.name,
          to: current.name,
          distanceKm: distance,
          durationMins: travelMins,
          transportMode: budget === "Economy" ? "Auto-Rickshaw / Metro" : budget === "Premium" ? "Uber / AC Cab" : "Private Chauffeur Car",
          costEstimateRs: Math.round(distance * 18)
        });
      }
      finalizedSchedule.push(scheduleItems[i]);
    }

    // If this is Day > 1, add an inter-city transfer leg at the start of the day if cities are different
    if (d > 0 && bestCityAssignment[d] !== bestCityAssignment[d - 1]) {
      const prevCityName = bestCityAssignment[d - 1];
      const prevCityMon = monuments.find(m => m.city === prevCityName) || monuments[0];
      const currentCityMon = cityMonuments[0] || monuments[0];
      
      const interCityDist = getDistance(prevCityMon.coordinates, currentCityMon.coordinates);
      const transferHours = interCityDist / 60; // 60 km/h highway speed
      const transferMins = Math.round(transferHours * 60);

      // Prepend inter-city travel leg at the beginning of the day
      finalizedSchedule.unshift({
        type: "intercity_transfer",
        from: prevCityName,
        to: assignedCity,
        distanceKm: interCityDist,
        durationMins: transferMins,
        transportMode: budget === "Economy" ? "Express Train / Bus" : "Highway Private Cab",
        costEstimateRs: Math.round(interCityDist * 16)
      });
    }

    const dDateObj = new Date(dayDate.dateStr);
    itineraryDays.push({
      dayIndex: d + 1,
      date: dayDate.dateStr,
      dateFormatted: dDateObj.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
      schedule: finalizedSchedule,
      generalWeather: scheduleItems[0]?.prediction.weather || { temp: 24, condition: "Pleasant", description: "Pleasant weather" }
    });
  }

  // Summary Metrics
  let totalTicketCostRs = 0;
  let totalDistanceKm = 0;
  let averageCrowdIndex = 0;
  let visitCount = 0;
  let totalMonuments = 0;

  itineraryDays.forEach(day => {
    day.schedule.forEach(item => {
      if (item.type === "visit") {
        totalTicketCostRs += item.ticketPrice.indian;
        averageCrowdIndex += item.prediction.utilization;
        visitCount++;
        totalMonuments++;
      } else if (item.type === "visit_local") {
        totalMonuments++;
      } else if (item.type === "travel" || item.type === "intercity_transfer") {
        totalDistanceKm += item.distanceKm;
      }
    });
  });

  return {
    circuitName: `Optimized Tour: ${bestCityAssignment.join(" ➔ ")}`,
    itineraryDays,
    metrics: {
      totalMonumentsVisited: totalMonuments,
      totalDistanceKm: parseFloat(totalDistanceKm.toFixed(1)),
      totalTicketCostRs,
      averageCrowdIndex: parseFloat((averageCrowdIndex / Math.max(1, visitCount)).toFixed(2)),
      transportLevel: budget,
      travelPace: pace
    }
  };
}
