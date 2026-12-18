const CACHE_NAME = "optimum-form-her-shell-v89";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./styles/app.css?v=121",
  "./src/app.js",
  "./src/modules/workout.js",
  "./src/modules/layout.js",
  "./src/modules/self-defence.js",
  "./src/modules/recovery-readiness.js",
  "./src/modules/muscle-recovery.js",
  "./src/modules/shared-anatomy-viewer.js",
  "./src/modules/anatomy-centre.js",
  "./src/modules/anatomy-recommendations.js",
  "./src/modules/muscle-training-finder.js",
  "./src/modules/rehabilitation-centre.js",
  "./src/modules/intelligent-workout-adjustments.js",
  "./src/modules/ai-coach.js",
  "./src/modules/coach-plan-import.js",
  "./src/modules/ai-privacy.js",
  "./src/modules/weekly-planner.js",
  "./src/modules/recommendations.js",
  "./src/modules/goals.js",
  "./src/modules/schedule.js",
  "./src/modules/reminders.js",
  "./src/modules/nutrition.js",
  "./src/modules/recipe-centre.js",
  "./src/modules/nutrition-date.js",
  "./src/data/foods.js",
  "./src/modules/kegel.js",
  "./src/modules/kegel-history.js",
  "./src/modules/privacy-credentials.js",
  "./src/modules/aerobics.js",
  "./src/modules/yoga.js",
  "./src/modules/movement-centre.js",
  "./src/modules/own-gym-guides.js",
  "./src/modules/progress.js",
  "./src/modules/backup.js",
  "./src/modules/training-cues.js",
  "./src/modules/screen-wake.js",
  "./src/core/database.js",
  "./assets/app-icon.svg",
  "./assets/apple-touch-icon.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.all([
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("optimum-form-her-") && key !== CACHE_NAME).map((key) => caches.delete(key)))
    ),
    self.clients.claim()
  ]));
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  const isYogaReferenceImage = event.request.destination === "image" &&
    ["https://commons.wikimedia.org", "https://upload.wikimedia.org", "https://raw.githubusercontent.com"].includes(requestUrl.origin);
  const isOwnGymCatalogue = requestUrl.origin === "https://owngym-assets.pages.dev" &&
    requestUrl.pathname === "/exercises.json";
  // Do not cache cross-origin GIF image requests here. Safari exposes them as
  // opaque responses in no-cors mode, so even an opaque 404 can be cached and
  // make every later attempt display as a missing animation.
  if (requestUrl.origin !== self.location.origin && !isYogaReferenceImage && !isOwnGymCatalogue) return;

  if (isYogaReferenceImage || isOwnGymCatalogue) {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request).then((response) => {
        if (!response || (!response.ok && response.type !== "opaque")) return response;
        return caches.open(CACHE_NAME)
          .then((cache) => cache.put(event.request, response.clone()).then(() => response))
          .catch(() => response);
      }))
    );
    return;
  }

  const isUpdateCritical =
    event.request.mode === "navigate" ||
    /\.(?:html|js|mjs)$/.test(requestUrl.pathname);

  const networkFetch = fetch(event.request).then((response) => {
    if (response && response.ok) {
      const copy = response.clone();
      return caches.open(CACHE_NAME)
        .then((cache) => cache.put(event.request, copy))
        .catch(() => {})
        .then(() => response);
    }
    return response;
  });

  if (isUpdateCritical) {
    // App entry points and JavaScript must prefer the current deployment.
    // Retain the cached copy only as an offline fallback.
    event.respondWith(
      networkFetch.catch(() => caches.match(event.request))
    );
    return;
  }

  // Images, styles and other static assets can remain cache-first.
  event.waitUntil(networkFetch.then(() => undefined).catch(() => undefined));
  event.respondWith(
    caches.match(event.request).then((cached) => cached || networkFetch)
      .catch(() => networkFetch)
  );
});
