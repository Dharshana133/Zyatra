from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import joblib
import numpy as np
import os

# Load .env file variables manually into environment
def load_env_file():
    env_path = os.path.join(os.path.dirname(__file__), '..', '.env')
    if os.path.exists(env_path):
        with open(env_path, 'r') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    key, val = line.split('=', 1)
                    os.environ[key.strip()] = val.strip()

load_env_file()

app = FastAPI(title="Zyatra ML Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load model
MODEL_PATH = os.path.join(os.path.dirname(__file__), 'model', 'crowd_model.pkl')
if os.path.exists(MODEL_PATH):
    model = joblib.load(MODEL_PATH)
else:
    model = None
    print(f"Warning: Model not found at {MODEL_PATH}. Please run train_model.py first.")

class CrowdPredictionRequest(BaseModel):
    capacity: int
    temp: float
    rainfall: float
    is_weekend: int
    is_festival: int
    is_peak_hour: int
    base_popularity: float

@app.post("/predict_crowd")
def predict_crowd(req: CrowdPredictionRequest):
    if not model:
        return {"error": "Model not loaded"}
    
    features = np.array([[
        req.capacity,
        req.temp,
        req.rainfall,
        req.is_weekend,
        req.is_festival,
        req.is_peak_hour,
        req.base_popularity
    ]])
    
    prediction = model.predict(features)[0]
    
    return {
        "predicted_count": int(max(10, prediction)),
        "capacity": req.capacity
    }

@app.get("/health")
def health():
    return {"status": "ok"}
