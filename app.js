const STORAGE_KEY = "smartAcSimulatorState";

const defaults = {
  isOn: false,
  temperature: 24,
  mode: "Cool",
  bodyTemperature: 36.8,
  autoComfort: false,
  autoRoomControl: false,
  roomTemperature: 29,
  energyKwh: 0,
  timerEndsAt: null,
  fanSpeed: 3,
  swing: true,
  occupantRoom: "drawing",
  lastCommand: "Waiting for input"
};

function readSavedState() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };
  } catch {
    return { ...defaults };
  }
}

const state = readSavedState();
if (state.occupantRoom === "drawing") state.isOn = false;
const $ = (selector) => document.querySelector(selector);
const powerButton = $("#powerButton");
let lastTick = Date.now();

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

function recommendedBodyTemperature(bodyTemperature) {
  if (bodyTemperature >= 37.3) return 20;
  if (bodyTemperature >= 37.0) return 22;
  if (bodyTemperature >= 36.5) return 24;
  return 26;
}

function recommendedRoomTemperature(roomTemperature) {
  return Math.min(26, Math.max(24, Math.round(roomTemperature - 4)));
}

function formatRemaining(milliseconds) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

function updateDisplay(command) {
  $("#temperatureValue").textContent = state.temperature;
  $("#bodyTempValue").textContent = `${state.bodyTemperature.toFixed(1)}°C`;
  $("#bodyTempSlider").value = state.bodyTemperature;
  $("#roomTemperature").textContent = `${state.roomTemperature.toFixed(1)}°C`;
  $("#roomMetric").textContent = `${state.roomTemperature.toFixed(1)}°C`;
  $("#energyValue").textContent = `${state.energyKwh.toFixed(3)} kWh`;
  const personInAcRoom = state.occupantRoom === "ac";
  $("#acOccupant").classList.toggle("hidden", !personInAcRoom);
  $("#drawingOccupant").classList.toggle("hidden", personInAcRoom);
  $("#acOccupant").setAttribute("aria-hidden", String(!personInAcRoom));
  $("#drawingOccupant").setAttribute("aria-hidden", String(personInAcRoom));
  $("#acRoomOccupancy").textContent = personInAcRoom ? "Person is here" : "Empty";
  $("#drawingRoomOccupancy").textContent = personInAcRoom ? "Empty" : "Person is here";
  const occupantPowerStatus = state.isOn ? "AC is on" : "AC is off";
  $("#occupancyStatus").textContent = personInAcRoom
    ? `Occupant is in the AC Room · ${occupantPowerStatus}`
    : `Occupant is in the Drawing Room · ${occupantPowerStatus}`;
  document.querySelectorAll(".location-card").forEach((button) => {
    const selected = button.dataset.occupantRoom === state.occupantRoom;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  $("#fanSpeed").value = state.fanSpeed;
  $("#fanSpeedValue").textContent = `${state.fanSpeed} / 5`;
  $("#swingButton").textContent = state.swing ? "↕ On" : "↕ Off";
  $("#swingButton").classList.toggle("enabled", state.swing);
  $("#swingButton").setAttribute("aria-pressed", String(state.swing));

  powerButton.setAttribute("aria-pressed", String(state.isOn));
  powerButton.classList.toggle("is-on", state.isOn);
  $("#powerButtonText").textContent = state.isOn ? "Turn off" : "Turn on";
  $("#powerHelp").textContent = state.isOn ? "Currently running" : "Currently off";
  $("#acUnit").classList.toggle("running", state.isOn);
  $("#airflow").classList.toggle("visible", state.isOn);
  $("#airflow").classList.toggle("swinging", state.swing);
  $("#airflow").style.animationDuration = `${Math.max(0.6, 2.1 - state.fanSpeed * 0.25)}s`;
  $("#statusIndicator").classList.toggle("off", !state.isOn);
  $("#acDisplayText").textContent = state.isOn ? `${state.temperature}°` : "OFF";
  $("#roomStatus").textContent = state.isOn ? `AC is running · ${state.mode} mode · fan ${state.fanSpeed}/5` : "AC is turned off";

  document.querySelectorAll(".mode-button").forEach((button) => {
    button.classList.toggle("selected", button.dataset.mode === state.mode);
  });
  document.querySelectorAll(".preset-button").forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.temperature) === state.temperature);
  });

  $("#autoBadge").textContent = state.autoComfort ? "AUTO ON" : "MANUAL";
  $("#autoBadge").classList.toggle("active", state.autoComfort);
  $("#autoComfortButton").textContent = state.autoComfort ? "Disable body comfort" : "Enable body comfort";
  $("#autoComfortButton").classList.toggle("enabled", state.autoComfort);
  $("#autoComfortButton").setAttribute("aria-pressed", String(state.autoComfort));
  $("#comfortNote").textContent = state.autoComfort
    ? `Demo rule: body reading ${state.bodyTemperature.toFixed(1)}°C suggests an AC target of ${state.temperature}°C.`
    : "Enable the demo rule to suggest an AC setting from this virtual reading.";

  $("#roomAutoBadge").textContent = state.autoRoomControl ? "AUTO ON" : "MANUAL";
  $("#roomAutoBadge").classList.toggle("active", state.autoRoomControl);
  $("#roomAutoButton").textContent = state.autoRoomControl ? "Disable room auto temperature" : "Enable room auto temperature";
  $("#roomAutoButton").classList.toggle("enabled", state.autoRoomControl);
  $("#roomAutoButton").setAttribute("aria-pressed", String(state.autoRoomControl));
  $("#roomAutoNote").textContent = state.autoRoomControl
    ? `Auto rule is active · room ${state.roomTemperature.toFixed(1)}°C → AC target ${state.temperature}°C.`
    : "Demo rule: keep the AC target about 4°C below the room reading.";

  const timerButton = $("#timerButton");
  if (state.timerEndsAt) {
    $("#timerStatus").textContent = `Turns off in ${formatRemaining(state.timerEndsAt - Date.now())}`;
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

function moveOccupant(room) {
  const nextRoom = room === "ac" ? "ac" : "drawing";
  if (nextRoom === state.occupantRoom) return;
  state.occupantRoom = nextRoom;
  state.isOn = nextRoom === "ac";
  if (nextRoom === "drawing") state.timerEndsAt = null;
  if (nextRoom === "ac" && state.autoRoomControl) {
    state.temperature = recommendedRoomTemperature(state.roomTemperature);
  }
  $("#acOccupant").classList.remove("teleporting");
  $("#drawingOccupant").classList.remove("teleporting");
  updateDisplay(nextRoom === "ac"
    ? "Occupant entered AC Room · AC turned on automatically"
    : "Occupant left for Drawing Room · AC turned off automatically");
  const destinationFigure = nextRoom === "ac" ? $("#acOccupant") : $("#drawingOccupant");
  requestAnimationFrame(() => destinationFigure.classList.add("teleporting"));
}

document.querySelectorAll(".location-card").forEach((button) => {
  button.addEventListener("click", () => moveOccupant(button.dataset.occupantRoom));
});

function setTemperature(value, commandPrefix = "Temperature set to") {
  state.autoComfort = false;
  state.autoRoomControl = false;
  state.temperature = Math.min(30, Math.max(16, Number(value)));
  updateDisplay(`${commandPrefix} ${state.temperature}°C`);
}

powerButton.addEventListener("click", () => {
  state.isOn = !state.isOn;
  updateDisplay(state.isOn ? `Power on · ${state.mode} · ${state.temperature}°C` : "Power off");
});
$("#tempDown").addEventListener("click", () => setTemperature(state.temperature - 1));
$("#tempUp").addEventListener("click", () => setTemperature(state.temperature + 1));

document.querySelectorAll(".preset-button").forEach((button) => {
  button.addEventListener("click", () => setTemperature(button.dataset.temperature, "Preset applied"));
});

document.querySelectorAll(".mode-button").forEach((button) => {
  button.addEventListener("click", () => {
    state.mode = button.dataset.mode;
    updateDisplay(`${state.mode} mode selected`);
  });
});

$("#bodyTempSlider").addEventListener("input", (event) => {
  state.bodyTemperature = Number(event.target.value);
  if (state.autoComfort) state.temperature = recommendedBodyTemperature(state.bodyTemperature);
  if (state.autoRoomControl) state.autoRoomControl = false;
  updateDisplay(state.autoComfort ? `Body comfort set AC to ${state.temperature}°C` : undefined);
});

$("#autoComfortButton").addEventListener("click", () => {
  state.autoComfort = !state.autoComfort;
  if (state.autoComfort) {
    state.autoRoomControl = false;
    state.temperature = recommendedBodyTemperature(state.bodyTemperature);
  }
  updateDisplay(state.autoComfort ? `Body comfort set AC to ${state.temperature}°C` : "Body comfort disabled");
});

$("#roomAutoButton").addEventListener("click", () => {
  state.autoRoomControl = !state.autoRoomControl;
  if (state.autoRoomControl) {
    state.autoComfort = false;
    state.temperature = recommendedRoomTemperature(state.roomTemperature);
  }
  updateDisplay(state.autoRoomControl ? `Room auto set AC to ${state.temperature}°C` : "Room auto temperature disabled");
});

$("#fanSpeed").addEventListener("input", (event) => {
  state.fanSpeed = Number(event.target.value);
  updateDisplay(`Fan speed set to ${state.fanSpeed} of 5`);
});

$("#swingButton").addEventListener("click", () => {
  state.swing = !state.swing;
  updateDisplay(`Air swing ${state.swing ? "on" : "off"}`);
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

function runVoiceCommand(transcript) {
  const text = transcript.toLowerCase().replace(/[.,!?]/g, " ").replace(/\s+/g, " ").trim();
  let match;

  if (/\b(turn|switch|power) on\b/.test(text) || /\bstart (the )?ac\b/.test(text)) {
    state.isOn = true;
    updateDisplay("Voice command · AC turned on");
  } else if (/\b(turn|switch|power) off\b/.test(text) || /\bstop (the )?ac\b/.test(text)) {
    state.isOn = false;
    updateDisplay("Voice command · AC turned off");
  } else if ((match = text.match(/\b(?:set|change) (?:the )?(?:ac )?(?:temperature|temp)(?: to)? (\d{2})\b/)) || (match = text.match(/\b(\d{2}) degrees\b/))) {
    const value = Number(match[1]);
    if (value >= 16 && value <= 30) {
      setTemperature(value, "Voice command · temperature set to");
    } else {
      updateDisplay("Voice command · choose 16 to 30 degrees");
    }
  } else if (/\bcool mode\b|\bset cool\b/.test(text)) {
    state.mode = "Cool";
    updateDisplay("Voice command · Cool mode selected");
  } else if (/\bfan mode\b|\bset fan\b/.test(text)) {
    state.mode = "Fan";
    updateDisplay("Voice command · Fan mode selected");
  } else if (/\bdry mode\b|\bset dry\b/.test(text)) {
    state.mode = "Dry";
    updateDisplay("Voice command · Dry mode selected");
  } else if (/\b(high|maximum) fan\b/.test(text)) {
    state.fanSpeed = 5;
    updateDisplay("Voice command · fan speed high");
  } else if (/\b(low|minimum) fan\b/.test(text)) {
    state.fanSpeed = 1;
    updateDisplay("Voice command · fan speed low");
  } else if (/\bswing on\b/.test(text)) {
    state.swing = true;
    updateDisplay("Voice command · air swing on");
  } else if (/\bswing off\b/.test(text)) {
    state.swing = false;
    updateDisplay("Voice command · air swing off");
  } else if (/\b(auto|automatic) temperature\b/.test(text)) {
    state.autoRoomControl = true;
    state.autoComfort = false;
    state.temperature = recommendedRoomTemperature(state.roomTemperature);
    updateDisplay("Voice command · room auto temperature on");
  } else if (/\b(?:occupant|person).*(?:ac room|living room)\b|\b(?:enter|move to|go to).*(?:ac room|living room)\b/.test(text)) {
    moveOccupant("ac");
  } else if (/\b(?:occupant|person).*(?:drawing room)\b|\b(?:enter|move to|go to).*(?:drawing room)\b/.test(text)) {
    moveOccupant("drawing");
  } else {
    updateDisplay(`Voice heard: “${transcript}” · command not recognized`);
  }
}

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const voiceButton = $("#voiceButton");
const voiceStatus = $("#voiceStatus");
let recognition;

if (SpeechRecognition) {
  recognition = new SpeechRecognition();
  recognition.lang = "en-US";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    voiceButton.classList.add("listening");
    voiceButton.textContent = "Listening…";
    voiceStatus.textContent = "Speak one command now.";
  };
  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    voiceStatus.textContent = `Heard: “${transcript}”`;
    runVoiceCommand(transcript);
  };
  recognition.onerror = (event) => {
    voiceStatus.textContent = event.error === "not-allowed"
      ? "Microphone permission was blocked. Allow it in browser settings."
      : `Voice recognition error: ${event.error}`;
  };
  recognition.onend = () => {
    voiceButton.classList.remove("listening");
    voiceButton.textContent = "🎙 Speak command";
  };
  voiceButton.addEventListener("click", () => {
    try { recognition.start(); } catch { voiceStatus.textContent = "Voice is already listening."; }
  });
} else {
  voiceButton.disabled = true;
  voiceButton.textContent = "Voice unavailable";
  voiceStatus.textContent = "Try a browser with Web Speech recognition, such as Chrome.";
}

function simulateRoomAndEnergy() {
  const now = Date.now();
  const elapsedSeconds = Math.min((now - lastTick) / 1000, 10);
  lastTick = now;

  if (state.autoRoomControl) {
    const nextTarget = recommendedRoomTemperature(state.roomTemperature);
    if (nextTarget !== state.temperature) {
      state.temperature = nextTarget;
      state.lastCommand = `Room auto adjusted target to ${nextTarget}°C`;
    }
  }

  if (state.isOn) {
    const powerKw = state.mode === "Cool" ? 0.8 + state.fanSpeed * 0.1
      : state.mode === "Dry" ? 0.6 + state.fanSpeed * 0.06
      : 0.02 + state.fanSpeed * 0.03;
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
