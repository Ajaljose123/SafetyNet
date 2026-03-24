# Public Safety Reporting Application

A full-stack MERN (MongoDB, Express, React, Node.js) application for public safety incident reporting and emergency alerts.

## Features
- **Citizen Portal**: Register/Login, Report incidents with GPS location, upload evidence (images/videos), trigger emergency alerts, view incident history, and receive notifications.
- **Authority Portal**: View all incidents, filter by status, update incident statuses, and resolve emergency alerts.
- **Admin Portal**: Full oversight, manage user accounts (view, change roles, delete), monitor all incidents.
- **Role-Based Access Control**: Secure JWT authentication handling "citizen", "authority", and "admin" roles.
- **Interactive UI**: Responsive Tailwind CSS frontend.

## Prerequisites
- Node.js (v18+ recommended)
- MongoDB instance running locally on port 27017, or a MongoDB URI via environment variables.

## Project Structure
- `frontend/` - React SPA (Vite, Tailwind, React Router).
- `backend/` - Node.js & Express REST API Server.

## Installation & Setup

### 1. Backend Setup
1. CD into the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Update `.env` file in the `backend/` folder if needed:
   ```env
   NODE_ENV=development
   PORT=5000
   MONGO_URI=mongodb://localhost:27017/publicsafety
   JWT_SECRET=supersecretjwtkeyforpublicsafetyapp
   ```
4. Start the backend development server:
   ```bash
   npm run dev
   ```

### 2. Frontend Setup
1. CD into the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Your `.env` file in the `frontend/` folder is configured to point to the local backend API:
   ```env
   VITE_API_URL=http://localhost:5000/api
   VITE_GOOGLE_MAPS_API_KEY=YOUR_GOOGLE_MAPS_API_KEY_HERE
   ```
4. Start the Vite development server:
   ```bash
   npm run dev
   ```

## Creating the First Admin
To create the first admin user since registration locks users as 'citizen' by default:
1. Register a user from the React app.
2. Use a tool like MongoDB Compass to connect to `mongodb://localhost:27017/publicsafety`.
3. Locate your user document in the `users` collection and change the `role` field from `"citizen"` to `"admin"`.
4. Log back in and you will have full Admin rights to view `Users Management` and change roles directly via the UI.

## Usage
- Run both servers concurrently (each terminal in its respective folder).
- Uploaded evidences are stored in the local `backend/uploads/` directory.

Enjoy building a safer community! 
