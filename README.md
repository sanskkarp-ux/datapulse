# DataPulse Analytics

> Real-time analytics platform with anomaly detection, predictive forecasting, and WebSocket live updates.

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                      Nginx                          │
│            (Reverse proxy + SSL termination)        │
└───────────┬──────────────────────┬──────────────────┘
            │                      │
    ┌───────▼───────┐      ┌───────▼───────┐
    │  Next.js      │      │  FastAPI       │
    │  Frontend     │      │  Backend       │
    │  :3000        │◄────►│  :8000         │
    └───────────────┘      └───────┬───────┘
                                   │
               ┌───────────────────┼───────────────────┐
               │                   │                   │
    ┌──────────▼──────┐  ┌────────▼────────┐  ┌──────▼──────┐
    │   PostgreSQL    │  │     Redis        │  │   Celery    │
    │   (TimeSeries   │  │  (Pub/Sub +     │  │  Workers +  │
    │    storage)     │  │   Task Broker)  │  │   Beat      │
    └─────────────────┘  └────────────────┘  └─────────────┘
```

## Quick Start

```bash
# 1. Clone and setup environment
git clone <repo>
cd datapulse
cp .env.example .env
# Edit .env with your values

# 2. Launch everything
docker-compose up --build

# App is live at:
# Frontend:  http://localhost:3000
# Backend:   http://localhost:8000
# API Docs:  http://localhost:8000/api/docs (dev mode only)
# Metrics:   http://localhost:8000/metrics
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 (App Router, TypeScript) |
| Charts | Recharts |
| State | Zustand + SWR |
| Backend | Python FastAPI |
| Database | PostgreSQL 16 |
| Cache/Broker | Redis 7 |
| Background Tasks | Celery + Celery Beat |
| Real-time | WebSockets (FastAPI native) |
| ML/Analytics | scikit-learn, statsmodels, scipy, numpy |
| Infrastructure | Docker + Nginx |

## Features

- **Real-time Dashboard** — Live WebSocket feed showing data events and anomaly alerts
- **100k+ Data Ingest** — Chunked bulk INSERT with async Celery processing for large batches
- **Anomaly Detection** — Z-Score, IQR, and Isolation Forest algorithms
- **Predictive Forecasting** — Holt-Winters, Linear Regression, ARIMA models
- **Interactive Charts** — Time series with brush zoom, anomaly overlay, confidence intervals
- **Downsampling** — Client-controlled data density for smooth rendering of millions of points
- **Modular API** — Versioned REST API with full OpenAPI spec

## API Reference

### Datasets
```
POST   /api/v1/datasets          Create dataset
GET    /api/v1/datasets          List datasets
GET    /api/v1/datasets/{id}     Get dataset
PATCH  /api/v1/datasets/{id}     Update dataset
DELETE /api/v1/datasets/{id}     Delete dataset
```

### Ingest
```
POST /api/v1/ingest              Bulk ingest (sync < 10k, async >= 10k)
GET  /api/v1/ingest/task/{id}   Check async task status
```

### Metrics
```
GET /api/v1/metrics/{id}/timeseries   Time series with optional downsampling
GET /api/v1/metrics/{id}/names        Distinct metric names
GET /api/v1/metrics/{id}/stats        Summary statistics (min/max/mean/stddev)
```

### Anomalies
```
POST  /api/v1/anomalies/detect         Synchronous detection
POST  /api/v1/anomalies/detect/async   Background detection
GET   /api/v1/anomalies                List anomalies (filter by severity, etc.)
PATCH /api/v1/anomalies/{id}/acknowledge
```

### Forecast
```
POST /api/v1/forecast    Generate time series forecast
```

### Dashboard
```
GET /api/v1/dashboard/stats   Aggregated KPIs
```

---

## Deployment

### Option 1: Railway (Recommended — Fastest)

1. Install Railway CLI: `npm install -g @railway/cli`
2. Login: `railway login`
3. Create project: `railway new`
4. Add services:
   ```bash
   # PostgreSQL
   railway add --plugin postgresql

   # Redis  
   railway add --plugin redis
   ```
5. Deploy backend:
   ```bash
   cd backend
   railway up --service backend
   ```
6. Set environment variables in Railway dashboard:
   - `DATABASE_URL` (auto-provided by Railway PostgreSQL)
   - `REDIS_URL` (auto-provided by Railway Redis)
   - `SECRET_KEY`
   - `ALLOWED_ORIGINS=https://your-vercel-app.vercel.app`

### Option 2: Render

1. Create a Render account at render.com
2. Connect your GitHub repo
3. Create services:

**PostgreSQL**: New → PostgreSQL → Name it `datapulse-db`

**Redis**: New → Redis → Name it `datapulse-redis`

**Backend Web Service**:
- Environment: Docker
- Root Directory: `./backend`
- Build Command: Docker (uses Dockerfile)
- Environment Variables:
  ```
  DATABASE_URL=<from render postgresql>
  REDIS_URL=<from render redis>
  SECRET_KEY=<generate 32+ char random string>
  CELERY_BROKER_URL=<redis url>/1
  CELERY_RESULT_BACKEND=<redis url>/2
  ENVIRONMENT=production
  ALLOWED_ORIGINS=https://your-app.vercel.app
  ```

**Celery Worker** (Background Worker):
- Same Docker image as backend
- Start Command: `celery -A app.tasks.celery_app worker --loglevel=info`
- Same environment variables

### Option 3: AWS ECS/Fargate

1. Build and push images:
   ```bash
   # Backend
   docker build -t datapulse-backend ./backend
   docker tag datapulse-backend:latest <account>.dkr.ecr.<region>.amazonaws.com/datapulse-backend:latest
   docker push <account>.dkr.ecr.<region>.amazonaws.com/datapulse-backend:latest

   # Frontend
   docker build --build-arg NEXT_PUBLIC_API_URL=https://api.yourdomain.com ./frontend
   docker tag datapulse-frontend:latest <account>.dkr.ecr.<region>.amazonaws.com/datapulse-frontend:latest
   docker push <account>.dkr.ecr.<region>.amazonaws.com/datapulse-frontend:latest
   ```

2. Create ECS Cluster with Fargate launch type
3. Create Task Definitions for backend, celery-worker, celery-beat, frontend
4. Use RDS PostgreSQL and ElastiCache Redis
5. Configure Application Load Balancer with SSL

---

### Frontend: Vercel

1. Push code to GitHub
2. Import repo at vercel.com
3. Set Root Directory: `frontend`
4. Framework: Next.js
5. Environment Variables:
   ```
   NEXT_PUBLIC_API_URL=https://your-backend-url.railway.app
   NEXT_PUBLIC_WS_URL=wss://your-backend-url.railway.app
   ```
6. Deploy!

> **WebSocket on Vercel**: Vercel doesn't support WebSockets on serverless. The frontend connects to your backend's WebSocket directly via `NEXT_PUBLIC_WS_URL`. This works correctly since WebSocket connections go to your backend, not Vercel.

---

## Performance Notes

- **100k+ ingestion**: Points > 10k are dispatched to Celery workers automatically
- **Downsampling**: Request with `?downsample=500` to render 500 representative points from millions
- **Database indexing**: BRIN indexes on timestamp columns for efficient range queries
- **Connection pooling**: SQLAlchemy pool_size=20, max_overflow=40 handles concurrent load
- **Compression**: GZip middleware on FastAPI + nginx reduces payload by 60-80%
- **WebSocket multi-worker**: Redis pub/sub ensures messages reach all Uvicorn workers

## Development

```bash
# Backend
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload

# Celery worker (separate terminal)
celery -A app.tasks.celery_app worker --loglevel=debug

# Frontend
cd frontend
npm install
npm run dev
```

## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL async URL |
| `REDIS_URL` | ✅ | Redis URL for pub/sub |
| `SECRET_KEY` | ✅ | JWT/app secret (32+ chars) |
| `CELERY_BROKER_URL` | ✅ | Redis URL for Celery |
| `CELERY_RESULT_BACKEND` | ✅ | Redis URL for results |
| `ALLOWED_ORIGINS` | ✅ | Comma-separated CORS origins |
| `ENVIRONMENT` | ✅ | `development` or `production` |
| `LOG_LEVEL` | ❌ | Default: `INFO` |
| `NEXT_PUBLIC_API_URL` | ✅ | Backend URL (frontend) |
| `NEXT_PUBLIC_WS_URL` | ✅ | WebSocket URL (frontend) |
