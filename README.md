# SCAN-AI

An automated slot-filling system that:
- Connects to a scheduling API with a securely stored API key
- Scans schedules for open slots in real time
- Matches likely clients based on historical booking behavior
- Detects overdue clients based on personal booking cadence
- Sends first and second wave notifications to fill open slots

The codebase is intentionally modular so providers can be swapped (Square, Stripe, custom scheduling API, etc.) by adding new provider adapters.

## Stack
- **Backend:** Node.js + Express
- **Frontend:** React + Vite

## Project Structure
- `backend/src/providers` - pluggable API provider layer
- `backend/src/services` - scanner, matching, overdue, notifications, orchestration
- `backend/src/storage` - encrypted API key storage
- `backend/src/routes` - API endpoints
- `frontend/src` - React dashboard UI

## Run Locally

1. Install dependencies:
   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

2. Configure backend environment:
   ```bash
   cp backend/.env.example backend/.env
   ```

3. Start backend + frontend:
   ```bash
   npm run dev
   ```

4. Open frontend:
   - http://localhost:5173

## API Endpoints
- `GET /health`
- `GET /api/connection/status`
- `POST /api/connection/connect`
- `DELETE /api/connection/:providerName`
- `GET /api/square/connect`
- `GET /api/square/callback`
- `POST /api/automation/run`
- `GET /api/automation/logs`
- `GET /api/logs`

## Square OAuth Setup
Set these backend environment variables to enable Square OAuth:
- `SQUARE_ENVIRONMENT` - `sandbox` or `production`
- `SQUARE_APPLICATION_ID` - Square app ID
- `SQUARE_APPLICATION_SECRET` - Square app secret
- `SQUARE_REDIRECT_URI` - callback URL registered in Square, defaults to `${APP_BASE_URL}/api/square/callback`
- `SQUARE_SCOPES` - space-delimited Square scopes, defaults to appointment/customer/merchant read scopes
- `SQUARE_SUCCESS_REDIRECT_URL` - optional post-connect redirect target

Visit `/api/square/connect` to start authorization. Square redirects back to `/api/square/callback`, where the backend exchanges the code and stores the Square access token encrypted as the `square` provider connection.

## How the Core Logic Works
1. **Connection**
   - API key is encrypted with AES-256-GCM and persisted to `backend/data/connection-store.json`
   - Raw keys are never exposed through API responses

2. **Schedule Scanner**
   - Provider returns booked/open slots
   - Open slots are extracted and logged

3. **Client Preference Matching**
   - Historical bookings are scored against each open slot by:
     - service type similarity
     - day-of-week similarity
     - hour-of-day similarity
   - Clients are ranked by score

4. **Overdue Detection**
   - Each client cadence is computed from intervals between historical bookings
   - A client is overdue when `daysSinceLastBooking > averageCadenceDays`

5. **Notifications**
   - **First wave:** top matched overdue clients
   - **Second wave:** if still open after delay, all remaining overdue clients
   - Notification transport is currently a stub (queued events + logs), ready for SMS/email/in-app providers

## Extending Providers
Create a provider class in `backend/src/providers` that extends `BaseSchedulingProvider` and implement:
- `validateConnection()`
- `fetchSchedule()`
- `fetchClients()`
- `fetchHistoricalBookings()`

Then register it in `providerFactory.js`.
