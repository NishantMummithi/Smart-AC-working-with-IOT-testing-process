const STORAGE_KEY = "smartAcSimulatorState";
const ACCOUNT_KEY = "smartAcDemoAccounts";
const SESSION_KEY = "smartAcDemoSession";

const defaults = {
  isOn: false, temperature: 24, mode: "Cool", bodyTemperature: 36.8,
  autoComfort: false, autoRoomControl: false, roomTemperature: 29, humidity: 55,
  energyKwh: 0, electricityRate: 8, coolingStartTemp: 29, timerEndsAt: null,
  fanSpeed: 3, swing: true, occupantRoom: "drawing", darkMode: false,
  events: [], lastCommand: "Waiting for input"
};

function readSavedState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return { ...defaults, ...saved, events: Array.isArray(saved.events) ? saved.events : [] };
  } catch {
    return { ...defaults, events: [] };
  }
}

const state = readSavedState();
if (state.occupantRoom === "drawing") state.isOn = false;
const $ = (selector) => document.querySelector(selector);
const powerButton = $("#powerButton");
let lastTick = Date.now();
let toastTimeout;

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

function getAccounts() {
  try {
    const data = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

function saveAccounts(accounts) {
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(accounts));
}

function bytesToHex(bytes) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password, salt) {
  const bytes = new TextEncoder().encode(salt + password);
  return bytesToHex(await crypto.subtle.digest("SHA-256", bytes));
}

function setAuthMessage(message, isError = false) {
  const alert = $("#authAlert");
  alert.textContent = message;
  alert.hidden = !message;
  alert.classList.toggle("error", isError);
}

function showAuthForm(which, message = "", isError = false) {
  const showLogin = which === "login";
  $("#loginForm").hidden = !showLogin;
  $("#signupForm").hidden = showLogin;
  $("#authTitle").textContent = showLogin ? "Welcome back" : "Create your account";
  $("#authSubtitle").textContent = showLogin
    ? "Log in to open your virtual AC control panel."
    : "Create a demo account. You’ll log in after signup to verify it.";
  setAuthMessage(message, isError);
}

function openDashboard(account) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ email: account.email, name: account.name }));
  $("#accountName").textContent = account.name;
  $("#authScreen").hidden = true;
  $("#appMain").hidden = false;
  updateDisplay();
}

function showLoginScreen(message = "") {
  sessionStorage.removeItem(SESSION_KEY);
  $("#appMain").hidden = true;
  $("#authScreen").hidden = false;
  showAuthForm("login", message);
}

$("#showSignup").addEventListener("click", () => showAuthForm("signup"));
$("#showLogin").addEventListener("click", () => showAuthForm("login"));

$("#signupForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = $("#signupName").value.trim();
  const email = $("#signupEmail").value.trim().toLowerCase();
  const password = $("#signupPassword").value;
  const confirmation = $("#signupConfirm").value;

  if (password.length < 8) return setAuthMessage("Use at least 8 characters for the demo password.", true);
  if (password !== confirmation) return setAuthMessage("The passwords do not match. Try again.", true);
  if (!window.crypto || !crypto.subtle) {
    return setAuthMessage("This browser can’t create the demo account. Open the HTTPS GitHub Pages link in a current browser.", true);
  }

  try {
    const accounts = getAccounts();
    if (accounts.some((account) => account.email === email)) {
      return setAuthMessage("An account with that email already exists in this browser. Please log in.", true);
    }
    const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
    const passwordHash = await hashPassword(password, salt);
    accounts.push({ name, email, salt, passwordHash });
    saveAccounts(accounts);
    $("#signupForm").reset();
    $("#loginEmail").value = email;
    $("#loginPassword").value = "";
    showAuthForm("login", "Account created. Log in now to verify it and open the simulator.");
    $("#loginPassword").focus();
  } catch {
    setAuthMessage("Could not save this demo account in the browser.", true);
  }
});

$("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = $("#loginEmail").value.trim().toLowerCase();
  const password = $("#loginPassword").value;
  try {
    const account = getAccounts().find((item) => item.email === email);
    if (!account) return setAuthMessage("No demo account found for that email. Create an account first.", true);
    if (await hashPassword(password, account.salt) !== account.passwordHash) {
      return setAuthMessage("Email or password is incorrect.", true);
    }
    $("#loginPassword").value = "";
    openDashboard(account);
  } catch {
    setAuthMessage("Could not verify this demo login in the browser.", true);
  }
});

$("#logoutButton").addEventListener("click", async () => { await stopQrCamera(); showLoginScreen("You are logged out. Log in to continue."); });
let qrScanner;
let qrCameraRunning = false;
let qrScanHandled = false;
let qrLibraryLoadPromise;

async function ensureQrLibrary() {
  if (window.Html5Qrcode) return true;
  if (!qrLibraryLoadPromise) {
    qrLibraryLoadPromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.9/html5-qrcode.min.js";
      script.onload = () => resolve(Boolean(window.Html5Qrcode));
      script.onerror = () => resolve(false);
      document.head.append(script);
    });
  }
  return qrLibraryLoadPromise;
}

async function stopQrCamera() {
  if (qrScanner && qrCameraRunning) {
    try { await qrScanner.stop(); } catch {}
  }
  qrCameraRunning = false;
}

function showQrResult(decodedText) {
  $("#qrValue").textContent = decodedText;
  $("#qrResult").hidden = false;
  $("#qrStatus").textContent = "QR code read locally. Check the contents; this did not connect to the AC.";
  showToast("AC QR code scanned. Review the contents in the QR panel.");
}

$("#qrOpenButton").addEventListener("click", async () => {
  const workspace = $("#qrWorkspace");
  if (!workspace.hidden && qrCameraRunning) {
    await stopQrCamera();
    workspace.hidden = true;
    $("#qrOpenButton").textContent = "▦ Scan AC QR";
    return;
  }
  workspace.hidden = false;
  $("#qrResult").hidden = true;
  qrScanHandled = false;
  $("#qrStatus").textContent = "Starting camera. Allow camera access if your browser asks.";
  $("#qrOpenButton").textContent = "Close scanner";
  if (!(await ensureQrLibrary())) {
    $("#qrStatus").textContent = "QR scanner could not load. Check your internet connection and refresh the page.";
    return;
  }
  try {
    if (!qrScanner) qrScanner = new Html5Qrcode("qrReader");
    let cameras = [];
    try { cameras = await Html5Qrcode.getCameras(); } catch {}
    const rearCamera = cameras.find((camera) => /back|rear|environment/i.test(camera.label));
    const selectedCamera = rearCamera || cameras[cameras.length - 1];
    const cameraSource = selectedCamera ? selectedCamera.id : { facingMode: "environment" };
    await qrScanner.start(
      cameraSource,
      { fps: 10, qrbox: { width: 240, height: 240 }, aspectRatio: 1 },
      async (decodedText) => {
        if (qrScanHandled) return;
        qrScanHandled = true;
        showQrResult(decodedText);
        await stopQrCamera();
        $("#qrOpenButton").textContent = "Scan again";
      },
      () => {}
    );
    qrCameraRunning = true;
  } catch (error) {
    qrCameraRunning = false;
    const reason = error && error.name === "NotAllowedError"
      ? "Camera permission was blocked. Allow camera access for this site in browser settings."
      : error && error.name === "NotFoundError"
        ? "No camera was found. Try choosing a QR photo instead."
        : "Camera could not start (" + (error && error.name ? error.name : "unknown error") + "). Try allowing camera access or choose a QR photo.";
    $("#qrStatus").textContent = reason;
    $("#qrOpenButton").textContent = "Try camera again";
  }
});

$("#qrStopButton").addEventListener("click", async () => {
  await stopQrCamera();
  $("#qrStatus").textContent = "Camera stopped. You can choose a QR photo or scan again.";
  $("#qrOpenButton").textContent = "Scan again";
});

$("#qrImageInput").addEventListener("change", async (event) => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  await stopQrCamera();
  $("#qrWorkspace").hidden = false;
  $("#qrResult").hidden = true;
  $("#qrStatus").textContent = "Reading the selected image locally…";
  if (!(await ensureQrLibrary())) {
    $("#qrStatus").textContent = "QR scanner could not load. Check your internet connection and refresh the page.";
    return;
  }
  try {
    if (!qrScanner) qrScanner = new Html5Qrcode("qrReader");
    const decodedText = await qrScanner.scanFile(file, true);
    showQrResult(decodedText);
    $("#qrOpenButton").textContent = "Scan again";
  } catch {
    $("#qrStatus").textContent = "No readable QR code found in that image. Try a clearer photo.";
  } finally {
    event.target.value = "";
  }
});


function restoreDemoSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    if (!session) return showLoginScreen();
    const account = getAccounts().find((item) => item.email === session.email);
    if (!account) return showLoginScreen();
    openDashboard(account);
  } catch { showLoginScreen(); }
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("visible"), 4200);
}

function sendRoomNotification(room) {
  const message = room === "ac"
    ? "You are in the AC Room. Turning on the AC."
    : "You are in the Drawing Room. Turning off the AC.";
  showToast(message);

  if ("Notification" in window && Notification.permission === "granted") {
    try {
      new Notification("Smart AC · room change", {
        body: message,
        icon: "assets/smart-ac-logo.svg"
      });
    } catch {}
  }
}

function addHistoryEvent(message) {
  const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  state.events.unshift({ time, message });
  state.events = state.events.slice(0, 8);
}

function renderHistory() {
  const list = $("#eventList");
  list.replaceChildren();
  if (!state.events.length) {
    const empty = document.createElement("li");
    empty.textContent = "No activity yet";
    list.append(empty);
    return;
  }
  state.events.forEach((entry) => {
    const item = document.createElement("li");
    const time = document.createElement("time");
    const text = document.createElement("span");
    time.textContent = entry.time;
    text.textContent = entry.message;
    item.append(time, text);
    list.append(item);
  });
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
  return String(Math.floor(totalSeconds / 60)).padStart(2, "0") + ":" +
    String(totalSeconds % 60).padStart(2, "0");
}

function estimatedPowerKw() {
  if (state.mode === "Cool") return 0.8 + state.fanSpeed * 0.1;
  if (state.mode === "Dry") return 0.6 + state.fanSpeed * 0.06;
  return 0.02 + state.fanSpeed * 0.03;
}

function fanDescription() {
  if (state.fanSpeed <= 2) return "Low";
  if (state.fanSpeed === 3) return "Medium";
  return "High";
}

function updateDisplay(command) {
  if (command) {
    state.lastCommand = command;
    addHistoryEvent(command);
  }

  $("#temperatureValue").textContent = state.temperature;
  $("#bodyTempValue").textContent = state.bodyTemperature.toFixed(1) + "°C";
  $("#bodyTempSlider").value = state.bodyTemperature;
  $("#roomTemperature").textContent = state.roomTemperature.toFixed(1) + "°C";
  $("#roomMetric").textContent = state.roomTemperature.toFixed(1) + "°C";
  $("#roomTempSlider").value = state.roomTemperature;
  $("#roomTempSliderValue").textContent = state.roomTemperature.toFixed(1) + "°C";
  $("#humidityValue").textContent = Math.round(state.humidity) + "%";
  $("#energyValue").textContent = state.energyKwh.toFixed(3) + " kWh";
  $("#electricityRate").value = state.electricityRate;
  $("#costValue").textContent = "₹" + (state.energyKwh * state.electricityRate).toFixed(2);
  $("#costHourly").textContent = state.isOn
    ? "≈ ₹" + (estimatedPowerKw() * state.electricityRate).toFixed(2) + " per hour"
    : "AC is off";

  const personInAcRoom = state.occupantRoom === "ac";
  $("#acOccupant").classList.toggle("hidden", !personInAcRoom);
  $("#drawingOccupant").classList.toggle("hidden", personInAcRoom);
  $("#acOccupant").setAttribute("aria-hidden", String(!personInAcRoom));
  $("#drawingOccupant").setAttribute("aria-hidden", String(personInAcRoom));
  $("#acRoomOccupancy").textContent = personInAcRoom ? "Person is here" : "Empty";
  $("#drawingRoomOccupancy").textContent = personInAcRoom ? "Empty" : "Person is here";
  const occupantPowerStatus = state.isOn ? "AC is on" : "AC is off";
  $("#occupancyStatus").textContent = personInAcRoom
    ? "Occupant is in the AC Room · " + occupantPowerStatus
    : "Occupant is in the Drawing Room · " + occupantPowerStatus;
  $("#motionStatus").textContent = personInAcRoom
    ? "Motion sensor: person detected"
    : "Motion sensor: occupant away";
  document.querySelectorAll(".location-card").forEach((button) => {
    const selected = button.dataset.occupantRoom === state.occupantRoom;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });

  $("#fanSpeed").value = state.fanSpeed;
  $("#fanSpeedValue").textContent = fanDescription() + " · " + state.fanSpeed + " / 5";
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
  $("#airflow").style.animationDuration = Math.max(0.6, 2.1 - state.fanSpeed * 0.25) + "s";
  $("#statusIndicator").classList.toggle("off", !state.isOn);
  $("#acDisplayText").textContent = state.isOn ? state.temperature + "°" : "OFF";
  $("#roomStatus").textContent = state.isOn
    ? "AC is running · " + state.mode + " mode · fan " + fanDescription().toLowerCase()
    : "AC is turned off";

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
    ? "Demo rule: body reading " + state.bodyTemperature.toFixed(1) + "°C suggests an AC target of " + state.temperature + "°C."
    : "Enable the demo rule to suggest an AC setting from this virtual reading.";

  $("#roomAutoBadge").textContent = state.autoRoomControl ? "AUTO ON" : "MANUAL";
  $("#roomAutoBadge").classList.toggle("active", state.autoRoomControl);
  $("#roomAutoButton").textContent = state.autoRoomControl ? "Disable room auto temperature" : "Enable room auto temperature";
  $("#roomAutoButton").classList.toggle("enabled", state.autoRoomControl);
  $("#roomAutoButton").setAttribute("aria-pressed", String(state.autoRoomControl));
  $("#roomAutoNote").textContent = state.autoRoomControl
    ? "Auto rule active · room " + state.roomTemperature.toFixed(1) + "°C → AC target " + state.temperature + "°C."
    : "Demo rule: keep the AC target about 4°C below the room reading.";

  const progressBar = $("#coolingProgressBar");
  const progressLabel = $("#coolingProgressLabel");
  let progress = 0;
  if (!state.isOn) progressLabel.textContent = "AC is off";
  else if (state.mode === "Fan") progressLabel.textContent = "Fan mode · no cooling";
  else {
    const span = Math.max(0.1, state.coolingStartTemp - state.temperature);
    progress = state.roomTemperature <= state.temperature + 0.2
      ? 100
      : Math.max(0, Math.min(100, ((state.coolingStartTemp - state.roomTemperature) / span) * 100));
    progressLabel.textContent = (state.mode === "Dry" ? "Drying · " : "Cooling · ") + Math.round(progress) + "%";
  }
  progressBar.style.width = Math.round(progress) + "%";

  const timerButton = $("#timerButton");
  if (state.timerEndsAt) {
    $("#timerStatus").textContent = "Turns off in " + formatRemaining(state.timerEndsAt - Date.now());
    timerButton.textContent = "Cancel timer";
    timerButton.classList.add("cancel");
  } else {
    $("#timerStatus").textContent = "No timer set";
    timerButton.textContent = "Set timer";
    timerButton.classList.remove("cancel");
  }

  $("#themeToggle").textContent = state.darkMode ? "☀ Light mode" : "🌙 Dark mode";
  $("#themeToggle").setAttribute("aria-pressed", String(state.darkMode));
  document.body.classList.toggle("dark-mode", state.darkMode);
  $("#lastCommand").textContent = state.lastCommand;
  renderHistory();
  saveState();
}

function moveOccupant(room) {
  const nextRoom = room === "ac" ? "ac" : "drawing";
  if (nextRoom === state.occupantRoom) return;
  state.occupantRoom = nextRoom;
  state.isOn = nextRoom === "ac";
  if (nextRoom === "drawing") state.timerEndsAt = null;
  if (nextRoom === "ac") {
    state.coolingStartTemp = state.roomTemperature;
    if (state.autoRoomControl) state.temperature = recommendedRoomTemperature(state.roomTemperature);
  }
  $("#acOccupant").classList.remove("teleporting");
  $("#drawingOccupant").classList.remove("teleporting");
  updateDisplay(nextRoom === "ac"
    ? "Occupant entered AC Room · AC turned on automatically"
    : "Occupant left for Drawing Room · AC turned off automatically");
  const destinationFigure = nextRoom === "ac" ? $("#acOccupant") : $("#drawingOccupant");
  requestAnimationFrame(() => destinationFigure.classList.add("teleporting"));
  sendRoomNotification(nextRoom);
}

document.querySelectorAll(".location-card").forEach((button) => {
  button.addEventListener("click", () => moveOccupant(button.dataset.occupantRoom));
});

$("#awayButton").addEventListener("click", () => {
  if (state.occupantRoom === "drawing") {
    updateDisplay("Quick Away · occupant already in Drawing Room");
  } else {
    moveOccupant("drawing");
  }
});

$("#notificationButton").addEventListener("click", async () => {
  if (!("Notification" in window)) {
    showToast("Browser notifications are unavailable. In-page alerts will still appear.");
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    $("#notificationButton").textContent = permission === "granted" ? "Notifications on" : "Enable notifications";
    showToast(permission === "granted"
      ? "Phone notifications enabled for room changes."
      : "Notifications were not enabled. In-page alerts will still appear.");
  } catch {
    showToast("Could not enable browser notifications. In-page alerts will still appear.");
  }
});

function setTemperature(value, commandPrefix = "Temperature set to") {
  state.autoComfort = false;
  state.autoRoomControl = false;
  state.temperature = Math.min(30, Math.max(16, Number(value)));
  updateDisplay(commandPrefix + " " + state.temperature + "°C");
}

powerButton.addEventListener("click", () => {
  state.isOn = !state.isOn;
  if (state.isOn) state.coolingStartTemp = state.roomTemperature;
  updateDisplay(state.isOn ? "Power on · " + state.mode + " · " + state.temperature + "°C" : "Power off");
});
$("#tempDown").addEventListener("click", () => setTemperature(state.temperature - 1));
$("#tempUp").addEventListener("click", () => setTemperature(state.temperature + 1));

document.querySelectorAll(".preset-button").forEach((button) => {
  button.addEventListener("click", () => setTemperature(button.dataset.temperature, "Preset applied"));
});

document.querySelectorAll(".mode-button").forEach((button) => {
  button.addEventListener("click", () => {
    state.mode = button.dataset.mode;
    updateDisplay(state.mode + " mode selected");
  });
});

$("#bodyTempSlider").addEventListener("input", (event) => {
  state.bodyTemperature = Number(event.target.value);
  if (state.autoComfort) state.temperature = recommendedBodyTemperature(state.bodyTemperature);
  if (state.autoRoomControl) state.autoRoomControl = false;
  updateDisplay(state.autoComfort ? "Body comfort set AC to " + state.temperature + "°C" : undefined);
});

$("#autoComfortButton").addEventListener("click", () => {
  state.autoComfort = !state.autoComfort;
  if (state.autoComfort) {
    state.autoRoomControl = false;
    state.temperature = recommendedBodyTemperature(state.bodyTemperature);
  }
  updateDisplay(state.autoComfort ? "Body comfort set AC to " + state.temperature + "°C" : "Body comfort disabled");
});

$("#roomAutoButton").addEventListener("click", () => {
  state.autoRoomControl = !state.autoRoomControl;
  if (state.autoRoomControl) {
    state.autoComfort = false;
    state.temperature = recommendedRoomTemperature(state.roomTemperature);
  }
  updateDisplay(state.autoRoomControl ? "Room auto set AC to " + state.temperature + "°C" : "Room auto temperature disabled");
});

$("#roomTempSlider").addEventListener("input", (event) => {
  state.roomTemperature = Number(event.target.value);
  if (state.isOn) state.coolingStartTemp = state.roomTemperature;
  if (state.autoRoomControl) state.temperature = recommendedRoomTemperature(state.roomTemperature);
  updateDisplay();
});

$("#electricityRate").addEventListener("input", (event) => {
  state.electricityRate = Math.max(0, Number(event.target.value) || 0);
  updateDisplay();
});

$("#fanSpeed").addEventListener("input", (event) => {
  state.fanSpeed = Number(event.target.value);
  updateDisplay("Fan speed set to " + fanDescription());
});

$("#swingButton").addEventListener("click", () => {
  state.swing = !state.swing;
  updateDisplay("Air swing " + (state.swing ? "on" : "off"));
});

$("#timerButton").addEventListener("click", () => {
  if (state.timerEndsAt) {
    state.timerEndsAt = null;
    updateDisplay("Auto-off timer cancelled");
    return;
  }
  const minutes = Number($("#timerSelect").value);
  state.timerEndsAt = Date.now() + minutes * 60 * 1000;
  updateDisplay("Auto-off timer set for " + minutes + " minute(s)");
});

$("#themeToggle").addEventListener("click", () => {
  state.darkMode = !state.darkMode;
  updateDisplay(state.darkMode ? "Dark theme enabled" : "Light theme enabled");
});

$("#clearHistory").addEventListener("click", () => {
  state.events = [];
  renderHistory();
  saveState();
});

$("#resetDemo").addEventListener("click", () => {
  Object.keys(state).forEach((key) => delete state[key]);
  Object.assign(state, { ...defaults, events: [] });
  updateDisplay("Demo reset");
});

function runVoiceCommand(transcript) {
  const text = transcript.toLowerCase().replace(/[.,!?]/g, " ").replace(/\s+/g, " ").trim();
  let match;
  if (/\b(turn|switch|power) on\b/.test(text) || /\bstart (the )?ac\b/.test(text)) {
    state.isOn = true;
    state.coolingStartTemp = state.roomTemperature;
    updateDisplay("Voice command · AC turned on");
  } else if (/\b(turn|switch|power) off\b/.test(text) || /\bstop (the )?ac\b/.test(text)) {
    state.isOn = false;
    updateDisplay("Voice command · AC turned off");
  } else if ((match = text.match(/\b(?:set|change) (?:the )?(?:ac )?(?:temperature|temp)(?: to)? (\d{2})\b/)) || (match = text.match(/\b(\d{2}) degrees\b/))) {
    const value = Number(match[1]);
    if (value >= 16 && value <= 30) setTemperature(value, "Voice command · temperature set to");
    else updateDisplay("Voice command · choose 16 to 30 degrees");
  } else if (/\bcool mode\b|\bset cool\b/.test(text)) {
    state.mode = "Cool"; updateDisplay("Voice command · Cool mode selected");
  } else if (/\bfan mode\b|\bset fan\b/.test(text)) {
    state.mode = "Fan"; updateDisplay("Voice command · Fan mode selected");
  } else if (/\bdry mode\b|\bset dry\b/.test(text)) {
    state.mode = "Dry"; updateDisplay("Voice command · Dry mode selected");
  } else if (/\b(high|maximum) fan\b/.test(text)) {
    state.fanSpeed = 5; updateDisplay("Voice command · fan speed high");
  } else if (/\b(low|minimum) fan\b/.test(text)) {
    state.fanSpeed = 1; updateDisplay("Voice command · fan speed low");
  } else if (/\bswing on\b/.test(text)) {
    state.swing = true; updateDisplay("Voice command · air swing on");
  } else if (/\bswing off\b/.test(text)) {
    state.swing = false; updateDisplay("Voice command · air swing off");
  } else if (/\b(auto|automatic) temperature\b/.test(text)) {
    state.autoRoomControl = true; state.autoComfort = false;
    state.temperature = recommendedRoomTemperature(state.roomTemperature);
    updateDisplay("Voice command · room auto temperature on");
  } else if (/\b(?:occupant|person).*(?:ac room|living room)\b|\b(?:enter|move to|go to).*(?:ac room|living room)\b/.test(text)) {
    moveOccupant("ac");
  } else if (/\b(?:occupant|person).*(?:drawing room)\b|\b(?:enter|move to|go to).*(?:drawing room)\b/.test(text)) {
    moveOccupant("drawing");
  } else {
    updateDisplay("Voice heard: “" + transcript + "” · command not recognized");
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
    voiceStatus.textContent = "Heard: “" + transcript + "”";
    runVoiceCommand(transcript);
  };
  recognition.onerror = (event) => {
    voiceStatus.textContent = event.error === "not-allowed"
      ? "Microphone permission was blocked. Allow it in browser settings."
      : "Voice recognition error: " + event.error;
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
      state.lastCommand = "Room auto adjusted target to " + nextTarget + "°C";
      addHistoryEvent(state.lastCommand);
    }
  }
  if (state.isOn) {
    const powerKw = estimatedPowerKw();
    state.energyKwh += powerKw * elapsedSeconds / 3600;
    if (state.mode === "Cool" && state.roomTemperature > state.temperature + 0.2) {
      state.roomTemperature = Math.max(state.temperature + 0.2, state.roomTemperature - 0.08 * elapsedSeconds);
    } else if (state.mode === "Dry") {
      if (state.roomTemperature > state.temperature + 0.5) {
        state.roomTemperature = Math.max(state.temperature + 0.5, state.roomTemperature - 0.035 * elapsedSeconds);
      }
      state.humidity = Math.max(35, state.humidity - 0.12 * elapsedSeconds);
    }
  } else {
    if (state.roomTemperature < 29) state.roomTemperature = Math.min(29, state.roomTemperature + 0.012 * elapsedSeconds);
    if (state.humidity < 55) state.humidity = Math.min(55, state.humidity + 0.02 * elapsedSeconds);
  }
  if (state.timerEndsAt && now >= state.timerEndsAt) {
    state.isOn = false;
    state.timerEndsAt = null;
    state.lastCommand = "Timer ended · AC turned off";
    addHistoryEvent(state.lastCommand);
  }
  updateDisplay();
}

function restoreDemoSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    const account = session && getAccounts().find((item) => item.email === session.email);
    if (account) openDashboard(account);
    else showLoginScreen();
  } catch { showLoginScreen(); }
}

if ("Notification" in window && Notification.permission === "granted") {
  $("#notificationButton").textContent = "Notifications on";
} else if (!("Notification" in window)) {
  $("#notificationButton").textContent = "In-app alerts on";
}

updateDisplay();
restoreDemoSession();
setInterval(simulateRoomAndEnergy, 1000);
