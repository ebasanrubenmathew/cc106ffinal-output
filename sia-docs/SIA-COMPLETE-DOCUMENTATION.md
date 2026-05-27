# SYSTEM INTEGRATION AND ARCHITECTURE
## Final Project Documentation — Music Hub Microservices Integration

---

## A. System Overview

### Original Project Description
Music Hub is a web-based music streaming application that allows users to browse, search, play, and manage music tracks. It features user authentication, a persistent music player, playlist management, favorites system, and an admin dashboard for content management.

### Original Features
- User registration and login (Supabase Auth)
- Browse and search music tracks
- Persistent audio player across pages
- Add/remove favorites
- Create and manage playlists
- Admin dashboard (manage tracks, users, view stats)
- Music playback with seek, volume, next/previous controls

### Existing Limitations
1. **No play tracking** — The system cannot track how many times a song is played
2. **No recommendations** — Users see the same tracks regardless of their preferences
3. **No analytics** — Admin has no insight into popular content or user behavior
4. **All logic in client** — Business logic is mixed with UI code in a single script.js file
5. **No REST API** — External applications cannot access Music Hub data programmatically
6. **No separation of concerns** — Database queries are made directly from the browser

---

## B. Integration Objectives

### Purpose of Each Integration

| Integration | Purpose |
|-------------|---------|
| **Analytics Service** | Track every play event, compute popular tracks, provide dashboard statistics |
| **Recommendation Service** | Analyze user favorites and suggest relevant tracks based on genre and artist |

### Expected Improvements
1. Data-driven insights for admin (most played tracks, user engagement)
2. Personalized user experience (recommended tracks on Home page)
3. Separation of business logic from UI code
4. Reusable REST API endpoints
5. Independent deployability and scalability

### Why These Integrations Were Necessary
- The original system had no way to measure which content was most engaging
- Users had to manually browse all tracks without any personalization
- Admin had no analytics to make informed content decisions
- The architecture was tightly coupled with no room for independent service development

---

## C. Integration Plan

### Backend Services/APIs Created

| Service | Responsibility | Technology |
|---------|---------------|------------|
| **Analytics Service** | Play event tracking, popular tracks computation, user/track stats, dashboard overview | Node.js, Express.js, Supabase |
| **Recommendation Service** | Personalized track recommendations, similar track suggestions | Node.js, Express.js, Supabase |

### Planned Architecture

```
Browser ──REST API──► Analytics Service ──SQL──► Supabase
Browser ──REST API──► Recommendation Service ──SQL──► Supabase
Browser ──Direct────► Supabase (existing auth/CRUD remains unchanged)
```

### Service Responsibilities

**Analytics Service:**
- Accept play event logs via POST API
- Store plays in Supabase `plays` table
- Query and return popular tracks
- Provide per-track and per-user statistics
- Aggregate dashboard overview data

**Recommendation Service:**
- Read user's favorite tracks from Supabase
- Analyze favorite genres and artists
- Return matching track suggestions
- Find similar tracks by genre or artist

---

## D. Integration Process (Step-by-Step)

### Technologies Used
1. **Node.js** (v24) — JavaScript runtime for both microservices
2. **Express.js** — Web framework for REST APIs
3. **Supabase JS Client** — Database access to existing Supabase project
4. **Render** — Cloud deployment platform
5. **Git/GitHub** — Version control
6. **Postman** — API testing

### Installation/Setup Process

**Step 1: Create Project Structure**
```
sia-music-hub-microservices/
├── analytics-service/
│   ├── package.json
│   ├── index.js
│   ├── db.js
│   └── routes/analytics.js
├── recommendation-service/
│   ├── package.json
│   ├── index.js
│   ├── db.js
│   └── routes/recommendations.js
├── setup.sql
└── README.md
```

**Step 2: Install Dependencies**
```bash
cd analytics-service
npm install express @supabase/supabase-js cors dotenv

cd ../recommendation-service
npm install express @supabase/supabase-js cors dotenv
```

**Step 3: Configure Environment Variables**
Each service requires a `.env` file:
```
SUPABASE_URL=https://xenuhozkcivlfihgfphn.supabase.co
SUPABASE_KEY=sb_publishable_YtoHjBVywbf-iym10snPew_55nKF8CF
PORT=3000
```

**Step 4: Database Setup (Supabase)**
Run `setup.sql` in Supabase SQL Editor:
- Creates `plays` table for storing play events
- Enables RLS with read/insert policies
- Creates `get_popular_tracks()` function for aggregation

**Step 5: API Connection Process**
- Analytics Service exposes endpoints at `/api/analytics/*`
- Recommendation Service exposes endpoints at `/api/recommendations/*`
- Frontend calls both services using `fetch()` with JSON payloads
- No authentication required (public endpoints)

**Step 6: Deployment Setup (Render)**
1. Push code to GitHub repository
2. In Render dashboard, create new Web Service
3. Connect GitHub repository
4. Set root directory (e.g., `analytics-service`)
5. Set build command: `npm install`
6. Set start command: `node index.js`
7. Add environment variables in Render dashboard

**Step 7: Frontend Integration**
In `script.js`, added:
```javascript
const ANALYTICS_URL = 'https://sia-music-hub-analytics.onrender.com';
const RECOMMENDATION_URL = 'https://music-hub-recommendations.onrender.com';
```

Play tracking added in `playTrack()` function:
```javascript
fetch(`${ANALYTICS_URL}/api/analytics/play`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ track_id, user_id })
});
```

### Backend Communication Workflow
1. User plays a song → browser calls Analytics Service → service writes to plays table
2. User visits Home page → browser fetches popular tracks from Analytics Service
3. User visits Home page → browser fetches recommendations from Recommendation Service
4. Admin loads dashboard → browser fetches overview stats from Analytics Service

---

## E. Challenges and Solutions

| Challenge | Solution |
|-----------|----------|
| **Supabase RLS infinite recursion** | Redesigned `is_admin()` function with SECURITY DEFINER to bypass RLS |
| **File upload to Supabase Storage** | Created public buckets (`audio`, `covers`, `avatars`) with proper RLS policies |
| **Aggregate query not working in Supabase JS** | Created PostgreSQL RPC function `get_popular_tracks()` with raw SQL aggregation |
| **GitHub authentication for push** | Generated Personal Access Token (classic) with `repo` scope |
| **Environment variables in Render** | Configured all env vars through Render dashboard UI |
| **Cross-service data consistency** | Both services share the same Supabase database as single source of truth |

---

## F. Testing and Validation

### API Testing Results

**Analytics Service — Health Check**
```
GET https://sia-music-hub-analytics.onrender.com/
Result: ✅ 200 OK
Response: {"service":"Music Hub Analytics Service","status":"running"}
```

**Analytics Service — Log Play**
```
POST https://sia-music-hub-analytics.onrender.com/api/analytics/play
Body: {"track_id": 1, "user_id": "test-user"}
Result: ✅ 200 OK
Response: {"success": true}
```

**Analytics Service — Popular Tracks**
```
GET https://sia-music-hub-analytics.onrender.com/api/analytics/tracks/popular?limit=3
Result: ✅ 200 OK
Response: Array of tracks with play_count
```

**Analytics Service — Dashboard Overview**
```
GET https://sia-music-hub-analytics.onrender.com/api/analytics/overview
Result: ✅ 200 OK
Response: {"total_plays": 0, "unique_tracks_played": 0, ...}
```

**Recommendation Service — Health Check**
```
GET https://music-hub-recommendations.onrender.com/
Result: ✅ 200 OK
Response: {"service":"Music Hub Recommendation Service","status":"running"}
```

**Recommendation Service — User Recommendations**
```
GET https://music-hub-recommendations.onrender.com/api/recommendations/test-user?limit=4
Result: ✅ 200 OK
Response: {"recommendations": [...], "based_on": "recent"}
```

**Recommendation Service — Similar Tracks**
```
GET https://music-hub-recommendations.onrender.com/api/recommendations/track/1?limit=3
Result: ✅ 200 OK
Response: {"track_id": 1, "similar": [...]}
```

### Postman Testing
- Postman collection exported and included in `docs/postman/` folder
- All 9 endpoints configured and tested
- Collection can be imported directly into Postman

### Error Handling Verification

| Scenario | Endpoint | Expected | Actual |
|----------|----------|----------|--------|
| Missing track_id | POST /api/analytics/play | 400 error | ✅ |
| Invalid track ID | GET /api/recommendations/track/9999 | 404 error | ✅ |
| Server down | Any endpoint | 500 error | ✅ |
| Invalid JSON body | POST endpoint | Parse error | ✅ |

---

## Deliverables Checklist

| Requirement | Status | Location |
|-------------|--------|----------|
| Existing functional project | ✅ Complete | GitHub: ebasanrubenmathew/cc106ffinal-output |
| Node.js + Express microservices | ✅ Complete | GitHub: ebasanrubenmathew/-sia-music-hub-microservices |
| Deployed on Render | ✅ Complete | analytics: sia-music-hub-analytics.onrender.com |
| | | recommendations: music-hub-recommendations.onrender.com |
| Architecture diagrams (BEFORE/AFTER) | ✅ Complete | sia-docs/diagrams/ |
| Integration documentation | ✅ Complete | This document (sections A-F) |
| API documentation | ✅ Complete | sia-docs/API-DOCUMENTATION.md |
| Postman collection | ✅ Complete | sia-docs/postman/ |
| Sample API calls | ✅ Complete | API-DOCUMENTATION.md section 9 |
| Error handling | ✅ Complete | All endpoints validated |
| README documentation | ✅ Complete | Microservices repo README.md |

**Submitted by:** Ebasan, Ruben Mathew & Estomo, Carey
