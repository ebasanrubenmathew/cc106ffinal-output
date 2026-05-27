# Postman Collection — Import Guide

## How to Import

### Option 1: Using the JSON file
1. Open **Postman**
2. Click **Import** (top-left)
3. Select the file `postman/Music-Hub-Microservices.postman_collection.json`
4. Click **Open** or **Import**

### Option 2: Drag and Drop
1. Open **Postman**
2. Drag the JSON file into the Postman window

## Collection Structure

After importing, you'll see:

```
Music Hub Microservices API
├── Analytics Service
│   ├── Check Server Status        GET  /
│   ├── Log Play Event             POST /api/analytics/play
│   ├── Get Popular Tracks         GET  /api/analytics/tracks/popular
│   ├── Get Track Stats            GET  /api/analytics/tracks/:id/stats
│   ├── Get User Stats             GET  /api/analytics/users/:id/stats
│   └── Get Dashboard Overview     GET  /api/analytics/overview
│
└── Recommendation Service
    ├── Check Server Status        GET  /
    ├── Get User Recommendations   GET  /api/recommendations/:userId
    └── Get Similar Tracks         GET  /api/recommendations/track/:trackId
```

## Testing Steps

1. Start with **Check Server Status** for each service
2. Test **Log Play Event** (POST with JSON body)
3. Test **Get Popular Tracks** (should return data after plays are logged)
4. Test **Get Dashboard Overview**
5. Test **Recommendations** (replace `:userId` with a real user ID)

## Variables

You can set Postman variables:
- `analytics_url` = `https://sia-music-hub-analytics.onrender.com`
- `recommendation_url` = `https://music-hub-recommendations.onrender.com`
