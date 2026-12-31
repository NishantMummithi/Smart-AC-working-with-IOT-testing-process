const STORAGE_KEY = "smartAcSimulatorState";

const defaults = {
  isOn: false,
  temperature: 24,
  mode: "Cool",
  bodyTemperature: 36.8,
  autoComfort: false,
  roomTemperature: 29,
  energyKwh: 0,
  timerEndsAt: null,
  lastCommand: "Waiting for input"
};

function readSavedState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return { ...defaults, ...saved };
  } catch {
    return { ...defaults };
  }
}

const state = readSavedState();
const $ = (selector) => document.querySelector(selector);
const powerButton = $("#powerButton");
let lastTick = Date.now();

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function recommendedTemperature(bodyTemperature) {
  // Simple project-demo rule, not medical or real climate advice.
  if (bodyTemperature >= 37.3) return 20;
  if (bodyTemperature >= 37.0) return 22;
  if (bodyTemperature >= 36.5) return 24;
  return 26;
}

function formatRemaining(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateDisplay(command) {
  $("#temperatureValue").textContent = state.temperature;
  $("#bodyTempValue").textContent = `${state.bodyTemperature.toFixed(1)}°C`;
  $("#bodyTempSlider").value = state.bodyTemperature;
  $("#roomTemperature").textContent = `${state.roomTemperature.toFixed(1)}°C`;
  $("#roomMetric").textContent = `${state.roomTemperature.toFixed(1)}°C`;
  $("#energyValue").textContent = `${state.energyKwh.toFixed(3)} kWh`;

  powerButton.setAttribute("aria-pressed", String(state.isOn));
  powerButton.classList.toggle("is-on", state.isOn);
  $("#powerButtonText").textContent = state.isOn ? "Turn off" : "Turn on";
  $("#powerHelp").textContent = state.isOn ? "Currently running" : "Currently off";
  $("#acUnit").classList.toggle("running", state.isOn);
  $("#airflow").classList.toggle("visible", state.isOn);
  $("#statusIndicator").classList.toggle("off", !state.isOn);
  $("#acDisplayText").textContent = state.isOn ? `${state.temperature}°` : "OFF";
  $("#roomStatus").textContent = state.isOn
    ? `AC is running · ${state.mode} mode`
    : "AC is turned off";

  document.querySelectorAll(".mode-button").forEach((button) => {
    button.classList.toggle("selected", button.dataset.mode === state.mode);
  });
  document.querySelectorAll(".preset-button").forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.temperature) === state.temperature);
  });

  $("#autoBadge").textContent = state.autoComfort ? "AUTO ON" : "MANUAL";
  $("#autoBadge").classList.toggle("active", state.autoComfort);
  $("#autoComfortButton").textContent = state.autoComfort ? "Disable auto comfort" : "Enable auto comfort";
  $("#autoComfortButton").classList.toggle("enabled", state.autoComfort);
  $("#autoComfortButton").setAttribute("aria-pressed", String(state.autoComfort));

  if (state.autoComfort) {
    $("#comfortNote").textContent =
      `Demo rule: body reading ${state.bodyTemperature.toFixed(1)}°C suggests an AC target of ${state.temperature}°C.`;
  } else {
    $("#comfortNote").textContent =
      "Enable the demo rule to suggest an AC setting from this virtual reading.";
  }

  const timerButton = $("#timerButton");
  if (state.timerEndsAt) {
    const remaining = state.timerEndsAt - Date.now();
    $("#timerStatus").textContent = `Turns off in ${formatRemaining(remaining)}`;
    timerButton.textContent = "Cancel timer";
    timerButton.classList.add("cancel");
  } else {
    $("#timerStatus").textContent = "No timer set";
    timerButton.textContent = "Set timer";
    timerButton.classList.remove("cancel");
  }

  if (command) state.lastCommand = command;
  $("#lastCommand").textContent = state.lastCommand;
  saveState();
}

function setTemperature(value, commandPrefix = "Temperature set to") {
  state.temperature = Math.min(30, Math.max(16, Number(value)));
  updateDisplay(`${commandPrefix} ${state.temperature}°C`);
}

powerButton.addEventListener("click", () => {
  state.isOn = !state.isOn;
  updateDisplay(state.isOn
    ? `Power on · ${state.mode} · ${state.temperature}°C`
    : "Power off");
});

$("#tempDown").addEventListener("click", () => {
  setTemperature(state.temperature - 1);
});

$("#tempUp").addEventListener("click", () => {
  setTemperature(state.temperature + 1);
});

document.querySelectorAll(".preset-button").forEach((button) => {
  button.addEventListener("click", () => {
    setTemperature(button.dataset.temperature, "Preset applied");
  });
});

document.querySelectorAll(".mode-button").forEach((button) => {
  button.addEventListener("click", () => {
    state.mode = button.dataset.mode;
    updateDisplay(`${state.mode} mode selected`);
  });
});

$("#bodyTempSlider").addEventListener("input", (event) => {
  state.bodyTemperature = Number(event.target.value);
  if (state.autoComfort) {
    state.temperature = recommendedTemperature(state.bodyTemperature);
    updateDisplay(`Auto comfort set AC to ${state.temperature}°C`);
  } else {
    updateDisplay();
  }
});

$("#autoComfortButton").addEventListener("click", () => {
  state.autoComfort = !state.autoComfort;
  if (state.autoComfort) {
    state.temperature = recommendedTemperature(state.bodyTemperature);
    updateDisplay(`Auto comfort set AC to ${state.temperature}°C`);
  } else {
    updateDisplay("Auto comfort disabled");
  }
});

$("#timerButton").addEventListener("click", () => {
  if (state.timerEndsAt) {
    state.timerEndsAt = null;
    updateDisplay("Auto-off timer cancelled");
    return;
  }
  const minutes = Number($("#timerSelect").value);
  state.timerEndsAt = Date.now() + minutes * 60 * 1000;
  updateDisplay(`Auto-off timer set for ${minutes} minute(s)`);
});

function simulateRoomAndEnergy() {
  const now = Date.now();
  const elapsedSeconds = Math.min((now - lastTick) / 1000, 10);
  lastTick = now;

  if (state.isOn) {
    const powerKw = state.mode === "Cool" ? 1.2 : state.mode === "Dry" ? 0.8 : 0.08;
    state.energyKwh += powerKw * elapsedSeconds / 3600;

    if (state.mode === "Cool" && state.roomTemperature > state.temperature + 0.2) {
      state.roomTemperature = Math.max(state.temperature + 0.2, state.roomTemperature - 0.08 * elapsedSeconds);
    } else if (state.mode === "Dry" && state.roomTemperature > state.temperature + 0.5) {
      state.roomTemperature = Math.max(state.temperature + 0.5, state.roomTemperature - 0.035 * elapsedSeconds);
    }
  } else if (state.roomTemperature < 29) {
    state.roomTemperature = Math.min(29, state.roomTemperature + 0.012 * elapsedSeconds);
  }

  if (state.timerEndsAt && now >= state.timerEndsAt) {
    state.isOn = false;
    state.timerEndsAt = null;
    state.lastCommand = "Timer ended · AC turned off";
  }

  updateDisplay();
}

updateDisplay();
setInterval(simulateRoomAndEnergy, 1000);
