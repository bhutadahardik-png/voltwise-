# ⚡ VoltWise – Household Electricity Intelligence

VoltWise helps Indian households **understand, predict and reduce** their electricity bill and carbon footprint.
Upload a bill (PDF or photo), and VoltWise reads it, explains it in plain words, compares months, finds unusual usage,
predicts next month and suggests savings. Bills are read (OCR) locally in your browser; your account and data are stored in MongoDB Atlas.


## Features
- **Bill upload with real OCR** – PDF.js (text PDFs) + Tesseract.js (photos/scans), running locally; verify and correct before saving.
- **Dashboard** with 3D tilt cards, animated numbers and a 3D house whose windows react to your usage.
- **Explain it simply** – click any number for an animated 3D explanation (meter, bill pie, bars, score ring, bulb + unit tank).
- **Bill comparison**, **consumption analytics** (daily calendar, goals, budget), **appliance analyzer** with a **what-if simulator**.
- **Anomaly detection**, **next-month prediction** (transparent method), **tariff comparison** (editable slabs), **saving recommendations**.
- **Eco Impact** – 3D island forest, "what if I cut X%", green streak, eco levels, shareable stats and a **Green Household certificate (PDF)**.
- **Eco mode** – a battery saver that pauses 3D and decorative animation (turns on automatically on low battery).
- **Ask VoltWise** assistant (rule-based, answers from your data), **Ctrl+K** command search, alert centre.
- **Reports** – bill statement and analysis report as PDF / print; CSV and JSON export; local backup & restore.
- Household members, search/filter/sort bills, MongoDB persistence.

## Tech
React 19 · Vite · Tailwind CSS 4 · React Router · Recharts · three.js / @react-three/fiber · Tesseract.js · PDF.js · jsPDF · Lucide icons.

## Setup (first time)

VoltWise stores accounts and data in **MongoDB Atlas**. A small Node server (`server/`) sits between the app and the database, hashes passwords (bcrypt) and issues login tokens (JWT).

### 1. Create a free MongoDB Atlas cluster
1. Sign up at https://www.mongodb.com/cloud/atlas/register.
2. Create a project, then **Create a cluster** -> choose the free **M0** tier and the nearest region.
3. **Database Access -> Add New Database User**: choose a username and password (avoid `@ : /` in the password). Give it "Read and write to any database".
4. **Network Access -> Add IP Address**: add your current IP, or `0.0.0.0/0` for testing / when hosting.
5. **Database -> Connect -> Drivers**: copy the connection string. It looks like
   `mongodb+srv://USER:PASSWORD@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority`
   Replace `PASSWORD` with your database user's password. Collections are created automatically on first use.

### 2. Create `.env`
Copy `.env.example` to `.env` and fill in:
```
MONGODB_URI=<your connection string>
MONGODB_DB=voltwise
JWT_SECRET=<long random string>
```
- Generate `JWT_SECRET` with: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
- Never commit `.env`.

## Run it
```bash
npm install
npm run dev        # http://localhost:5173  (app + API together)
npm run build      # production build in /dist
npm start          # serves /dist + API on port 8787
```
For hosting (Render, Railway, a VPS), run `npm run build` then `npm start`, and set the same variables from `.env` as environment variables. Make sure Atlas Network Access allows the host's IP.

## How it works
- **Register / log in:** `POST /api/auth/register` and `/login`. Passwords are bcrypt-hashed in the `users` collection; the browser keeps only a signed token.
- **Your data:** bills, appliances, daily readings, tariffs, household and settings are saved to the `userdata` collection (one document per user) shortly after every change and loaded at login, so they follow you across devices.
- Theme, sound and eco-mode preferences stay in the browser.

## Project structure
```
src/
  components/   ui, charts (3D bars, axes), explain (3D scenes), eco, reports
  pages/        one file per page (Overview, Upload, Bills, Comparison, Analytics, Appliances, Anomalies, ...)
  services/     OCR, bill parser, PDF reports, sample bills, eco certificate
  state/        central store and auth (talk to the API), derived data
  utils/        calculations: analytics, tariff slabs, forecast, anomalies, eco, formatting
  data/         sample bills, appliances and tariffs (clearly marked as samples)
server/         Node API: accounts and per-user data (MongoDB)
scripts/        copies the OCR engine into /public so OCR works offline
```

## Honest limitations
- Appliance-level usage is **estimated** from the wattage and hours you enter, not measured.
- Built-in tariff rates are **samples**, not official; edit them to match your bill.
- Predictions, savings, and CO₂ figures are **estimates**, not guarantees (CO₂ factor 0.82 kg/kWh is editable).
- OCR accuracy depends on image quality; always verify the extracted values.
