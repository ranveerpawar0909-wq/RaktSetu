const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog");
let d,
  me,
  route,
  tab = "",
  map,
  graph,
  geo,
  toastTimer,
  search = { group: "B+", city: "Kolhapur", component: "Red cells", units: 1 },
  district = "Kolhapur",
  filter = "All groups",
  campCity = "All districts",
  campDate = "",
  directory = "Kolhapur",
  bankFilter = "",
  lotGroup = "All groups",
  lotType = "All components";
const paths = {
  bank: "M3 21h18M5 21V4h14v17M10 21v-5h4v5M12 7v5M9.5 9.5h5",
  pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  search: "M17 17l5 5M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
  heart: "M12 21C-9 8 6-3 12 6 18-3 33 8 12 21ZM5 12h4l2-4 2 8 2-4h4",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
  camp: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 5h2m4 0h2",
  drop: "M12 2C9 8 5 10 5 15a7 7 0 0 0 14 0c0-5-4-7-7-13M9 15q0 2 2 3",
  bell: "M3 17h18l-2-4V9a7 7 0 0 0-14 0v4ZM10 21h4",
  map: "M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3zM9 2v17m6-14v17",
};
const icon = (k, n = 19) =>
  `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
const logo =
  '<a class="logo" href="#home"><svg width="34" height="41" viewBox="0 0 34 41"><path fill="#df1e3a" d="M17 0C14 7 1 17 1 25a16 16 0 0 0 32 0C33 17 20 7 17 0"/><path fill="white" d="M17 34C-1 23 13 15 17 22 21 15 35 23 17 34"/></svg><div>Rakt<span>Setu</span></div></a>';
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const btn = (label, fn, cls = "") =>
  `<button type="button" class="${cls}" onclick="${fn}">${label}</button>`;
const link = (label, to, cls = "") =>
  `<a class="btn ${cls}" href="#${to}">${label}</a>`;
const sel = (name, label, list, value, change = "") =>
  `<label>${label}<select name="${name}" onchange="${change}">${list
    .map((x) => {
      let [v, l] = Array.isArray(x) ? x : [x, x];
      return `<option value="${esc(v)}" ${value === v ? "selected" : ""}>${esc(l)}</option>`;
    })
    .join("")}</select></label>`;
const inp = (k, l, v = "", t = "text", props = "required") =>
  `<label>${l}<input name="${k}" type="${t}" value="${esc(v)}" ${props}></label>`;
const hidden = (k, v) => `<input type="hidden" name="${k}" value="${esc(v)}">`;
const form = (a, body, submit, cls = "stack") =>
  `<form class="${cls}" onsubmit="send(event,'${a}')">${body}<button class="primary">${submit}</button></form>`;
const pair = (a, b) => '<div class="two">' + a + b + "</div>";
const badge = (s, color = "green") => `<span class="pill ${color}">${s}</span>`;
const row = (a, b) => `<div class="row between">${a}${b}</div>`;
const item = (a, b = "") =>
  `<div class="item row between"><div>${a}</div>${b}</div>`;
const panel = (title, body, extra = "") =>
  `<section class="card stack">${row("<h2>" + title + "</h2>", extra)}${body || "<p>No records yet.</p>"}</section>`;
const page = (title, body, extra = "") =>
  `<div class="wrap page">${title ? row("<h1>" + title + "</h1>", extra) : ""}${body}</div>`;
const box = (title, body, extra = "") =>
  page(
    "",
    `<section class="form card stack"><h1>${title}</h1>${body}${extra}</section>`,
  );
const cities = () => d.districts.map((x) => x.name),
  bank = (id) => d.banks.find((x) => x.id === id),
  name = (id) => esc(bank(id)?.name),
  sum = (arr) => arr.reduce((n, l) => n + l.units, 0),
  fmt = (day) =>
    new Date(day + "T12:00:00").toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
const stock = (id, g, c) =>
  sum(
    d.lots.filter(
      (l) =>
        l.bank === id && (!g || l.group === g) && (!c || l.component === c),
    ),
  );
const address = (b) => esc(b.address) + ", " + esc(b.city);
function dist(city, b) {
  if (city === b.city) return b.distance;
  let [a, z] = [city, b.city].map((n) => d.districts.find((x) => x.name === n));
  return Math.round(Math.hypot((a.lat - z.lat) * 111, (a.lng - z.lng) * 105));
}
function modal(title, body) {
  dialog.innerHTML =
    btn("×", "dialog.close()", "close") +
    "<h2>" +
    title +
    '</h2><div class="stack">' +
    body +
    "</div>";
  dialog.showModal();
}
function toast(t) {
  let e = $("#toast");
  if (!e) {
    e = document.createElement("div");
    e.id = "toast";
  }
  (dialog.open ? dialog : document.body).append(e);
  e.textContent = t;
  e.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (e.style.display = "none"), 3200);
}
async function api(action, data = {}) {
  let r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...data, action }),
  });
  let v = await r.json();
  if (v.error) throw Error(v.error);
  return v;
}
function go(r) {
  dialog.close();
  if (location.hash === "#" + r) render();
  else location.hash = r;
}
async function act(a, data = {}) {
  try {
    let v = await api(a, data);
    if (a === "join") {
      campCity = "All districts";
      campDate = "";
    }
    if (a === "track")
      return modal(
        v.id,
        badge(v.fulfilled ? "Fulfilled · Closed" : v.status) +
          "<p>" +
          v.group +
          " · Submitted " +
          fmt(v.day) +
          "</p>",
      );
    d = v;
    me = d.me;
    dialog.close();
    if (a === "request") {
      history.pushState(null, "", "#track");
      render();
      main.querySelector("input[name=id]").value = v.tracking;
      return modal(
        "Request submitted",
        "<p>Save your tracking ID. An administrator will review the request.</p><h2>" +
          v.tracking +
          "</h2>" +
          btn(
            "Check status",
            "act('track',{id:'" + v.tracking + "'})",
            "primary",
          ),
      );
    }
    if (["login", "register", "logout", "reset"].includes(a)) {
      tab = "";
      bankFilter = "";
      lotGroup = "All groups";
      lotType = "All components";
      return go(me ? "dashboard" : "home");
    }
    render();
    toast(
      a === "join"
        ? "Registered for camp"
        : a === "transfer"
          ? "Offer sent for approval"
          : "Saved",
    );
  } catch (e) {
    toast(e.message);
  }
}
function send(e, a) {
  e.preventDefault();
  let data = Object.fromEntries(new FormData(e.target));
  if (a === "search") {
    search = data;
    go("results");
  } else act(a, data);
}
function finder() {
  return (
    '<section class="wrap finder">' +
    form(
      "search",
      sel("group", "Blood group", d.groups, search.group) +
        sel("component", "Component", d.components, search.component) +
        sel("city", "District", cities(), search.city) +
        inp(
          "units",
          "Units",
          search.units,
          "number",
          'required min="1" max="999"',
        ),
      icon("search") + " Find blood",
      "",
    ) +
    "</section>"
  );
}
function home() {
  let actions = [
    ["bank", "Blood banks", "Browse nearby centres", "banks", "blue"],
    ["camp", "Donation camps", "Find a camp and register", "camps", "green"],
    ["map", "Demand map", "Explore district shortages", "map", "purple"],
  ];
  return (
    `<div class="hero"><div class="wrap"><img class="art" src="skyline.svg" alt=""><div class="intro"><div class="eyebrow">${icon("pin", 16)} Maharashtra · Demo network</div><h1>Find blood nearby.<br><span class="accent">Save a life.</span></h1><p>Search blood banks and connect with willing donors across Maharashtra.</p></div></div></div>` +
    finder() +
    page(
      "",
      `<div class="grid cards">${actions.map(([k, t, p, r, c]) => `<a href="#${r}" class="card row nowrap"><span class="icon ${c}">${icon(k, 26)}</span><div><h3>${t}</h3><p>${p}</p></div></a>`).join("")}</div><div class="cols">${panel(
        "Blood banks near you",
        d.banks
          .filter((b) => b.city === "Kolhapur")
          .map((b) => bankRow(b))
          .join(""),
        badge(icon("pin", 14) + " Kolhapur", "blue"),
      )}<div class="stack"><section class="card banner stack"><div class="accent">${icon("heart", 32)}</div><h2>Need blood urgently?</h2><p>Submit a request for review or check the status of an existing request.</p>${link("Request blood", "request", "primary")}${link("Track a request", "track", "link")}</section></div></div>`,
    )
  );
}
function bankRow(b, g, c, city = "Kolhapur") {
  let n = stock(b.id, g, c);
  return `<div class="item stack"><div class="row nowrap"><div class="icon">${g || icon("bank", 25)}</div><div class="grow"><h3>${name(b.id)}</h3><p>${address(b)} · ~${dist(city, b)} km</p></div>${badge(n + " units", n ? "green" : "orange")}</div>${row("<small>" + (g ? c : "All components") + " · " + updated(b.id, g, c) + "</small>", btn("View details", "details('" + b.id + "')", "tiny"))}</div>`;
}
function updated(id, g, c) {
  let t = Math.max(
    ...d.lots
      .filter(
        (l) =>
          l.bank === id && (!g || l.group === g) && (!c || l.component === c),
      )
      .map((l) => l.updated),
  );
  return isFinite(t)
    ? "Updated " +
        new Date(t).toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
        })
    : "No stock";
}
function details(id) {
  let b = bank(id);
  modal(
    name(id),
    "<p>" +
      address(b) +
      " · " +
      esc(b.contact) +
      "</p>" +
      d.groups
        .map((g) =>
          item(
            "<b>" + g + "</b>",
            d.components.map((c) => c + " " + stock(id, g, c)).join(" · "),
          ),
        )
        .join("") +
      '<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' +
      encodeURIComponent(b.address + ", " + b.city + ", Maharashtra") +
      '">Open area in Google Maps (online)</a><small>Fictional centre. Directions show only the general area.</small>',
  );
}
function results() {
  let { city, group, component, units } = search;
  let banks = d.banks
    .filter((b) => b.approved && stock(b.id, group, component) >= units)
    .sort((a, b) => dist(city, a) - dist(city, b));
  let donors = d.donors.filter((x) => x.city === city && x.group === group);
  return (
    '<div style="height:96px;background:#ffe9ea"></div>' +
    finder() +
    page(
      "Search results",
      '<div class="cols">' +
        panel(
          group + " · " + component,
          banks.map((b) => bankRow(b, group, component, city)).join("") ||
            "<p>No single bank has enough units. Try an emergency request.</p>",
          badge(banks.length + " banks"),
        ) +
        panel(
          "Willing donors",
          '<h1 class="accent">' +
            donors.length +
            "</h1><p>" +
            group +
            " donors available in " +
            city +
            ". Contact is coordinated privately after request verification.</p>" +
            link("Request blood", "request", "primary") +
            "<small>Distances are approximate demo values from the selected district.</small>",
        ) +
        "</div>",
    )
  );
}
function camps() {
  let list = d.camps
    .filter(
      (c) =>
        !c.cancelled &&
        c.day >= d.today &&
        (!campDate || campDate === c.day) &&
        (campCity === "All districts" || campCity === c.city),
    )
    .sort((a, b) => a.day.localeCompare(b.day));
  return page(
    "Donation camps",
    pair(
      sel(
        "city",
        "District",
        ["All districts", ...cities()],
        campCity,
        "campCity=this.value;render()",
      ),
      inp(
        "day",
        "Camp date",
        campDate,
        "date",
        'onchange="campDate=this.value;render()"',
      ),
    ) +
      '<div class="grid">' +
      (list.map((c) => campCard(c)).join("") ||
        "<p>No camps match these filters.</p>") +
      "</div>",
  );
}
function campCard(c) {
  let joined = c.registered.includes(me?.id),
    attended = c.attended.includes(me?.id),
    now = new Date(Date.now() + 19800000).toISOString().slice(11, 16);
  return panel(
    esc(c.name),
    badge(
      c.cancelled
        ? "Cancelled"
        : c.day < d.today || (c.day === d.today && now > c.end)
          ? "Ended"
          : c.day === d.today && now >= c.start
            ? "Ongoing"
            : "Upcoming",
      "blue",
    ) +
      "<b>" +
      fmt(c.day) +
      " · " +
      esc(c.start) +
      " – " +
      esc(c.end) +
      "</b><p>" +
      icon("pin") +
      " " +
      esc(c.venue) +
      ", " +
      c.city +
      "</p><p>" +
      name(c.bank) +
      " · " +
      esc(bank(c.bank).contact) +
      "</p>" +
      (attended
        ? btn("Print certificate", "certificate('" + c.id + "')", "soft")
        : c.cancelled || c.day < d.today || (c.day === d.today && now > c.end)
          ? ""
          : joined
            ? badge("Registered")
            : me?.role === "donor"
              ? btn(
                  "Register for camp",
                  "act('join',{id:'" + c.id + "'})",
                  "primary",
                )
              : link("Donor sign-in", "login")),
  );
}
function certificate(id) {
  let c = d.camps.find((c) => c.id === id);
  modal(
    "Participation certificate",
    '<div class="cert stack">' +
      logo +
      "<h2>" +
      esc(me.name) +
      "</h2><p>Participated in " +
      esc(c.name) +
      " on " +
      fmt(c.day) +
      " at " +
      esc(c.venue) +
      ", " +
      c.city +
      ".</p><b>" +
      name(c.bank) +
      "</b><small>DEMO · " +
      id +
      " · Attendance only</small></div>" +
      btn("Print / Save PDF", "print()", "primary"),
  );
}
function login() {
  return box(
    "Sign in",
    form(
      "login",
      inp("id", "Username") + inp("password", "Password", "", "password"),
      "Sign in",
    ) +
      '<div class="break"></div><b>Quick demo sign-in</b><div class="two">' +
      [
        ["donor", "Donor"],
        ["bank", "Bank A · Sahyadri"],
        ["bank1", "Bank B · Jeevan"],
        ["admin", "Admin"],
      ]
        .map(([id, l]) =>
          btn(l, "act('login',{id:'" + id + "',password:'Demo@123'})", "soft"),
        )
        .join("") +
      "</div>" +
      pair(link("Become a donor", "donor"), link("Register bank", "register")),
  );
}
function register(isBank) {
  return box(
    isBank ? "Register blood bank" : "Become a donor",
    "<p>Use fictional details only. " +
      (isBank
        ? "Admin approval is required."
        : "Turn on availability in your dashboard to receive invitations.") +
      "</p>" +
      form(
        "register",
        hidden("role", isBank ? "bank" : "donor") +
          inp("name", isBank ? "Centre name" : "Name") +
          pair(
            sel("city", "District", cities(), "Kolhapur"),
            isBank
              ? inp("address", "Street")
              : sel("group", "Blood group", d.groups, "B+"),
          ) +
          inp("contact", "Demo contact") +
          inp("id", "Username (lowercase)") +
          inp("password", "Password (8+ characters)", "", "password"),
        "Create account",
      ),
  );
}
function render() {
  if (map) {
    map.remove();
    map = null;
  }
  if (graph) {
    graph.destroy();
    graph = null;
  }
  route = location.hash.slice(1) || "home";
  $("#nav").innerHTML =
    logo +
    "<nav>" +
    [
      ["home", "Find blood"],
      ["banks", "Blood banks"],
      ["camps", "Donation camps"],
      ["map", "Demand map"],
    ]
      .map(
        ([k, l]) =>
          '<a class="' +
          (route === k || (k === "home" && route === "results")
            ? "active"
            : "") +
          '" href="#' +
          k +
          '">' +
          l +
          "</a>",
      )
      .join("") +
    '</nav><div class="row">' +
    (me
      ? link("Dashboard", "dashboard", "primary") +
        link("Switch", "login") +
        btn("Exit", "act('logout')", "tiny")
      : link(icon("user") + " Sign in", "login") +
        link(icon("heart") + " Become a donor", "donor", "primary")) +
    "</div>";
  let pages = {
    home,
    results,
    camps,
    login,
    donor: () => register(false),
    register: () => register(true),
    banks: () =>
      page(
        "Blood banks",
        sel(
          "city",
          "District",
          ["All districts", ...cities()],
          directory,
          "directory=this.value;render()",
        ) +
          '<div class="two">' +
          (d.banks
            .filter(
              (b) =>
                b.approved &&
                (directory === "All districts" || b.city === directory),
            )
            .map(
              (b) =>
                '<div class="card">' +
                bankRow(b, undefined, undefined, b.city) +
                "</div>",
            )
            .join("") || "No registered banks here.") +
          "</div>",
      ),
    dashboard: me ? dashboard : login,
    map: mapPage,
    request: () =>
      box(
        "Emergency blood request",
        "<p>Simulation only. Use a fictional hospital and no patient details.</p>" +
          form(
            "request",
            inp("hospital", "Requesting hospital") +
              pair(
                sel("city", "District", cities(), search.city),
                sel("group", "Blood group", d.groups, search.group),
              ) +
              pair(
                sel("component", "Component", d.components, search.component),
                inp(
                  "units",
                  "Units",
                  search.units,
                  "number",
                  'required min="1" max="999"',
                ),
              ),
            "Submit for verification",
          ) +
          link("Track a request", "track", "link"),
      ),
    track: () =>
      box(
        "Track a request",
        form(
          "track",
          inp("id", "Tracking ID", "", "text", 'required placeholder="RS-101"'),
          "Check status",
        ),
      ),
    about: () =>
      box(
        "About RaktSetu",
        "<p>Team NEXORA’s hackathon prototype connects donors and blood banks across Maharashtra. It demonstrates how staff can coordinate requests, review expiring stock and plan camps.</p><h3>Contact</h3><p>Demo desk · nexora@example.invalid</p><p>All records are fictional. This local demonstration cannot arrange real blood or emergency help.</p>",
      ),
  };
  main.innerHTML = (Object.hasOwn(pages, route) ? pages[route] : home)();
  if ($("#map")) drawMap();
  if ($("#trend")) drawChart();
  if ($("#inventoryChart")) drawInventory();
}
async function start() {
  [d, geo] = await Promise.all([
    api("state"),
    fetch("map.json").then((r) => r.json()),
  ]);
  me = d.me;
  window.onhashchange = () => {
    dialog.close();
    render();
    scrollTo(0, 0);
  };
  render();
}
