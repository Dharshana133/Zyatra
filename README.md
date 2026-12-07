# Zyatra — Where Every Journey Has a Story

Zyatra is an AI-powered Indian heritage travel planner and crowd-intelligence platform. It helps travelers discover monuments, check live/simulated weather and crowd density before visiting, generate personalized itineraries, and chat with a cultural travel guide — backed by a FastAPI + scikit-learn ML service.

---

## Features

- **Destination Checker:** Look up Indian heritage monuments with operating hours, weekly closed days, ticket prices (Indian/Foreigner), nearby spots, voice narration, weather conditions, and ML crowd forecasts.
- **Itinerary Planner:** Generates multi-day heritage itineraries tailored to user interests (*Architecture*, *Spiritual*, *History*, *Art & Craft*), pace, and budget, with Gemini AI fallback for unmapped cities.
- **AI Tour Guide:** Interactive cultural travel chatbot powered by Google Gemini AI, with an automatic local fallback combining monument data, weather, and ML crowd predictions.
- **Tourism Dashboard (Admin):** Visualizes projected monument footfall and crowd alerts using Chart.js (accessible via `admin@zyatra.gov.in`).
- **Authentication:** Firebase Email/Password authentication with email verification, Firestore user preferences (with local session fallback), and a Demo Bypass mode.

---

## Tech Stack

- **Frontend:** React 19, Vite, Chart.js (`react-chartjs-2`), Lucide React
- **Backend & ML:** Python, FastAPI, Uvicorn, scikit-learn (`RandomForestRegressor`), pandas, numpy, joblib
- **Cloud & APIs:** Firebase Auth & Firestore, Google Gemini API (`@google/generative-ai`), OpenWeatherMap API

---

## Project Structure

```text
Zyatra/
├── backend/
│   ├── main.py              # FastAPI server (/predict_crowd, /health)
│   ├── train_model.py       # Trains RandomForestRegressor crowd prediction model
│   ├── requirements.txt     # Python dependencies
│   └── model/crowd_model.pkl
├── src/
│   ├── components/          # Login, Sidebar, QuickSearch, ItineraryPlanner, Chatbot, AdminDashboard
│   ├── data/                # Monuments, festivals, and weather datasets
│   └── utils/               # Firebase, Gemini, OpenWeather, crowd & itinerary engines
├── .env.example             # Environment variable template
└── package.json
```

---

## Getting Started

### 1. Clone the Repository
```bash
git clone https://github.com/Dharshana133/Zyatra.git
cd Zyatra
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and add your API keys:
```env
VITE_GEMINI_API_KEY=your_gemini_api_key_here
VITE_OPENWEATHER_API_KEY=your_openweather_api_key_here
```

### 3. Install Dependencies
**Frontend:**
```bash
npm install
```

**Backend:**
```bash
pip install -r backend/requirements.txt
```

*(Optional)* Retrain the ML model if `backend/model/crowd_model.pkl` is missing:
```bash
cd backend
python train_model.py
cd ..
```

### 4. Run the Application
Start the backend and frontend in two separate terminals from the project root:

**Terminal 1 — FastAPI ML Backend (`http://127.0.0.1:8000`):**
```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

**Terminal 2 — React + Vite Frontend (`http://localhost:5173`):**
```bash
npm run dev
```

Open `http://localhost:5173` in your browser.
