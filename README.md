# IMU Data API

FastAPI service for high-frequency IMU ingestion into:

- `exercise_sessions`
- `imu_data`
- React frontend in `frontend/` for BLE capture + packet decoding

## Run

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:DATABASE_URL="mysql+pymysql://root:password@localhost/imu_db"
uvicorn main:app --reload
```

Then open:

- API docs: `http://127.0.0.1:8000/docs`

## React frontend (Node + Vite)

### Dev mode

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`

### Build + serve from FastAPI

```powershell
cd frontend
npm install
npm run build
```

Then open `http://127.0.0.1:8000/app`

## Endpoints

### 1) Start session (backend generates `session_id`)

`POST /sessions/start`

```json
{
  "exercise_name": "bicep_curl",
  "start_time": "2026-02-17T20:12:00.000000"
}
```

### 2) Start session (frontend provides `session_id`)

`POST /sessions/start-with-id`

```json
{
  "session_id": 123456,
  "exercise_name": "bicep_curl",
  "start_time": "2026-02-17T20:12:00.000000"
}
```

### 3) Batch ingest IMU stream for session

`POST /sessions/{session_id}/imu/batch`

```json
{
  "samples": [
    {
      "ts_micro": 1739826450000000,
      "ax": 0.12,
      "ay": -0.03,
      "az": 9.77,
      "gx": 0.01,
      "gy": -0.14,
      "gz": 0.08
    },
    {
      "ts_micro": 1739826450020000,
      "ax": 0.14,
      "ay": -0.02,
      "az": 9.76,
      "gx": 0.02,
      "gy": -0.11,
      "gz": 0.09
    }
  ]
}
```

### 4) Complete session

`POST /sessions/{session_id}/complete`

## Notes for 50 samples/sec

- Send samples in small batches (e.g. every 1-2 seconds, 50-100 samples per request).
- Keep one active session open while collecting.
- This API uses bulk insert for `imu_data` to reduce DB overhead.

## Frontend BLE flow

1. Select an exercise card in the `/app` page.
2. Fill `Service UUID` from your BLE firmware profile.
3. Optional: fill an `Auto-subscribe Characteristic UUID` (or enable notify from the discovered list after connect).
4. Pick a decoder format matching your packet layout:
   - `6 x float32 (ax..gz)`
   - `uint32 ts + 6 x float32`
   - `6 x int16 / 1000`
   - `uint32 ts + 6 x int16 / 1000`
5. Click `Connect BLE`.
6. Click `Start Session` to create a backend session and begin periodic batch uploads.
7. Click `Stop Session` to flush remaining samples and mark session complete.

Web Bluetooth requires a supported browser (Chrome/Edge) and a secure context. `http://127.0.0.1` is allowed for local development.
