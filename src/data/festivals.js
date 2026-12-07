// Major festivals in India (2026 - 2030) with their crowd impact multipliers
export const festivals = [
  {
    name: "Diwali",
    type: "religious",
    description: "Festival of Lights - nationwide celebration causing major travel surges and peak crowding at all national monuments.",
    crowdMultiplier: 1.6,
    regions: ["ALL"],
    dates: {
      "2026": { start: "2026-11-06", end: "2026-11-10" },
      "2027": { start: "2027-10-27", end: "2027-10-31" },
      "2028": { start: "2028-10-15", end: "2028-10-19" },
      "2029": { start: "2029-11-03", end: "2029-11-07" },
      "2030": { start: "2030-10-24", end: "2030-10-28" }
    }
  },
  {
    name: "Holi",
    type: "religious",
    description: "Festival of Colors - high domestic travel, particularly in Northern and Western India.",
    crowdMultiplier: 1.35,
    regions: ["Delhi", "Uttar Pradesh", "Rajasthan", "Madhya Pradesh", "Maharashtra"],
    dates: {
      "2026": { start: "2026-03-02", end: "2026-03-04" },
      "2027": { start: "2027-03-21", end: "2027-03-23" },
      "2028": { start: "2028-03-10", end: "2028-03-12" },
      "2029": { start: "2029-02-27", end: "2029-03-01" },
      "2030": { start: "2030-03-18", end: "2030-03-20" }
    }
  },
  {
    name: "Durga Puja / Dussehra",
    type: "religious",
    description: "Victory of Good over Evil - massive public gatherings and pandals, particularly in West Bengal, Delhi, and Karnataka (Mysore/Hampi).",
    crowdMultiplier: 1.45,
    regions: ["West Bengal", "Delhi", "Karnataka", "Uttar Pradesh"],
    dates: {
      "2026": { start: "2026-10-18", end: "2026-10-22" },
      "2027": { start: "2027-10-07", end: "2027-10-11" },
      "2028": { start: "2028-09-26", end: "2028-09-30" },
      "2029": { start: "2029-10-15", end: "2029-10-19" },
      "2030": { start: "2030-10-04", end: "2030-10-08" }
    }
  },
  {
    name: "Ganesh Chaturthi",
    type: "religious",
    description: "Lord Ganesha's festival - massive street processions and temple visits in Maharashtra and Western India.",
    crowdMultiplier: 1.5,
    regions: ["Maharashtra", "Karnataka", "Goa"],
    dates: {
      "2026": { start: "2026-09-14", end: "2026-09-18" },
      "2027": { start: "2027-09-03", end: "2027-09-07" },
      "2028": { start: "2028-09-22", end: "2028-09-26" },
      "2029": { start: "2029-09-10", end: "2029-09-14" },
      "2030": { start: "2030-08-30", end: "2030-09-03" }
    }
  },
  {
    name: "Pongal / Makar Sankranti",
    type: "religious",
    description: "Harvest Festival - highly celebrated in South India with temple visits and local heritage tours.",
    crowdMultiplier: 1.4,
    regions: ["Tamil Nadu", "Karnataka", "Andhra Pradesh"],
    dates: {
      "2026": { start: "2026-01-13", end: "2026-01-16" },
      "2027": { start: "2027-01-13", end: "2027-01-16" },
      "2028": { start: "2028-01-13", end: "2028-01-16" },
      "2029": { start: "2029-01-13", end: "2029-01-16" },
      "2030": { start: "2030-01-13", end: "2030-01-16" }
    }
  },
  {
    name: "Taj Mahotsav",
    type: "cultural",
    description: "10-day cultural festival in Agra displaying arts, crafts, and food, drawing huge tourist volumes specifically to the Taj Mahal region.",
    crowdMultiplier: 1.75,
    regions: ["Agra", "Uttar Pradesh"],
    dates: {
      "2026": { start: "2026-02-18", end: "2026-02-27" },
      "2027": { start: "2027-02-18", end: "2027-02-27" },
      "2028": { start: "2028-02-18", end: "2028-02-27" },
      "2029": { start: "2029-02-18", end: "2029-02-27" },
      "2030": { start: "2030-02-18", end: "2030-02-27" }
    }
  },
  {
    name: "Hampi Utsav",
    type: "cultural",
    description: "Mega cultural festival in Hampi exhibiting dance, music, drama, and light shows amidst the ruins.",
    crowdMultiplier: 1.8,
    regions: ["Hampi", "Karnataka"],
    dates: {
      "2026": { start: "2026-11-03", end: "2026-11-05" },
      "2027": { start: "2027-11-03", end: "2027-11-05" },
      "2028": { start: "2028-11-03", end: "2028-11-05" },
      "2029": { start: "2029-11-03", end: "2029-11-05" },
      "2030": { start: "2030-11-03", end: "2030-11-05" }
    }
  },
  {
    name: "National Holidays (Independence/Republic Day)",
    type: "national",
    description: "National holidays creating long weekends and high recreational day-tripper crowds at local monuments.",
    crowdMultiplier: 1.5,
    regions: ["ALL"],
    dates: {
      "2026": [
        { start: "2026-01-26", end: "2026-01-26" }, // Republic Day
        { start: "2026-08-15", end: "2026-08-15" }, // Independence Day
        { start: "2026-10-02", end: "2026-10-02" }  // Gandhi Jayanti
      ],
      "2027": [
        { start: "2027-01-26", end: "2027-01-26" },
        { start: "2027-08-15", end: "2027-08-15" },
        { start: "2027-10-02", end: "2027-10-02" }
      ],
      "2028": [
        { start: "2028-01-26", end: "2028-01-26" },
        { start: "2028-08-15", end: "2028-08-15" },
        { start: "2028-10-02", end: "2028-10-02" }
      ],
      "2029": [
        { start: "2029-01-26", end: "2029-01-26" },
        { start: "2029-08-15", end: "2029-08-15" },
        { start: "2029-10-02", end: "2029-10-02" }
      ],
      "2030": [
        { start: "2030-01-26", end: "2030-01-26" },
        { start: "2030-08-15", end: "2030-08-15" },
        { start: "2030-10-02", end: "2030-10-02" }
      ]
    }
  }
];

// Helper to determine active festivals and multipliers
export function checkActiveFestivals(dateStr, state, city) {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return [];
  
  const year = date.getFullYear().toString();
  const formattedDate = dateStr.slice(0, 10); // YYYY-MM-DD
  
  let active = [];
  
  for (const fest of festivals) {
    if (!fest.dates[year]) continue;
    
    // Check if the region matches (either "ALL" or specific state/city)
    const isRegionMatch = fest.regions.includes("ALL") || 
                          fest.regions.includes(state) || 
                          fest.regions.includes(city);
                          
    if (!isRegionMatch) continue;
    
    if (Array.isArray(fest.dates[year])) {
      // For list of single day events like national holidays
      for (const range of fest.dates[year]) {
        if (formattedDate >= range.start && formattedDate <= range.end) {
          active.push(fest);
          break;
        }
      }
    } else {
      // For date range
      const range = fest.dates[year];
      if (formattedDate >= range.start && formattedDate <= range.end) {
        active.push(fest);
      }
    }
  }
  
  return active;
}

export function getFestivalCrowdMultiplier(dateStr, state, city) {
  const activeFestivals = checkActiveFestivals(dateStr, state, city);
  if (activeFestivals.length === 0) return 1.0;
  
  // Return the highest multiplier of all active festivals
  return Math.max(...activeFestivals.map(f => f.crowdMultiplier));
}
