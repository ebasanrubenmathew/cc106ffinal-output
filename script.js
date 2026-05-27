const SUPABASE_URL = 'https://xenuhozkcivlfihgfphn.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_YtoHjBVywbf-iym10snPew_55nKF8CF';

const { createClient } = supabase;
const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const ANALYTICS_URL = 'https://sia-music-hub-analytics.onrender.com';
const RECOMMENDATION_URL = 'https://music-hub-recommendations.onrender.com';

/* ====================== AUTH ====================== */

async function signUp(email, password, username) {
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) return alert(error.message);
  if (data.user) {
    await sb.from('profiles').update({ username }).eq('id', data.user.id);
  }
  alert('Account created! Check your email for confirmation, then sign in.');
  location.href = 'index.html';
}

function isAdminEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const normalized = email.toLowerCase();
  return normalized.startsWith('admin@') || normalized.endsWith('@admin.com') || normalized.includes('@admin');
}

async function signIn(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return alert(error.message);
  let { data: profile } = await sb.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
  let role = profile?.role;

  if (!role) {
    role = isAdminEmail(email) ? 'admin' : 'user';
    const { error: insertError } = await sb.from('profiles').insert({ id: data.user.id, email, username: email.split('@')[0], role });
    if (insertError) console.warn('Profile insert failed:', insertError);
    profile = { role };
  }

  if (role === 'admin') {
    localStorage.setItem('isAdmin', 'true');
    location.href = 'Admin.html';
  } else {
    localStorage.setItem('isAdmin', 'false');
    location.href = 'Home.html';
  }
}

async function signOut() {
  await sb.auth.signOut();
  localStorage.removeItem('isAdmin');
  localStorage.removeItem('mh_player');
  location.href = 'index.html';
}

async function resetPassword(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: location.origin + '/confirmcode.html',
  });
  if (error) throw error;
}

async function getSession() {
  const { data } = await sb.auth.getSession();
  return data.session;
}

/* ====================== GUARD ====================== */

function isAdminStatus() {
  return localStorage.getItem('isAdmin') === 'true';
}

async function authGuard(requireAdmin = false) {
  const session = await getSession();
  if (!session) {
    location.href = 'index.html';
    return null;
  }
  if (requireAdmin) {
    if (isAdminStatus()) return session.user;
    const { data: profile } = await sb.from('profiles').select('role').eq('id', session.user.id).maybeSingle();
    if (!profile || profile.role !== 'admin') {
      location.href = 'Home.html';
      return null;
    }
  }
  return session.user;
}

/* ====================== TRACKS ====================== */

async function getTracks() {
  const { data, error } = await sb
    .from('tracks')
    .select('*, artists(name), albums(title)')
    .eq('status', 'published')
    .order('created_at', { ascending: false });
  if (error) return [];
  return data;
}

async function getAllTracks() {
  const { data, error } = await sb
    .from('tracks')
    .select('*, artists(name), albums(title)')
    .order('created_at', { ascending: false });
  if (error) return [];
  return data;
}

async function getTrackById(id) {
  const { data, error } = await sb
    .from('tracks')
    .select('*, artists(name, bio, image_url), albums(title, cover_url, release_year)')
    .eq('id', id)
    .single();
  if (error) return null;
  return data;
}

async function getTrackByTitle(title) {
  const { data, error } = await sb
    .from('tracks')
    .select('*, artists(name), albums(title)')
    .eq('title', title)
    .single();
  if (error) return null;
  return data;
}

async function createTrack(track) {
  const { data, error } = await sb.from('tracks').insert(track);
  if (error) {
    console.error('Track insert error', error);
    return alert('Error saving track: ' + (error.message || JSON.stringify(error)));
  }
  await logActivity('created track', `Added "${track.title}"`);
  return data?.[0] || null;
}

async function updateTrack(id, updates) {
  const { error } = await sb.from('tracks').update(updates).eq('id', id);
  if (error) return alert(error.message);
  await logActivity('updated track', `Updated track #${id}`);
}

async function deleteTrack(id) {
  const { error } = await sb.from('tracks').delete().eq('id', id);
  if (error) return alert(error.message);
  await logActivity('deleted track', `Deleted track #${id}`);
}

/* ====================== FAVORITES ====================== */

async function getFavorites(userId) {
  const { data, error } = await sb
    .from('favorites')
    .select('*, tracks(*, artists(name), albums(title))')
    .eq('user_id', userId);
  if (error) return [];
  return data;
}

async function addFavorite(userId, trackId) {
  const { error } = await sb.from('favorites').insert({ user_id: userId, track_id: trackId });
  if (error && error.code !== '23505') alert(error.message);
}

async function removeFavorite(userId, trackId) {
  const { error } = await sb
    .from('favorites')
    .delete()
    .eq('user_id', userId)
    .eq('track_id', trackId);
  if (error) alert(error.message);
}

/* ====================== PLAYLISTS ====================== */

async function getPlaylists(userId) {
  const { data, error } = await sb
    .from('playlists')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) return [];
  return data;
}

async function createPlaylist(userId, title, description) {
  const { data, error } = await sb
    .from('playlists')
    .insert({ user_id: userId, title, description })
    .select().single();
  if (error) return alert(error.message);
  return data;
}

async function deletePlaylist(id) {
  const { error: trackErr } = await sb.from('playlist_tracks').delete().eq('playlist_id', id);
  if (trackErr) { alert(trackErr.message); return false; }
  const { error } = await sb.from('playlists').delete().eq('id', id);
  if (error) { alert(error.message); return false; }
  return true;
}

async function addTrackToPlaylist(playlistId, trackId, position) {
  const { error } = await sb
    .from('playlist_tracks')
    .insert({ playlist_id: playlistId, track_id: trackId, position });
  if (error) alert(error.message);
}

async function removeTrackFromPlaylist(playlistId, trackId) {
  const { error } = await sb
    .from('playlist_tracks')
    .delete()
    .eq('playlist_id', playlistId)
    .eq('track_id', trackId);
  if (error) alert(error.message);
}

async function getPlaylistTracks(playlistId) {
  const { data, error } = await sb
    .from('playlist_tracks')
    .select('*, tracks(*, artists(name))')
    .eq('playlist_id', playlistId)
    .order('position');
  if (error) return [];
  return data;
}

/* ====================== ARTISTS / ALBUMS ====================== */

async function getArtists() {
  const { data } = await sb.from('artists').select('*').order('name');
  return data || [];
}

async function getAlbums() {
  const { data } = await sb.from('albums').select('*, artists(name)').order('title');
  return data || [];
}

/* ====================== DASHBOARD ====================== */

async function getDashboardStats() {
  const { count: tracks } = await sb.from('tracks').select('*', { count: 'exact', head: true });
  const { count: users } = await sb.from('profiles').select('*', { count: 'exact', head: true });
  const { count: artists } = await sb.from('artists').select('*', { count: 'exact', head: true });
  const { data: recentActivity } = await sb.from('activity_log').select('*').order('created_at', { ascending: false }).limit(10);
  return { tracks: tracks || 0, users: users || 0, artists: artists || 0, recentActivity: recentActivity || [] };
}

/* ====================== ACTIVITY LOG ====================== */

async function logActivity(action, details) {
  const session = await getSession();
  if (!session) return;
  const { data: profile } = await sb.from('profiles').select('email').eq('id', session.user.id).maybeSingle();
  await sb.from('activity_log').insert({
    user_id: session.user.id,
    user_email: profile?.email || session.user.email,
    action,
    details,
  });
}

/* ====================== PROFILE ====================== */

async function getProfile(userId) {
  const { data, error } = await sb.from('profiles').select('*').eq('id', userId).single();
  if (error) return null;
  return data;
}

async function updateProfile(userId, updates) {
  const { error } = await sb.from('profiles').update(updates).eq('id', userId);
  if (error) showToast(error.message, 'error');
}

async function getUsers() {
  const { data, error } = await sb.from('profiles').select('*').order('created_at', { ascending: false });
  if (error) return [];
  return data;
}

/* ====================== RENDER HELPERS ====================== */

function renderTrackCard(track) {
  const artistName = track.artists?.name || 'Unknown Artist';
  const year = track.year || '';
  const sub = `${artistName}${year ? ' · ' + year : ''}`;
  return `
    <article class="card" data-track-id="${track.id}" data-title="${track.title}" data-artist="${artistName}">
      <a class="card-link" href="Musicplay.html?id=${track.id}">
        <img src="${track.cover_url || 'default.jpg'}" alt="${track.title}" />
        <div class="card-title">${track.title}<br/><span class="card-sub">${sub}</span></div>
      </a>
      <div style="display:flex;gap:8px;margin-top:6px;">
        <button class="play-btn card-play-btn" data-track-id="${track.id}">▶ Play</button>
        <button class="fav-toggle" data-track-id="${track.id}">♡</button>
        <button class="playlist-add-btn" data-track-id="${track.id}" title="Add to playlist">📋</button>
      </div>
    </article>
  `;
}

function renderFavoriteCard(fav) {
  const t = fav.tracks;
  if (!t) return '';
  const artistName = t.artists?.name || 'Unknown Artist';
  return `
    <article class="card" data-track-id="${t.id}" data-title="${t.title}" data-artist="${artistName}">
      <img src="${t.cover_url || 'default.jpg'}" alt="${t.title}" />
      <div class="card-title">${t.title}<br/><span class="card-sub">${artistName}</span></div>
      <div style="display:flex;gap:8px;margin-top:6px;">
        <button class="play-btn card-play-btn" data-track-id="${t.id}">▶ Play</button>
        <button class="fav-toggle faved" data-track-id="${t.id}">♥</button>
        <button class="playlist-add-btn" data-track-id="${t.id}" title="Add to playlist">📋</button>
      </div>
    </article>
  `;
}

/* ====================== PAGE INITIALIZERS ====================== */

function initSignIn() {
  const btn = document.getElementById('signin-btn');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    const email = document.querySelector('input[name="email"]')?.value;
    const password = document.querySelector('input[name="password"]')?.value;
    if (!email || !password) return alert('Please enter email and password');
    await signIn(email, password);
  });
}

function initSignUp() {
  const form = document.querySelector('.auth-form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const pwd = fd.get('password');
    const confirm = fd.get('confirm-password');
    if (pwd !== confirm) return alert('Passwords do not match');
    await signUp(fd.get('email'), pwd, fd.get('username'));
  });
}

function initForgotPassword() {
  const form = document.getElementById('forgot-form');
  const btn = document.getElementById('forgot-btn');
  const msg = document.getElementById('forgot-msg');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('forgot-email')?.value;
    if (!email) return;
    btn.disabled = true;
    btn.textContent = 'Sending...';
    msg.textContent = '';
    try {
      await resetPassword(email);
      msg.style.color = '#4caf50';
      msg.textContent = 'Check your email for the reset link.';
      form.innerHTML =
        '<div style="text-align:center;padding:20px 0;color:#e7d3d7;line-height:1.5;">' +
        'We sent a password reset link. Click it to return here and set a new password.' +
        '</div>' +
        '<p class="signup-text"><a class="signup-link" href="index.html">Back to Sign In</a></p>';
    } catch (err) {
      msg.textContent = err.message || 'Failed to send reset email.';
      btn.disabled = false;
      btn.textContent = 'Confirm Email';
    }
  });
}

function renderSkeletonCards(count = 4) {
  return Array.from({ length: count }, () =>
    '<div class="card skeleton-card">' +
      '<div class="skeleton-img"></div>' +
      '<div class="skeleton-line"></div>' +
      '<div class="skeleton-line-sm"></div>' +
      '<div class="skeleton-line" style="width:40%"></div>' +
    '</div>'
  ).join('');
}

async function initHomePage() {
  const popularGrid = document.getElementById('popular-grid');
  const recommendedGrid = document.getElementById('recommended-grid');
  const allGrid = document.getElementById('all-tracks-grid');
  const popularTitle = document.getElementById('popular-title');
  const recommendedTitle = document.getElementById('recommended-title');
  if (!allGrid) return;
  const session = await getSession();
  if (!session) return;

  if (allGrid) allGrid.innerHTML = renderSkeletonCards(6);
  if (popularGrid) popularGrid.innerHTML = renderSkeletonCards(4);
  if (recommendedGrid) recommendedGrid.innerHTML = renderSkeletonCards(4);

  const [tracks, profile, favs] = await Promise.all([
    getTracks(),
    getProfile(session.user.id).catch(() => null),
    getFavorites(session.user.id).catch(() => []),
  ]);

  const welcomeName = document.getElementById('welcome-name');
  if (welcomeName) {
    if (profile?.full_name) {
      welcomeName.textContent = profile.full_name;
    } else {
      welcomeName.textContent = session.user.email ? session.user.email.split('@')[0] : 'Music Lover';
    }
  }

  const statsEl = document.getElementById('welcome-stats');
  if (statsEl) {
    statsEl.innerHTML =
      '<div class="stat-chip"><span>🎵</span> ' + tracks.length + ' Tracks</div>' +
      '<div class="stat-chip"><span>❤️</span> ' + favs.length + ' Favorites</div>';
  }

  if (allGrid) {
    allGrid.innerHTML = tracks.length ? tracks.map(renderTrackCard).join('') : '<p>No tracks yet.</p>';
  }

  const countBadge = document.getElementById('tracks-count');
  if (countBadge) countBadge.textContent = tracks.length + (tracks.length === 1 ? ' track' : ' tracks');

  if (popularGrid) {
    try {
      const res = await fetch(`${ANALYTICS_URL}/api/analytics/tracks/popular?limit=4`);
      const popular = await res.json();
      if (popular.length) {
        if (popularTitle) popularTitle.style.display = '';
        popularGrid.innerHTML = popular.map(t => renderTrackCard(t.tracks || t)).join('');
      }
    } catch {}
  }

  if (recommendedGrid && session) {
    try {
      const res = await fetch(`${RECOMMENDATION_URL}/api/recommendations/${session.user.id}?limit=4`);
      const data = await res.json();
      if (data.recommendations?.length) {
        if (recommendedTitle) recommendedTitle.style.display = '';
        recommendedGrid.innerHTML = data.recommendations.map(renderTrackCard).join('');
      }
    } catch {}
  }

  wireCardClicks();
}

async function initLibraryPage() {
  const grid = document.querySelector('#library-grid');
  if (!grid) return;
  const tracks = await getTracks();
  grid.innerHTML = tracks.length ? tracks.map(renderTrackCard).join('') : '<p>No tracks in library.</p>';
  wireCardClicks();
}

async function initFavoritesPage() {
  const grid = document.querySelector('.favorites-panel .cards-grid');
  if (!grid) return;
  const session = await getSession();
  if (!session) return;
  const favs = await getFavorites(session.user.id);
  grid.innerHTML = favs.length ? favs.map(renderFavoriteCard).join('') : '<p>No favorites yet.</p>';
  wireCardClicks();
}

function renderPlaylistCard(pl, trackCount) {
  return `
    <div class="pl-card" data-pl-id="${pl.id}">
      <div class="pl-card-icon">📋</div>
      <div class="pl-card-title">${pl.title}</div>
      <div class="pl-card-meta">${trackCount} ${trackCount === 1 ? 'track' : 'tracks'}</div>
      <div class="pl-card-actions">
        <button class="pl-view-btn pl-view-playlist" data-pl-id="${pl.id}">View</button>
        <button class="pl-del-btn pl-del-playlist" data-pl-id="${pl.id}">Delete</button>
      </div>
    </div>
  `;
}

function renderPlaylistTrackCard(pt) {
  const t = pt.tracks;
  if (!t) return '';
  const artistName = t.artists?.name || 'Unknown Artist';
  return `
    <article class="card" data-track-id="${t.id}" data-title="${t.title}" data-artist="${artistName}">
      <a class="card-link" href="Musicplay.html?id=${t.id}">
        <img src="${t.cover_url || 'default.jpg'}" alt="${t.title}" />
        <div class="card-title">${t.title}<br/><span class="card-sub">${artistName}</span></div>
      </a>
      <div style="display:flex;gap:8px;margin-top:6px;">
        <button class="play-btn card-play-btn" data-track-id="${t.id}">▶ Play</button>
        <button class="pl-remove-track-btn" data-pl-id="${pt.playlist_id}" data-track-id="${t.id}">✕ Remove</button>
      </div>
    </article>
  `;
}

async function initPlaylistPage() {
  const listGrid = document.getElementById('pl-list-grid');
  const detailGrid = document.getElementById('pl-detail-grid');
  const listPanel = document.getElementById('pl-list-panel');
  const detailPanel = document.getElementById('pl-detail-panel');
  const backRow = document.getElementById('pl-back-row');
  const detailTitle = document.getElementById('pl-detail-title');
  const createBtn = document.getElementById('pl-create-btn');
  const backBtn = document.getElementById('pl-back-btn');
  if (!listGrid) return;
  const session = await getSession();
  if (!session) return;

  let currentPlaylistId = null;

  async function loadPlaylists() {
    listGrid.innerHTML = renderSkeletonCards(4);
    const playlists = await getPlaylists(session.user.id);
    if (!playlists.length) {
      listGrid.innerHTML = '<div class="pl-empty">No playlists yet. Create your first one!</div>';
      return;
    }
    const rows = await Promise.all(playlists.map(async (pl) => {
      const { count } = await sb.from('playlist_tracks').select('id', { count: 'exact', head: true }).eq('playlist_id', pl.id);
      return renderPlaylistCard(pl, count || 0);
    }));
    listGrid.innerHTML = rows.join('');

    listGrid.querySelectorAll('.pl-view-playlist').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const plId = +btn.dataset.plId;
        currentPlaylistId = plId;
        await loadDetail(plId);
      });
    });

    listGrid.querySelectorAll('.pl-del-playlist').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const plId = +btn.dataset.plId;
        if (!confirm('Delete this playlist?')) return;
        const ok = await deletePlaylist(plId);
        if (ok) {
          showToast('Playlist deleted');
          await loadPlaylists();
        }
      });
    });
  }

  async function loadDetail(plId) {
    detailGrid.innerHTML = renderSkeletonCards(4);
    const playlist = await getPlaylists(session.user.id).then(pls => pls.find(p => p.id === plId));
    if (!playlist) { showToast('Playlist not found', 'error'); return; }
    const tracks = await getPlaylistTracks(plId);
    detailTitle.textContent = playlist.title + ' (' + tracks.length + ' tracks)';
    if (tracks.length) {
      detailGrid.innerHTML = tracks.map(renderPlaylistTrackCard).join('');
    } else {
      detailGrid.innerHTML = '<div class="pl-empty">This playlist is empty.</div>';
    }

    detailGrid.querySelectorAll('.pl-remove-track-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const trackId = +btn.dataset.trackId;
        await removeTrackFromPlaylist(plId, trackId);
        showToast('Removed from playlist');
        btn.closest('.card')?.remove();
        const remaining = detailGrid.querySelectorAll('.card').length;
        detailTitle.textContent = playlist.title + ' (' + remaining + ' tracks)';
        if (!remaining) {
          detailGrid.innerHTML = '<div class="pl-empty">This playlist is empty.</div>';
        }
      });
    });

    wireCardClicks();
    listPanel.style.display = 'none';
    detailPanel.style.display = '';
    backRow.style.display = '';
  }

  createBtn.addEventListener('click', async () => {
    const title = prompt('Playlist name:');
    if (title) {
      await createPlaylist(session.user.id, title, '');
      showToast('Playlist created');
      await loadPlaylists();
    }
  });

  backBtn.addEventListener('click', () => {
    detailPanel.style.display = 'none';
    listPanel.style.display = '';
    backRow.style.display = 'none';
    currentPlaylistId = null;
  });

  await loadPlaylists();
  wireCardClicks();
}

async function initPlayerPage() {
  const audio = document.getElementById('audio-player');
  if (!audio) return;
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const titleParam = params.get('title');
  let track;
  if (id) track = await getTrackById(id);
  else if (titleParam) track = await getTrackByTitle(titleParam);
  if (!track) return;
  const titleEl = document.getElementById('now-title');
  const subEl = document.getElementById('now-sub');
  const artImg = document.getElementById('player-art-img');
  const playBtn = document.getElementById('play');
  if (titleEl) titleEl.textContent = track.title;
  if (subEl) subEl.textContent = (track.artists?.name || '') + (track.albums?.title ? ' · ' + track.albums.title : '');
  if (artImg) artImg.src = track.cover_url || 'default.jpg';
  if (track.audio_url) {
    audio.src = track.audio_url;
    audio.load();
  }
  function updatePlayButton() {
    if (playBtn) playBtn.textContent = audio.paused ? '▶' : '❚❚';
  }
  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (audio.paused) audio.play().catch(() => {});
      else audio.pause();
      updatePlayButton();
    });
  }
  audio.addEventListener('play', updatePlayButton);
  audio.addEventListener('pause', updatePlayButton);

  playTrack(track);
}

async function initProfilePage() {
  const panel = document.querySelector('.profile-panel');
  if (!panel) return;
  const session = await getSession();
  if (!session) return;
  const profile = await getProfile(session.user.id);
  if (!profile) return;

  const nameInput = document.getElementById('profile-name');
  const usernameInput = document.getElementById('profile-username');
  const emailInput = document.getElementById('profile-email');
  const avatarImg = document.getElementById('profile-avatar');
  const avatarInput = document.getElementById('avatar-input');
  const saveBtn = document.getElementById('profile-save');
  const msg = document.getElementById('profile-msg');

  nameInput.value = profile.full_name || '';
  usernameInput.value = profile.username || '';
  emailInput.value = session.user.email || '';

  if (profile.avatar_url) {
    avatarImg.src = profile.avatar_url;
  }

  let newAvatarFile = null;

  avatarInput.addEventListener('change', () => {
    const file = avatarInput.files[0];
    if (file) {
      newAvatarFile = file;
      avatarImg.src = URL.createObjectURL(file);
    }
  });

  saveBtn.addEventListener('click', async () => {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';
    msg.textContent = '';

    try {
      const updates = {};

      const full_name = nameInput.value.trim();
      const username = usernameInput.value.trim();
      if (full_name) updates.full_name = full_name;
      if (username) updates.username = username;

      if (newAvatarFile) {
        const avatarUrl = await uploadFile(newAvatarFile, 'avatars');
        updates.avatar_url = avatarUrl;
      }

      if (Object.keys(updates).length > 0) {
        await updateProfile(session.user.id, updates);
      }

      msg.textContent = 'Profile saved!';
    } catch (e) {
      msg.textContent = 'Error saving profile.';
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Changes';
    }
  });
}

async function initAdminDashboard() {
  const dashboard = document.getElementById('dashboard');
  if (!dashboard) return;
  await authGuard(true);

  const [stats, tracks] = await Promise.all([
    getDashboardStats(),
    getAllTracks(),
  ]);

  const trackEl = document.getElementById('stat-tracks');
  const userEl = document.getElementById('stat-users');
  const artistEl = document.getElementById('stat-artists');
  const playsEl = document.getElementById('stat-plays');
  if (trackEl) trackEl.textContent = stats.tracks.toLocaleString();
  if (userEl) userEl.textContent = stats.users.toLocaleString();
  if (artistEl) artistEl.textContent = stats.artists.toLocaleString();
  if (playsEl) {
    try {
      const res = await fetch(`${ANALYTICS_URL}/api/analytics/overview`);
      const overview = await res.json();
      playsEl.textContent = (overview.total_plays || 0).toLocaleString();
    } catch { playsEl.textContent = '0'; }
  }

  const eventsList = document.getElementById('events-list');
  if (eventsList) {
    eventsList.innerHTML = stats.recentActivity.length
      ? stats.recentActivity.map(e => `<li>${e.user_email || 'System'} ${e.details || e.action}</li>`).join('')
      : '<li>No recent activity</li>';
  }

  const tbody = document.getElementById('admin-track-list');
  if (tbody) {
    tbody.innerHTML = tracks.slice(0, 10).map(t => {
      const artistName = t.artists?.name || 'Unknown';
      const date = t.created_at ? new Date(t.created_at).toLocaleDateString() : '-';
      return `<tr>
        <td>${t.title}</td>
        <td>${artistName}</td>
        <td>${date}</td>
        <td>
          <div class="user-actions">
            <button class="icon-btn">✎</button>
            <button class="icon-btn delete-btn del-track" data-id="${t.id}">🗑</button>
          </div>
        </td>
      </tr>`;
    }).join('');
    tbody.querySelectorAll('.del-track').forEach(btn =>
      btn.addEventListener('click', async () => {
        if (confirm('Delete this track?')) {
          await deleteTrack(+btn.dataset.id);
          btn.closest('tr')?.remove();
          showToast('Track deleted', 'error');
          if (trackEl) trackEl.textContent = ((stats.tracks - 1) || 0).toLocaleString();
        }
      })
    );
  }
}

async function initManageMusic() {
  const panel = document.querySelector('.manage-music-panel');
  if (!panel) return;
  const tbody = panel.querySelector('.admin-table tbody');
  if (!tbody) return;
  await authGuard(true);

  const [stats, tracks] = await Promise.all([
    getDashboardStats(),
    getAllTracks(),
  ]);

  const trackEl = document.getElementById('mgmt-tracks');
  const artistEl = document.getElementById('mgmt-artists');
  const userEl = document.getElementById('mgmt-users');
  if (trackEl) trackEl.textContent = stats.tracks.toLocaleString();
  if (userEl) userEl.textContent = stats.users.toLocaleString();
  if (artistEl) artistEl.textContent = stats.artists.toLocaleString();

  const eventsEl = document.getElementById('mgmt-events');
  if (eventsEl) {
    eventsEl.innerHTML = stats.recentActivity.length
      ? stats.recentActivity.map(e => `<li>${e.user_email || 'System'} ${e.details || e.action}</li>`).join('')
      : '<li>No recent activity</li>';
  }

  tbody.innerHTML = tracks.map(t => {
    const artistName = t.artists?.name || 'Unknown';
    return `<tr>
      <td>${t.title}</td>
      <td>${artistName}</td>
      <td>${t.albums?.title || '-'}</td>
      <td><span class="status-pill ${t.status}">${t.status}</span></td>
      <td>
        <div class="user-actions">
          <button class="icon-btn edit-track" data-id="${t.id}">✎</button>
          <button class="icon-btn delete-btn del-track" data-id="${t.id}">🗑</button>
        </div>
      </td>
    </tr>`;
  }).join('');
  tbody.querySelectorAll('.del-track').forEach(btn =>
    btn.addEventListener('click', async () => {
      if (confirm('Delete this track?')) {
        await deleteTrack(+btn.dataset.id);
        btn.closest('tr')?.remove();
        showToast('Track deleted', 'error');
        if (trackEl) trackEl.textContent = (parseInt(trackEl.textContent.replace(/\D/g,'')) - 1).toLocaleString();
      }
    })
  );

  tbody.querySelectorAll('.edit-track').forEach(btn =>
    btn.addEventListener('click', async () => {
      const track = await getTrackById(+btn.dataset.id);
      if (!track) return;
      document.getElementById('track-id').value = track.id;
      document.getElementById('track-title').value = track.title;
      document.getElementById('track-artist').value = track.artist_id;
      document.getElementById('track-album').value = track.albums?.title || '';
      document.getElementById('track-year').value = track.year || '';
      document.getElementById('track-genre').value = track.genre || '';
      document.getElementById('track-audio-url').value = track.audio_url || '';
      document.getElementById('track-cover-url').value = track.cover_url || '';
      document.getElementById('modal-title').textContent = 'Edit Track';
      document.getElementById('track-save').textContent = 'Update Track';
      location.href = '#add-track-modal';
    })
  );

  const artists = await getArtists();
  const artistSelect = document.getElementById('track-artist');
  if (artistSelect) {
    artistSelect.innerHTML = '<option value="">Select artist</option>' +
      artists.map(a => `<option value="${a.id}">${a.name}</option>`).join('');
    if (artists.length === 0) {
      artistSelect.innerHTML += '<option value="new">+ Add new artist</option>';
    }
  }

  const saveBtn = document.getElementById('track-save');
  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';
      try {
        const title = document.getElementById('track-title')?.value;
        const artistId = document.getElementById('track-artist')?.value;
        const album = document.getElementById('track-album')?.value || '';
        const year = document.getElementById('track-year')?.value || '';
        const genre = document.getElementById('track-genre')?.value || '';
        const audioFile = document.getElementById('track-audio')?.files?.[0];
        const coverFile = document.getElementById('track-cover')?.files?.[0];

        if (!title || !artistId || artistId === 'new') {
          showToast('Title and Artist are required. Please select an existing artist.', 'error');
          saveBtn.disabled = false;
          saveBtn.textContent = 'Save Changes';
          return;
        }

        let audioUrl = document.getElementById('track-audio-url')?.value || '';
        let coverUrl = document.getElementById('track-cover-url')?.value || '';

        const uploads = [];
        if (audioFile) uploads.push(uploadFile(audioFile, 'audio').then(url => audioUrl = url));
        if (coverFile) uploads.push(uploadFile(coverFile, 'covers').then(url => coverUrl = url));
        await Promise.all(uploads);

        let albumId = null;
        if (album) {
          const { data: existing } = await sb.from('albums').select('id').eq('title', album).eq('artist_id', parseInt(artistId)).maybeSingle();
          if (existing) {
            albumId = existing.id;
          } else {
            const albumInsert = {
              title: album,
              artist_id: parseInt(artistId),
            };
            if (coverUrl) albumInsert.cover_url = coverUrl;
            if (year) albumInsert.release_year = parseInt(year);
            const { data: newAlbum, error: albumErr } = await sb.from('albums').insert(albumInsert);
            if (albumErr) throw albumErr;
            albumId = newAlbum?.[0]?.id;
          }
        }

        const trackPayload = {
          title,
          artist_id: parseInt(artistId),
          status: 'published',
        };
        if (albumId) trackPayload.album_id = albumId;
        if (year) trackPayload.year = parseInt(year);
        if (genre) trackPayload.genre = genre;
        if (audioUrl) trackPayload.audio_url = audioUrl;
        if (coverUrl) trackPayload.cover_url = coverUrl;

        const editId = document.getElementById('track-id')?.value;
        if (editId) {
          delete trackPayload.status;
          await updateTrack(+editId, trackPayload);
          showToast('Track updated successfully');
        } else {
          await createTrack(trackPayload);
          showToast('Track added successfully');
        }
        location.reload();
      } catch (err) {
        showToast('Error saving track: ' + err.message, 'error');
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Changes';
      }
    });
  }
}

async function initManageUsers() {
  const panel = document.querySelector('.manage-music-panel');
  if (!panel) return;
  const tbody = panel.querySelector('.admin-table tbody');
  if (!tbody) return;
  await authGuard(true);
  const users = await getUsers();

  const totalEl = document.getElementById('user-total');
  const adminsEl = document.getElementById('user-admins');
  const listenersEl = document.getElementById('user-listeners');
  if (totalEl) totalEl.textContent = users.length.toLocaleString();
  if (adminsEl) adminsEl.textContent = users.filter(u => u.role === 'admin').length.toLocaleString();
  if (listenersEl) listenersEl.textContent = users.filter(u => u.role !== 'admin').length.toLocaleString();

  const recentEl = document.getElementById('user-recent');
  if (recentEl) {
    recentEl.innerHTML = users.slice(0, 5).map(u =>
      `<li>${u.full_name || u.username || 'Unknown'} — ${u.role}</li>`
    ).join('') || '<li>No users yet</li>';
  }

  tbody.innerHTML = users.map(u => `<tr>
    <td>${u.full_name || u.username || 'N/A'}</td>
    <td>${u.email || ''}</td>
    <td>${u.role}</td>
    <td><span class="status-pill active">Active</span></td>
    <td>
      <div class="user-actions">
        <button class="icon-btn edit-user" data-id="${u.id}" data-role="${u.role}" title="Toggle role">✎</button>
        <button class="icon-btn reset-pw" data-id="${u.id}" title="Reset password">🔑</button>
      </div>
    </td>
  </tr>`).join('');
  tbody.querySelectorAll('.edit-user').forEach(btn =>
    btn.addEventListener('click', async () => {
      const newRole = btn.dataset.role === 'admin' ? 'user' : 'admin';
      await sb.from('profiles').update({ role: newRole }).eq('id', btn.dataset.id);
      location.reload();
    })
  );
  tbody.querySelectorAll('.reset-pw').forEach(btn =>
    btn.addEventListener('click', async () => {
      const newPassword = prompt('Enter new password (min 6 characters):');
      if (!newPassword || newPassword.length < 6) {
        showToast('Password must be at least 6 characters', 'error');
        return;
      }
      btn.disabled = true;
      try {
        const { error } = await sb.rpc('admin_reset_password', {
          target_user_id: btn.dataset.id,
          new_password: newPassword,
        });
        if (error) throw error;
        showToast('Password reset successfully');
      } catch (err) {
        showToast('Error: ' + err.message, 'error');
      }
      btn.disabled = false;
    })
  );
}

function initSearch() {
  const input = document.getElementById('global-search');
  if (!input) return;
  let timer = null;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const q = input.value.trim().toLowerCase();
      const cards = document.querySelectorAll('.card');
      cards.forEach(card => {
        const hay = ((card.dataset.title || '') + ' ' + (card.dataset.artist || '')).toLowerCase();
        card.style.display = !q || hay.includes(q) ? '' : 'none';
      });
    }, 150);
  });
}

function initSignOut() {
  const btn = document.getElementById('signout-btn');
  if (btn) btn.addEventListener('click', signOut);
}

/* ====================== TOAST ====================== */

let toastContainer = null;

function ensureToastContainer() {
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.className = 'toast-container';
    document.body.appendChild(toastContainer);
  }
}

function showToast(message, type) {
  ensureToastContainer();
  const el = document.createElement('div');
  el.className = 'toast toast-' + (type || 'success');
  el.textContent = message;
  toastContainer.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 300);
  }, 2500);
}

/* ====================== PERSISTENT PLAYER ====================== */

const PLAYER_KEY = 'mh_player';

function savePS(state) {
  localStorage.setItem(PLAYER_KEY, JSON.stringify(state));
}

function loadPS() {
  try { return JSON.parse(localStorage.getItem(PLAYER_KEY)); }
  catch { return null; }
}

let currentTrackData = null;
let currentQueue = [];
let currentQueueIndex = -1;

function createPlayerBar() {
  if (document.body.dataset.adminPage === 'true') return;
  if (document.getElementById('persistent-player')) return;

  const bar = document.createElement('div');
  bar.id = 'persistent-player';
  bar.className = 'player-bar';
  bar.style.display = 'none';
  bar.innerHTML =
    '<div class="player-bar-inner">' +
      '<div class="player-bar-left">' +
        '<img id="bar-cover" class="bar-cover" src="default.jpg" />' +
        '<div><div id="bar-title" class="bar-title">Track</div><div id="bar-artist" class="bar-artist">Artist</div></div>' +
      '</div>' +
      '<div class="player-bar-center">' +
        '<div class="bar-controls">' +
          '<button id="bar-prev" class="bar-btn">⏮</button>' +
          '<button id="bar-play" class="bar-play-btn">▶</button>' +
          '<button id="bar-next" class="bar-btn">⏭</button>' +
        '</div>' +
        '<div class="bar-progress-wrap">' +
          '<span id="bar-cur" class="bar-time">0:00</span>' +
          '<div class="bar-progress-track">' +
            '<div id="bar-fill" class="bar-progress-fill"></div>' +
            '<input id="bar-seek" class="bar-seek" type="range" min="0" max="100" value="0" step="0.1" />' +
          '</div>' +
          '<span id="bar-dur" class="bar-time">0:00</span>' +
        '</div>' +
      '</div>' +
      '<div class="player-bar-right">' +
        '<button id="bar-fav" class="bar-fav-btn">♡</button>' +
        '<div class="bar-volume-wrap">' +
          '<button id="bar-vol-btn" class="bar-btn">🔊</button>' +
          '<input id="bar-vol" class="bar-volume" type="range" min="0" max="1" step="0.05" value="1" />' +
        '</div>' +
        '<button id="bar-close" class="bar-close-btn" title="Close player">✕</button>' +
      '</div>' +
    '</div>';

  const audio = document.createElement('audio');
  audio.id = 'persistent-audio';
  audio.preload = 'metadata';
  bar.appendChild(audio);
  document.body.appendChild(bar);
  wirePlayer();
  restorePlayer();
}

function restorePlayer() {
  const state = loadPS();
  if (!state || !state.track) return;
  const audio = document.getElementById('persistent-audio');
  if (!audio) return;
  currentTrackData = state.track;
  currentQueue = state.queue || [];
  currentQueueIndex = state.index || 0;
  const bar = document.getElementById('persistent-player');
  bar.style.display = 'block';
  document.getElementById('bar-cover').src = state.track.cover_url || 'default.jpg';
  document.getElementById('bar-title').textContent = state.track.title;
  document.getElementById('bar-artist').textContent = state.track.artists?.name || '';
  document.getElementById('bar-dur').textContent = state.duration || '0:00';
  const resumeTime = state.currentTime || 0;
  audio.src = state.track.audio_url;
  audio.load();
  function onReady() {
    audio.removeEventListener('loadedmetadata', onReady);
    audio.removeEventListener('canplay', onReady);
    if (resumeTime > 0 && resumeTime < (audio.duration || Infinity)) {
      audio.currentTime = resumeTime;
    }
    if (state.playing) {
      audio.play().catch(() => {});
    }
  }
  audio.addEventListener('loadedmetadata', onReady);
  audio.addEventListener('canplay', onReady);
  getSession().then(session => {
    if (session && currentTrackData.id) {
      fetch(`${ANALYTICS_URL}/api/analytics/play`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track_id: currentTrackData.id, user_id: session.user.id }),
      }).catch(() => {});
    }
  });
}

function closePlayer() {
  const audio = document.getElementById('persistent-audio');
  if (audio) { audio.pause(); audio.src = ''; }
  const bar = document.getElementById('persistent-player');
  if (bar) bar.style.display = 'none';
  currentTrackData = null;
  currentQueue = [];
  currentQueueIndex = -1;
  localStorage.removeItem(PLAYER_KEY);
}

function wirePlayer() {
  const audio = document.getElementById('persistent-audio');
  if (!audio) return;

  const playBtn = document.getElementById('bar-play');
  const seek = document.getElementById('bar-seek');
  const fill = document.getElementById('bar-fill');
  const curEl = document.getElementById('bar-cur');
  const durEl = document.getElementById('bar-dur');
  const vol = document.getElementById('bar-vol');
  const volBtn = document.getElementById('bar-vol-btn');

  function fmt(s) {
    if (!s || isNaN(s)) return '0:00';
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  function updatePlayBtn() {
    if (!playBtn) return;
    playBtn.textContent = audio.paused ? '▶' : '❚❚';
    const cover = document.getElementById('bar-cover');
    if (cover) cover.classList.toggle('playing', !audio.paused);
  }

  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (audio.paused) audio.play().catch(() => {});
      else audio.pause();
      updatePlayBtn();
    });
  }

  audio.addEventListener('play', updatePlayBtn);
  audio.addEventListener('pause', updatePlayBtn);

  audio.addEventListener('loadedmetadata', () => {
    if (durEl) durEl.textContent = fmt(audio.duration);
    if (seek) seek.max = audio.duration || 100;
  });

  audio.addEventListener('timeupdate', () => {
    if (seek && !seek.dataset.dragging) seek.value = audio.currentTime || 0;
    if (fill) fill.style.width = (audio.duration ? (audio.currentTime / audio.duration * 100) : 0) + '%';
    if (curEl) curEl.textContent = fmt(audio.currentTime);
    if (durEl && audio.duration) durEl.textContent = fmt(audio.duration);
  });

  if (seek) {
    seek.addEventListener('input', () => {
      seek.dataset.dragging = 'true';
      if (fill) fill.style.width = (seek.value / (parseFloat(seek.max) || 100) * 100) + '%';
      if (curEl) curEl.textContent = fmt(parseFloat(seek.value));
    });
    seek.addEventListener('change', () => {
      audio.currentTime = parseFloat(seek.value);
      delete seek.dataset.dragging;
    });
  }

  if (vol) {
    vol.addEventListener('input', () => {
      audio.volume = parseFloat(vol.value);
      if (volBtn) volBtn.textContent = audio.volume === 0 ? '🔇' : audio.volume < 0.5 ? '🔉' : '🔊';
    });
    if (volBtn) {
      volBtn.addEventListener('click', () => {
        if (audio.volume > 0) {
          audio.dataset.prevVol = audio.volume;
          audio.volume = 0;
          vol.value = 0;
          volBtn.textContent = '🔇';
        } else {
          audio.volume = parseFloat(audio.dataset.prevVol) || 1;
          vol.value = audio.volume;
          volBtn.textContent = '🔊';
        }
      });
    }
  }

  document.getElementById('bar-next').addEventListener('click', () => {
    if (currentQueue.length && currentQueueIndex < currentQueue.length - 1) {
      playTrackByIndex(currentQueueIndex + 1);
    }
  });

  document.getElementById('bar-prev').addEventListener('click', () => {
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (currentQueue.length && currentQueueIndex > 0) {
      playTrackByIndex(currentQueueIndex - 1);
    }
  });

  const favBtn = document.getElementById('bar-fav');
  if (favBtn) {
    favBtn.addEventListener('click', async () => {
      if (!currentTrackData) return;
      const session = await getSession();
      if (!session) return;
      const isFaved = favBtn.classList.contains('faved');
      if (isFaved) {
        await removeFavorite(session.user.id, currentTrackData.id);
        favBtn.classList.remove('faved');
        favBtn.textContent = '♡';
      } else {
        await addFavorite(session.user.id, currentTrackData.id);
        favBtn.classList.add('faved');
        favBtn.textContent = '♥';
      }
    });
  }

  const closeBtn = document.getElementById('bar-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', closePlayer);
  }

  setInterval(() => {
    if (audio.src) {
      savePS({
        track: currentTrackData,
        queue: currentQueue,
        index: currentQueueIndex,
        playing: !audio.paused,
        currentTime: audio.currentTime,
        duration: durEl ? durEl.textContent : '0:00'
      });
    }
  }, 2000);
}

function playTrack(track, queue, index) {
  const audio = document.getElementById('persistent-audio');
  if (!audio) return;
  currentTrackData = track;
  currentQueue = queue || [];
  currentQueueIndex = index || 0;
  audio.src = track.audio_url;
  audio.load();
  audio.play().catch(() => {});
  const bar = document.getElementById('persistent-player');
  if (bar) {
    bar.style.display = 'block';
    document.getElementById('bar-cover').src = track.cover_url || 'default.jpg';
    document.getElementById('bar-title').textContent = track.title;
    document.getElementById('bar-artist').textContent = track.artists?.name || '';
    document.getElementById('bar-dur').textContent = '0:00';
  }
  checkFavStatus();
  savePS({
    track,
    queue: queue || [],
    index: index || 0,
    playing: true,
    currentTime: 0,
    duration: '0:00'
  });
}

function playTrackByIndex(index) {
  if (!currentQueue.length || index < 0 || index >= currentQueue.length) return;
  playTrack(currentQueue[index], currentQueue, index);
}

async function playTrackById(trackId) {
  const track = await getTrackById(trackId);
  if (!track) return;
  const tracks = await getTracks();
  const idx = tracks.findIndex(t => t.id === trackId);
  playTrack(track, tracks, idx >= 0 ? idx : 0);
}

async function checkFavStatus() {
  const favBtn = document.getElementById('bar-fav');
  if (!favBtn || !currentTrackData) return;
  const session = await getSession();
  if (!session) return;
  const { data } = await sb.from('favorites').select('id').eq('user_id', session.user.id).eq('track_id', currentTrackData.id).maybeSingle();
  if (data) {
    favBtn.classList.add('faved');
    favBtn.textContent = '♥';
  } else {
    favBtn.classList.remove('faved');
    favBtn.textContent = '♡';
  }
}

/* ====================== CARD CLICK HANDLERS ====================== */

function wireCardClicks() {
  document.querySelectorAll('.card-play-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      playTrackById(btn.dataset.trackId);
    });
  });

  document.querySelectorAll('.fav-toggle').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      e.preventDefault();
      const session = await getSession();
      if (!session) return;
      const isFaved = btn.classList.contains('faved');
      if (isFaved) {
        await removeFavorite(session.user.id, +btn.dataset.trackId);
        btn.classList.remove('faved');
        btn.textContent = '♡';
        showToast('Removed from favorites', 'info');
        const card = btn.closest('.card');
        if (card && location.pathname.includes('favorite')) {
          card.remove();
          const grid = document.querySelector('.favorites-panel .cards-grid');
          if (grid && !grid.querySelector('.card')) {
            grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:40px 20px;color:rgba(244,235,228,0.5);">No favorites yet.</p>';
          }
        }
      } else {
        await addFavorite(session.user.id, +btn.dataset.trackId);
        btn.classList.add('faved');
        btn.textContent = '♥';
        showToast('Added to favorites');
      }
    });
  });

  document.querySelectorAll('.playlist-add-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      e.preventDefault();
      const session = await getSession();
      if (!session) return;
      const trackId = +btn.dataset.trackId;
      const existing = document.getElementById('pl-picker');
      if (existing) existing.remove();
      const playlists = await getPlaylists(session.user.id);
      const panel = document.createElement('div');
      panel.id = 'pl-picker';
      panel.className = 'pl-picker-overlay';
      panel.innerHTML =
        '<div class="pl-picker-panel">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
            '<strong>Add to playlist</strong>' +
            '<button class="pl-picker-close" style="background:none;border:none;color:#f4ebe4;font-size:1.2rem;cursor:pointer;">×</button>' +
          '</div>' +
          (playlists.length
            ? playlists.map(p => '<button class="pl-option" data-pl-id="' + p.id + '">' + p.title + '</button>').join('')
            : '<p style="color:#e7d3d7;font-size:0.85rem;">No playlists yet.</p>') +
          '<button class="pl-create" style="margin-top:8px;width:100%;padding:8px;background:rgba(255,255,255,0.06);border:none;border-radius:8px;color:#C48282;cursor:pointer;font-family:Jaro,sans-serif;">+ New Playlist</button>' +
        '</div>';
      document.body.appendChild(panel);
      panel.querySelector('.pl-picker-close').addEventListener('click', () => panel.remove());
      panel.addEventListener('click', (e) => { if (e.target === panel) panel.remove(); });
      panel.querySelectorAll('.pl-option').forEach(opt => {
        opt.addEventListener('click', async () => {
          const plId = +opt.dataset.plId;
          const { data: existingTracks } = await sb.from('playlist_tracks').select('position').eq('playlist_id', plId).order('position', { ascending: false }).limit(1);
          const pos = (existingTracks?.[0]?.position || 0) + 1;
          await addTrackToPlaylist(plId, trackId, pos);
          showToast('Added to playlist');
          panel.remove();
        });
      });
      panel.querySelector('.pl-create').addEventListener('click', async () => {
        const title = prompt('Playlist name:');
        if (title) {
          await createPlaylist(session.user.id, title, '');
          showToast('Playlist created');
          panel.remove();
        }
      });
    });
  });
}

/* ====================== FILE UPLOAD ====================== */

async function uploadFile(file, bucket) {
  const ext = file.name.split('.').pop();
  const path = Date.now() + '_' + Math.random().toString(36).slice(2) + '.' + ext;
  const { error } = await sb.storage.from(bucket).upload(path, file);
  if (error) throw error;
  const { data: { publicUrl } } = sb.storage.from(bucket).getPublicUrl(path);
  return publicUrl;
}

/* ====================== CONFIRM PASSWORD RESET ====================== */

async function initConfirmPage() {
  const waiting = document.getElementById('reset-waiting');
  const form = document.getElementById('reset-form');
  if (!waiting || !form) return;

  const hash = location.hash;
  if (hash && hash.includes('access_token') && hash.includes('type=recovery')) {
    const params = new URLSearchParams(hash.replace('#', '?'));
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');

    if (accessToken && refreshToken) {
      const { error } = await sb.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
      if (!error) {
        waiting.style.display = 'none';
        form.style.display = '';

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const password = document.getElementById('new-password')?.value;
          if (!password || password.length < 6) return;
          const btn = document.getElementById('reset-btn');
          const msg = document.getElementById('reset-msg');
          btn.disabled = true;
          btn.textContent = 'Updating...';
          msg.textContent = '';
          const { error: updateErr } = await sb.auth.updateUser({ password });
          if (updateErr) {
            msg.textContent = updateErr.message;
            btn.disabled = false;
            btn.textContent = 'Update Password';
          } else {
            msg.style.color = '#4caf50';
            msg.textContent = 'Password updated! Redirecting...';
            setTimeout(() => location.href = 'index.html', 2000);
          }
        });
        return;
      }
    }
  }
}

/* ====================== SAVE ON NAVIGATION ====================== */

window.addEventListener('beforeunload', () => {
  const audio = document.getElementById('persistent-audio');
  if (audio && audio.src && currentTrackData) {
    savePS({
      track: currentTrackData,
      queue: currentQueue,
      index: currentQueueIndex,
      playing: !audio.paused,
      currentTime: audio.currentTime,
      duration: document.getElementById('bar-dur')?.textContent || '0:00'
    });
  }
});

/* ====================== MAIN ====================== */

(async () => {
  const path = location.pathname.split('/').pop() || 'index.html';

  if (path === 'index.html') initSignIn();
  if (path === 'register.html') initSignUp();
  if (path === 'forgotpass.html') initForgotPassword();
  if (path === 'confirmcode.html') await initConfirmPage();

  initSignOut();

  createPlayerBar();
  wireCardClicks();

  if (document.body.dataset.adminPage === 'true') {
    if (document.getElementById('dashboard')) await initAdminDashboard();
    else if (path === 'Managemusic.html') await initManageMusic();
    else if (path === 'manageuser.html') await initManageUsers();
  }

  if (path === 'Home.html') await initHomePage();
  if (path === 'library.html') await initLibraryPage();
  if (path === 'favorite.html') await initFavoritesPage();
  if (path === 'Profile.html') await initProfilePage();
  if (path === 'Musicplay.html') await initPlayerPage();
  if (path === 'playlist.html') await initPlaylistPage();

  initSearch();
})();
