# NuiGO

Interactive bicycle rental demonstration with real OpenStreetMap raster tiles and locally bundled Leaflet 1.9.4. No build step is required.

The map uses a dark purple treatment matching NuiGO, without requiring an API key. Map markers, zoom controls and popups retain their original colors.

Booking opens `payment.html`, a separate demonstration checkout with a prefilled fictional card. You can simulate success, decline a payment, or return without paying. Only successful simulation creates a reservation; no bank details are collected and no payment service is called. Reloading the confirmation or double-clicking does not create a second reservation. Checkout checks availability and departure time again before saving. Pending checkout is stored per browser tab in sessionStorage; confirmed bookings are in localStorage.

Run from this directory:

```powershell
python -m http.server 8000 --bind 127.0.0.1
```

Open http://localhost:8000. Internet access is needed for map tiles. Geolocation requires browser permission and localhost or HTTPS.

Reservations and profile details are saved in this browser's localStorage. This is a functional frontend demonstration, without authentication or a shared server database. Availability is checked against reservations in the same browser, including other tabs. It does not represent real bicycle availability or coordinate different users/devices.

Reservations reject overlapping intervals for the same bicycle. Adjacent intervals are allowed. Future bookings show a countdown to departure, active bookings show remaining time, and expired/cancelled bookings release the bicycle.

`verify.cjs` contains browser regression checks using the Chrome DevTools Protocol and Node 22+. It requires a separate test browser listening on port 9222 and the site at port 8000. It clears demo data in that test browser; never point it at your personal browser profile.
