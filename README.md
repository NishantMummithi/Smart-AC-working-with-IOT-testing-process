# Smart AC Simulator

A responsive, software-only IoT demo for controlling a virtual air conditioner from a phone-style web interface.

## Demo account flow

1. Open the [Smart AC Simulator](https://nishantmummithi.github.io/Smart-AC-working-with-IOT-testing-process/).
2. Choose **Create an account** and submit your name, email, and demo password.
3. The app returns to the login form. Log in with the account you just created to verify it and open the simulator.
4. Use **Log out** in the app header to return to login.

This is a browser-only demonstration. Demo account details are stored in that browser and are not sent to a server. Do not use a real password. This is not secure production authentication.

## Scan an AC QR code

After logging in, tap **Scan AC QR** and allow camera access, or choose a photo of the QR code. The decoded contents are displayed in the browser and are not sent to this project’s server. QR contents may include setup credentials, so do not share the result.

Scanning only reads the code. AC manufacturers can use different setup and control systems, so a QR code does not provide a universal way for this page to pair with or control every AC. Real control would require a compatible manufacturer integration.

## Room movement and notifications

The page cannot determine a person’s physical room from a phone by itself. For this software demo, selecting **AC Room** or **Drawing Room** simulates the phone’s room-location signal. The occupant moves between the two virtual scenes and the AC turns on or off. A visible in-page notification appears on each room change.

Select **Enable notifications** to also request browser notifications while the page is open. Browser support and permission settings vary by device.

## Features

- Side-by-side AC Room and Drawing Room scenes
- Simulated occupant movement with automatic virtual AC power on/off
- Phone and voice controls for power, temperature, mode, fan speed, and swing
- Body-temperature and room-temperature automation demos
- Virtual room temperature and humidity controls
- Cooling progress indicator and recent activity history
- Estimated energy use and electricity cost with an editable ₹/kWh rate
- Dark mode, Quick Away, Reset Demo, and auto-off timer

## Electricity estimate

The demo estimates energy from simulated AC mode and fan speed. Cost is calculated as:

`estimated cost = simulated energy (kWh) × electricity rate (₹/kWh)`

The default rate is ₹8 per kWh and can be changed in the simulator. It is an example rate, not a utility bill or measured appliance reading.

## Technologies

- HTML
- CSS
- JavaScript

## Simulation note

Room temperature, humidity, body-temperature reading, device connection, energy use, cost, and AC behavior are simulated in the browser. Voice, room selection, and notifications control or describe this virtual demo only. No physical AC, sensor, or indoor positioning system is connected. The body-temperature rule is a project demonstration and is not medical advice.
