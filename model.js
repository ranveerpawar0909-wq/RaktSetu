const crypto = require("node:crypto");
const districts = require("./public/map.json")
  .features.map((f) => f.properties)
  .sort((a, b) => a.name.localeCompare(b.name));
const groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  components = ["Red cells", "Whole blood", "Platelets", "Plasma"];
const date = (offset = 0) =>
  new Date(Date.now() + 19800000 + offset * 86400000)
    .toISOString()
    .slice(0, 10);
const uid = () => crypto.randomUUID().slice(0, 8).toUpperCase();
function hash(password, salt = crypto.randomUUID()) {
  return salt + ":" + crypto.scryptSync(password, salt, 32).toString("hex");
}
const places = [
  "Kolhapur",
  "Sangli",
  "Satara",
  "Pune",
  "Mumbai City",
  "Nagpur",
  "Nashik",
  "Solapur",
  "Thane",
  "Ratnagiri",
  "Jalgaon",
  "Latur",
  "Dhule",
];
function seed() {
  const password = hash("Demo@123");
  let users = [{ name: "Nexora Admin", id: "admin", role: "admin", password }],
    lots = [],
    camps = [],
    requests = [],
    history = [];
  for (let i = 0; i < 15; i++) {
    let id = "bank" + (i || ""),
      city = places[Math.max(0, i - 2)];
    users.push({
      id,
      name:
        [
          "Sahyadri Blood Centre",
          "Jeevan Jyoti Blood Bank",
          "Lotus Regional Blood Centre",
        ][i] || city + " Community Blood Bank",
      city,
      address:
        ["Station Road", "Tarabai Park", "Rankala Road"][i] || "Civil Lines",
      distance: [1.2, 3.6, 5.1][i] || 2 + i / 5,
      contact: "020-XXXX-" + (1010 + i),
      role: "bank",
      approved: true,
      password,
    });
    for (let [j, group] of groups.entries())
      for (let [k, component] of components.entries()) {
        let demo = group === "B+" && !k && i < 3;
        lots.push({
          id: uid(),
          bank: id,
          group,
          component,
          units: demo ? [25, 2, 12][i] : 1 + ((i * 7 + j * 3 + k * 5) % 20),
          collected: date(-1),
          expiry: date(demo ? [2, 8, 15][i] : 1 + ((i + j * 3 + k) % 15)),
          updated: Date.now(),
        });
      }
    if (i < 10)
      camps.push({
        id: uid(),
        bank: id,
        name:
          [
            "Community Blood Drive",
            "Give Blood, Give Hope",
            "Youth Donation Camp",
          ][i] || city + " Blood Drive",
        venue:
          ["Town Hall", "Rajarampuri Hall", "Central College"][i] ||
          "Community Hall",
        day: date(i * 2 + 1),
        start: "09:00",
        end: "15:00",
        registered: [],
        attended: [],
      });
  }
  for (let i = 0; i < 100; i++) {
    let id = "donor" + (i || "");
    users.push({
      id,
      role: "donor",
      name:
        ["Aarav", "Isha", "Om", "Aditi", "Rahul", "Sana", "Kabir"][i % 7] +
        " " +
        ["Patil", "Shah", "Joshi", "Jadhav", "Kadam"][i % 5],
      group: i < 3 ? "B+" : groups[i % 8],
      city: i < 10 ? "Kolhapur" : places[i % 13],
      available: true,
      contact: "9XXXXXX" + (100 + i),
      password,
      donations: [date(-130 - i)],
    });
  }
  for (let i = 0; i < 25; i++)
    requests.push({
      id: "RS-" + (101 + i),
      city: places[i % 13],
      hospital: "Demo Hospital " + (i + 1),
      group: groups[i % 8],
      component: components[i % 4],
      units: 1 + (i % 4),
      status: i < 5 ? "Pending" : "Closed",
      day: date(-i),
      asked: [],
    });
  for (let [i, d] of districts.entries())
    for (let [j, group] of groups.entries()) {
      let values = Array.from(
        { length: 6 },
        (_, m) => 5 + ((i * 31 + j * 11 + m * 7) % 30),
      );
      if (d.name === "Kolhapur" && group === "B+")
        values = [42, 57, 69, 87, 112, 150];
      history.push({
        city: d.name,
        group,
        values,
        baseline: places.includes(d.name) ? 0 : 15 + ((i * 13 + j * 7) % 26),
      });
    }
  const waste = [];
  for (let i = 0; i < 15; i++)
    for (let m = 1; m <= 5; m++) {
      let month = new Date(date() + "T12:00:00Z");
      month.setUTCDate(12);
      month.setUTCMonth(month.getUTCMonth() - m);
      waste.push({
        bank: "bank" + (i || ""),
        group: groups[(i + m) % 8],
        component: components[m % 4],
        day: month.toISOString().slice(0, 10),
        units: 1 + ((m * 7 + i) % 5),
      });
    }
  return {
    users,
    lots,
    camps,
    requests,
    history,
    transfers: [],
    waste,
    messages: [],
  };
}
const target = 10,
  timeout = 30000;
function advance(s) {
  let changed = false;
  for (const r of s.requests.filter((r) => r.status === "Seeking")) {
    const eligible = (u) =>
      u.role === "donor" &&
      u.available &&
      u.city === r.city &&
      u.group === r.group;
    if (
      r.until > Date.now() &&
      s.users.some((u) => u.id === r.current && eligible(u))
    )
      continue;
    let next = s.users.find((u) => eligible(u) && !r.asked.includes(u.id));
    r.current = next?.id;
    if (next) {
      r.asked.push(next.id);
      r.until = Date.now() + timeout;
    } else r.status = "Coordinator needed";
    changed = true;
  }
  for (let l of s.lots)
    if (l.units && l.expiry < date()) {
      s.waste.push({ ...l, day: l.expiry });
      l.units = 0;
      changed = true;
    }
  return changed;
}
module.exports = {
  seed,
  hash,
  groups,
  components,
  date,
  uid,
  districts,
  target,
  timeout,
  advance,
};
