// Week 10 - Task 01: Fetch API and localStorage
const API_KEY = "YOUR_API_KEY_HERE";
const BASE_URL = "https://api.openweathermap.org/data/2.5";
const USE_MOCK_DATA = true;
const STORAGE_KEY = "recentSearches";

const $ = id => document.getElementById(id);
const cityInput = $("cityInput");
const searchBtn = $("searchBtn");
const errorMessage = $("errorMessage");
const loading = $("loading");
const weatherCard = $("weatherCard");
const forecastSection = $("forecastSection");
const forecastRow = $("forecastRow");
const recentList = $("recentList");

function makeWeather(name, temp, feels_like, humidity, pressure, description, icon, speed) {
  return { name, main: { temp, feels_like, humidity, pressure },
    weather: [{ description, icon }], wind: { speed } };
}

const mockWeatherData = {
  london: makeWeather("London", 15, 13, 72, 1015, "overcast clouds", "04d", 5.1),
  gaza: makeWeather("Gaza", 28, 30, 65, 1010, "clear sky", "01d", 3.2),
  tokyo: makeWeather("Tokyo", 22, 21, 55, 1018, "few clouds", "02d", 4.0),
  paris: makeWeather("Paris", 18, 17, 60, 1020, "light rain", "10d", 6.5),
  "new york": makeWeather("New York", 20, 19, 58, 1012, "partly cloudy", "03d", 7.2)
};

const mockForecastData = [
  { day: "Mon", temp: 22, low: 15, icon: "01d" },
  { day: "Tue", temp: 20, low: 14, icon: "02d" },
  { day: "Wed", temp: 18, low: 12, icon: "10d" },
  { day: "Thu", temp: 24, low: 16, icon: "01d" },
  { day: "Fri", temp: 21, low: 13, icon: "03d" }
];

async function fetchWeather(path, params) {
  if (API_KEY === "YOUR_API_KEY_HERE") throw new Error("Set an OpenWeatherMap API key first.");
  const query = new URLSearchParams({ ...params, appid: API_KEY, units: "metric" });
  const response = await fetch(`${BASE_URL}/${path}?${query}`);
  if (response.status === 404) throw new Error("City not found");
  if (!response.ok) throw new Error("Failed to fetch weather data");
  return await response.json();
}

async function getWeather(city) {
  if (!USE_MOCK_DATA) return fetchWeather("weather", { q: city });
  const key = city.toLowerCase();
  if (!Object.hasOwn(mockWeatherData, key)) throw new Error("City not found");
  await new Promise(resolve => setTimeout(resolve, 800));
  return mockWeatherData[key];
}

function iconUrl(icon) {
  return /^\d{2}[dn]$/.test(icon) ? `https://openweathermap.org/img/wn/${icon}@2x.png` : "";
}

function displayWeather(data) {
  $("cityName").textContent = data.name;
  $("temperature").textContent = `${Math.round(data.main.temp)} °C`;
  $("description").textContent = data.weather[0].description;
  $("weatherIcon").src = iconUrl(data.weather[0].icon);
  $("feelsLike").textContent = `${Math.round(data.main.feels_like)} °C`;
  $("humidity").textContent = `${data.main.humidity}%`;
  $("windSpeed").textContent = `${data.wind.speed} m/s`;
  $("pressure").textContent = `${data.main.pressure} hPa`;
  weatherCard.style.display = "block";
}

function dailyForecast(data) {
  const days = new Map();
  const offset = data.city.timezone;
  const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });
  for (const entry of data.list) {
    // Shift from UTC to the forecast city's local time before grouping.
    const date = new Date((entry.dt + offset) * 1000);
    const key = date.toISOString().slice(0, 10);
    const distance = Math.abs(date.getUTCHours() - 12);
    if (!days.has(key)) {
      days.set(key, { day: weekday.format(date), temp: -Infinity, low: Infinity, distance: Infinity });
    }
    const day = days.get(key);
    day.temp = Math.max(day.temp, entry.main.temp_max);
    day.low = Math.min(day.low, entry.main.temp_min);
    if (distance < day.distance) {
      day.icon = entry.weather[0].icon;
      day.distance = distance;
    }
  }
  return [...days.values()].slice(0, 5);
}

async function displayForecast(city, current) {
  const params = current?.coord ? { lat: current.coord.lat, lon: current.coord.lon } : { q: city };
  const forecast = USE_MOCK_DATA ? mockForecastData : dailyForecast(await fetchWeather("forecast", params));
  if (!forecast.length) throw new Error("No forecast available");
  forecastRow.innerHTML = forecast.map(({ day, temp, low, icon }) => `
    <div class="forecast-item">
      <div class="day">${day}</div>
      <img class="forecast-icon" src="${iconUrl(icon)}" alt="">
      <div class="forecast-temp">High ${Math.round(temp)}°</div>
      <div class="forecast-low">Low ${Math.round(low)}°</div>
    </div>`).join("");
  forecastSection.style.display = "block";
}

function readSearches() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(value) ? value.filter(city => typeof city === "string" && city.trim()) : [];
  } catch {
    return [];
  }
}

function saveSearch(city) {
  const searches = readSearches().filter(name => name.toLowerCase() !== city.toLowerCase());
  searches.unshift(city);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(searches.slice(0, 8)));
  } catch {
    // A storage restriction should not stop the weather search.
  }
}

function loadRecentSearches() {
  const searches = readSearches();
  recentList.replaceChildren();
  $("recentSection").style.display = searches.length ? "block" : "none";
  searches.forEach(city => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = city;
    button.addEventListener("click", () => {
      cityInput.value = city;
      searchWeather();
    });
    recentList.append(button);
  });
}

function showLoading() {
  loading.style.display = "block";
  weatherCard.style.display = "none";
  forecastSection.style.display = "none";
  errorMessage.style.display = "none";
  searchBtn.disabled = true;
}

function hideLoading() {
  loading.style.display = "none";
  searchBtn.disabled = false;
}

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.style.display = "block";
}

async function searchWeather() {
  if (searchBtn.disabled) return;
  const city = cityInput.value.trim();
  if (!city) {
    showError("Please enter a city name");
    cityInput.focus();
    return;
  }
  showLoading();
  try {
    const data = await getWeather(city);
    displayWeather(data);
    await displayForecast(city, data);
    saveSearch(city);
    loadRecentSearches();
  } catch (error) {
    showError(error instanceof TypeError ? "Network error. Please try again." : error.message);
  } finally {
    hideLoading();
  }
}

// The form handles both the Search button and the Enter key.
$("searchForm").addEventListener("submit", event => {
  event.preventDefault();
  searchWeather();
});
$("modeNote").textContent = USE_MOCK_DATA
  ? "Demo data: London, Gaza, Tokyo, Paris, or New York."
  : "Live weather from OpenWeatherMap.";
loadRecentSearches();
