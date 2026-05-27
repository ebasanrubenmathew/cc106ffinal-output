# 🎵 MUSIC HUB MICROSERVICES API
## OFFICIAL API DOCUMENTATION (LIVE SYSTEM)

---

## 1. BASE URLS (LIVE DEPLOYMENT)

### Analytics Service
```
https://sia-music-hub-analytics.onrender.com
```

### Recommendation Service
```
https://music-hub-recommendations.onrender.com
```

---

## 2. API STATUS

### Check Analytics Server
```
GET /
```
Response
```json
{
  "service": "Music Hub Analytics Service",
  "status": "running"
}
```

### Check Recommendation Server
```
GET /
```
Response
```json
{
  "service": "Music Hub Recommendation Service",
  "status": "running"
}
```

---

## 3. GENERAL RULES

- REST API Architecture
- JSON Requests / Responses only
- CORS Enabled
- No Authentication Token Required
- Uses Supabase PostgreSQL (persistent storage)
- Publicly accessible endpoints

---

## 4. ANALYTICS ENDPOINTS

### ➤ LOG A PLAY EVENT

```
POST /api/analytics/play
```

Request
```json
{
  "track_id": 1,
  "user_id": "550e8400-e29b-41d4-a716-446655440000"
}
```

Response
```json
{
  "success": true
}
```

---

### ➤ GET POPULAR TRACKS

```
GET /api/analytics/tracks/popular?limit=5
```

Response
```json
[
  {
    "id": 1,
    "play_count": 25,
    "tracks": {
      "id": 1,
      "title": "Leaves",
      "cover_url": "https://example.com/cover.jpg"
    }
  }
]
```

---

### ➤ GET TRACK STATS

```
GET /api/analytics/tracks/1/stats
```

Response
```json
{
  "track_id": 1,
  "plays": 25,
  "unique_listeners": 10
}
```

---

### ➤ GET USER STATS

```
GET /api/analytics/users/550e8400-e29b-41d4-a716-446655440000/stats
```

Response
```json
{
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "total_plays": 42,
  "recent_tracks": []
}
```

---

### ➤ GET DASHBOARD OVERVIEW

```
GET /api/analytics/overview
```

Response
```json
{
  "total_plays": 1250,
  "unique_tracks_played": 45,
  "unique_listeners": 30,
  "most_played_track": null
}
```

---

## 5. RECOMMENDATION ENDPOINTS

### ➤ GET USER RECOMMENDATIONS

```
GET /api/recommendations/550e8400-e29b-41d4-a716-446655440000?limit=6
```

Response
```json
{
  "recommendations": [
    {
      "id": 3,
      "title": "711",
      "cover_url": "https://example.com/cover.jpg",
      "artists": {
        "name": "TONEEJAY"
      }
    }
  ],
  "based_on": "genre"
}
```

---

### ➤ GET SIMILAR TRACKS

```
GET /api/recommendations/track/1?limit=5
```

Response
```json
{
  "track_id": 1,
  "similar": [
    {
      "id": 5,
      "title": "Take All The Love",
      "cover_url": "https://example.com/cover.jpg",
      "artists": {
        "name": "Arthur Nery"
      }
    }
  ]
}
```

---

## 6. SAMPLE DATA STRUCTURES

### Play Event
```json
{
  "id": 1,
  "track_id": 1,
  "user_id": "550e8400-e29b-41d4-a716-446655440000",
  "played_at": "2026-05-25T12:00:00Z"
}
```

### Recommendation
```json
{
  "recommendations": [],
  "based_on": "genre"
}
```

---

## 7. ERROR RESPONSES

```json
{
  "error": "Error description here"
}
```

### Common Errors
- track_id is required
- Track not found
- Internal server error

---

## 8. HTTP STATUS CODES

| Code | Meaning |
|------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 404 | Not Found |
| 500 | Server Error |

---

## 9. FRONTEND USAGE EXAMPLES

### Log a Play
```javascript
fetch("https://sia-music-hub-analytics.onrender.com/api/analytics/play", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ track_id: 1, user_id: "550e8400-e29b-41d4-a716-446655440000" })
})
.then(res => res.json())
.then(data => console.log(data));
```

### Get Popular Tracks
```javascript
fetch("https://sia-music-hub-analytics.onrender.com/api/analytics/tracks/popular?limit=5")
  .then(res => res.json())
  .then(data => console.log(data));
```

### Get Dashboard Overview
```javascript
fetch("https://sia-music-hub-analytics.onrender.com/api/analytics/overview")
  .then(res => res.json())
  .then(data => console.log(data));
```

### Get Recommendations
```javascript
const userId = "550e8400-e29b-41d4-a716-446655440000";
fetch(`https://music-hub-recommendations.onrender.com/api/recommendations/${userId}?limit=6`)
  .then(res => res.json())
  .then(data => console.log(data));
```

### Get Similar Tracks
```javascript
fetch("https://music-hub-recommendations.onrender.com/api/recommendations/track/1?limit=5")
  .then(res => res.json())
  .then(data => console.log(data));
```
