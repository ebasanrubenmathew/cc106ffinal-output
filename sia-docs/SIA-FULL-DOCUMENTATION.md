# 🎵 MUSIC HUB — SYSTEM INTEGRATION & ARCHITECTURE
## FINAL PROJECT DOCUMENTATION

### Project Overview
Enhancing an existing Music Hub web application through the development and integration of two backend microservices: Analytics Service and Recommendation Service.

---

## 1. SYSTEM OVERVIEW

### Original Project
**Music Hub** is a web-based music streaming application that allows users to:
- Browse and search for music tracks
- Create and manage playlists
- Favorite tracks
- Listen to music with a persistent player
- Admin dashboard for managing tracks, users, and content

**Original Architecture:**
```
[Browser] ──► Supabase (Auth, Database, Storage)
```

**Original Limitations:**
- No play tracking or analytics
- No personalized recommendations
- No separation of backend concerns
- All logic in client-side JavaScript
- No REST API endpoints for data access

---

## 2. INTEGRATION OBJECTIVES

| Service | Purpose | Improvement |
|---------|---------|-------------|
| **Analytics Service** | Track play events, compute popular tracks, provide dashboard stats | Data-driven insights, popular content discovery |
| **Recommendation Service** | Suggest tracks based on favorites, genre, and artists | Personalized user experience, content discovery |

---

## 3. MICROSERVICES ARCHITECTURE

### Architecture Diagram (AFTER Integration)

```
┌─────────────────────────────────────────────────────────────────────┐
│                         USER'S BROWSER (HTML/JS)                    │
│                                                                     │
│  ┌──────────────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │  Home / Library      │  │  Profile     │  │  Admin Dashboard │  │
│  │  Musicplay           │  │  Favorites   │  │  Manage Music    │  │
│  └───────┬──────────────┘  └──────┬───────┘  └────────┬─────────┘  │
│          │                        │                    │            │
└──────────┼────────────────────────┼────────────────────┼────────────┘
           │                        │                    │
           ▼                        ▼                    ▼
┌─────────────────────┐  ┌─────────────────────┐  ┌──────────────────┐
│  ANALYTICS SERVICE  │  │ RECOMMENDATION      │  │  SUPABASE        │
│  (Node.js/Express)  │  │ SERVICE             │  │  (PostgreSQL)    │
│  Render:            │  │ (Node.js/Express)   │  │                  │
│  sia-music-hub-     │  │ Render:             │  │  • Auth          │
│  analytics          │  │ music-hub-          │  │  • Tracks        │
│                     │  │ recommendations     │  │  • Favorites     │
│  POST /api/analytics│  │                     │  │  • Profiles      │
│    /play            │  │ GET /api/           │  │  • Plays (NEW)   │
│  GET  /tracks/      │  │   recommendations/  │  └──────────────────┘
│       popular       │  │   :userId           │
│  GET  /tracks/      │  │ GET /api/           │
│       :id/stats     │  │   recommendations/  │
│  GET  /users/       │  │   track/:trackId    │
│       :id/stats     │  └─────────────────────┘
│  GET  /overview     │
└─────────────────────┘
```

### Service Communication Flow

```
1. User plays a track
   └─► Musicplay.html calls POST /api/analytics/play
       └─► Analytics Service inserts row into Supabase `plays` table

2. User visits Home page
   └─► Home.html calls GET /api/analytics/tracks/popular
   │   └─► Analytics Service queries plays table, returns top tracks
   └─► Home.html calls GET /api/recommendations/:userId
       └─► Recommendation Service queries favorites + tracks, returns suggestions

3. Admin views Dashboard
   └─► Admin.html calls GET /api/analytics/overview
       └─► Analytics Service returns total plays, unique listeners, etc.
```

---

## 4. TECHNOLOGIES USED

| Technology | Purpose |
|------------|---------|
| Node.js | Runtime environment for microservices |
| Express.js | REST API framework |
| Supabase | PostgreSQL database (existing) |
| Render | Deployment platform |
| JavaScript (Vanilla) | Frontend logic |
| GitHub | Version control |
| Postman | API testing and documentation |

---

## 5. API DOCUMENTATION

### Analytics Service
**Base URL:** `https://sia-music-hub-analytics.onrender.com`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Health check |
| POST | `/api/analytics/play` | Log a play event |
| GET | `/api/analytics/tracks/popular?limit=10` | Top played tracks |
| GET | `/api/analytics/tracks/:id/stats` | Track play count & listeners |
| GET | `/api/analytics/users/:id/stats` | User listening stats |
| GET | `/api/analytics/overview` | Dashboard overview |

### Recommendation Service
**Base URL:** `https://music-hub-recommendations.onrender.com`

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Health check |
| GET | `/api/recommendations/:userId?limit=6` | Personalized recommendations |
| GET | `/api/recommendations/track/:trackId?limit=5` | Similar tracks |

---

## 6. SAMPLE API CALLS

### Log a Play
```bash
curl -X POST https://sia-music-hub-analytics.onrender.com/api/analytics/play \
  -H "Content-Type: application/json" \
  -d '{"track_id": 1, "user_id": "550e8400-e29b-41d4-a716-446655440000"}'
```

### Get Popular Tracks
```bash
curl https://sia-music-hub-analytics.onrender.com/api/analytics/tracks/popular?limit=5
```

### Get Dashboard Overview
```bash
curl https://sia-music-hub-analytics.onrender.com/api/analytics/overview
```

### Get Recommendations
```bash
curl https://music-hub-recommendations.onrender.com/api/recommendations/550e8400-e29b-41d4-a716-446655440000?limit=6
```

### Get Similar Tracks
```bash
curl https://music-hub-recommendations.onrender.com/api/recommendations/track/1?limit=5
```

---

## 7. SAMPLE RESPONSES

### Popular Tracks
```json
[
  {
    "id": 1,
    "play_count": 25,
    "tracks": {
      "id": 1,
      "title": "Leaves",
      "genre": "Pop",
      "cover_url": "https://example.com/cover.jpg"
    }
  }
]
```

### Dashboard Overview
```json
{
  "total_plays": 1250,
  "unique_tracks_played": 45,
  "unique_listeners": 30,
  "most_played_track": {
    "track_id": 1,
    "count": 25
  }
}
```

### Recommendations
```json
{
  "recommendations": [
    {
      "id": 3,
      "title": "711",
      "cover_url": "https://example.com/cover.jpg",
      "artists": { "name": "TONEEJAY" }
    }
  ],
  "based_on": "genre"
}
```

---

## 8. DEPLOYMENT

### Render Services

| Service | URL | Status |
|---------|-----|--------|
| Analytics | https://sia-music-hub-analytics.onrender.com | Live |
| Recommendations | https://music-hub-recommendations.onrender.com | Live |

### Environment Variables
```
SUPABASE_URL=https://xenuhozkcivlfihgfphn.supabase.co
SUPABASE_KEY=sb_publishable_YtoHjBVywbf-iym10snPew_55nKF8CF
PORT=3000
```

---

## 9. GITHUB REPOSITORIES

| Repository | Link |
|------------|------|
| Frontend (Original) | https://github.com/ebasanrubenmathew/cc106ffinal-output |
| Microservices (New) | https://github.com/ebasanrubenmathew/-sia-music-hub-microservices |

### Repository Structure (Microservices)
```
-sia-music-hub-microservices/
├── analytics-service/
│   ├── package.json
│   ├── index.js
│   ├── db.js
│   ├── routes/
│   │   └── analytics.js
│   └── .env
├── recommendation-service/
│   ├── package.json
│   ├── index.js
│   ├── db.js
│   ├── routes/
│   │   └── recommendations.js
│   └── .env
├── docs/
│   ├── API-DOCUMENTATION.md
│   └── postman/
│       └── Music-Hub-Microservices.postman_collection.json
├── setup.sql
├── README.md
└── .gitignore
```

---

## 10. CHALLENGES AND SOLUTIONS

| Challenge | Solution |
|-----------|----------|
| Supabase RLS infinite recursion | Used SECURITY DEFINER functions and simplified policies |
| File upload to Supabase Storage | Created public buckets with proper RLS policies |
| Cross-service authentication | Made microservices publicly accessible (no auth required) |
| Supabase aggregate queries | Created PostgreSQL RPC function `get_popular_tracks` |
| GitHub PAT permissions | Generated classic token with `repo` scope |

---

## 11. TESTING AND VALIDATION

All endpoints were tested using:
- **curl** (command-line)
- **Postman** (collection included in docs/)
- **Browser console** (fetch API)

### Test Results

| Endpoint | Method | Status | Response |
|----------|--------|--------|----------|
| `/` | GET | ✅ 200 | `{ "service": "running" }` |
| `/api/analytics/play` | POST | ✅ 201 | `{ "success": true }` |
| `/api/analytics/tracks/popular` | GET | ✅ 200 | Array of tracks |
| `/api/analytics/tracks/:id/stats` | GET | ✅ 200 | Track stats object |
| `/api/analytics/overview` | GET | ✅ 200 | Overview object |
| `/api/recommendations/:userId` | GET | ✅ 200 | Recommendations object |
| `/api/recommendations/track/:trackId` | GET | ✅ 200 | Similar tracks array |
