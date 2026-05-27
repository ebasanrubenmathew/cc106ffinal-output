# Architecture Diagrams

## BEFORE Integration (Original System)

```
┌─────────────────────────────────────────────────────────────┐
│                      USER'S BROWSER                          │
│                                                              │
│  ┌─────────────┐  ┌────────────┐  ┌──────────────────────┐  │
│  │  index.html  │  │ Home.html  │  │  Admin.html          │  │
│  │  (Sign In)   │  │ (Browse)   │  │  Managemusic.html    │  │
│  └──────┬───────┘  └─────┬──────┘  │  manageuser.html     │  │
│         │                │          └──────────┬───────────┘  │
│         └────────────────┼─────────────────────┘              │
│                          │                                    │
│                    ┌─────┴──────┐                            │
│                    │  script.js  │  (All logic here)          │
│                    └─────┬──────┘                            │
└──────────────────────────┼──────────────────────────────────┘
                           │
                           ▼
              ┌─────────────────────────┐
              │       SUPABASE           │
              │  (Single Backend)        │
              │                         │
              │  • Auth                  │
              │  • Database (PostgreSQL) │
              │  • Storage               │
              └─────────────────────────┘

Limitations:
  ✗ No play tracking / analytics
  ✗ No personalized recommendations
  ✗ No separation of backend concerns
  ✗ All business logic in client-side JS
  ✗ No REST API endpoints
```

---

## AFTER Integration (With Microservices)

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          USER'S BROWSER (HTML/JS)                           │
│                                                                             │
│  ┌──────────────┐  ┌──────────┐  ┌───────────┐  ┌────────────┐  ┌───────┐  │
│  │  index.html  │  │ Home.html │  │Library    │  │ Admin.html │  │Profile│  │
│  │  (Sign In)   │  │ (Browse)  │  │Favorites  │  │ Manage     │  │       │  │
│  └──────┬───────┘  └─────┬─────┘  │Musicplay  │  │ Music/User │  └───┬───┘  │
│         │                │         └─────┬─────┘  └──────┬──────┘    │      │
│         └────────────────┼───────────────┼───────────────┼───────────┘      │
│                          │               │               │                  │
└──────────────────────────┼───────────────┼───────────────┼──────────────────┘
                           │               │               │
         ┌─────────────────┘               │               └──────────────────┐
         ▼                                 ▼                                  ▼
┌────────────────────┐  ┌──────────────────────────┐  ┌────────────────────────┐
│  ANALYTICS SERVICE  │  │  RECOMMENDATION SERVICE  │  │      SUPABASE          │
│  (Node.js/Express)  │  │  (Node.js/Express)       │  │  (PostgreSQL)          │
│                     │  │                          │  │                        │
│  Render:            │  │  Render:                 │  │  • Auth                │
│  sia-music-hub-     │  │  music-hub-              │  │  • Tracks              │
│  analytics          │  │  recommendations         │  │  • Favorites           │
│                     │  │                          │  │  • Profiles            │
│  POST /api/analytics│  │  GET /api/recommendations│  │  • Playlists            │
│    /play            │  │    /:userId              │  │  • Plays (NEW!)        │
│  GET  /tracks/      │  │  GET /api/recommendations│  │  • Activity Log        │
│       popular       │  │    /track/:trackId       │  └────────────────────────┘
│  GET  /tracks/      │  └──────────────────────────┘
│       :id/stats     │
│  GET  /users/       │
│       :id/stats     │
│  GET  /overview     │
└────────────────────┘

Data Flow:
  1. Play Event: Browser ──POST──► Analytics Service ──INSERT──► Supabase (plays)
  2. Popular Tracks: Browser ──GET──► Analytics Service ──SELECT──► Supabase (plays)
  3. Recommendations: Browser ──GET──► Recommendation Service ──SELECT──► Supabase (favorites, tracks)
  4. Dashboard: Browser ──GET──► Analytics Service ──SELECT──► Supabase (plays)
  5. Auth/CRUD: Browser ──DIRECT──► Supabase (existing, unchanged)

Benefits:
  ✓ Play tracking and analytics
  ✓ Personalized recommendations
  ✓ Separation of concerns (microservices)
  ✓ REST API endpoints for data access
  ✓ Independent deployable services
  ✓ Scalable architecture
```

---

## Service Interaction Diagram

```
                    ┌──────────────────────┐
                    │     SUPABASE DB       │
                    │  (Single Source of    │
                    │   Truth)              │
                    └────┬──────┬──────┬────┘
                         │      │      │
            ┌────────────┘      │      └────────────┐
            ▼                   ▼                   ▼
    ┌───────────────┐  ┌───────────────┐  ┌──────────────────┐
    │  Analytics    │  │Recommendation │  │  Frontend        │
    │  Service      │  │  Service      │  │  (Direct Access) │
    │               │  │               │  │                  │
    │ Reads/Writes  │  │  Reads        │  │  Auth + CRUD     │
    │ plays table   │  │  favorites    │  │  + Storage       │
    └───────┬───────┘  │  + tracks     │  └──────────────────┘
            │          └───────┬───────┘
            │                  │
            └──────┬───────────┘
                   │
                   ▼
          ┌──────────────────┐
          │    Browser        │
          │  (script.js)      │
          │                   │
          │ Calls both        │
          │ services via      │
          │ REST API          │
          └──────────────────┘
```
