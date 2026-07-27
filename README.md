# Im-Board-Orbital26

Repository for Orbital project I'm Board.


### Prerequisites

- [Node.js](https://nodejs.org/) v20 or higher

---

### 1. Clone the repository

```bash
git clone https://github.com/<your-org>/Im-Board-Orbital26.git
cd Im-Board-Orbital26
```

---

### 2. Create a Firebase project

Firebase provides the login system (Auth) and the database (Firestore) for this app.

1. Go to the [Firebase console](https://console.firebase.google.com/) and sign in with your Google account.
2. Click **Add project** (or **Create a project**).
3. Give it any name (e.g. `im-board-dev`) and click **Continue**.
4. Click **Create project**, then **Continue** once it finishes.

#### 2a. Enable sign-in methods

The app supports logging in with email/password and with Google.

1. In the left sidebar, go to **Build > Authentication**.
2. Click **Get started**.
3. Under the **Sign-in method** tab, click **Email/Password**, toggle it **Enable**, and click **Save**.
4. Click **Add new provider**, choose **Google**, toggle it **Enable**, pick a support email, and click **Save**.

#### 2b. Create the Firestore database

1. In the left sidebar, go to **Build > Firestore Database**.
2. Click **Create database**.
3. Choose any location close to you, and click **Next**.
4. Select **Start in test mode** and click **Create**.

#### 2c. Register a web app and get your config

1. Click the gear icon next to **Project Overview** (top left) and choose **Project settings**.
2. Scroll down to **Your apps** and click the **</>** (web) icon to register a new web app.
3. Give it a nickname (e.g. `im-board-web`) and click **Register app**. You don't need Firebase Hosting.
4. You'll now see a `firebaseConfig` object with values like `apiKey`, `authDomain`, etc.

---

### 3. Configure the frontend environment

Create a `.env` file inside the `frontend/` directory:

```bash
cp frontend/.env.example frontend/.env
```

Open `frontend/.env` in your editor and fill it in using the `firebaseConfig` values from step 2c:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```


### 4. Configure the backend service account

The backend uses the Firebase Admin SDK, which authenticates using a service account key (not the web config above).

1. In the Firebase console, go to **Project settings > Service accounts**.
2. Click **Generate new private key**, then confirm **Generate key** — this downloads a `.json` file.
3. Move that file into the `backend/` folder and rename it to exactly `serviceAccountKey.json`, so the final path is `backend/serviceAccountKey.json`.


---

### 5. Configure voice chat with Agora

Voice chat runs on Agora and needs its own credentials.

```bash
cp backend/.env.example backend/.env
```

#### 5a. Get Agora credentials

1. Go to [agora.io](https://www.agora.io/) and click **Sign up** (top right). Verify your email when prompted.
2. Once logged in, you'll land on the [Agora console](https://console.agora.io/). Click **Project Management** in the left sidebar.
3. Click **Create** (or **Project Management > Create a Project**).
4. Give it any name (e.g. `im-board-dev`), select **Secured mode: APP ID + Token** as the authentication mechanism, and click **Submit**.
5. Your new project now appears in the list with an **App ID** column — copy that value.
6. In that row, click the **Config** icon (or open the project) to find **Primary Certificate**. Click the eye/reveal icon to show it, and copy that value too.

#### 5b. Fill in the backend `.env`

Open `backend/.env` and paste in the values from above:

```env
AGORA_APP_ID=your_app_id
AGORA_APP_CERTIFICATE=your_app_certificate
```

---

### 6. Install dependencies

Install dependencies for the frontend and backend separately:

```bash
cd frontend && npm install
cd ../backend && npm install
```

---

### 7. Start the backend

```bash
cd backend
npm start
```

The backend server will start on **http://localhost:3001**. 

---

### 8. Start the frontend

Open a **second** terminal (keep the backend running in the first one):

```bash
cd frontend
npm run dev
```

The frontend dev server will start on **http://localhost:5173**. Open that URL in your browser.

---


### Multiplayer testing

1. Open 2 private windows and sign in or create 2 different user accounts (you will be prompted to set a username on first login).
2. Create a room lobby on one user account, and join the room using the room code with the other user.
3. Check that the lobby details are updated simultaneously in real time to reflect the users in the lobby.
4. Enter the game room and check that the game state on all player screens updates simultaneously.
5. If step 4 above was completed, check that the mute button in-game switches from "Connecting..." to "Mute Mic" on both windows, and that unmuting one window is audible on the other.

---

### Tech stack reference

| Layer    | Technology                                      |
|----------|-------------------------------------------------|
| Frontend | React Router v7, React 19, Tailwind CSS v4, TypeScript |
| Realtime | Socket.io (client + server)                     |
| Voice    | Agora RTC                                       |
| Auth/DB  | Firebase Auth, Firestore                        |
| Backend  | Node.js, Express, Firebase Admin SDK            |
