const $ = (id) => document.getElementById(id);
let data,
  key = "",
  page = 0,
  request;
const size = 12;
function add(parent, tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  parent.append(node);
  return node;
}
const date = (value) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
function details(a) {
  $("person").textContent = a.name;
  $("facts").replaceChildren();
  for (const [label, value] of Object.entries({
    "Account ID": a.id,
    Email: a.email,
    Access: a.is_admin ? "Administrator" : "Member",
    Joined: date(a.joined),
    "Latest role": a.role,
    Company: a.company,
    Interviews: a.interviews,
    "Pending review": a.pending,
    "Total evaluations": a.evaluations,
    "Peak per interview": a.peak + " / " + data.cap,
    "Interviews at limit": a.capped,
    "Practice sessions": a.sessions,
    "Resume scans": a.scans,
  })) {
    add($("facts"), "dt", label);
    add($("facts"), "dd", value ?? "—");
  }
  $("detail").showModal();
}
function table() {
  const q = $("search").value.trim().toLowerCase();
  const list = data.accounts.filter(
    (a) =>
      ({ all: true, admin: a.is_admin, cap: a.capped, pending: a.pending })[
        $("filter").value
      ] &&
      [a.name, a.email, a.role, a.company].join(" ").toLowerCase().includes(q),
  );
  page = Math.max(0, Math.min(page, Math.ceil(list.length / size) - 1));
  const start = page * size;
  $("rows").replaceChildren();
  for (const a of list.slice(start, start + size)) {
    const row = add($("rows"), "tr", "");
    const td = add(row, "td", "");
    const open = add(td, "button", a.name + (a.is_admin ? " · Admin" : ""));
    open.onclick = () => details(a);
    add(td, "span", a.email);
    add(add(row, "td", a.role || "—"), "span", a.company || "—");
    add(row, "td", a.interviews);
    add(row, "td", a.peak + " / " + data.cap).className = a.capped
      ? "warn"
      : "";
    add(row, "td", a.scans);
    add(row, "td", date(a.joined));
  }
  $("prev").disabled = !page;
  $("next").disabled = start + size >= list.length;
  $("count").textContent = list.length
    ? start +
      1 +
      "–" +
      Math.min(start + size, list.length) +
      " of " +
      list.length
    : "No matching accounts";
}
function render() {
  const all = data.accounts;
  const sum = (k) => all.reduce((n, a) => n + a[k], 0);
  $("mode").textContent = data.demo
    ? "SAMPLE DATA · FICTIONAL ACCOUNTS"
    : "LIVE DATABASE · READ ONLY";
  $("stamp").textContent =
    "Updated " +
    new Date().toLocaleTimeString("en-IN") +
    " · All-time totals · " +
    sum("pending") +
    " interviews awaiting review";
  $("exit").textContent = data.demo ? "Leave demo" : "Sign out";
  $("metrics").replaceChildren();
  for (const [label, value] of Object.entries({
    Accounts: all.length,
    Interviews: sum("interviews"),
    "AI evaluations": sum("evaluations"),
    "Practice sessions": sum("sessions"),
    "Resume scans": sum("scans"),
  })) {
    add(
      add($("metrics"), "article", label),
      "strong",
      value.toLocaleString("en-IN"),
    );
  }
  $("limits").replaceChildren();
  for (const [label, value] of Object.entries({
    "Evaluations per user per interview": data.cap,
    "Coaching requests / min per user":
      data.coach > 0 ? data.coach : "Unlimited",
    "Scan requests / min per user": data.resume > 0 ? data.resume : "Unlimited",
    "Accounts at an evaluation limit": all.filter((a) => a.capped).length,
  })) {
    add(add($("limits"), "div", label), "strong", value);
  }
  const counts = new Map();
  for (const { role } of all)
    if (role) counts.set(role, (counts.get(role) || 0) + 1);
  $("roles").replaceChildren();
  if (!counts.size) $("roles").textContent = "No roles recorded yet.";
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5);
  for (const [role, count] of top) {
    add(add($("roles"), "div", role), "strong", count);
    const bar = add($("roles"), "progress", "");
    bar.max = top[0][1];
    bar.value = count;
    bar.setAttribute("aria-label", role);
  }
  table();
}
async function load(demo) {
  request?.abort();
  const current = (request = new AbortController());
  $("error").textContent = "";
  try {
    const res = await fetch("/report?demo=" + demo, {
      headers: demo ? {} : { Authorization: "Bearer " + key },
      signal: current.signal,
    });
    if (!res.ok)
      throw Error(
        res.status === 401
          ? "Invalid monitor key."
          : "Report unavailable. Check database access and coaching setup.",
      );
    data = await res.json();
    render();
    $("login").hidden = true;
    $("overview").hidden = $("exit").hidden = false;
  } catch (e) {
    if (!current.signal.aborted) $("error").textContent = e.message;
  }
}
$("login").onsubmit = (e) => {
  e.preventDefault();
  key = $("secret").value;
  $("secret").value = "";
  load(false);
};
$("demo").onclick = () => {
  key = "";
  $("secret").value = "";
  load(true);
};
$("exit").onclick = () => location.reload();
$("refresh").onclick = () => load(data.demo);
$("prev").onclick = () => {
  page--;
  table();
};
$("next").onclick = () => {
  page++;
  table();
};
$("search").oninput = $("filter").onchange = () => {
  page = 0;
  table();
};
