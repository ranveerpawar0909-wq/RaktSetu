# RaktSetu | Team NEXORA

An offline hackathon demonstration. All people, hospitals, stock levels, demand values and contacts are fictional. Never use patient data, real passwords or real contact details. The demo cannot arrange blood, determine donor eligibility, assess compatibility or send external alerts.

## Run from source

Install Node.js 24 with npm. Open the project folder containing package.json in VS Code and run these commands in the terminal.

```sh
npm ci
npm test
npm start
```

Visit http://127.0.0.1:3210 and keep the terminal open. Stop with Ctrl+C. After the initial installation you can run npm start offline. The server creates data/demo.sqlite on first launch. Tests use a separate in-memory database.

For GitHub, keep package.json at the repository root. Commit the source files, public folder and .gitignore. Keep local databases, environment files and installed packages out of Git. The sample credentials below are intentionally accessible to all developers.

This build runs locally. GitHub stores its source. A separate Node service with protected access and persistent storage is needed before online use.

## Five-minute presentation

Reset before rehearsal via Sign in > Admin > Overview > Reset demo. This erases all local changes. Use Switch to change accounts. Each browser profile shares one login across tabs. A private window can hold a second role. Refresh the other window after edits.

1. **Search** — On Find blood, choose B+, Red cells, Kolhapur, 8 units. Sahyadri has 25. Jeevan Jyoti has only 2, so it does not appear for 8 units. Show nearby willing donor counts without revealing numbers.
2. **Redistribution** — Sign in as Bank A. Open Transfers. Find the B+ Red cells recommendation for 8 units to Jeevan Jyoti. Review and approve. Switch to Bank B, open Transfers, and approve receipt. Repeat the search. The banks now have 17 and 10 units. Expiry dates follow the transferred units. Wastage shows prior months.
3. **Emergency** — Use the logo to return home and choose Request blood. Enter a fictional hospital and select Kolhapur B+ Red cells. Copy the tracking ID. Switch to Admin > Requests > Verify & notify. Switch immediately to Donor and accept. Switch to Bank A > Requests to mark fulfilled. Track the ID in the footer. To show escalation, decline instead or wait 30 seconds. The second donor is donor1. A response only indicates interest. Staff confirm fulfilment separately.
4. **Map to camp** — As Admin, open Demand map, select B+ and click Kolhapur. Compare district statistics, the six monthly bars and recommended locations. Plan a camp for tomorrow. Save and show the new listing under Donation camps.
5. **Participation** — Switch to Donor. Register for Community Blood Drive under Donation camps. Bank A > Camps > Attendance can simulate a check-in before the event. Donor > My camps can print the participation certificate.
6. **Optional verification** — Register a bank on the Sign in page. Show its pending status. Switch to Admin > Verification, approve it and sign back in using its own credentials.

## Accounts

All preloaded accounts use Demo@123. Quick sign-in buttons cover donor, bank, bank1 and admin. Additional accounts use donor1 through donor99 and bank2 through bank14. bank is Sahyadri, bank1 is Jeevan Jyoti. Public visitors need no login for search, requests or tracking. New donors must opt in first. Use the Sign in page to switch roles.

## How the demonstration works

- The server binds to 127.0.0.1. Express processes JSON POST requests to /api. The server checks roles before changes. SQLite stores a single JSON snapshot in the demo table for easy resets. This architecture is for a single-computer demonstration. The server refreshes the packaged sample dates on first launch only. Sessions expire when the server stops.
- Inventory uses eight groups and four components. Staff enter expiry dates. The three-day warning, ten-unit target and generated dates are illustrative settings. Expired units move into wastage. Manual removal is a stock correction. Transfer approval rechecks remaining stock, group, component and expiry before updating both banks in one snapshot. No transport takes place.
- Demand uses the latest simulated monthly requirement plus verified open units. Supply combines bank inventory or, for districts without seeded banks, sample baseline supply. This is an aggregate planning view across components. Green means no net gap, yellow a gap under 25%, orange 25% to under 50%, red 50% or more. Use the group filter to reveal shortages hidden in district totals.
- Camp score equals (unmet units + 0.3 × positive monthly increase) divided by (1 + 0.6 × upcoming camps + 0.1 × past camps + 0.04 × willing donors), rounded. Only positive gaps qualify. These weights are illustrative and editable. This is a heuristic, not an AI forecast.
- Donor matching uses opt-in, district and exact blood group. One acceptance pauses escalation for a coordinator to review. It does not count as supplied units. Invitations are in-app while the server runs. Coordinators can record a confirmed donation at fulfilment. Stock changes are separate.
- Duplicate flags compare active requests with the same hospital, district, component and group. Admin verification and bank approval are simulated. Contact sharing requires an explicit checkbox on acceptance. A demo staff account can be opened by anyone with local access.
- Locations and distances are approximate. Same-district distances are samples, inter-district distances use approximate district centres. The offline map is illustrative. An online directions link searches a general area. No live GPS, SMS, hospital integrations or medical services are connected.

## Edit and expand

Open the whole RaktSetu folder in VS Code. Back it up before changes. Save browser files and reload. Restart Node after server edits. To regenerate sample records after seed changes use Admin > Reset demo.

| File | Edit here |
| --- | --- |
| public/index.html | Page shell, title and footer |
| public/style.css | Colours, spacing and mobile layout. Change --red for the main accent |
| public/skyline.svg | Original homepage illustration |
| public/app.js | Public pages, forms, navigation, routing and API helpers |
| public/dashboard.js | Role dashboards, map, scoring, charts and transfer recommendations |
| public/map.json | Offline district features with name, lat and lng |
| model.js | Seed data, groups, components, target stock and donor timeout in milliseconds |
| server.js | Permissions, authentication, database and action handlers |
| test.js | Repeatable end-to-end API tests using an isolated database |
| data/demo.sqlite | Local data. Stop Node before copying this file as a backup |
| package.json and package-lock.json | Dependencies. npm ci restores them when online |
| node_modules | Generated by npm ci. Excluded from Git |

Example extension — add a form with form('newAction', fields, 'Save'), handle newAction in the server switch, validate permissions and input there, then include only the authorized fields in the response. Add a test for both successful and unauthorized access. Run node test.js. For a new page register a function in the pages object in render() and link with a hash route.

Do not deploy this build publicly. Public deployment requires removing demo logins and simulated records, authenticated institutional onboarding, privacy and security review, clinical oversight, data validation and a suitable multi-user backend.

## Credits

- District map adapted from https://github.com/covid19india/covid19india-react/blob/master/public/maps/maharashtra.json and https://github.com/datameet/maps/tree/master/Districts/Census_2011 . Converted to GeoJSON, separated Mumbai City and Mumbai Suburban using the census shapes, updated labels and added approximate centres. Map data shared under CC BY-SA 2.5 India, https://creativecommons.org/licenses/by-sa/2.5/in/ . Boundaries are illustrative and may differ from current official geography.
- Leaflet, Chart.js, Express and dependency licenses are included in node_modules. Manrope font license is in public/vendor/font-license.txt.

