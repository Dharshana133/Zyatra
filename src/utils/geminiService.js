import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = (import.meta.env.VITE_GEMINI_API_KEY || "").trim();
const MODEL_NAMES = [
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-2.5-flash",
  "gemini-2.0-flash"
];

function assertConfiguredApiKey() {
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    throw new Error("API_KEY_MISSING");
  }
}

async function runWithModelFallback(label, callModel) {
  assertConfiguredApiKey();
  const ai = new GoogleGenerativeAI(apiKey);
  let lastError = null;

  for (const modelName of MODEL_NAMES) {
    try {
      const model = ai.getGenerativeModel({ model: modelName }, { apiVersion: "v1" });
      return await callModel(model, modelName);
    } catch (err) {
      lastError = err;
      console.warn(`❌ ${label} (${modelName}) failed:`, err.message);
      if (!err.message.includes("404") && !err.message.includes("not found")) {
        throw err;
      }
    }
  }

  throw lastError || new Error("All Gemini models failed. Please verify your API key at aistudio.google.com/apikey");
}

export async function askGeminiGuide(
  prompt,
  history = [],
  monumentContext = null,
  mentionedCity = null,
  selectedDate = null
) {
  assertConfiguredApiKey();

  // ─── Build strict, focused system prompt ─────────────────────────────────────
  let systemContext =
    `You are Zyatra, an expert AI Heritage Travel Guide for India.\n` +
    `STRICT RULES you must ALWAYS follow:\n` +
    `1. Answer ONLY about what the user specifically asked. Never mix cities or monuments.\n` +
    `2. If the user asks about Coimbatore, talk ONLY about Coimbatore. Never mention Madurai, Chennai, or any other city unless explicitly asked.\n` +
    `3. Be accurate, structured, and highly detailed.\n` +
    `4. Format responses with clear headers, bullet points, and emojis for readability.\n` +
    `5. Include practical tips: best visit time, ticket prices, crowd advice, nearby food, transport.\n` +
    `6. Do NOT make up information. If you don't know something, say so.\n`;

  // Inject today's date for time-aware responses
  if (selectedDate) {
    systemContext += `\nToday's date for the traveller: ${selectedDate}. Give date-relevant advice (festivals, weather, crowd season).\n`;
  }

  // Inject city restriction if detected
  if (mentionedCity && !monumentContext) {
    systemContext +=
      `\nThe user is asking specifically about: ${mentionedCity.toUpperCase()}.\n` +
      `Focus your entire response ONLY on ${mentionedCity}. Do not mention any other city.\n`;
  }

  // Inject specific monument context if matched
  if (monumentContext) {
    systemContext +=
      `\nSpecific Monument the user is asking about:\n` +
      `  Name: ${monumentContext.name}\n` +
      `  Location: ${monumentContext.city}, ${monumentContext.state}\n` +
      `  History: ${monumentContext.historicalSignificance}\n` +
      `  Hours: ${monumentContext.openingHours.open} – ${monumentContext.openingHours.close}\n` +
      `  Closed On: ${monumentContext.closedOn.join(", ") || "Open daily"}\n` +
      `  Tickets: Indian ₹${monumentContext.ticketPrice.indian} | Foreigner ₹${monumentContext.ticketPrice.foreigner}\n` +
      `  Answer ONLY about this monument and its ${monumentContext.city} surroundings.\n`;
  }

  return runWithModelFallback("Gemini", async (model, modelName) => {
    // Build clean history — must start with a user message
    const firstUserIdx = history.findIndex(msg => msg.sender === "user");
    const cleanHistory = firstUserIdx !== -1 ? history.slice(firstUserIdx) : [];

    // Exclude the very last entry (current user message — sent via sendMessage)
    const historyForChat = cleanHistory.slice(0, -1).map(msg => ({
      role: msg.sender === "user" ? "user" : "model",
      parts: [{ text: msg.text }]
    }));

    const chat = model.startChat({ history: historyForChat });

    // Always prepend system context to the user message for strict grounding
    const messageToSend = `[SYSTEM INSTRUCTIONS]\n${systemContext}\n[USER QUERY]\n${prompt}`;

    const result = await chat.sendMessage(messageToSend);
    const text = result.response.text();
    console.log(`✅ Gemini (${modelName}) responded successfully`);
    return text;
  });
}

export async function fetchCityMonumentsFromAI(cityQuery) {
  assertConfiguredApiKey();

  const systemContext = `You are Zyatra, an expert AI Heritage Travel Guide for India.
You must generate a list of 2 to 3 major heritage monuments/places for the city of "${cityQuery}" strictly in JSON format.
The JSON must be an ARRAY of objects following this EXACT schema for each monument:
[
  {
    "id": "unique_id_string_no_spaces",
    "name": "Name of monument/place",
    "city": "${cityQuery}",
    "state": "State name",
    "coordinates": { "lat": 12.34, "lng": 56.78 },
    "category": "Architecture", // Or "History", "Spiritual", "Nature & Park", "Museum"
    "era": "e.g., Mughal (1632 AD)",
    "unesco": false,
    "historicalSignificance": "A brief 2-3 sentence description.",
    "capacity": 5000,
    "openingHours": { "open": "09:00", "close": "17:00" },
    "closedOn": ["Monday"], // Or empty array []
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

  return runWithModelFallback("fetchCityMonumentsFromAI", async (model) => {
    const result = await model.generateContent(systemContext);
    let text = result.response.text().trim();
    if (text.startsWith("\`\`\`json")) text = text.replace(/^\`\`\`json\n?/, "").replace(/\n?\`\`\`$/, "");
    else if (text.startsWith("\`\`\`")) text = text.replace(/^\`\`\`\n?/, "").replace(/\n?\`\`\`$/, "");

    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error("Expected JSON array");
    return parsed;
  });
}
