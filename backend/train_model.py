import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
import joblib
import os

def generate_synthetic_data(num_samples=5000):
    np.random.seed(42)
    
    # Features
    capacities = np.random.randint(500, 10000, num_samples)
    temps = np.random.uniform(15, 45, num_samples)
    rainfalls = np.random.uniform(0, 300, num_samples)
    is_weekend = np.random.choice([0, 1], num_samples, p=[0.7, 0.3])
    is_festival = np.random.choice([0, 1], num_samples, p=[0.9, 0.1])
    is_peak_hour = np.random.choice([0, 1], num_samples, p=[0.6, 0.4])
    base_popularity = np.random.uniform(0.5, 1.0, num_samples)
    
    # Generate crowd count based on some logic mimicking real world
    # Max peak is around 15% of capacity
    base_counts = capacities * 0.15 * base_popularity
    
    # Apply modifiers
    weekend_mod = np.where(is_weekend == 1, 1.4, 0.9)
    fest_mod = np.where(is_festival == 1, 1.9, 1.0)
    hour_mod = np.where(is_peak_hour == 1, 1.2, 0.5)
    
    # Weather modifiers
    # High rain reduces crowd, extreme heat reduces crowd
    rain_mod = np.where(rainfalls > 50, 0.6, 1.0)
    temp_mod = np.where(temps > 38, 0.7, 1.0)
    
    noise = np.random.normal(1.0, 0.1, num_samples)
    
    target_counts = base_counts * weekend_mod * fest_mod * hour_mod * rain_mod * temp_mod * noise
    target_counts = np.clip(target_counts, 10, capacities)
    
    data = pd.DataFrame({
        'capacity': capacities,
        'temp': temps,
        'rainfall': rainfalls,
        'is_weekend': is_weekend,
        'is_festival': is_festival,
        'is_peak_hour': is_peak_hour,
        'base_popularity': base_popularity,
        'crowd_count': target_counts.astype(int)
    })
    
    return data

def train():
    print("Generating synthetic dataset...")
    df = generate_synthetic_data()
    
    X = df.drop('crowd_count', axis=1)
    y = df['crowd_count']
    
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    print("Training RandomForestRegressor...")
    model = RandomForestRegressor(n_estimators=100, random_state=42)
    model.fit(X_train, y_train)
    
    score = model.score(X_test, y_test)
    print(f"Model R^2 Score: {score:.4f}")
    
    os.makedirs('model', exist_ok=True)
    joblib.dump(model, 'model/crowd_model.pkl')
    print("Model saved to model/crowd_model.pkl")

if __name__ == "__main__":
    train()
