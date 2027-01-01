# Smart AC Simulator

A responsive software-only IoT demo for controlling a virtual air conditioner from a phone-style web interface.

## Features

- Two separate virtual room scenes displayed side by side: AC Room and Drawing Room
- A person holding a phone appears in whichever room is selected
- The person visibly moves between the separate room scenes; entering the AC Room turns the simulated AC on, and moving to the Drawing Room turns it off
- Animated up-and-down air swing in the virtual room
- Power, temperature, Cool/Fan/Dry mode, and temperature presets
- Voice commands for power, temperature, mode, fan speed, swing, and room auto temperature
- Fan speed and air swing controls
- Body-temperature comfort demo rule
- Automatic AC target adjustment from the simulated room temperature
- Simulated room temperature and estimated energy use
- Auto-off countdown timer
- Saves demo settings in the browser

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

Open the [Smart AC Simulator](https://nishantmummithi.github.io/Smart-AC-working-with-IOT-testing-process/) on a computer or phone. Use the remote controls or voice button to change the virtual AC state. Turn on **Room temperature automation** to let the demo adjust its target as the simulated room temperature changes.

## Technologies

- HTML
- CSS
- JavaScript

## Simulation note

The room temperature, body-temperature reading, connection, energy figure, and AC behavior are simulated in the browser. Voice and automation control only this virtual demo; no physical AC, sensor, or IoT device is connected. The body-temperature rule is a project demonstration and is not medical advice.
