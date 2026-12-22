const originSelect = document.querySelector("#origin");
const destinationInput = document.querySelector("#destination");
const destinationList = document.querySelector("#destinations");
const consultButton = document.querySelector("#consult");
const result = document.querySelector("#result");
const locationButton = document.querySelector("#location");
const locationStatus = document.querySelector("#location-status");
const locationSettings = document.querySelector("#location-settings");
const locationDiagnostics = document.querySelector("#location-diagnostics");
const locationSuggestion = document.querySelector("#location-suggestion");
const locationSuggestionText = document.querySelector("#location-suggestion-text");
const useLocationOrigin = document.querySelector("#use-location-origin");
const locationMapCard = document.querySelector("#location-map-card");
const locationMap = document.querySelector("#location-map");
const locationMapStatus = document.querySelector("#location-map-status");
const activeOrigin = document.querySelector("#active-origin");

let tables = [];
let destinations = [];
let suspiciousIds = new Set();
let suggestedLocationOrigin = "";
const APP_ORIGIN_MIGRATION = "tarifas-origin-migration-v8";
const APP_ORIGIN_MIGRATION = "tarifas-origin-migration-v8";

const normalize = (value) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toUpperCase()
  .trim();

const formatPrice = (price) => new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0
}).format(price);

async function loadData() {
  try {
    const [tariffsResponse, candidatesResponse] = await Promise.all([
      fetch("data/tariffs.json", { cache: "no-cache" }),
      fetch("data/review-candidates.json", { cache: "no-cache" })
    ]);
    if (!tariffsResponse.ok) throw new Error(`No se pudieron cargar los datos (${tariffsResponse.status})`);
    if (!candidatesResponse.ok) throw new Error(`No se pudo cargar el filtro de revisión (${candidatesResponse.status})`);
    const data = await tariffsResponse.json();
    const candidates = await candidatesResponse.json();
    suspiciousIds = new Set(candidates.ids);

    tables = data.tariffs
      .map((table) => ({
        ...table,
        destinations: table.destinations
          .filter((item) => item.priceStatus !== "not-published")
          .map((item) => ({
            ...item,
            displayStatus: item.priceStatus === "visual-review" && suspiciousIds.has(item.reviewId)
              ? "suspicious-review"
              : item.priceStatus
          }))
      }))
      .filter((table) => table.destinations.length > 0);

    destinations = [...new Set(tables.flatMap((table) => table.destinations.map((item) => item.name)))].sort();

    originSelect.replaceChildren(new Option("Selecciona un origen", ""));
    [...new Set(tables.map((table) => table.origin))].sort().forEach((origin) => {
      originSelect.add(new Option(origin, origin));
    });

    if (localStorage.getItem(APP_ORIGIN_MIGRATION) !== "1") {
      localStorage.removeItem("tarifas-origin");
      localStorage.setItem(APP_ORIGIN_MIGRATION, "1");
    }
    if (localStorage.getItem(APP_ORIGIN_MIGRATION) !== "1") {
      localStorage.removeItem("tarifas-origin");
      localStorage.setItem(APP_ORIGIN_MIGRATION, "1");
    }
    const savedOrigin = localStorage.getItem("tarifas-origin");
    if (savedOrigin && [...originSelect.options].some((option) => option.value === savedOrigin)) {
      originSelect.value = savedOrigin;
      setActiveOrigin(savedOrigin);
    }
    const savedDestination = localStorage.getItem("tarifas-destination");
    if (savedDestination) destinationInput.value = savedDestination;

    destinationList.replaceChildren(...destinations.map((name) => {
      const option = document.createElement("option");
      option.value = name;
      return option;
    }));

    originSelect.disabled = false;
    destinationInput.disabled = false;
    consultButton.disabled = false;
  } catch (error) {
    result.className = "result empty";
    result.textContent = error.message;
  }
}

function consult() {
  const origin = originSelect.value;
  const destination = normalize(destinationInput.value);
  result.className = "result";

  if (!origin || !destination) {
    result.className = "result empty";
    result.textContent = "Selecciona un origen y escribe un destino.";
    return;
  }

  const table = tables.find((item) => item.origin === origin);
  const match = table?.destinations.find((item) => normalize(item.name) === destination);

  if (!match) {
    result.className = "result empty";
    result.textContent = "No hay una tarifa validada para ese origen y destino.";
    return;
  }

  const tableLink = `tables/${encodeURIComponent(table.package)}/${encodeURIComponent(table.sourceImage)}`;

  if (match.displayStatus === "ocr-consensus") {
    result.className = "result confirmed";
    result.innerHTML = `<strong>${match.name}</strong> desde ${origin}<span class="price">${formatPrice(match.price)}</span><br><a class="table-link" href="${tableLink}" target="_blank" rel="noopener">Ver tabla fuente</a>`;
    return;
  }

  if (match.displayStatus === "visual-review") {
    result.className = "result manual";
    result.innerHTML = `<strong>${match.name}</strong> desde ${origin}<span class="price">${formatPrice(match.price)}</span><br><strong>Lectura visual:</strong> conviene verificarla en la tabla.<br><a class="table-link" href="${tableLink}" target="_blank" rel="noopener">Abrir tabla para revisar</a>`;
    return;
  }

  if (match.displayStatus === "suspicious-review") {
    result.className = "result suspicious";
    result.innerHTML = `<strong>${match.name}</strong> desde ${origin}<span class="price">${formatPrice(match.price)}</span><br><strong>Sospechoso:</strong> la lectura OCR es anómala; verificar en la tabla.<br><a class="table-link" href="${tableLink}" target="_blank" rel="noopener">Abrir tabla para revisar</a>`;
    return;
  }

  result.className = "result pending";
  if (table.sourceImage === "Screenshot_2026-03-29-13-10-36-018_com.google.android.apps.docs.png" &&
      normalize(match.name) === "CUCHILLA DE LA SANTA" &&
      match.price === 95000) {
    result.innerHTML = `<strong>${match.name}</strong> desde ${origin}<span class="price">${formatPrice(match.price)}</span><br><strong>Precio raro/no confirmado:</strong> la lectura visible reportada es 95.000; no se presenta como tarifa normal.<br><a class="table-link" href="${tableLink}" target="_blank" rel="noopener">Abrir tabla para revisar</a>`;
    return;
  }
  result.innerHTML = `<strong>${match.name}</strong> desde ${origin}<br><strong>Sin dato confirmado:</strong> revisar en la tabla original.<br><a class="table-link" href="${tableLink}" target="_blank" rel="noopener">Abrir tabla para revisar</a>`;
}

function setActiveOrigin(origin) {
  if (!origin) {
    activeOrigin.textContent = "Origen actual: sin detectar";
    return;
  }
  activeOrigin.textContent = `Origen actual: ${origin}`;
}

originSelect.addEventListener("change", () => {
  setActiveOrigin(originSelect.value);
  if (originSelect.value) localStorage.setItem("tarifas-origin", originSelect.value);
  else localStorage.removeItem("tarifas-origin");
  result.className = "result";
  result.textContent = "";
});
destinationInput.addEventListener("input", () => {
  localStorage.setItem("tarifas-destination", destinationInput.value);
});
destinationInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") consult();
});
consultButton.addEventListener("click", consult);

function showLocationOnMap(position) {
  const { latitude, longitude } = position.coords;
  const delta = 0.012;
  const bbox = `${longitude - delta},${latitude - delta},${longitude + delta},${latitude + delta}`;
  locationMap.src = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${latitude},${longitude}`;
  locationMapCard.hidden = false;
  locationMapStatus.textContent =
    `Tu ubicación reportada: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}. Contrástala con el mapa y tu posición real; no se asignó barrio automáticamente.`;
  locationStatus.textContent =
    `Coordenadas obtenidas: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}. El mapa requiere Internet; no hay límites barriales descargados.`;
  locationSuggestion.hidden = true;
  suggestedLocationOrigin = "";
}

useLocationOrigin.addEventListener("click", () => {
  if (!suggestedLocationOrigin) return;
  originSelect.value = suggestedLocationOrigin;
  setActiveOrigin(suggestedLocationOrigin);
  localStorage.setItem("tarifas-origin", suggestedLocationOrigin);
  locationStatus.textContent = "Origen confirmado manualmente. Puedes cambiarlo en la selección.";
});

locationButton.addEventListener("click", () => {
  if (!navigator.geolocation) {
    locationStatus.textContent = "Este dispositivo no ofrece GPS.";
    locationSettings.hidden = false;
    return;
  }

  suggestedLocationOrigin = "";
  locationSuggestion.hidden = true;
  locationStatus.textContent = "Obteniendo ubicación...";
  locationDiagnostics.textContent =
    `Diagnóstico: HTTPS=${window.isSecureContext ? "sí" : "no"}; geolocalización=${"geolocation" in navigator ? "disponible" : "no disponible"}; modo=${matchMedia("(display-mode: standalone)").matches ? "app instalada" : "navegador"}.`;
  locationSettings.hidden = false;
  let responded = false;
  const watchdog = setTimeout(() => {
    if (!responded) {
      locationStatus.textContent = "La solicitud no respondió. Comprueba permisos/ubicación del teléfono o abre esta app en Chrome.";
    }
  }, 12000);
  if (navigator.permissions?.query) {
    navigator.permissions.query({ name: "geolocation" }).then((permission) => {
      if (permission.state === "denied") {
        locationStatus.textContent = "Ubicación bloqueada. Actívala en Chrome: sitio actual → Permisos → Ubicación.";
      }
    }).catch(() => {});
  }
  navigator.geolocation.getCurrentPosition(
    (position) => {
      responded = true;
      clearTimeout(watchdog);
      showLocationOnMap(position);
    },
    (error) => {
      responded = true;
      clearTimeout(watchdog);
      if (error.code === 1) {
        locationStatus.textContent = "Permiso de ubicación denegado o bloqueado. En Chrome abre el candado/información del sitio → Permisos → Ubicación → Permitir.";
      } else if (error.code === 2) {
        locationStatus.textContent = "El teléfono no pudo obtener ubicación. Activa Servicios de ubicación/GPS y vuelve a intentar.";
      } else {
        locationStatus.textContent = "La solicitud de ubicación tardó demasiado. Activa GPS/ubicación y vuelve a intentar.";
      }
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
  );
});

loadData();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("sw.js");
      await registration.update();
      if (registration.waiting) registration.waiting.postMessage("SKIP_WAITING");
    } catch (error) {}
  });
}
