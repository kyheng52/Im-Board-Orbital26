# Im-Board-Orbital26

Repository for Orbital project I'm Board.

## Local Development Setup

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher
- A Firebase project (the team's shared project or your own)

---

### 1. Clone the repository

```bash
git clone https://github.com/<your-org>/Im-Board-Orbital26.git
cd Im-Board-Orbital26
```

---

### 2. Configure the frontend environment

Create a `.env` file inside the `frontend/` directory:

```bash
cp frontend/.env.example frontend/.env   # if an example file exists, otherwise create it manually
```

Populate `frontend/.env` with your Firebase project's web app config (found in the Firebase console under **Project Settings → Your apps**):

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

---

### 3. Configure the backend service account

The backend uses Firebase Admin SDK and requires a service account key.

1. In the Firebase console, go to **Project Settings → Service accounts**.
2. Click **Generate new private key** and download the JSON file.
3. Rename it to `serviceAccountKey.json` and place it at `backend/serviceAccountKey.json`.

---

### 4. Install dependencies

Run this from the **root** of the repository, then in each sub-package:

```bash
npm install              # root deps (firebase-admin)
cd frontend && npm install
cd ../backend && npm install
```

---

### 5. Start the backend

```bash
cd backend
npm start
```

The backend server will start on **http://localhost:3001**.

---

### 6. Start the frontend

Open a second terminal:

```bash
cd frontend
npm run dev
```

The frontend dev server will start on **http://localhost:5173**.

---

### Multiplayer testing

1. Open 2 private windows and sign in/create 2 different user accounts
2. Create a room lobby on one user account, and join the room using room code with the other user
3. Check that the lobby details are updated simultaneously in real time to reflec the users in the lobby
4. Enter the game room, check that the game state on all players screens are updated simultaneously

---

### Tech stack reference

| Layer    | Technology                                      |
|----------|-------------------------------------------------|
| Frontend | React Router v7, React 19, Tailwind CSS v4, TypeScript |
| Realtime | Socket.io (client + server)                     |
| Auth/DB  | Firebase Auth, Firestore                        |
| Backend  | Node.js, Express, Firebase Admin SDK            |
