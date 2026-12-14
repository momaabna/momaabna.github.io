/* Mohammed Nasser — CV site
   Night-lights globe. The camera sits straight above Riyadh; scrolling
   slowly brings it closer, and it turns slowly in place. No markers. */

(function () {
  "use strict";

  document.getElementById("yr").textContent = new Date().getFullYear();

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------------------------------------------------------------- places
  const RIYADH = { lon: 46.6753, lat: 24.7136 };

  // ---------------------------------------------------------------- setup
  const pane = document.querySelector(".globe-pane");
  const fallback = document.querySelector(".globe-fallback");

  let viewer = null;
  try {
    if (!window.Cesium) throw new Error("Cesium not loaded");
    viewer = createViewer();
  } catch (err) {
    console.warn("Globe disabled:", err);
    document.getElementById("globe").remove();
    fallback.hidden = false;
  }

  if (viewer) {
    addGraticule(viewer);
    startCamera(viewer);
    watchChapters();
  }

  // ---------------------------------------------------------------- viewer
  function createViewer() {
    const C = Cesium;
    const v = new C.Viewer("globe", {
      baseLayer: false,
      baseLayerPicker: false, geocoder: false, homeButton: false,
      sceneModePicker: false, navigationHelpButton: false,
      animation: false, timeline: false, fullscreenButton: false,
      infoBox: false, selectionIndicator: false,
      skyBox: false,
      requestRenderMode: true, maximumRenderTimeChange: Infinity,
      contextOptions: { webgl: { alpha: true } },
      creditContainer: document.getElementById("credits"),
    });

    // Earth at night: NASA VIIRS Black Marble via GIBS (free, no key)
    v.imageryLayers.addImageryProvider(new C.UrlTemplateImageryProvider({
      url: "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png",
      tilingScheme: new C.WebMercatorTilingScheme(),
      maximumLevel: 8,
      credit: new C.Credit("Night lights: NASA Earth Observatory, VIIRS Black Marble (GIBS)"),
    }));
    const base = v.imageryLayers.get(0);
    base.brightness = 1.15;
    base.contrast = 1.1;

    const s = v.scene;
    s.backgroundColor = C.Color.TRANSPARENT;
    if (s.sun) s.sun.show = false;
    if (s.moon) s.moon.show = false;
    s.fog.enabled = false;
    s.globe.showGroundAtmosphere = false;
    if (s.skyAtmosphere) { s.skyAtmosphere.brightnessShift = -0.35; s.skyAtmosphere.saturationShift = -0.6; }
    s.globe.enableLighting = false;
    s.globe.baseColor = C.Color.fromCssColorString("#05070b");
    s.globe.maximumScreenSpaceError = 1.5;   // sharper imagery when tilted

    // the page scrolls; the globe shouldn't steal the wheel
    const ctl = s.screenSpaceCameraController;
    ctl.enableZoom = false;
    ctl.inertiaSpin = 0.85;

    return v;
  }

  // ---------------------------------------------------------------- layers
  function addGraticule(v) {
    const C = Cesium;
    const mat = C.Color.WHITE.withAlpha(0.07);
    for (let lon = -180; lon < 180; lon += 15) {
      v.entities.add({ polyline: {
        positions: C.Cartesian3.fromDegreesArray([lon, -85, lon, 0, lon, 85]),
        width: 1, material: mat, arcType: C.ArcType.GEODESIC,
      }});
    }
    for (let lat = -75; lat <= 75; lat += 15) {
      const pts = [];
      for (let lon = -180; lon <= 180; lon += 5) pts.push(lon, lat);
      v.entities.add({ polyline: {
        positions: C.Cartesian3.fromDegreesArray(pts),
        width: lat === 0 ? 1.5 : 1, material: mat, arcType: C.ArcType.RHUMB,
      }});
    }
  }

  // ---------------------------------------------------------------- camera
  // Straight down over Riyadh at all times. Scrolling eases it from the whole
  // globe (top of page) to a closer view; it turns slowly in place.
  function startCamera(v) {
    const C = Cesium;
    const target = C.Cartesian3.fromDegrees(RIYADH.lon, RIYADH.lat, 0);
    const mobile = () => window.innerWidth < 960;
    const FAR = () => (mobile() ? 9e6 : 21e6);
    const NEAR = 1.7e6;
    const ORBIT_DEG_PER_SEC = reduceMotion ? 0 : 0.6;   // one turn every 10 minutes
    const EASE = 0.035;                                  // how quickly camera follows scroll

    let heading = 0, range = FAR(), last = performance.now();

    function progress() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const t = max > 0 ? Math.min(window.scrollY / (max * 0.35), 1) : 0;   // full zoom by ~1/3 of the page
      return t * t * (3 - 2 * t);                                             // smoothstep
    }

    function frame(now) {
      const dt = Math.min(now - last, 100) / 1000;
      last = now;
      if (!document.hidden) {
        const t = progress();
        const wantRange = FAR() + (NEAR - FAR()) * t;
        const k = reduceMotion ? 1 : EASE;
        range += (wantRange - range) * k;
        heading += ORBIT_DEG_PER_SEC * dt;
        v.camera.lookAt(target, new C.HeadingPitchRange(
          C.Math.toRadians(heading), C.Math.toRadians(-90), range));
        v.scene.requestRender();
        document.body.dataset.view = window.scrollY < window.innerHeight * 0.5 ? "world" : "sections";
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- scroll
  // Only marks the entry being read (blue bar); the camera stays on Riyadh.
  function watchChapters() {
    const chapters = Array.from(document.querySelectorAll("[data-fly]"));
    let activeEl = null, ticking = false;
    function pick() {
      ticking = false;
      const probe = window.innerHeight * 0.47;
      let cur = chapters[0];
      for (const c of chapters) {
        if (c.getBoundingClientRect().top <= probe) cur = c; else break;
      }
      if (cur !== activeEl) {
        if (activeEl) activeEl.classList.remove("is-active");
        activeEl = cur;
        cur.classList.add("is-active");
      }
    }
    window.addEventListener("scroll", () => {
      if (!ticking) { ticking = true; requestAnimationFrame(pick); }
    }, { passive: true });
    pick();
  }
})();
