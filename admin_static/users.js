// Users (users.html, administrator only): everyone with an account in Jobs, and what is specific to this app: who may fall back to
// the system Anthropic key (with what that costs), and deleting a removed person's data. Adding, removing and restoring people is the
// dashboard's Users page (linked from this page). The server refuses all of it to anyone else (403). An administrator manages WHO has
// an account here and never sees what anyone owns: everyone's data is private to them.

const activeEl = document.getElementById("active-users");
const removedEl = document.getElementById("removed-section");
const removedList = document.getElementById("removed-users");

const JSON_HEADERS = { "Content-Type": "application/json" };
const send = (path, method, body) =>
  Global.fetchJSON(`/api/users${path}`, { method, headers: JSON_HEADERS, body: body ? JSON.stringify(body) : undefined });

async function act(button, request, success) {
  button.disabled = true;
  try {
    await request();
    Global.showMessage(success, "success");
  } catch (err) {
    Global.showMessage(err.message, "error");
  }
  load();
}

function card(u) {
  const badges = [];
  if (u.is_admin) badges.push(Global.el("span", { class: "item-badge item-badge-accent", text: "Administrator" }));
  if (u.status === "removed") badges.push(Global.el("span", { class: "item-badge item-badge-muted", text: "Removed" }));
  const title = Global.el("div", {}, [Global.el("strong", { text: u.email + " " }), ...badges]);

  // Fall back to the system (the server's) Anthropic key, for someone who has no key of their own; usage so you can see what it costs.
  const info = [title];
  if (u.status === "active" && !u.is_admin) {
    const box = Global.el("input", { type: "checkbox", id: `system-key-${u.id}` });
    box.checked = u.system_key;
    box.addEventListener("change", () => {
      box.disabled = true;
      act(box, () => send(`/${u.id}/system-key`, "PUT", { allowed: box.checked }), box.checked ? `${u.email} can now fall back to the system key.` : `${u.email} can no longer use the system key.`);
    });
    info.push(Global.el("label", { class: "field-hint", for: `system-key-${u.id}` }, [box, " Can fall back to the system key"]));
  }
  if (u.system_key || u.runs_this_month) {
    info.push(Global.el("div", { class: "field-hint", text: `${u.runs_this_month} AI run${u.runs_this_month === 1 ? "" : "s"} on the system key this month, about $${u.cost_this_month.toFixed(2)}` }));
  }

  const actions = [];
  if (u.status === "removed") {
    const del = Global.el("button", { type: "button", class: "danger-btn", text: "Delete their data" });
    del.addEventListener("click", () => {
      if (!confirm(`Permanently delete everything ${u.email} owns?\n\nEvery resume and access code of theirs is erased. This can't be undone. Their email stays here as removed.`)) return;
      act(del, () => send(`/${u.id}/data`, "DELETE"), `Deleted what ${u.email} owned.`);
    });
    actions.push(del);
  }
  return Global.el("div", { class: "request-card" }, [
    Global.el("div", { class: "request-info" }, info),
    Global.el("div", { class: "request-actions" }, actions),
  ]);
}

async function load() {
  let users;
  try {
    users = await Global.withLoading(activeEl, send("", "GET"));
  } catch (err) {
    activeEl.replaceChildren(Global.el("p", { class: "field-hint", text: err.message }));
    return;
  }
  const active = users.filter((u) => u.status === "active");
  const removed = users.filter((u) => u.status === "removed");
  activeEl.replaceChildren(
    ...(active.length ? active.map(card) : [Global.el("p", { class: "field-hint", text: "Nobody but you has access yet." })])
  );
  removedEl.classList.toggle("hidden", removed.length === 0);
  removedList.replaceChildren(...removed.map(card));
}

load();
