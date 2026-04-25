# 🌱 Aguka Smart Farming Kit

**Aguka** is an affordable, inclusive smart farming solution designed for the **Imbaraga Farmers Organization** to support smallholder farmers in Rwanda — with or without smartphones.

## Features

- **📊 Sensor Dashboard** – Real-time monitoring of soil moisture, temperature, humidity, rainfall, soil pH, and light intensity
- **💧 Irrigation Management** – Manual, scheduled, and moisture-triggered irrigation control with zone management
- **💡 Farming Recommendations** – AI-driven crop-specific advice (maize, beans, sorghum, potato, vegetables) based on live sensor data
- **🔔 Alerts & Notifications** – Threshold-based alerts with severity levels in English and Kinyarwanda
- **📱 SMS Interface** – Feature phone access via SMS commands for farmers without smartphones
- **🌍 Bilingual Support** – Full English and Kinyarwanda (Ikinyarwanda) interface
- **⚡ Real-time Updates** – WebSocket-based live sensor feed

---

## Architecture

```
Aguka-kit/
├── backend/           # Node.js + Express REST API
│   ├── src/
│   │   ├── database/  # SQLite database setup (better-sqlite3)
│   │   ├── models/    # Data models (farms, sensors, irrigation, alerts)
│   │   ├── routes/    # API routes
│   │   └── services/  # Business logic
│   │       ├── sensorSimulator.js      # Sensor data generation & threshold checks
│   │       ├── recommendationEngine.js # Crop-specific farming advice engine
│   │       └── smsInterface.js         # SMS command processor (EN/RW)
│   └── tests/         # Jest API tests
└── frontend/          # Responsive HTML/CSS/JS web app
    └── public/
        ├── index.html
        ├── css/style.css
        └── js/
            ├── i18n.js   # Translations (English / Kinyarwanda)
            ├── api.js    # API client
            └── app.js    # Main application logic
```

---

## Quick Start

### Prerequisites

- Node.js ≥ 18

### Installation

```bash
# Install backend dependencies
cd backend
npm install

# Start the server
npm start
```

The app will be available at **http://localhost:3000**

### Development Mode (auto-reload)

```bash
cd backend
npm run dev
```

### Running Tests

```bash
cd backend
npm test
```

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/health` | Health check |
| GET    | `/api/farms` | List all farms |
| POST   | `/api/farms` | Create a farm |
| GET    | `/api/sensors/:farmId/latest` | Latest sensor readings |
| POST   | `/api/sensors/:farmId/simulate` | Trigger sensor simulation |
| GET    | `/api/sensors/:farmId/history/:type` | Sensor history |
| GET    | `/api/irrigation/:farmId/schedules` | Irrigation schedules |
| POST   | `/api/irrigation/:farmId/start` | Start irrigation |
| POST   | `/api/irrigation/:farmId/stop` | Stop irrigation |
| GET    | `/api/recommendations/:farmId` | Get farming tips |
| GET    | `/api/alerts/:farmId` | Get alerts |
| POST   | `/api/sms/receive` | Process SMS command |

---

## SMS Commands

| English | Kinyarwanda | Action |
|---------|-------------|--------|
| `STATUS` | `REBA` | Check sensor readings |
| `IRRIGATE` | `HIRA` | Start irrigation |
| `STOP` | `HAGARIKA` | Stop irrigation |
| `ALERTS` | `IMPANURO` | Get recent alerts |
| `TIPS` | `INAMA` | Get farming advice |
| `REGISTER [name]` | `IYANDIKISHE [izina]` | Register farm |
| `HELP` | `UBUFASHA` | Show help |

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and configure:

```env
PORT=3000
DB_PATH=./aguka.db
SENSOR_SIMULATION=true
SENSOR_INTERVAL_MS=30000
SOIL_MOISTURE_LOW=30
SOIL_MOISTURE_HIGH=80
TEMP_MIN=15
TEMP_MAX=35
```

---

## License

MIT © Imbaraga Farmers Organization
