const express = require("express"),
  { DatabaseSync } = require("node:sqlite"),
  crypto = require("node:crypto");
const {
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
} = require("./model");
const app = express(),
  port = Number(process.env.PORT || 3210);
if (!process.env.TEST_DB) {
  require("node:fs").mkdirSync(__dirname + "/data", { recursive: true });
}
const db = new DatabaseSync(
  process.env.TEST_DB || __dirname + "/data/demo.sqlite",
);
db.exec(
  "CREATE TABLE IF NOT EXISTS demo (id INTEGER PRIMARY KEY, state TEXT NOT NULL)",
);
const read = () =>
  JSON.parse(
    db.prepare("SELECT state FROM demo WHERE id=1").get()?.state || "null",
  );
const save = (s) =>
  db.prepare("INSERT OR REPLACE INTO demo VALUES (1,?)").run(JSON.stringify(s));
// Generate demo data on the first run of a fresh checkout.
if (!read() || read().freshInstall) save(seed());
const sessions = new Map();
const check = (ok, msg = "Action unavailable. Refresh and try again.") => {
  if (!ok) throw Error(msg);
};
// On Render only, protect the entire fictional demo, including its API.
const remote = process.env.RENDER_EXTERNAL_URL;
const hosted = Boolean(remote);
const secret = process.env.DEMO_PASSWORD || "";
if (hosted && (secret.length < 16 || !remote.startsWith("https://"))) {
  throw new Error("Set DEMO_PASSWORD to at least 16 characters and use Render HTTPS.");
}
const origin = hosted ? new URL(remote).origin : null;
const digest = value => crypto.createHash("sha256").update(value).digest();
const expected = digest("Basic " + Buffer.from("demo:" + secret).toString("base64"));
app.disable("x-powered-by");
app.get("/healthz", (req,res) => res.send("ok"));
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("X-Frame-Options", "DENY");
  res.set("X-Robots-Tag", "noindex");
  if (hosted) {
    if (req.headers.host !== new URL(origin).host) return res.sendStatus(403);
    if (!crypto.timingSafeEqual(expected, digest(req.headers.authorization || ""))) {
      res.set("WWW-Authenticate", 'Basic realm="RaktSetu demo"');
      return res.status(401).send("Demo sign-in required");
    }
  } else if (!["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host)) {
    return res.sendStatus(403);
  }
  next();
});
app.use(express.static(__dirname + "/public"), express.json({ limit: "16kb" }));
setInterval(() => {
  let s = read();
  if (advance(s)) save(s);
}, 1000).unref();
app.post("/api", (req, res) => {
  try {
    check(
      req.is("application/json") &&
        (hosted ? req.headers.origin === origin : (!req.headers.origin || req.headers.origin === "http://" + req.headers.host)),
    );
    let b = req.body,
      a = b.action,
      s = read(),
      token = req.headers.cookie?.match(/(?:^|; *)sid=([a-f0-9]+)/)?.[1];
    let u = s.users.find((v) => v.id === sessions.get(token)),
      admin = u?.role === "admin",
      bank = u?.role === "bank" && u.approved,
      donor = u?.role === "donor";
    const login = (v) => {
      sessions.delete(token);
      token = crypto.randomBytes(24).toString("hex");
      sessions.set(token, v.id);
      res.cookie("sid", token, { secure: hosted, httpOnly: true, sameSite: "strict" });
      u = v;
    };
    const str = (key, max = 80) => {
      let v = b[key]?.trim();
      check(v && v.length <= max && !/[<>\x00-\x1f]/.test(v), "Check " + key);
      return v;
    };
    const valid = (key, list) => {
      check(list.includes(b[key]), "Select a valid " + key);
      return b[key];
    };
    const city = () =>
        valid(
          "city",
          districts.map((x) => x.name),
        ),
      group = () => valid("group", groups),
      component = () => valid("component", components);
    const count = () => {
      let n = Number(b.units);
      check(Number.isInteger(n) && n > 0 && n <= 999, "Enter 1 to 999 units");
      return n;
    };
    const day = (k) => {
      let v = str(k);
      check(
        /^\d{4}-\d\d-\d\d$/.test(v) && new Date(v).toISOString().startsWith(v),
      );
      return v;
    };
    const find = (list, id = b.id) => {
      let v = list.find((x) => x.id === id);
      check(v, "Record not found");
      return v;
    };
    const owns = (id) => admin || (bank && u.id === id);
    const approved = (id) =>
      s.users.some((x) => x.role === "bank" && x.id === id && x.approved);
    const changed = advance(s);
    let message = "Saved",
      tracking;
    switch (a) {
      case "state":
        break;
      case "login": {
        const v = s.users.find((v) => v.id === b.id);
        check(
          v && hash(str("password"), v.password.split(":")[0]) === v.password,
          "Check username and password",
        );
        login(v);
        message = "Signed in";
        break;
      }
      case "logout":
        sessions.delete(token);
        u = null;
        res.clearCookie("sid");
        break;
      case "register": {
        let id = str("id", 24),
          role = valid("role", ["bank", "donor"]);
        check(
          /^[a-z0-9_]{3,24}$/.test(id) && !s.users.some((v) => v.id === id),
          "Use a unique lowercase username, 3–24 characters",
        );
        check(str("password").length >= 8, "Minimum 8 characters");
        let v = {
          id,
          role,
          name: str("name"),
          password: hash(b.password.trim()),
          city: city(),
          contact: str("contact"),
          ...(role === "bank"
            ? { approved: false, address: str("address"), distance: 5 }
            : { available: false, group: group(), donations: [] }),
        };
        s.users.push(v);
        login(v);
        break;
      }
      case "approve": {
        check(admin);
        let v = find(s.users);
        check(v.role === "bank");
        v.approved = true;
        break;
      }
      case "availability":
        check(donor);
        u.available = !u.available;
        break;
      case "request": {
        let r = {
          city: city(),
          group: group(),
          component: component(),
          units: count(),
          hospital: str("hospital"),
          day: date(),
          status: "Pending",
          asked: [],
          id: "RS-" + uid(),
        };
        r.duplicate = s.requests.some(
          (x) =>
            x.city === r.city &&
            x.group === r.group &&
            x.component === r.component &&
            x.hospital.toLowerCase() === r.hospital.toLowerCase() &&
            x.status !== "Closed",
        );
        s.requests.unshift(r);
        tracking = r.id;
        break;
      }
      case "track": {
        const r = find(s.requests, str("id").toUpperCase());
        return res.json({
          id: r.id,
          status: r.status,
          fulfilled: r.fulfilled,
          day: r.day,
          group: r.group,
        });
      }
      case "verify":
      case "close":
      case "fulfil":
      case "reply": {
        let r = find(s.requests);
        check(r.status !== "Closed");
        if (a === "reply") {
          check(
            donor && r.current === u.id && r.status === "Seeking",
            "This invitation has ended",
          );
          if (b.answer === "yes") {
            r.accepted = u.id;
            r.status = "Accepted";
            r.share = b.share === "on";
          }
          r.current = null;
          r.until = 0;
        } else if (a === "verify") {
          check(admin && r.status === "Pending");
          r.status = "Seeking";
        } else {
          check(admin || (bank && r.city === u.city && r.status !== "Pending"));
          if (a === "fulfil") {
            check(r.status !== "Pending");
            r.fulfilled = true;
            if (r.accepted && b.confirmed === "on")
              find(s.users, r.accepted).donations.unshift(date());
          }
          r.status = "Closed";
          r.current = null;
        }
        break;
      }
      case "lot": {
        check(owns(b.bank) && approved(b.bank));
        let lot = {
          bank: b.bank,
          group: group(),
          component: component(),
          units: count(),
          collected: day("collected"),
          expiry: day("expiry"),
          updated: Date.now(),
        };
        check(
          lot.collected <= date() && lot.expiry >= lot.collected,
          "Check collection and expiry dates",
        );
        if (b.id) {
          let l = find(s.lots);
          check(l.bank === b.bank && l.units > 0);
          Object.assign(l, lot);
        } else s.lots.push({ ...lot, id: uid() });
        break;
      }
      case "remove": {
        let l = find(s.lots);
        check(owns(l.bank));
        l.units = 0;
        break;
      }
      case "transfer": {
        check(bank);
        let l = find(s.lots);
        check(
          l.bank === u.id &&
            b.to !== u.id &&
            approved(b.to) &&
            l.units >= count(),
        );
        check(
          !s.transfers.some((t) => t.lot === l.id && t.status === "Offered"),
          "Offer already pending",
        );
        s.transfers.unshift({
          id: uid(),
          lot: l.id,
          from: u.id,
          to: b.to,
          units: count(),
          group: l.group,
          component: l.component,
          expiry: l.expiry,
          status: "Offered",
          note: str("note", 160),
        });
        break;
      }
      case "decide": {
        let t = find(s.transfers),
          l = find(s.lots, t.lot);
        check(
          bank &&
            t.status === "Offered" &&
            (t.to === u.id || (t.from === u.id && b.answer === "no")),
        );
        if (b.answer === "yes") {
          check(
            l.units >= t.units &&
              l.group === t.group &&
              l.component === t.component &&
              l.expiry === t.expiry,
            "Stock has changed. Decline this offer.",
          );
          l.units -= t.units;
          l.updated = Date.now();
          s.lots.push({ ...l, id: uid(), bank: t.to, units: t.units });
          t.status = "Completed";
        } else t.status = "Cancelled";
        break;
      }
      case "camp": {
        check(owns(b.bank) && approved(b.bank));
        const info = {
          bank: b.bank,
          name: str("name"),
          venue: str("venue"),
          city: city(),
          day: day("day"),
          start: str("start"),
          end: str("end"),
        };
        check(
          info.day >= date() && info.start < info.end,
          "Check camp date and hours",
        );
        if (b.id) {
          let c = find(s.camps);
          check(owns(c.bank) && !c.cancelled);
          Object.assign(c, info);
        } else
          s.camps.unshift({ ...info, id: uid(), registered: [], attended: [] });
        break;
      }
      case "cancel":
      case "join":
      case "attend": {
        let c = find(s.camps);
        check(!c.cancelled);
        if (a === "join") {
          check(
            donor &&
              !c.registered.includes(u.id) &&
              (c.day > date() ||
                (c.day === date() &&
                  c.end >=
                    new Date(Date.now() + 19800000)
                      .toISOString()
                      .slice(11, 16))),
          );
          c.registered.push(u.id);
        } else {
          check(owns(c.bank));
          if (a === "cancel") c.cancelled = true;
          else {
            check(
              c.registered.includes(b.person) && !c.attended.includes(b.person),
            );
            c.attended.push(b.person);
          }
        }
        break;
      }
      case "message":
        check(bank && approved(b.to) && b.to !== u.id);
        s.messages.unshift({ from: u.id, to: b.to, text: str("text", 200) });
        break;
      case "reset":
        check(admin);
        s = seed();
        sessions.clear();
        u = null;
        break;
      default:
        throw Error("Unknown action");
    }
    advance(s);
    if (a !== "state" || changed) save(s);
    admin = u?.role === "admin";
    bank = u?.role === "bank" && u.approved;
    donor = u?.role === "donor";
    const safe = ({ password, ...v }) => v;
    const banks = s.users
      .filter((v) => v.role === "bank" && (admin || v.approved))
      .map(safe);
    const donors = s.users
      .filter((v) => v.role === "donor" && v.available)
      .map(({ city, group }) => ({ city, group }));
    const requests = s.requests
      .filter(
        (r) =>
          admin ||
          (bank && r.city === u.city) ||
          (donor && (r.current === u.id || r.accepted === u.id)),
      )
      .map((r) => ({
        ...r,
        contact:
          r.share && r.status === "Accepted" && (admin || bank)
            ? find(s.users, r.accepted).contact
            : undefined,
      }));
    const camps = s.camps.map((c) => ({
      ...c,
      city: c.city || find(s.users, c.bank).city,
      registered: owns(c.bank)
        ? c.registered
        : c.registered.filter((id) => id === u?.id),
      attended: owns(c.bank)
        ? c.attended
        : c.attended.filter((id) => id === u?.id),
    }));
    res.json({
      message,
      tracking,
      me: u && safe(u),
      groups,
      components,
      districts,
      target,
      timeout,
      today: date(),
      banks,
      donors,
      camps,
      requests,
      lots: s.lots.filter((l) => l.units),
      history: s.history,
      open: s.requests
        .filter((r) => !["Pending", "Closed"].includes(r.status))
        .map(({ city, group, units }) => ({ city, group, units })),
      transfers: s.transfers.filter(
        (t) => admin || (bank && [t.from, t.to].includes(u.id)),
      ),
      waste: s.waste.filter((l) => owns(l.bank)),
      messages: s.messages.filter((m) => bank && [m.from, m.to].includes(u.id)),
    });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
app.listen(port, hosted ? "0.0.0.0" : "127.0.0.1", () => {
  console.log("RaktSetu running at " + (origin || "http://127.0.0.1:" + port));
  if (process.argv.includes("--open") && process.platform === "win32")
    require("child_process").exec('start "" http://127.0.0.1:' + port);
});
