import { GoogleGenerativeAI } from "@google/generative-ai";
import fs from "fs";
const apiKey = process.env.VITE_GEMINI_API_KEY || "";
const cityQuery = "pudukottai";

const systemContext = `You are Zyatra, an expert AI Heritage Travel Guide for India.
You must generate a list of 3 to 5 major heritage monuments/places for the city of "${cityQuery}" strictly in JSON format.
The JSON must be an ARRAY of objects following this EXACT schema for each monument:
[
  {
    "id": "unique_id_string_no_spaces",
    "name": "Name of monument/place",
    "city": "${cityQuery}",
    "state": "State name",
    "coordinates": { "lat": 12.34, "lng": 56.78 },
    "category": "Architecture",
    "era": "e.g., Mughal (1632 AD)",
    "unesco": false,
    "historicalSignificance": "A brief 2-3 sentence description.",
    "capacity": 5000,
    "openingHours": { "open": "09:00", "close": "17:00" },
    "closedOn": ["Monday"],
    "basePopularity": 0.8,
    "ticketPrice": { "indian": 50, "foreigner": 500 },
    "outdoor": true,
    "hourlyDistribution": { "09:00": 0.3, "10:00": 0.5, "11:00": 0.8, "12:00": 0.7, "13:00": 0.6, "14:00": 0.7, "15:00": 0.8, "16:00": 0.6, "17:00": 0.4 },
    "nearbyPlaces": [
      { "name": "Nearby Cafe", "distance": "0.5 km", "category": "Cafe & Dining", "desc": "Good place for food." }
    ]
  }
]
Do not include any markdown formatting like \`\`\`json or \`\`\`. Output ONLY a valid JSON array. Ensure the coordinates are accurate.`;

async function run() {
  const modelNames = ["gemini-3.5-flash"];
  for (const modelName of modelNames) {
    try {
      console.log("Calling model:", modelName);
      const ai = new GoogleGenerativeAI(apiKey);
      const model = ai.getGenerativeModel({ model: modelName }, { apiVersion: "v1" });
      const result = await model.generateContent(systemContext);
      let text = result.response.text().trim();
      console.log("RAW TEXT:\n", text);
      if (text.startsWith("\`\`\`json")) text = text.replace(/^\`\`\`json\n?/, "").replace(/\n?\`\`\`$/, "");
      else if (text.startsWith("\`\`\`")) text = text.replace(/^\`\`\`\n?/, "").replace(/\n?\`\`\`$/, "");
      
      const parsed = JSON.parse(text);
      console.log("PARSED SUCCESSFULLY!", parsed.length, "monuments");
    } catch (e) {
      console.error("ERROR:", e);
    }
  }
}

run();
