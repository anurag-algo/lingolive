# LingoLive

Language-exchange chat and video calling built with React, Express, MongoDB, and Stream.

## Run locally

1. Copy `backend/.env.example` to `backend/.env` and add your MongoDB and Stream credentials.
2. Copy `frontend/.env.example` to `frontend/.env` and use the same Stream API key.
3. In separate terminals, run:

   ```powershell
   cd backend
   npm install
   npm run dev
   ```

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

The frontend runs at `http://localhost:5173` and the API at `http://localhost:5001`.

Both chat and video require a Stream application with chat and video enabled. MongoDB must be reachable through `MONGO_URI`.
