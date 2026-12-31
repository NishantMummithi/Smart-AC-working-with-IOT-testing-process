const state = {
  isOn: false,
  temperature: 24,
  mode: "Cool"
};

const powerButton = document.querySelector("#powerButton");
const powerButtonText = document.querySelector("#powerButtonText");
const powerHelp = document.querySelector("#powerHelp");
const temperatureValue = document.querySelector("#temperatureValue");
const acUnit = document.querySelector("#acUnit");
const acDisplayText = document.querySelector("#acDisplayText");
const airflow = document.querySelector("#airflow");
const roomStatus = document.querySelector("#roomStatus");
const statusIndicator = document.querySelector("#statusIndicator");
const lastCommand = document.querySelector("#lastCommand");

function updateDisplay(command) {
  temperatureValue.textContent = state.temperature;

  powerButton.setAttribute("aria-pressed", String(state.isOn));
  powerButton.classList.toggle("is-on", state.isOn);
  powerButtonText.textContent = state.isOn ? "Turn off" : "Turn on";
  powerHelp.textContent = state.isOn ? "Currently running" : "Currently off";

  acUnit.classList.toggle("running", state.isOn);
  airflow.classList.toggle("visible", state.isOn);
  statusIndicator.classList.toggle("off", !state.isOn);

  if (state.isOn) {
    acDisplayText.textContent = `${state.temperature}°`;
    roomStatus.textContent = `AC is running · ${state.mode} mode`;
  } else {
    acDisplayText.textContent = "OFF";
    roomStatus.textContent = "AC is turned off";
  }

  if (command) {
    lastCommand.textContent = command;
  }
}

powerButton.addEventListener("click", () => {
  state.isOn = !state.isOn;

  const command = state.isOn
    ? `Power on · ${state.mode} · ${state.temperature}°C`
    : "Power off";

  updateDisplay(command);
});

document.querySelector("#tempDown").addEventListener("click", () => {
  if (!state.isOn) {
    lastCommand.textContent = "Turn on the AC first";
    return;
  }

  if (state.temperature > 16) {
    state.temperature -= 1;
    updateDisplay(`Temperature set to ${state.temperature}°C`);
  } else {
    lastCommand.textContent = "Minimum temperature is 16°C";
  }
});

document.querySelector("#tempUp").addEventListener("click", () => {
  if (!state.isOn) {
    lastCommand.textContent = "Turn on the AC first";
    return;
  }

  if (state.temperature < 30) {
    state.temperature += 1;
    updateDisplay(`Temperature set to ${state.temperature}°C`);
  } else {
    lastCommand.textContent = "Maximum temperature is 30°C";
  }
});

document.querySelectorAll(".mode-button").forEach((button) => {
  button.addEventListener("click", () => {
    state.mode = button.dataset.mode;

    document.querySelectorAll(".mode-button").forEach((modeButton) => {
      modeButton.classList.toggle("selected", modeButton === button);
    });

    if (state.isOn) {
      updateDisplay(`Mode changed to ${state.mode}`);
    } else {
      lastCommand.textContent = `${state.mode} selected · AC is off`;
    }
  });
});

updateDisplay();
