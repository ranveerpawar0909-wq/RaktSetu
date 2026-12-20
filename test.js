// Isolated integration checks. Never touch the presentation database.
const assert = require("node:assert/strict"),
  { spawn } = require("node:child_process");
const port = String(37000 + (process.pid % 10000));
const child = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, PORT: port, TEST_DB: ":memory:" },
  cwd: __dirname,
});
child.stderr.pipe(process.stderr);
async function run() {
  let cookie = "";
  async function api(action, data = {}, status = 200) {
    const res = await fetch("http://127.0.0.1:" + port + "/api", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ ...data, action }),
    });
    const v = await res.json();
    assert.equal(res.status, status, v.error || action);
    cookie = res.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return v;
  }
  const login = (id) => api("login", { id, password: "Demo@123" });
  const info = {
    city: "Kolhapur",
    group: "B+",
    component: "Red cells",
    units: 2,
    hospital: "Example",
  };
  let s = await api("state");
  assert.equal(s.banks.length, 15);
  assert.equal(s.donors.length, 100);
  assert.equal(s.districts.length, 36);
  assert.equal(s.camps.length, 10);
  await api("reset", {}, 400);
  let id = (await api("request", info)).tracking;
  let dup = (await api("request", info)).tracking;
  s = await login("admin");
  assert(s.requests.find((x) => x.id === dup).duplicate);
  await api("verify", { id });
  await login("donor");
  await api("reply", { id, answer: "no" });
  s = await login("donor1");
  assert(s.requests.some((x) => x.current === "donor1"));
  await api("reply", { id, answer: "yes", share: "on" });
  s = await login("bank");
  assert(s.requests.find((x) => x.id === id).contact);
  await api("fulfil", { id, confirmed: "on" });
  assert((await api("track", { id })).fulfilled);
  let lot = s.lots.find(
    (l) =>
      l.bank === "bank" &&
      l.component === info.component &&
      l.group === info.group,
  );
  s = await api("transfer", {
    id: lot.id,
    to: "bank1",
    units: 8,
    note: "Test",
  });
  let transfer = s.transfers[0].id;
  await api("decide", { answer: "yes", id: transfer }, 400);
  await login("bank1");
  s = await api("decide", { answer: "yes", id: transfer });
  assert.equal(s.lots.find((l) => l.id === lot.id).units, 17);
  assert.equal(
    s.lots
      .filter(
        (l) =>
          l.bank === "bank1" && l.group === "B+" && l.component === "Red cells",
      )
      .reduce((n, l) => n + l.units, 0),
    10,
  );
  await api("decide", { answer: "yes", id: transfer }, 400);
  let c = s.camps[0].id;
  await login("donor");
  await api("join", { id: c });
  await login("bank");
  await api("attend", { id: c, person: "donor" });
  s = await login("donor");
  assert(s.camps[0].attended.includes("donor"));
  await api("register", {
    role: "bank",
    id: "test_bank",
    name: "New bank",
    password: "password123",
    city: "Pune",
    address: "Demo",
    contact: "Demo",
  });
  const batch = {
    ...info,
    bank: "test_bank",
    collected: "2020-01-01",
    expiry: "2020-01-02",
  };
  await api("lot", batch, 400);
  await login("admin");
  await api("approve", { id: "test_bank" });
  await api("login", { id: "test_bank", password: "password123" });
  s = await api("lot", batch);
  assert.equal(s.waste.length, 1);
  await login("admin");
  s = await api("reset");
  assert.equal(s.banks.length, 15);
  const { advance } = require("./model");
  let temp = {
    requests: [
      { ...info, status: "Seeking", until: 1, current: "d1", asked: ["d1"] },
    ],
    users: [{ ...info, id: "d2", role: "donor", available: true }],
    lots: [],
  };
  advance(temp);
  assert.equal(temp.requests[0].current, "d2");
  console.log(
    "PASS: counts, roles, requests, duplicate detection, escalation, transfers, camps, approvals, expiry and reset",
  );
}
child.stdout.once("data", () =>
  run()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => child.kill()),
);
