// Weatherly — client JS
const API_KEY = "317d63bb994160608572df285afa887d"; // <<-- Replace with your key

// Endpoints
const WEATHER_BY_CITY = (city) =>
  `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&units=metric&appid=${API_KEY}`;
const WEATHER_BY_COORD = (lat, lon) =>
  `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;
const FORECAST_BY_CITY = (city) =>
  `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&units=metric&appid=${API_KEY}`;
const FORECAST_BY_COORD = (lat, lon) =>
  `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;

// DOM elements
const cityInput = document.getElementById("cityInput");
const searchBtn = document.getElementById("searchBtn");
const locBtn = document.getElementById("locBtn");
const errorEl = document.getElementById("error");
const currentCard = document.getElementById("currentCard");
const cityNameEl = document.getElementById("cityName");
const localTimeEl = document.getElementById("localTime");
const tempEl = document.getElementById("temp");
const weatherIconEl = document.getElementById("weatherIcon");
const descriptionEl = document.getElementById("description");
const feelsEl = document.getElementById("feels");
const humidityEl = document.getElementById("humidity");
const windEl = document.getElementById("wind");
const forecastSection = document.getElementById("forecastSection");
const forecastList = document.getElementById("forecastList");
const updatedAt = document.getElementById("updatedAt");
const themeToggle = document.getElementById("themeToggle");

// Theme toggle
themeToggle.addEventListener("click", () => {
  document.documentElement.classList.toggle("light");
});

// Utility: shows an error message
function showError(msg) {
  errorEl.textContent = msg;
  setTimeout(() => {
    // keep for a bit
  }, 2000);
}

// Converts unix timestamp + timezone offset to local time string
function formatLocalTime(dt, tzOffsetSeconds) {
  // dt is unix seconds UTC
  const local = new Date((dt + tzOffsetSeconds) * 1000);
  return local.toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

// Render current weather
function renderCurrent(data) {
  currentCard.classList.remove("hidden");
  const name = `${data.name}, ${data.sys?.country ?? ""}`;
  cityNameEl.textContent = name;
  tempEl.textContent = `${Math.round(data.main.temp)}°C`;
  descriptionEl.textContent = `${data.weather[0].description}`;
  feelsEl.textContent = `${Math.round(data.main.feels_like)}°C`;
  humidityEl.textContent = `${data.main.humidity}%`;
  windEl.textContent = `${(data.wind.speed ?? 0).toFixed(1)} m/s`;

  const icon = data.weather[0].icon;
  weatherIconEl.src = `https://openweathermap.org/img/wn/${icon}@4x.png`;
  weatherIconEl.alt = data.weather[0].description;

  // local time using timezone offset (seconds)
  const localTimeStr = formatLocalTime(data.dt, data.timezone);
  localTimeEl.textContent = `Local: ${localTimeStr}`;

  updatedAt.textContent = `Last update: ${new Date().toLocaleString()}`;
}

// Build a simple daily forecast summary (next 5 days)
// The 5-day 'forecast' endpoint returns 3-hourly points; we'll pick a midday sample if available
function summarizeForecast(forecastData) {
  const list = forecastData.list;
  // group by date string (YYYY-MM-DD)
  const groups = {};
  list.forEach(item => {
    const d = new Date(item.dt * 1000);
    const key = d.toISOString().split("T")[0];
    groups[key] = groups[key] || [];
    groups[key].push(item);
  });

  // Convert groups to daily summary objects (take midday if present, otherwise median)
  const daily = Object.keys(groups)
    .slice(0, 6) // might include today; we'll show next 5 or up to 5
    .map(key => {
      const items = groups[key];
      // find item around 12:00
      let midday = items.find(it => {
        const hh = new Date(it.dt * 1000).getHours();
        return hh === 12 || hh === 15 || hh === 9;
      }) || items[Math.floor(items.length / 2)];
      // compute temps
      const temps = items.map(i => i.main.temp);
      const tmin = Math.round(Math.min(...temps));
      const tmax = Math.round(Math.max(...temps));
      return {
        date: key,
        icon: midday.weather[0].icon,
        desc: midday.weather[0].description,
        tmin,
        tmax
      };
    });

  return daily.slice(0,5);
}

// Render forecast cards
function renderForecast(daily) {
  forecastList.innerHTML = "";
  if (!daily || daily.length === 0) {
    forecastSection.classList.add("hidden");
    return;
  }
  forecastSection.classList.remove("hidden");

  daily.forEach(day => {
    const dt = new Date(day.date);
    const dayName = dt.toLocaleDateString(undefined, { weekday: "short" });
    const el = document.createElement("div");
    el.className = "forecast-item";
    el.innerHTML = `
      <div class="day">${dayName}</div>
      <img src="https://openweathermap.org/img/wn/${day.icon}@2x.png" alt="${day.desc}" />
      <div class="t">${day.tmax}° / ${day.tmin}°</div>
      <div class="muted small">${day.desc}</div>
    `;
    forecastList.appendChild(el);
  });
}

// Fetch pipeline (city or coords)
async function fetchWeatherByCity(city) {
    console.log("Fetching:", WEATHER_BY_CITY(city));
  if (!API_KEY || API_KEY.includes("YOUR_OPENWEATHERMAP")) {
    showError("Please add your OpenWeatherMap API key in script.js");
    return;
  }
  try {
    errorEl.textContent = "";
    // Fetch current weather and forecast in parallel
    const [currentResp, forecastResp] = await Promise.all([
      fetch(WEATHER_BY_CITY(city)),
      fetch(FORECAST_BY_CITY(city))
    ]);
    if (!currentResp.ok) {
      const err = await currentResp.json().catch(()=>({message:"Error"}));
      throw new Error(err.message || `City not found: ${city}`);
    }
    if (!forecastResp.ok) {
      throw new Error("Forecast fetch failed");
    }
    const currentData = await currentResp.json();
    const forecastData = await forecastResp.json();

    renderCurrent(currentData);
    const daily = summarizeForecast(forecastData);
    renderForecast(daily);
  } catch (err) {
    showError(err.message || "Couldn't fetch weather. Check the city name or your API key.");
    console.error(err);
  }
}

async function fetchWeatherByCoords(lat, lon) {
  if (!API_KEY || API_KEY.includes("YOUR_OPENWEATHERMAP")) {
    showError("Please add your OpenWeatherMap API key in script.js");
    return;
  }
  try {
    errorEl.textContent = "";
    const [currentResp, forecastResp] = await Promise.all([
      fetch(WEATHER_BY_COORD(lat, lon)),
      fetch(FORECAST_BY_COORD(lat, lon))
    ]);
    if (!currentResp.ok) {
      throw new Error("Unable to fetch weather for your location.");
    }
    const currentData = await currentResp.json();
    const forecastData = await forecastResp.json();

    renderCurrent(currentData);
    const daily = summarizeForecast(forecastData);
    renderForecast(daily);
  } catch (err) {
    showError(err.message || "Couldn't fetch weather for coordinates.");
    console.error(err);
  }
}

// Event listeners
searchBtn.addEventListener("click", () => {
  const q = cityInput.value.trim();
  if (!q) {
    showError("Please enter a city name.");
    return;
  }
  fetchWeatherByCity(q);
});

cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") searchBtn.click();
});

locBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showError("Geolocation is not supported by your browser.");
    return;
  }
  errorEl.textContent = "Locating…";
  navigator.geolocation.getCurrentPosition(
    pos => {
      errorEl.textContent = "";
      fetchWeatherByCoords(pos.coords.latitude, pos.coords.longitude);
    },
    err => {
      showError("Unable to retrieve location. Allow location permission and try again.");
      console.error(err);
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

// Small UX: try showing a default city on first load (optional)
window.addEventListener("load", () => {
  // If user added API key, fetch a warm default city; otherwise do nothing.
  if (API_KEY && !API_KEY.includes("YOUR_OPENWEATHERMAP")) {
    // default: Mumbai
    fetchWeatherByCity("Mumbai");
  } else {
    // show hint
    updatedAt.textContent = "Add your API key in script.js to load weather";
  }
});
