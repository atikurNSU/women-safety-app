# Women Safety App

Hold for SOS, share a simulated location, set a check-in timer or trigger a fake call.

![Preview](preview.webp)

## Features

- SOS button that needs a two-second hold
- Check-in timer that starts the alert if you miss it
- Fake incoming call
- Emergency contacts, a message for them and an alert history

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer. There are no packages to install.

```
git clone https://github.com/atikurNSU/women-safety-app.git
cd women-safety-app
npm start
```

Then open http://localhost:3003. The app starts with sample data. **Reset demo** at the bottom of the page brings it back.

If you open `index.html` without the server, the app still works but saves in the browser instead of the database.

## Database

The data is saved in a SQLite file, `data/app.db`, which is made the first time you start the app. It is not part of this repository.

- `contacts`: emergency contacts
- `status`: the alert message, sharing, any active alert and the check-in timer
- `alert_log`: past alerts

The page sends its data to `/api/state` after each change, and the server saves it to these tables in one transaction. `meta` holds a version number, so an old tab cannot overwrite newer data. The app has one shared set of data and no user accounts, and the server only answers on your own computer.

## Files

- `index.html`, `safety.js`: the page, its screens and logic
- `kit.js`, `kit.css`: helpers and base styles
- `server.js`: the web server and API
- `schema.sql`, `db.js`: the tables, and the code that reads and writes them
- `test/`: tests, run with `npm test`

## About

Owner: [atikurNSU](https://github.com/atikurNSU)

**This is a demo. The SOS button sends no real alert, call or message, and the location is simulated.** In an emergency in Bangladesh call 999.

The original project used Android Studio and Firebase. That original code is not in this repository.
