<div align="center">

# 🌍 LingoLive

### A Full-Stack Real-Time Language Exchange Platform

Practice languages through **real-time video calls, voice chat, live messaging, and community rooms** with people worldwide.

![React](https://img.shields.io/badge/React-19-blue?logo=react)
![Node.js](https://img.shields.io/badge/Node.js-Express-green?logo=node.js)
![MongoDB](https://img.shields.io/badge/MongoDB-Database-green?logo=mongodb)
![Socket.IO](https://img.shields.io/badge/Socket.IO-RealTime-black?logo=socket.io)
![WebRTC](https://img.shields.io/badge/WebRTC-Video%20Calling-blue)
![Redis](https://img.shields.io/badge/Redis-Matchmaking-red?logo=redis)
![License](https://img.shields.io/badge/License-MIT-blue)

🌐 **Live Demo:** <LIVE_URL>

📖 **Backend API:** <BACKEND_URL>

</div>

---

# 📑 Table of Contents

- Project Overview
- Features
- Tech Stack
- Installation
- Environment Variables
- Deployment
- Future Improvements

---

# 🚀 Project Overview

LingoLive is a **real-time language exchange platform** where users can practice foreign languages through video calls, voice conversations, real-time messaging, and interactive language rooms.

The platform combines **WebRTC**, **Socket.IO**, **Redis**, and **MongoDB** to provide a scalable communication experience while maintaining secure authentication using **JWT** and **Google OAuth**.

---

# ✨ Features

## Authentication

- Email & Password Login
- Google OAuth Login
- JWT Authentication
- HTTP-only Cookie Authentication
- Secure Logout

---

## User Profile

- User Profile
- Language Preferences
- Profile Picture
- Bio
- Location
- Online Status

---

## Quick Match

- Random Language Partner Matching
- Redis Queue
- Real-Time Matchmaking
- Video Call
- Audio Call
- Live Chat
- Screen Sharing
- End Chat

---

## Friend System

- Send Friend Request
- Accept / Reject Request
- Friend List
- Persistent Chat History
- Personal Video Calling
- Audio Calling

---

## Community Rooms

- Create Room
- Join Request
- Host Approval
- Multi-user Video Room
- Voice Room
- Text Chat
- Screen Sharing
- Room Capacity (2–5 Users)

---

## Messaging

- Real-time Messaging
- Typing Indicators
- Read Receipts
- Persistent Chat History (Friends Only)

---

## Security

- JWT Authentication
- Google OAuth
- HTTP-only Cookies
- Password Hashing (bcrypt)
- CORS Protection
- Rate Limiting
- Input Validation

---

# 🛠 Tech Stack

## Frontend

- React.js
- React Router
- Tailwind CSS
- Axios
- Socket.IO Client

---

## Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- Redis
- Socket.IO
- WebRTC Signaling
- JWT
- Google OAuth
- Cloudinary

---

## Deployment

- Vercel
- Render
- MongoDB Atlas
- Upstash Redis

---


# ⚡ Installation

## Clone Repository

```bash
git clone <repository-url>

cd LingoLive
```

---

## Backend

```bash
cd backend

npm install

npm run dev
```

---

## Frontend

```bash
cd frontend

npm install

npm run dev
```

---

# 🔑 Environment Variables

## Backend

```env
PORT=5001

NODE_ENV=development

MONGODB_URI=

JWT_SECRET_KEY=

CLIENT_ORIGIN=

REDIS_URL=

GOOGLE_CLIENT_ID=

GOOGLE_CLIENT_SECRET=

GOOGLE_REDIRECT_URI=

CLOUDINARY_CLOUD_NAME=

CLOUDINARY_API_KEY=

CLOUDINARY_API_SECRET=
```

---

## Frontend

```env
VITE_BACKEND_URL=

VITE_GOOGLE_CLIENT_ID=
```

---



## Authentication

```
POST /api/auth/signup

POST /api/auth/login

GET /api/auth/me

POST /api/auth/logout

GET /api/auth/google
```

---

## Users

```
GET /api/users

PUT /api/users/profile

GET /api/users/friends
```

---

## Rooms

```
POST /api/rooms

GET /api/rooms

POST /api/rooms/join

PATCH /api/rooms/approve
```

---

## Messages

```
GET /api/messages

POST /api/messages
```

---

# 🚀 Deployment

Frontend

- Vercel

Backend

- Render

Database

- MongoDB Atlas

Redis

- Upstash Redis

Media Storage

- Cloudinary

---

# 📈 Future Improvements

- AI Language Translation
- AI Pronunciation Feedback
- Room Moderation
- Message Search
- Video Recording
- Meeting Scheduling
- Language Learning Progress
- Mobile Application

---

# 🤝 Contributing

Contributions are welcome!

1. Fork the repository.

2. Create your feature branch.

3. Commit your changes.

4. Push to the branch.

5. Open a Pull Request.

---

# 📄 License

This project is licensed under the MIT License.

---

<div align="center">

Made with ❤️ using React, Node.js, Express, MongoDB, Redis, Socket.IO & WebRTC

</div>