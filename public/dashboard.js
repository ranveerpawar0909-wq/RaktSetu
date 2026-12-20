const colors = ["#27a67c", "#edbb42", "#f07e3c", "#d82444"],
  levels = ["Sufficient", "Moderate", "High", "Critical"];
function metrics(city) {
  const match = (x) =>
    x.city === city && (filter === "All groups" || x.group === filter);
  const hist = d.history.filter(match);
  let trend = Array.from({ length: 6 }, (_, i) =>
    hist.reduce((n, h) => n + h.values[i], 0),
  );
  let demand = trend[5] + sum(d.open.filter(match)),
    banks = d.banks.filter((b) => b.city === city && b.approved);
  let supply =
    hist.reduce((n, h) => n + h.baseline, 0) +
    banks.reduce(
      (n, b) => n + stock(b.id, filter === "All groups" ? null : filter),
      0,
    );
  let gap = Math.max(0, demand - supply),
    ratio = gap / Math.max(1, demand),
    level = ratio >= 0.5 ? 3 : ratio >= 0.25 ? 2 : gap ? 1 : 0;
  let donors = d.donors.filter(match).length,
    camps = d.camps.filter((c) => !c.cancelled && c.city === city),
    soon = camps.filter((c) => c.day >= d.today).length,
    past = camps.length - soon;
  let score = gap
    ? Math.round(
        (gap + Math.max(0, trend[5] - trend[4]) * 0.3) /
          (1 + soon * 0.6 + past * 0.1 + donors * 0.04),
      )
    : 0;
  return {
    city,
    trend,
    demand,
    supply,
    gap,
    level,
    score,
    donors,
    soon,
    past,
    top: hist.sort((a, b) => b.values[5] - a.values[5])[0].group,
  };
}
function mapPage() {
  let m = metrics(district);
  let recommendations = cities()
    .map(metrics)
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  return page(
    "Blood demand map",
    '<div class="cols"><div class="card stack">' +
      pair(
        sel(
          "group",
          "Blood group",
          ["All groups", ...d.groups],
          filter,
          "filter=this.value;render()",
        ),
        sel(
          "city",
          "District",
          cities(),
          district,
          "district=this.value;render()",
        ),
      ) +
      '<div id="map"></div><div class="row">' +
      levels
        .map(
          (l, i) =>
            '<small><b style="color:' + colors[i] + '">●</b> ' + l + "</small>",
        )
        .join("") +
      "</div><small>Simulated demand and stock across components. District figures support planning only. Areas without a bank use sample stock.</small></div>" +
      panel(
        district,
        badge(
          levels[m.level] + " · " + m.gap + " units short",
          m.level ? "orange" : "green",
        ) +
          pair(
            "<div><small>Demand</small><h2>" + m.demand + "</h2></div>",
            "<div><small>Stock</small><h2>" + m.supply + "</h2></div>",
          ) +
          "<p>Highest historical demand · " +
          m.top +
          '</p><canvas id="trend"></canvas><p>' +
          m.donors +
          " willing donors · " +
          m.soon +
          " upcoming camps · " +
          m.past +
          " past camps</p>" +
          plan(district),
      ) +
      "</div>" +
      panel(
        "Recommended camp locations",
        "<p>Ranked by unmet units and rising demand, with lower priority for areas already covered by donors or camps.</p>" +
          recommendations
            .map((m, i) =>
              item(
                "<b>" +
                  (i + 1) +
                  ". " +
                  m.city +
                  "</b><p>" +
                  m.gap +
                  " units short · " +
                  m.soon +
                  " upcoming camps · " +
                  m.donors +
                  " donors</p>",
                '<div class="row">' +
                  btn(
                    "View",
                    "district='" + m.city + "';render();scrollTo(0,0)",
                    "tiny",
                  ) +
                  plan(m.city) +
                  "</div>",
              ),
            )
            .join(""),
      ) +
      "<small>District geography adapted from COVID19India and DataMeet Census 2011 maps · CC BY-SA 2.5 India · illustrative boundaries.</small>",
  );
}
function plan(city) {
  return me?.approved || me?.role === "admin"
    ? btn("Plan a camp", "campEditor('', '" + city + "')", "soft")
    : link("Organizer sign-in", "login");
}
function drawMap() {
  map = L.map("map", {
    attributionControl: false,
    zoomSnap: 0.1,
    scrollWheelZoom: false,
  });
  let layer = L.geoJSON(geo, {
    style: (f) => ({
      fillColor: colors[metrics(f.properties.name).level],
      fillOpacity: 0.88,
      color: f.properties.name === district ? "#1a2944" : "white",
      weight: f.properties.name === district ? 3 : 1.3,
    }),
    onEachFeature: (f, l) => {
      let m = metrics(f.properties.name);
      l.bindTooltip(m.city + " · " + m.gap + " units short");
      l.on("click", () => {
        district = m.city;
        render();
      });
    },
  }).addTo(map);
  map.fitBounds(layer.getBounds(), { padding: [9, 9] });
}
function drawChart() {
  let labels = Array.from({ length: 6 }, (_, i) =>
    new Date(
      +d.today.slice(0, 4),
      +d.today.slice(5, 7) - 6 + i,
      1,
    ).toLocaleString("en", { month: "short" }),
  );
  let trend = metrics(district).trend;
  newChart(labels, trend, "Monthly demand (units)");
}
function newChart(labels, data, label, selector = "#trend") {
  graph = new Chart($(selector), {
    type: "bar",
    data: {
      labels,
      datasets: [{ data, label, backgroundColor: "#e53551", borderRadius: 5 }],
    },
    options: { animation: false, scales: { y: { beginAtZero: true } } },
  });
}
const action = (label, a, id, cls = "tiny") =>
  btn(label, "act('" + a + "',{id:'" + id + "'})", cls);
const stat = (title, n) =>
  '<div class="card"><p>' +
  title +
  '</p><div class="stat">' +
  n +
  "</div></div>";
const mine = () =>
  me.role === "admin" ? d.banks.filter((b) => b.approved) : [me];
const chooseBank = (id) =>
  sel(
    "bank",
    "Blood bank",
    mine().map((b) => [b.id, b.name]),
    id,
  );
function dashboard() {
  let admin = me.role === "admin",
    donor = me.role === "donor";
  if (!donor && !admin && !me.approved)
    return box(
      "Verification pending",
      "<p>An administrator must approve this centre before it can manage stock.</p>" +
        link("Switch account", "login"),
    );
  let tabs = donor
    ? ["My profile", "Invitations", "My camps"]
    : admin
      ? [
          "Overview",
          "Requests",
          "Verification",
          "Inventory",
          "Transfers",
          "Camps",
          "Wastage",
        ]
      : ["Inventory", "Transfers", "Requests", "Camps", "Wastage", "Messages"];
  if (!tabs.includes(tab)) tab = tabs[0];
  let pages = {
    "My profile": profile,
    Invitations: requests,
    "My camps": () =>
      '<div class="grid">' +
      (d.camps
        .filter((c) => c.registered.includes(me.id))
        .map(campCard)
        .join("") || "<p>No registrations yet.</p>") +
      "</div>" +
      link("Browse camps", "camps"),
    Overview: overview,
    Requests: requests,
    Inventory: inventory,
    Transfers: transfers,
    Camps: organize,
    Wastage: wastage,
    Messages: messages,
    Verification: () =>
      panel(
        "Blood bank verification",
        d.banks
          .map((b) =>
            item(
              "<b>" + esc(b.name) + "</b><p>" + address(b) + "</p>",
              b.approved
                ? badge("Verified")
                : action("Approve", "approve", b.id, "primary"),
            ),
          )
          .join(""),
      ),
  };
  return page(
    esc(me.name),
    '<div class="tabs">' +
      tabs
        .map((t) =>
          btn(t, "tab='" + t + "';render()", t === tab ? "primary" : ""),
        )
        .join("") +
      "</div>" +
      pages[tab](),
    btn(icon("bell") + " Refresh", "refresh()"),
  );
}
async function refresh() {
  d = await api("state");
  me = d.me;
  render();
}
function profile() {
  return (
    '<div class="cols">' +
    panel(
      "Donor profile",
      '<h2 class="accent">' +
        me.group +
        "</h2><p>Donor ID · RS-" +
        me.id.toUpperCase() +
        " · " +
        me.city +
        "</p><p>" +
        esc(me.contact) +
        "</p>" +
        badge(
          me.available ? "Available for invitations" : "Unavailable",
          me.available ? "green" : "orange",
        ) +
        btn(
          me.available ? "Pause availability" : "Opt in to invitations",
          "act('availability')",
        ) +
        "<small>Only verified requests in your district with the same blood group trigger demo invitations.</small>",
    ) +
    panel("Donation history", me.donations.map((t) => item(fmt(t))).join("")) +
    "</div>" +
    requests()
  );
}
function overview() {
  return (
    '<div class="grid">' +
    stat("Verified banks", d.banks.filter((b) => b.approved).length) +
    stat("Available donors", d.donors.length) +
    stat("Inventory · units", sum(d.lots)) +
    stat(
      "Pending review",
      d.requests.filter((r) => r.status === "Pending").length,
    ) +
    stat("Expiring within 3 days", sum(d.lots.filter(soon))) +
    stat("Expired units", sum(d.waste)) +
    "</div>" +
    link("Review demand and plan camps", "map", "soft") +
    panel(
      "Presentation controls",
      "<p>Restore the original records and clear all demo accounts you created.</p>" +
        btn(
          "Reset demo",
          "if(confirm('Erase all local changes and reset?'))act('reset')",
        ),
    )
  );
}
function requests() {
  let donor = me.role === "donor",
    admin = me.role === "admin";
  return panel(
    donor ? "Invitations" : "Emergency requests",
    "<p>Demo invitations rotate every " +
      d.timeout / 1000 +
      " seconds. Only coordinators confirm fulfilment.</p><div>" +
      (d.requests
        .map((r) => {
          let options = "";
          if (donor && r.current === me.id)
            options =
              form(
                "reply",
                hidden("id", r.id) +
                  hidden("answer", "yes") +
                  '<label class="row"><input name="share" type="checkbox"> Share demo contact with coordinators</label>',
                "Accept invitation",
              ) +
              btn("Decline", "act('reply',{id:'" + r.id + "',answer:'no'})");
          else if (!donor && r.status !== "Closed") {
            if (r.status === "Pending" && admin)
              options = action("Verify & notify", "verify", r.id, "primary");
            if (r.status !== "Pending")
              options = btn(
                "Mark fulfilled",
                "fulfil('" + r.id + "')",
                "primary",
              );
            if (admin || r.status !== "Pending")
              options += action("Close", "close", r.id);
          }
          return item(
            "<b>" +
              r.group +
              " · " +
              r.units +
              " units · " +
              r.component +
              "</b> " +
              badge(
                r.fulfilled ? "Fulfilled" : r.status,
                r.status === "Pending" ? "orange" : "blue",
              ) +
              "<p>" +
              esc(r.hospital) +
              " · " +
              r.city +
              " · " +
              r.id +
              "</p>" +
              (r.duplicate ? badge("Possible duplicate", "orange") : "") +
              (r.status === "Seeking"
                ? "<small>Invitation " +
                  r.asked.length +
                  ' · <span data-until="' +
                  r.until +
                  '"></span></small>'
                : "") +
              (r.contact
                ? "<p>Shared contact · " + esc(r.contact) + "</p>"
                : ""),
            '<div class="row">' + options + "</div>",
          );
        })
        .join("") || "<p>No active invitations.</p>") +
      "</div>",
  );
}
function fulfil(id) {
  let r = d.requests.find((r) => r.id === id);
  modal(
    "Confirm fulfilment",
    form(
      "fulfil",
      hidden("id", id) +
        "<p>Close the request after the simulated handover. Inventory is managed separately.</p>" +
        (r.accepted
          ? '<label class="row"><input type="checkbox" name="confirmed"> Also record confirmed donation</label>'
          : ""),
      "Fulfil and close",
    ),
  );
}
setInterval(async () => {
  document
    .querySelectorAll("[data-until]")
    .forEach(
      (el) =>
        (el.textContent =
          Math.max(0, Math.ceil((el.dataset.until - Date.now()) / 1000)) +
          "s left"),
    );
  if (
    route === "dashboard" &&
    !dialog.open &&
    ["My profile", "Invitations", "Requests"].includes(tab) &&
    !$("input:checked")
  ) {
    try {
      let next = await api("state");
      if (
        JSON.stringify(next.requests) !== JSON.stringify(d.requests) ||
        next.me?.id !== me?.id
      ) {
        d = next;
        me = d.me;
        render();
      }
    } catch {}
  }
}, 1500);
const soon = (l) => new Date(l.expiry) - new Date(d.today) <= 3 * 86400000;
function drawInventory() {
  newChart(
    d.groups,
    d.groups.map((g) =>
      stock(bankFilter, g, lotType === "All components" ? null : lotType),
    ),
    "Units by blood group",
    "#inventoryChart",
  );
}
function inventory() {
  if (!mine().some((b) => b.id === bankFilter)) bankFilter = mine()[0].id;
  let lots = d.lots
    .filter(
      (l) =>
        l.bank === bankFilter &&
        (lotGroup === "All groups" || lotGroup === l.group) &&
        (lotType === "All components" || lotType === l.component),
    )
    .sort((a, b) => a.expiry.localeCompare(b.expiry));
  let totals = {};
  for (let g of d.groups)
    for (let c of d.components)
      if (
        (lotGroup === "All groups" || lotGroup === g) &&
        (lotType === "All components" || lotType === c)
      )
        totals[g + " " + c] = stock(bankFilter, g, c);
  let low = Object.entries(totals).filter(([k, n]) => n < d.target);
  return (
    '<div class="grid">' +
    stat("Available units", sum(lots)) +
    stat("Expiring within 3 days", sum(lots.filter(soon))) +
    stat("Below " + d.target + " units", low.length) +
    "</div>" +
    panel(
      "Inventory",
      '<div class="grid">' +
        sel(
          "bank",
          "Centre",
          mine().map((b) => [b.id, b.name]),
          bankFilter,
          "bankFilter=this.value;render()",
        ) +
        sel(
          "group",
          "Group",
          ["All groups", ...d.groups],
          lotGroup,
          "lotGroup=this.value;render()",
        ) +
        sel(
          "component",
          "Component",
          ["All components", ...d.components],
          lotType,
          "lotType=this.value;render()",
        ) +
        "</div>" +
        (low.length
          ? "<p>Low stock · " +
            low.map(([k, n]) => k + " (" + n + ")").join(", ") +
            "</p>"
          : "") +
        '<canvas id="inventoryChart"></canvas><small>Earliest expiry first · Demo dates only</small><div>' +
        lots
          .map((l) =>
            item(
              "<b>" +
                l.group +
                " · " +
                l.component +
                " · " +
                l.units +
                " units</b> " +
                (soon(l) ? badge("Expiring soon", "orange") : "") +
                "<p>Collected " +
                fmt(l.collected) +
                " · Expires " +
                fmt(l.expiry) +
                "</p>",
              '<div class="row">' +
                btn("Edit", "lotEditor('" + l.id + "')", "tiny") +
                btn(
                  "Remove",
                  "if(confirm('Remove this lot?'))act('remove',{id:'" +
                    l.id +
                    "'})",
                  "tiny",
                ) +
                "</div>",
            ),
          )
          .join("") +
        "</div>",
      btn("Add stock", "lotEditor()", "primary"),
    )
  );
}
function lotEditor(id) {
  let l = d.lots.find((l) => l.id === id) || {
    group: "B+",
    component: "Red cells",
    units: 1,
    collected: d.today,
    expiry: d.today,
  };
  modal(
    id ? "Edit lot" : "Add stock",
    form(
      "lot",
      hidden("id", id || "") +
        hidden("bank", bankFilter) +
        pair(
          sel("group", "Group", d.groups, l.group),
          sel("component", "Component", d.components, l.component),
        ) +
        inp("units", "Units", l.units, "number") +
        pair(
          inp("collected", "Collection", l.collected, "date"),
          inp("expiry", "Expiry", l.expiry, "date"),
        ) +
        "<small>Past expiry dates move units into the wastage report.</small>",
      "Save stock",
    ),
  );
}
function transfers() {
  let list = d.transfers
    .map((t) =>
      item(
        "<b>" +
          t.group +
          " · " +
          t.component +
          " · " +
          t.units +
          " units</b><p>" +
          name(t.from) +
          " to " +
          name(t.to) +
          "</p><p>" +
          esc(t.note) +
          "</p>",
        t.status === "Offered" && me.role === "bank"
          ? '<div class="row">' +
              (t.to === me.id
                ? btn(
                    "Approve & receive",
                    "act('decide',{id:'" + t.id + "',answer:'yes'})",
                    "primary",
                  )
                : "") +
              btn(
                t.to === me.id ? "Decline" : "Cancel offer",
                "act('decide',{id:'" + t.id + "',answer:'no'})",
              ) +
              "</div>"
          : badge(t.status),
      ),
    )
    .join("");
  if (me.role === "admin") return panel("Transfers", list);
  let lots = d.lots
    .filter((l) => l.bank === me.id)
    .sort((a, b) => a.expiry.localeCompare(b.expiry));
  // Prioritize near-expiry lots with a large local shortfall.
  function priority(l) {
    const shortage = Math.max(
      0,
      ...d.banks
        .filter((b) => b.id !== me.id && b.city === me.city)
        .map((b) => d.target - stock(b.id, l.group, l.component)),
    );
    return (
      (soon(l) ? 100 : 0) + Math.min(shortage, Math.max(0, l.units - d.target))
    );
  }
  lots.sort((a, b) => priority(b) - priority(a));
  let options = lots
    .map((l) => {
      let surplus = Math.min(
        l.units,
        stock(me.id, l.group, l.component) - d.target,
      );
      if (
        surplus <= 0 ||
        d.transfers.some((t) => t.lot === l.id && t.status === "Offered")
      )
        return "";
      let dest = d.banks
        .filter(
          (b) => b.id !== me.id && stock(b.id, l.group, l.component) < d.target,
        )
        .sort((a, b) => dist(me.city, a) - dist(me.city, b))[0];
      if (!dest) return "";
      let n = Math.min(
        surplus,
        d.target - stock(dest.id, l.group, l.component),
      );
      return item(
        "<b>" +
          l.group +
          " · " +
          l.component +
          " · Offer " +
          n +
          " units</b> " +
          (soon(l) ? badge("Expiring soon", "orange") : "") +
          "<p>" +
          name(dest.id) +
          " · " +
          dest.city +
          " · " +
          stock(dest.id, l.group, l.component) +
          " in stock · Lot expires " +
          fmt(l.expiry) +
          "</p>",
        btn(
          "Review offer",
          "offer('" + l.id + "','" + dest.id + "'," + n + ")",
          "soft",
        ),
      );
    })
    .join("");
  return (
    panel("Transfer history", list, btn("New offer", "offer()")) +
    panel(
      "Suggested redistribution",
      "<p>Nearest centre below the " +
        d.target +
        "-unit demo target. Review availability before approval.</p><div>" +
        (options || "No matching shortages.") +
        "</div>",
    )
  );
}
function offer(id, to, n = 1) {
  modal(
    "Approve outgoing offer",
    form(
      "transfer",
      sel(
        "id",
        "Lot",
        d.lots
          .filter((l) => l.bank === me.id)
          .map((l) => [
            l.id,
            l.group +
              " " +
              l.component +
              " · " +
              l.units +
              " units · " +
              l.expiry,
          ]),
        id,
      ) +
        sel(
          "to",
          "Recipient",
          d.banks.filter((b) => b.id !== me.id).map((b) => [b.id, b.name]),
          to,
        ) +
        inp("units", "Units", n, "number") +
        inp("note", "Message", "Please review this transfer.") +
        "<small>Recipient approval will complete the simulated transfer.</small>",
      "Approve and send",
    ),
  );
}
function messages() {
  return panel(
    "Bank messages",
    form(
      "message",
      sel(
        "to",
        "Recipient",
        d.banks.filter((b) => b.id !== me.id).map((b) => [b.id, b.name]),
      ) + inp("text", "Message"),
      "Send",
    ) +
      d.messages
        .map((m) =>
          item(
            name(m.from) + " to " + name(m.to) + "<p>" + esc(m.text) + "</p>",
          ),
        )
        .join(""),
  );
}
function organize() {
  return (
    panel(
      "Manage camps",
      "<div>" +
        d.camps
          .filter((c) => mine().some((b) => b.id === c.bank))
          .map((c) =>
            item(
              "<b>" +
                esc(c.name) +
                "</b><p>" +
                fmt(c.day) +
                " · " +
                c.city +
                " · " +
                c.registered.length +
                " registered · " +
                c.attended.length +
                " attended</p>",
              c.cancelled
                ? badge("Cancelled", "orange")
                : '<div class="row">' +
                    btn("Attendance", "attendance('" + c.id + "')", "tiny") +
                    btn("Edit", "campEditor('" + c.id + "')", "tiny") +
                    btn(
                      "Cancel",
                      "if(confirm('Cancel this camp?'))act('cancel',{id:'" +
                        c.id +
                        "'})",
                      "tiny",
                    ) +
                    "</div>",
            ),
          )
          .join("") +
        "</div>",
      btn("Create camp", "campEditor()", "primary"),
    ) + link("Explore camp recommendations", "map")
  );
}
function attendance(id) {
  let c = d.camps.find((c) => c.id === id);
  modal(
    "Simulate check-in",
    c.registered
      .map((person) =>
        item(
          person,
          c.attended.includes(person)
            ? badge("Present")
            : btn(
                "Mark present",
                "act('attend',{id:'" + id + "',person:'" + person + "'})",
              ),
        ),
      )
      .join("") || "<p>No registrations yet.</p>",
  );
}
function campEditor(id, city) {
  let c = d.camps.find((c) => c.id === id) || {
    city: city || me.city || "Kolhapur",
    day: d.today,
    start: "09:00",
    end: "16:00",
  };
  modal(
    "Camp details",
    form(
      "camp",
      hidden("id", id || "") +
        chooseBank(c.bank) +
        inp("name", "Camp name", c.name) +
        inp("venue", "Venue", c.venue) +
        sel("city", "District", cities(), c.city) +
        inp("day", "Date", c.day, "date") +
        pair(
          inp("start", "Start", c.start, "time"),
          inp("end", "End", c.end, "time"),
        ),
      "Save camp",
    ),
  );
}
function wastage() {
  let months = {};
  for (let l of d.waste) {
    let key = l.day.slice(0, 7);
    months[key] = (months[key] || 0) + l.units;
  }
  return panel(
    "Monthly wastage",
    "<p>Expired lots are excluded from search and inventory.</p>" +
      Object.entries(months)
        .map(([m, n]) => item(m, n + " units"))
        .join("") +
      (d.waste.length
        ? d.waste
            .map((l) =>
              item(
                name(l.bank) + " · " + l.group + " " + l.component,
                fmt(l.day) + " · " + l.units + " units",
              ),
            )
            .join("")
        : "No expired lots recorded."),
  );
}
