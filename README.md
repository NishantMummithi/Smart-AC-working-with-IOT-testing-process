# Smart AC Simulator

A responsive, software-only IoT demo for controlling a virtual air conditioner from a phone-style web interface.

## Features

- Separate AC Room and Drawing Room scenes displayed side by side
- Virtual occupant movement with automatic AC power on/off
- Phone and voice controls for power, temperature, mode, fan speed, and swing
- Body-temperature and room-temperature automation demos
- Editable virtual room temperature and simulated humidity
- Cooling progress indicator
- Estimated energy use and electricity cost, with an editable ₹/kWh rate
- Recent activity history
- Dark mode, Quick Away, and Reset Demo controls
- Auto-off countdown timer and temperature presets

## Electricity estimate

The demo estimates energy from its simulated AC mode and fan speed. Cost is calculated as:

`estimated cost = simulated energy (kWh) × electricity rate (₹/kWh)`

The default rate is ₹8 per kWh and can be changed in the simulator. It is an example rate, not a utility bill or a measured appliance reading.

## Voice commands

Tap **Speak command**, allow microphone access, and say one command at a time. Examples:

- “Turn on AC”
- “Turn off AC”
- “Set temperature to 22”
- “Cool mode”, “Fan mode”, or “Dry mode”
- “High fan” or “Low fan”
- “Swing on” or “Swing off”
- “Automatic temperature”
- “Move occupant to AC room” or “Move occupant to drawing room”

Voice recognition depends on browser support and microphone permission. Some browsers may use an online speech-recognition service.

## How to use

Open the [Smart AC Simulator](https://nishantmummithi.github.io/Smart-AC-working-with-IOT-testing-process/) on a computer or phone. Move the occupant between the room scenes, adjust the virtual sensor controls, or use the phone remote.

## Technologies

- HTML
- CSS
- JavaScript

## Simulation note

Room temperature, humidity, body-temperature reading, device connection, energy use, cost, and AC behavior are simulated in the browser. Voice and automation only control this virtual demo; no physical AC, sensor, or IoT device is connected. The body-temperature rule is a project demonstration and is not medical advice.
