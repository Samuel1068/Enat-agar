const CACHE_NAME = 'enat-agar-offline-v3';
const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg'
];

const DB_NAME = 'enat-agar-db-v2';
const STORE_NAME = 'anc-data';

// ─── Install & Offline App-Shell Cache ───────────────────────────────────────
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => {})
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;

  // Navigation requests: network-first, fall back to cached app shell when offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('./index.html').then((res) => res || caches.match('./')))
    );
    return;
  }

  // Static assets (JS, CSS, SVG, fonts): cache-first + background cache update
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        fetch(request)
          .then((response) => {
            if (response && response.ok) {
              caches.open(CACHE_NAME).then((cache) => cache.put(request, response)).catch(() => {});
            }
          })
          .catch(() => {});
        return cached;
      }

      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      });
    })
  );
});

// ─── IndexedDB Helpers ───────────────────────────────────────────────────────
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGet(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbSet(key, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function to24Hour(hour, period) {
  if (period === 'AM' && hour === 12) return 0;
  if (period === 'PM' && hour !== 12) return hour + 12;
  return hour;
}

function getTomorrowStr() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const pad = (n) => String(n).padStart(2, '0');
  return `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;
}

async function checkAndNotify(force = false) {
  try {
    const appointments = await dbGet('appointments');
    const config = await dbGet('notificationConfig');

    if (!appointments || !Array.isArray(appointments)) return;
    if (!config || !config.enabled) return;

    const now = new Date();
    const notifHour = to24Hour(config.hour, config.period);
    const notifMinute = config.minute;

    const minutesNow = now.getHours() * 60 + now.getMinutes();
    const minutesTarget = notifHour * 60 + notifMinute;

    if (!force && minutesNow < minutesTarget) return;

    const tomorrowStr = getTomorrowStr();

    const triggerNotice = async (notifKey, notifTitle, notifBody, apt, kind) => {
      const alreadySent = await dbGet(notifKey);
      if (alreadySent) return;

      const baseOptions = {
        body: notifBody,
        icon: './icon.svg',
        badge: './icon.svg',
        tag: notifKey,
        vibrate: [300, 100, 300, 100, 500, 200, 500],
        data: {
          week: apt.week,
          date: apt.dateStr,
          kind,
          description: apt.description
        }
      };

      try {
        await self.registration.showNotification(notifTitle, {
          ...baseOptions,
          requireInteraction: true,
          actions: [
            { action: 'open', title: 'መተግበሪያውን ክፈት' },
            { action: 'dismiss', title: 'አሰናብት' }
          ]
        });
      } catch {
        await self.registration.showNotification(notifTitle, baseOptions);
      }

      await dbSet(notifKey, true);
    };

    for (const apt of appointments) {
      // 1. Original milestone eve (when shifted due to weekend or holiday)
      if (apt.rawDateStr && apt.rawDateStr !== apt.dateStr && apt.rawDateStr === tomorrowStr) {
        const rawKey = `notified_${apt.week}_milestone_${apt.rawDateStr}_${notifHour}_${notifMinute}`;
        await triggerNotice(
          rawKey,
          'የቀጠሮ ማስታወሻ – Enat Agar',
          `ነገ (${apt.rawDisplayDate || ''}) የ${apt.week}ኛው ሳምንት ቀጠሮ ነበር፤ በእረፍት/በዓል ምክንያት ወደ ${apt.displayDate} ተዛውሯል።`,
          apt,
          'milestone'
        );
      }

      // 2. Actual clinic appointment eve
      if (apt.dateStr === tomorrowStr) {
        const apptKey = `notified_${apt.week}_appointment_${apt.dateStr}_${notifHour}_${notifMinute}`;
        await triggerNotice(
          apptKey,
          'የቀጠሮ ማስታወሻ – Enat Agar',
          `ነገ የእርግዝና ክትትል ቀጠሮ አለሽ (${apt.description})፡፡`,
          apt,
          'appointment'
        );
      }
    }
  } catch (err) {
    console.error('[SW] checkAndNotify error:', err);
  }
}

// ─── Messages from App ───────────────────────────────────────────────────────
self.addEventListener('message', (event) => {
  const { type } = event.data || {};

  if (type === 'STORE_ANC_DATA') {
    const { appointments, notificationConfig } = event.data;
    event.waitUntil(
      (async () => {
        try {
          await dbSet('appointments', appointments);
          await dbSet('notificationConfig', notificationConfig);
          await checkAndNotify(false);
        } catch (err) {
          console.error('[SW] Store error:', err);
        }
      })()
    );
  }

  if (type === 'FORCE_CHECK') {
    event.waitUntil(checkAndNotify(true));
  }

  if (type === 'TEST_NOTIFICATION') {
    event.waitUntil(
      self.registration.showNotification('የቀጠሮ ማስታወሻ – Enat Agar', {
        body: 'ማስታወሻ በትክክል እየሰራ ነው! ቀጠሮ ከመድረሱ 1 ቀን በፊት ማሳሰቢያ ይደርስዎታል።',
        icon: './icon.svg',
        badge: './icon.svg',
        tag: 'enat-agar-test-notif',
        vibrate: [200, 100, 200],
        actions: [
          { action: 'open', title: 'መተግበሪያውን ክፈት' }
        ]
      })
    );
  }
});

// ─── Background Wakeups & Activation ─────────────────────────────────────────
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'anc-appointment-check') {
    event.waitUntil(checkAndNotify(false));
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'anc-check') {
    event.waitUntil(checkAndNotify(false));
  }
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }

  if (payload && payload.title) {
    event.waitUntil(
      self.registration.showNotification(payload.title, {
        body: payload.body || 'የእርግዝና ክትትል ቀጠሮ ማሳሰቢያ',
        icon: './icon.svg',
        badge: './icon.svg',
        requireInteraction: true
      })
    );
  } else {
    event.waitUntil(checkAndNotify(true));
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
      await self.clients.claim();
      await checkAndNotify(false);
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        if (clientList.length > 0) {
          return clientList[0].focus();
        }
        return self.clients.openWindow('./');
      })
  );
});
