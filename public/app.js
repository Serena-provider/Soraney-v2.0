let D,
  T,
  S = {},
  token = null,
  name = null,
  page = "home",
  run = null;
const $ = (x) => document.getElementById(x),
  v = $("view"),
  esc = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  plain = (x) =>
    String(x)
      .replace(/<rt>.*?<\/rt>/g, "")
      .replace(/<[^>]+>/g, ""),
  shuffle = (a) => {
    const items = [...a];
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  };
const icon = (body) => `<svg viewBox="0 0 36 36" aria-hidden="true">${body}</svg>`;
const tabs = [
  ["home", icon('<path d="M6 17 18 7l12 10v15H6z" fill="#ffc93c"/><path d="M3 18 18 5l15 13" fill="none" stroke="#ef5b5b" stroke-width="4" stroke-linecap="round"/><rect x="14" y="21" width="8" height="11" rx="3" fill="#8a5a3c"/>'), "Học"],
  ["kanji", icon('<text x="18" y="30" font-size="32" font-weight="800" text-anchor="middle" fill="#30befb">あ</text>'), "Chữ viết"],
  ["review", icon('<path d="M8 18h20" stroke="#9fb4c2" stroke-width="5"/><g fill="#30befb"><rect x="3" y="9" width="7" height="18" rx="3"/><rect x="26" y="9" width="7" height="18" rx="3"/></g>'), "Ôn tập"],
  ["rank", icon('<path d="M10 5h16v9a8 8 0 0 1-16 0z" fill="#ffc93c"/><path d="M10 8H4c0 6 3 8 7 8M26 8h6c0 6-3 8-7 8M18 21v8M11 31h14" fill="none" stroke="#e8a317" stroke-width="3" stroke-linecap="round"/>'), "Thi đấu"],
  ["quest", icon('<rect x="5" y="14" width="26" height="18" rx="3" fill="#f28ab2"/><rect x="3" y="10" width="30" height="7" rx="2" fill="#ffa8c9"/><path d="M18 10v22M18 10C8 10 9 1 18 10c9-9 10 0 0 0" fill="none" stroke="#ffc93c" stroke-width="3"/>'), "Nhiệm vụ"],
  ["progress", icon('<path d="M9 30a8 8 0 0 1-1-16 11 11 0 0 1 20 0 8 8 0 0 1-1 16z" fill="#8fd0f5"/><g fill="#183558"><circle cx="14" cy="21" r="2"/><circle cx="22" cy="21" r="2"/></g><path d="M15 25q3 3 6 0" fill="none" stroke="#183558" stroke-width="2" stroke-linecap="round"/>'), "Hồ sơ"],
];
const gear = icon('<g fill="none" stroke="currentColor"><circle cx="18" cy="18" r="12" stroke-width="5" stroke-dasharray="4.7 4.7"/><circle cx="18" cy="18" r="7" stroke-width="5"/></g>');
const flame = icon('<path d="M18 3c1 7 9 10 9 19a9 9 0 0 1-18 0c0-5 3-7 4-11 2 2 3 3 4 5 1-4 1-8 1-13z" fill="#ff9f2e"/><path d="M18 18c3 3 5 5 5 8a5 5 0 0 1-10 0c0-3 3-5 5-8z" fill="#ffd45e"/>'),
  gem = icon('<path d="M10 5h16l7 9-15 18L3 14z" fill="#37b8ff"/><path d="M3 14h30M13 14l5 18 5-18M10 5l3 9 5-9 5 9 3-9" fill="none" stroke="#bdeaff" stroke-width="2" stroke-linejoin="round"/>'),
  flag = icon('<rect x="2" y="7" width="32" height="22" rx="4" fill="#fff"/><circle cx="18" cy="18" r="6.5" fill="#e8534f"/>'),
  bolt = icon('<path d="M21 2 7 21h9l-2 13 15-20h-9z" fill="#ffc93c"/>');
function settings() {
  v.innerHTML = `<div class="topline"><button class="plain" onclick="go('progress')" aria-label="Quay lại">←</button><h2>Cài đặt</h2><span></span></div>
<button class="setting" onclick="toggle()">Đổi giao diện sáng / tối</button>
<button class="setting out" onclick="logout()">${demo ? "Về màn hình đầu" : "Đăng xuất"}</button>`;
}
function defaults() {
  S = { xp: 0, done: {}, wrong: {}, skills: {}, events: [], ...S };
}
const sb = window.sb,
  html = window.soraneyHtml,
  fetchJson = window.soraneyFetchJson;
let uid = null,
  queue = Promise.resolve(),
  revision = 0,
  dirty = false,
  saveError = "",
  leaving = false;
async function scores(group = null) {
  const { data, error } = await sb.rpc("soraney_scores", {
    requested_group: group,
  });
  if (error) throw error;
  return data || [];
}
function showSync() {
  const status = $("sync");
  status.replaceChildren();
  status.textContent = saveError || (dirty ? "Đang đồng bộ…" : "");
  if (saveError && !saveError.includes("thiết bị khác")) {
    const retry = document.createElement("button");
    retry.textContent = "Thử lại";
    retry.onclick = () => save();
    status.append(retry);
  }
}
function save() {
  if (demo) {
    try {
      storage["sora-demo"] = JSON.stringify(S);
    } catch {
      $("sync").textContent = "Không lưu được tiến độ trên máy này.";
    }
    return;
  }
  if (!uid || leaving) return;
  const owner = uid;
  const snapshot = structuredClone(S);
  dirty = true;
  saveError = "";
  showSync();
  const pending = queue.then(async () => {
    if (uid !== owner) return;
    const { data, error } = await sb.rpc("soraney_save_progress", {
      expected_revision: revision,
      new_state: snapshot,
      new_display_name: name,
    });
    if (error) throw error;
    if (data === null)
      throw Error(
        "Tiến độ đã thay đổi trên thiết bị khác. Tải lại trang để lấy bản mới.",
      );
    revision = Number(data);
  });
  const handled = pending.then(
    () => {
      if (queue === handled) {
        dirty = false;
        saveError = "";
        showSync();
      }
    },
    (error) => {
      if (queue === handled) {
        saveError = error.message?.includes("thiết bị khác")
          ? error.message
          : "Chưa đồng bộ được tiến độ.";
        showSync();
      }
    },
  );
  queue = handled;
}
window.addEventListener("beforeunload", (event) => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = "";
  }
});
function theme() {
  document.body.classList.toggle("dark", storage.theme === "dark");
}
function toggle() {
  storage.theme = document.body.classList.contains("dark") ? "light" : "dark";
  theme();
}
function go(p) {
  document.body.classList.remove("focus");
  run = null;
  page = p;
  render();
  window.scrollTo(0, 0);
}
const demo = !!window.soraneyDemo;
const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return {};
  }
})();
let step = 0,
  answers = [],
  alphabet = 0;
const friends =
  '<img class="friends" src="/friends.png" alt="Sora và Neyo đập tay">';
const prompts = [
  ["Cậu muốn học ngôn ngữ nào?", ["🇯🇵  Tiếng Nhật  ·  日本語"]],
  [
    "Cậu biết đến Soraney từ đâu?",
    [
      "Bạn bè, gia đình",
      "Mạng xã hội",
      "Tìm kiếm trên mạng",
      "Nguồn khác",
      "Bỏ qua",
    ],
  ],
  [
    "Cậu đã học tiếng Nhật đến đâu rồi?",
    [
      "Tớ mới bắt đầu",
      "Tớ đọc được bảng chữ cái",
      "Tớ nói được vài câu đơn giản",
      "Tớ đã học hết N5",
      "Tớ đang ôn N4",
    ],
  ],
  [
    "Cậu học tiếng Nhật để làm gì?",
    [
      "💬  Giao tiếp hằng ngày",
      "🎓  Thi JLPT",
      "💼  Làm việc",
      "✈️  Du lịch",
      "🎧  Nghe nhạc, xem phim",
    ],
    true,
  ],
  [
    "Cậu muốn tập trung vào phần nào?",
    ["Chữ viết", "Từ vựng", "Ngữ pháp", "Nghe và nói", "Đọc hiểu"],
    true,
  ],
  [
    "Mỗi ngày mình học bao lâu nhỉ?",
    ["5 phút", "10 phút", "15 phút", "20 phút"],
  ],
  ["Cậu muốn bắt đầu từ đâu?", ["Học từ đầu", "Kiểm tra trình độ"]],
];
function login() {
  document.body.classList.add("focus", "welcome");
  v.innerHTML = `<div class="tools"><button aria-label="Đổi giao diện" onclick="toggle()">◐</button></div>
 <div class="hero"><div class="logo">Soraney~</div><div class="tag">Learn together. Fly higher.</div>
 ${friends}<div class="actions"><button class="primary" onclick="intro(1)">Bắt đầu ngay</button>
 <button onclick="access(false)">${demo ? "Tiếp tục trên máy này" : "Tớ đã có tài khoản"}</button></div></div>`;
}
function intro(n) {
  step = n;
  window.scrollTo(0, 0);
  document.body.classList.remove("welcome");
  const k = n - 2,
    q = prompts[k],
    minutes = [5, 10, 15, 20][answers[5]?.[0]];
  const recommended = answers[2]?.[0] === 0 ? 0 : 1;
  v.innerHTML = `<div class="flow"><div class="row"><button aria-label="Quay lại" onclick="${n === 1 ? "login()" : "intro(" + (n - 1) + ")"}">←</button><div class="track"><i style="width:${n * 12.5}%"></i></div><small>${n === 1 ? "" : k + 1 + "/7"}</small></div>
 ${
   n === 1
     ? `<div class="greet"><div class="speech">Chào cậu! Tụi tớ là Sora và Neyo.<br>Cùng trả lời 7 câu hỏi để chọn bài đầu tiên nhé!</div>${friends}</div>`
     : `<div class="ask">${friends}<h2 class="speech">${q[0]}</h2></div>
 ${q[2] ? '<p class="mut">Có thể chọn nhiều mục</p>' : ""}
 ${k === 6 ? "<p>Với " + minutes + " phút mỗi ngày, tuần này mình sẽ có <strong>" + minutes * 7 + " phút</strong> học tiếng Nhật.</p>" : ""}
 ${q[1].map((label, i) => `<button class="option choice" aria-pressed="${answers[k]?.includes(i) || false}" onclick="choose(${i})"><span>${label}${k === 6 ? `<small>${i ? "Làm đề N5–N4 · " + T.Q.length + " câu" : "Làm quen với あ・い・う・え・お"}</small>` : ""}</span>${k === 6 && i === recommended ? "<small>Đề xuất</small>" : k === 5 ? "<small>" + ["Nhẹ nhàng", "Đều đặn", "Tập trung", "Tăng tốc"][i] + "</small>" : "<b></b>"}</button>`).join("")}`
 }
 <footer><button id="forward" class="primary" ${q && !answers[k]?.length ? "disabled" : ""} onclick="${n === 8 ? "access(true)" : "intro(" + (n + 1) + ")"}">${n === 7 ? "Tớ quyết tâm" : n === 8 ? "Bắt đầu" : "Tiếp tục"}</button></footer></div>`;
}
function choose(i) {
  const k = step - 2,
    a = answers[k] || [];
  answers[k] = prompts[k][2]
    ? a.includes(i)
      ? a.filter((x) => x !== i)
      : [...a, i]
    : [i];
  document
    .querySelectorAll(".choice")
    .forEach((b, j) => b.setAttribute("aria-pressed", answers[k].includes(j)));
  $("forward").disabled = !answers[k].length;
}
let registering = false;
function access(create) {
  registering = create;
  document.body.classList.remove("welcome");
  if (demo) {
    const cached = storage["sora-demo"];
    if (!create && !cached) {
      v.innerHTML =
        '<div class="flow"><h2>Chưa có bài học đã lưu</h2><button class="primary" onclick="intro(1)">Làm quen với Sora</button></div>';
      return;
    }
    if (create && cached && !confirm("Thay thế tiến độ chạy thử trên máy này?"))
      return;
    S = create ? {} : JSON.parse(cached);
    name = "Bạn của Sora";
    token = true;
    defaults();
    return enter(create);
  }
  v.innerHTML = `<div class="flow"><button onclick="${create ? "intro(8)" : "login()"}">← Quay lại</button><form class="card" id="login-form"><h2>${create ? "Lưu lộ trình của cậu" : "Chào mừng cậu trở lại!"}</h2>
 <label>Email<input id="nm" type="email" autocomplete="email" required></label>
 <label>Mật khẩu<input id="pw" type="password" autocomplete="${create ? "new" : "current"}-password" minlength="6" required></label>
 <button class="primary">${create ? "Tạo tài khoản" : "Đăng nhập"}</button><p id="err" role="status"></p></form></div>`;
  $("login-form").onsubmit = (e) => {
    e.preventDefault();
    sign(create);
  };
}
function verify(email) {
  v.innerHTML =
    '<form class="flow" id="otp"><button type="button" onclick="access(true)">← Quay lại</button><h2>Xác thực email</h2><p>Nhập mã 6 số gửi đến ' +
    esc(email) +
    '. Nếu nhận được liên kết, hãy mở liên kết rồi đăng nhập.</p><input required aria-label="Mã xác thực" autocomplete="one-time-code" inputmode="numeric" maxlength="6" pattern="[0-9]{6}"><button class="primary">Xác nhận</button><button type="button" id="resend">Gửi lại mã</button><p role="status" id="err"></p></form>';
  const form = $("otp"),
    status = $("err");
  async function submit(resend) {
    form.querySelectorAll("button").forEach((b) => (b.disabled = true));
    try {
      const { data, error } = await (resend
        ? sb.auth.resend({ type: "signup", email })
        : sb.auth.verifyOtp({
            email,
            token: form.querySelector("input").value,
            type: "signup",
          }));
      if (error) throw error;
      if (resend) status.textContent = "Đã yêu cầu gửi lại mã.";
      else if (data.session) await loadUser(data.user);
      else status.textContent = "Hãy đăng nhập lại.";
    } catch (e) {
      status.textContent = e.message;
    } finally {
      form.querySelectorAll("button").forEach((b) => (b.disabled = false));
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    submit(false);
  };
  $("resend").onclick = () => submit(true);
}
function enter(fresh) {
  document.body.classList.remove("welcome", "focus");
  if (fresh) {
    S.plan = prompts.map((p, i) => answers[i].map((j) => p[1][j]));
    S.placed = answers[6][0] === 0;
    S.level = "N5";
    save();
  }
  registering = false;
  answers = [];
  render();
  if (fresh) S.placed ? lesson("intro0") : placement();
}
const hira =
  "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもや ゆ よらりるれろわ   をん";
const roma =
  "a i u e o ka ki ku ke ko sa shi su se so ta chi tsu te to na ni nu ne no ha hi fu he ho ma mi mu me mo ya - yu - yo ra ri ru re ro wa - - - wo n".split(
    " ",
  );
const glyph = (i, a) =>
  a ? String.fromCharCode(hira.charCodeAt(i) + 96) : hira[i];
function foundations(d) {
  d.GS[0] = { t: "N5  •  はじめに", v: "Những bước đầu tiên" };
  d.ORDER.unshift(0);
  const lessons = [
    ["Năm nguyên âm", "あ:a い:i う:u え:e お:o"],
    ["Hàng K", "か:ka き:ki く:ku け:ke こ:ko"],
    ["Hàng S", "さ:sa し:shi す:su せ:se そ:so"],
    [
      "Chào hỏi",
      "こんにちは:Xin_chào ありがとう:Cảm_ơn おやすみ:Chúc_ngủ_ngon またね:Hẹn_gặp_lại",
    ],
    ["Số đếm", "一:Một 二:Hai 三:Ba 四:Bốn 五:Năm"],
    [
      "Ở lớp học",
      "本:Sách 先生:Giáo_viên 学生:Học_sinh,_sinh_viên 学校:Trường_học",
    ],
    ["Đồ ăn và thức uống", "水:Nước ごはん:Cơm お茶:Trà りんご:Táo"],
  ];
  d.U.unshift(
    ...lessons.map(([v, str], i) => {
      const pairs = str
        .split(" ")
        .map((x) => x.replaceAll("_", " ").split(":"));
      return {
        v,
        id: "intro" + i,
        g: 0,
        s: "N5 · Bài " + (i + 1),
        p: pairs.map(([x, y]) => x + "　·　" + y),
        q: pairs.map(([x, y], j) => ({
          q: x,
          id: "intro" + i + "-" + j,
          s: "V",
          o: [y, ...pairs.map((p) => p[1]).filter((z) => z !== y)],
        })),
      };
    }),
  );
}
function letters(a) {
  alphabet = a;
  const bar =
    '<div class="letters">' +
    ["Hiragana", "Katakana", "Kanji"]
      .map(
        (x, i) =>
          `<button aria-pressed="${a === i}" onclick="letters(${i})">${x}</button>`,
      )
      .join("") +
    "</div>";
  if (a === 2) {
    page = "kanji";
    render();
    return;
  }
  v.innerHTML =
    bar +
    '<h2>Chạm vào chữ để nghe</h2><button class="primary" onclick="drill()">Luyện 5 chữ</button><div class="kana">' +
    [...hira]
      .map((x, i) =>
        x === " "
          ? "<span></span>"
          : `<button onclick="say(['${glyph(i, a)}'])">${glyph(i, a)}<small>${roma[i]}</small></button>`,
      )
      .join("") +
    "</div>";
}
function drill() {
  const sounds = roma.filter((x) => x !== "-");
  start(
    shuffle(roma.map((_, i) => i).filter((i) => roma[i] !== "-"))
      .slice(0, 5)
      .map((i) => ({
        id: "kana" + alphabet + "-" + i,
        skill: alphabet ? "Katakana" : "Hiragana",
        q: glyph(i, alphabet),
        o: [
          roma[i],
          ...shuffle(sounds.filter((x) => x !== roma[i])).slice(0, 3),
        ],
      })),
    "kana",
  );
}
function todayXP() {
  return S.events
    .filter((e) => e.date === day())
    .reduce((n, e) => n + Number(e.xp), 0);
}
function streak() {
  const dates = new Set(S.events.map((e) => e.date)),
    now = new Date(day());
  if (!dates.has(day())) now.setUTCDate(now.getUTCDate() - 1);
  let n = 0;
  while (dates.has(now.toISOString().slice(0, 10))) {
    n++;
    now.setUTCDate(now.getUTCDate() - 1);
  }
  return n;
}
function quests() {
  const xp = todayXP();
  v.innerHTML =
    `<div class="banner duo purple">${friends}<h2>Chào mừng quay lại!</h2>Hoàn thành nhiệm vụ để nhận thưởng nhé!</div><h2>Nhiệm vụ hằng ngày</h2>` +
    [10, 50, 100]
      .map(
        (goal, i) =>
          `<div class="card"><div class="qrow">${bolt}<div><b>${["Khởi động", "Tăng tốc", "Về đích"][i]}</b><div class="track"><i style="width:${Math.min(100, (xp / goal) * 100)}%"></i></div><small>${Math.min(xp, goal)} / ${goal} XP</small></div></div></div>`,
      )
      .join("") +
    '<button class="primary" onclick="go(\'home\')">Vào học</button>';
}
function roadmap() {
  const order =
    S.level === "N3"
      ? [...D.ORDER.filter((x) => x > 1), 1, 0]
      : S.level === "N4"
        ? [1, ...D.ORDER.filter((x) => x > 1), 0]
        : D.ORDER;
  let active = false;
  v.innerHTML = order
    .map((g) => {
      const units = D.U.filter((x) => x.g === g);
      if (!units.length) return "";
      return `<div class="banner"><small>${esc(D.GS[g].t)}</small><h2>${esc(D.GS[g].v)}</h2></div><div class="path">${units
        .map((u, i) => {
          const current = !active && !S.done[u.id];
          if (current) active = true;
          return `<div class="stop" style="left:${-Math.sin(i * 1.25) * 17}%">${current ? '<span class="bubble">HỌC NGAY</span>' : ""}<button class="node ${S.done[u.id] ? "done" : current ? "" : "future"}" data-lesson="${esc(u.id)}" onclick="lesson(this.dataset.lesson)" aria-label="${esc(u.v || u.n)}">${S.done[u.id] ? "✓" : "★"}</button><small>${esc(u.v || u.n)}</small></div>`;
        })
        .join("")}${friends}</div>`;
    })
    .join("");
}
async function loadUser(user) {
  const { data, error } = await sb
    .from("learning")
    .select("state,display_name,revision")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw error;
  await refreshCatalog();
  uid = user.id;
  revision = Number(data?.revision || 0);
  token = true;
  page = "home";
  run = null;
  S = data?.state || {};
  name =
    data?.display_name || user.email?.split("@")[0].slice(0, 200) || "Học viên";
  defaults();
  enter(registering && !data?.state?.placed && !S.plan);
}
async function sign(register) {
  const form = $("login-form"),
    status = $("err");
  const buttons = form.querySelectorAll("button");
  buttons.forEach((button) => (button.disabled = true));
  status.textContent = "Đang xử lý…";
  try {
    let email = $("nm").value.trim(),
      password = $("pw").value;
    let { data, error } = await (register
      ? sb.auth.signUp({ email, password })
      : sb.auth.signInWithPassword({ email, password }));
    if (error) throw error;
    if (!data.session) {
      verify(email);
      return;
    }
    await loadUser(data.user);
  } catch (e) {
    status.textContent = e.message || "Không đăng nhập được.";
  } finally {
    buttons.forEach((button) => (button.disabled = false));
  }
}
async function logout() {
  if (demo) {
    location.reload();
    return;
  }
  if (leaving) return;
  leaving = true;
  try {
    await queue;
    if (dirty && !confirm("Tiến độ chưa đồng bộ. Bạn vẫn muốn đăng xuất?"))
      return;
    const { error } = await sb.auth.signOut();
    if (error) {
      alert("Chưa đăng xuất được. Hãy thử lại.");
      return;
    }
    token = null;
    uid = null;
    S = {};
    dirty = false;
    saveError = "";
    page = "home";
    run = null;
    defaults();
    showSync();
    render();
  } finally {
    leaving = false;
  }
}
function render() {
  $("nav").innerHTML = tabs
    .map(
      ([p, i, t]) =>
        `<button class="${page === p || (page === "group" && p === "rank") ? "active" : ""}" onclick="go('${p}')" aria-label="${t}" title="${t}">${i}</button>`,
    )
    .join("");
  $("stats").innerHTML =
    `<span class="st" title="Tiếng Nhật">${flag}</span><span class="st" title="Chuỗi ngày">${flame}${streak()}</span><span class="st gem" title="XP">${gem}${Number(S.xp) || 0}</span>`;
  $("side").innerHTML =
    `<div class="card">${friends}<p class="mut">Mục tiêu hôm nay: 100 XP</p><div class="track"><i style="width:${Math.min(
      100,
      S.events.filter((e) => e.date === day()).reduce((a, e) => a + e.xp, 0),
    )}%"></i></div></div>`;
  if (!token) return login();
  if (!S.placed && page !== "progress") {
    v.innerHTML = `<div class="banner"><h2>Kiểm tra đầu vào N5–N4</h2>${T.Q.length} câu · 4 kỹ năng</div><div class="card">Hãy chọn Không biết nếu chưa chắc chắn. Kết quả dùng để gợi ý lộ trình, không phải chứng chỉ JLPT.<button class="primary" onclick="placement()">Bắt đầu kiểm tra</button><button onclick="fromZero()">Học từ đầu</button></div>`;
    return;
  }
  if (page === "home") {
    roadmap();
  } else if (page === "quest") {
    quests();
  } else if (page === "kanji" && alphabet !== 2) {
    letters(alphabet);
  } else if (page === "kanji") {
    let q = T.Q.filter((q) => ["漢字読み", "表記"].includes(q.t));
    v.innerHTML =
      '<h2>漢字 · Chữ Hán</h2><button class="primary" onclick="start(kanji(),\'kanji\')">Luyện chữ Hán</button>' +
      q
        .map(
          (x) =>
            `<div class="card">${html(x.q)}<p class="mut">${esc(x.o[0])}</p></div>`,
        )
        .join("");
    v.insertAdjacentHTML(
      "afterbegin",
      '<div class="letters"><button onclick="letters(0)">Hiragana</button><button onclick="letters(1)">Katakana</button><button aria-pressed="true">Kanji</button></div>',
    );
  } else if (page === "review") {
    const rc = (t, d, f, b) => `<div class="card big"><h3>${t}</h3><p class="mut">${d}</p><button class="primary" onclick="${f}">${b}</button></div>`;
    v.innerHTML = "<h2>Ôn tập hôm nay</h2>" + rc("Lỗi sai", `${Object.keys(S.wrong).length} câu cần cải thiện`, "start(Object.values(S.wrong),'review')", "Ôn lại") + rc("Luyện nói", "Nói theo mẫu và nghe lại giọng của cậu", "speaking()", "Bắt đầu nói") + rc("Luyện nghe", "Nghe câu tiếng Nhật rồi chọn đáp án", "listening()", "Bắt đầu nghe");
  } else if (page === "progress") {
    v.innerHTML =
      `<div class="topline"><span></span><h2>Hồ sơ</h2><button class="plain" onclick="settings()" aria-label="Cài đặt">${gear}</button></div><div class="banner duo">${friends}<h2>${esc(name)}</h2>${esc(S.level)} · ${Number(S.xp)} XP<br>${esc(S.plan?.[5]?.[0] || "")} ${S.plan ? "/ ngày" : ""}</div>` +
      `<h2>Thống kê</h2><div class="stats2"><div class="card">${flame}<b>${streak()}</b><small>Ngày liên tiếp</small></div><div class="card">${bolt}<b>${Number(S.xp) || 0}</b><small>Tổng XP</small></div></div><h2>Tiến độ học</h2><div class="card">` +
      D.U.filter((u) => S.done[u.id]).length +
      " / " +
      D.U.length +
      " bài hoàn thành" +
      "</div>" +
      Object.entries(S.skills)
        .map(([k, a]) => {
          let p = Math.round((a[0] / a[1]) * 100);
          return `<div class="card">${esc(k)} · ${p}%<div class="track"><i style="width:${p}%"></i></div><small>${p >= 80 ? "Điểm mạnh" : p >= 60 ? "Cần cải thiện" : "Điểm yếu"} · ${Number(a[1]) || 0} lượt</small></div>`;
        })
        .join("");
  } else if (demo) {
    v.innerHTML = `<h2>Bảng xếp hạng</h2><div class="card">Điểm của cậu · ${Number(S.xp)} XP</div>Học nhóm và xếp hạng bạn bè cần kết nối Supabase.`;
  } else social();
}
const day = () =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
function normalize(q) {
  return {
    ...q,
    skill: q.s
      ? {
          V: "Chữ Hán / Từ vựng",
          G: "Ngữ pháp",
          R: "Đọc hiểu",
          L: "Nghe hiểu",
        }[q.s]
      : q.au
        ? "Nghe hiểu"
        : "Ngữ pháp",
    passage: q.p ? T.P[q.p] : null,
  };
}
function kanji() {
  return T.Q.filter((q) => ["漢字読み", "表記"].includes(q.t)).map(normalize);
}
function fromZero() {
  S.placed = true;
  S.level = "N5";
  save();
  render();
  lesson("intro0");
}
function placement() {
  start(T.Q.map(normalize), "placement");
}
function lesson(id) {
  window.scrollTo(0, 0);
  let u = D.U.find((u) => u.id === id),
    ex = D.EX[id] || {},
    qs = u.q.map(normalize);
  (ex.pairs || []).forEach(([a, b], i) =>
    qs.push({
      id: id + "pair" + i,
      q: a,
      o: [b, ...ex.pairs.filter((x) => x[0] !== a).map((x) => x[1])],
      skill: "Từ vựng",
    }),
  );
  (ex.build || []).forEach((b, i) =>
    qs.push({
      id: id + "build" + i,
      q: b.vi,
      o: [b.t.join(" "), [...b.t].reverse().join(" ")],
      v: b.v,
      skill: "Ngữ pháp",
    }),
  );
  v.innerHTML = `<div class="banner"><h2>${esc(u.v || u.n)}</h2>${esc(u.s || "")}</div>${(u.p || []).map((p) => '<div class="card">' + html(p) + "</div>").join("")}<button class="primary" id="begin">Bắt đầu bài học</button>`;
  $("begin").onclick = () => start(qs, id);
}
function start(qs, id) {
  if (!qs.length) {
    alert("Chưa có câu cần ôn.");
    return;
  }
  document.body.classList.add("focus");
  run = {
    qs: [...qs],
    id,
    i: 0,
    wrong: [],
    correct: 0,
    first: qs.length,
    retry: false,
    placementSkills: {},
  };
  question();
}
function say(text) {
  if (!window.speechSynthesis) return alert("Thiết bị chưa hỗ trợ âm thanh");
  speechSynthesis.cancel();
  for (let t of text) {
    let u = new SpeechSynthesisUtterance(t);
    u.lang = "ja-JP";
    u.rate = 0.85;
    speechSynthesis.speak(u);
  }
}
function question() {
  let r = run,
    q = r.qs[r.i];
  r.sel = null;
  r.checked = false;
  r.options = shuffle(q.o);
  v.innerHTML = `<button onclick="go('home')">✕</button><div class="track"><i style="width:${(r.i / r.qs.length) * 100}%"></i></div><p class="mut">${r.retry ? "Ôn lại lỗi sai" : q.skill} · ${r.i + 1}/${r.qs.length}</p>${q.passage ? '<div class="passage" lang="ja">' + html(q.passage) + "</div>" : ""}${q.au ? '<button id="audio">🔊 Nghe âm thanh</button>' : ""}<div class="question" lang="ja">${html(q.q)}</div>${r.options.map((o, i) => `<button class="option" id="o${i}" lang="ja" onclick="pick(${i})">${html(o)}</button>`).join("")}<button class="option" onclick="pick(-1)">Không biết</button><div id="feedback"></div><button class="primary" id="check" onclick="check()">Kiểm tra</button>`;
  if (q.au) $("audio").onclick = () => say(q.au.map((a) => a[1]));
  window.scrollTo(0, 0);
}
function pick(i) {
  if (run.checked) return;
  run.sel = i;
  document
    .querySelectorAll(".option")
    .forEach((b, j) =>
      b.classList.toggle(
        "selected",
        i === j || (i === -1 && j === run.options.length),
      ),
    );
}
function check() {
  let r = run,
    q = r.qs[r.i];
  if (r.checked) return next();
  if (r.sel === null) return;
  let ok = r.options[r.sel] === q.o[0];
  r.checked = true;
  const skills = r.id === "placement" ? r.placementSkills : S.skills;
  let a = skills[q.skill] || [0, 0];
  a[0] += Number(ok);
  a[1]++;
  skills[q.skill] = a;
  if (r.id === "placement") {
    if (ok) r.correct++;
    return next();
  }
  if (ok) {
    delete S.wrong[q.id];
    if (!r.retry) r.correct++;
  } else {
    S.wrong[q.id] = q;
    r.wrong.push(q);
  }
  save();
  $("feedback").innerHTML =
    `<div class="feedback ${ok ? "good" : "bad"}">${ok ? "Chính xác!" : "Đáp án: " + html(q.o[0])}<p>${html(q.v)}</p></div>`;
  $("check").textContent = "Tiếp tục";
}
function next() {
  let r = run;
  if (++r.i < r.qs.length) return question();
  if (r.id !== "placement" && !r.retry && r.wrong.length) {
    r.qs = r.wrong;
    r.wrong = [];
    r.i = 0;
    r.retry = true;
    return question();
  }
  if (r.id === "placement") {
    S.placed = true;
    S.placementSkills = r.placementSkills;
    S.level = r.correct / r.first >= 0.75 ? "N4" : "N5";
  } else {
    if (D.U.some((u) => u.id === r.id)) S.done[r.id] = true;
    let xp = r.correct * 10;
    S.xp = (Number(S.xp) || 0) + xp;
    S.events.push({ date: day(), xp });
  }
  save();
  window.scrollTo(0, 0);
  v.innerHTML = `<div class="card"><h2>🎉 Hoàn thành!</h2>${r.correct}/${r.first} câu đúng lần đầu<p>${
    r.id === "placement"
      ? "Gợi ý: " +
        S.level +
        " · Lộ trình tham khảo" +
        Object.entries(r.placementSkills)
          .map(
            ([k, [right, total]]) =>
              "<p>" + esc(k) + " · " + right + "/" + total + "</p>",
          )
          .join("")
      : "Các lỗi còn lại được lưu vào mục Ôn tập."
  }</p><button class="primary" onclick="go('home')">Về lộ trình</button></div>`;
  run = null;
}
function listening() {
  start(
    [...T.Q.map(normalize), ...D.U.flatMap((u) => u.q.map(normalize))].filter(
      (q) => q.au,
    ),
    "listen",
  );
}
function speaking() {
  let q = shuffle(T.Q.filter((q) => q.s === "V"))[0],
    text = plain(q.q).replace(/（　）/, plain(q.o[0]));
  v.innerHTML = `<h2>🎙 Đọc thành tiếng</h2><div class="card">${esc(text)}</div><button id="hear">Nghe mẫu</button><button id="mic">Bắt đầu nói</button><p id="speech"></p>`;
  $("hear").onclick = () => say([text]);
  $("mic").onclick = () => {
    let R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R)
      return ($("speech").textContent =
        "Trình duyệt chưa hỗ trợ nhận dạng giọng nói.");
    let a = new R();
    a.lang = "ja-JP";
    a.onresult = (e) => {
      if (!$("speech")) return;
      $("speech").textContent =
        "Nhận dạng: " +
        e.results[0][0].transcript +
        " · Hãy so sánh với câu mẫu.";
    };
    a.onerror = () => {
      if ($("speech")) $("speech").textContent = "Không nhận được âm thanh.";
    };
    try {
      a.start();
    } catch {
      if ($("speech")) $("speech").textContent = "Không khởi động được micro.";
    }
  };
}
let socialRequest = 0;
async function social() {
  if (page === "rank") {
    v.innerHTML =
      '<h2>🏆 Bảng xếp hạng</h2><button onclick="go(&quot;group&quot;)">Nhóm</button> <button onclick="ranking(7)">Tuần</button> <button onclick="ranking(30)">Tháng</button><div id="members" role="status"></div>';
    return ranking(7);
  }
  v.innerHTML =
    '<h2>Học cùng bạn bè</h2><div class="card"><label>Mã nhóm chung<input id="group" maxlength="100"></label><button class="primary" id="join-group">Tham gia / đổi nhóm</button></div><div id="members" role="status"></div>';
  $("group").value = S.group || "";
  $("join-group").onclick = () => {
    S.group = $("group").value.trim();
    save();
    social();
  };
  const target = $("members");
  if (!S.group) {
    target.textContent = "Nhập cùng mã nhóm với bạn bè.";
    return;
  }
  target.textContent = "Đang tải nhóm…";
  await queue;
  if (!target.isConnected) return;
  if (dirty) {
    target.textContent = "Hãy đồng bộ tiến độ để cập nhật nhóm.";
    return;
  }
  try {
    const rows = await scores(S.group);
    target.innerHTML =
      rows
        .map(
          (row) =>
            `<div class="card">👤 ${esc(row.name)} · ${Number(row.total_xp) || 0} XP</div>`,
        )
        .join("") || "Chưa có thành viên.";
  } catch {
    target.textContent = "Không tải được danh sách nhóm.";
  }
}
async function ranking(period) {
  const id = ++socialRequest,
    target = $("members");
  target.textContent = "Đang tải bảng điểm…";
  await queue;
  try {
    const rows = await scores();
    if (id !== socialRequest || !target.isConnected) return;
    const field = period === 7 ? "weekly_xp" : "monthly_xp";
    target.innerHTML =
      rows
        .sort((a, b) => Number(b[field]) - Number(a[field]))
        .map(
          (row, i) =>
            `<div class="card">${i + 1}. ${esc(row.name)} · ${Number(row[field]) || 0} XP</div>`,
        )
        .join("") || "Chưa có điểm.";
  } catch {
    if (id === socialRequest) target.textContent = "Không tải được bảng điểm.";
  }
}
let baseCatalog;
async function refreshCatalog() {
  const { data, error } = await sb.rpc("studio_catalog");
  D = structuredClone(baseCatalog);
  if (error) {
    console.warn("Studio catalog:", error.message);
    return;
  }
  for (const u of data || []) {
    if (!u || typeof u.id !== "string") continue;
    const i = D.U.findIndex((x) => x.id === u.id);
    if (u.hidden) {
      if (i >= 0) D.U.splice(i, 1);
      continue;
    }
    const group = Number(u.g);
    if (
      !D.ORDER.includes(group) ||
      !Array.isArray(u.q) ||
      !u.q.length ||
      u.q.some(
        (q) =>
          !q ||
          !Array.isArray(q.o) ||
          q.o.length < 2 ||
          q.o.some((o) => typeof o !== "string") ||
          (q.au != null && !Array.isArray(q.au)),
      )
    )
      continue;
    u.g = group;
    if (i >= 0) D.U[i] = u;
    else D.U.push(u);
  }
}
async function init() {
  theme();
  try {
    [baseCatalog, T] = await Promise.all(
      ["/lessons.json", "/test.json"].map(fetchJson),
    );
    foundations(baseCatalog);
    D = structuredClone(baseCatalog);
    defaults();
    if (demo) return login();
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    if (data.session) await loadUser(data.session.user);
    else render();
  } catch (e) {
    v.textContent = "Không tải được dữ liệu: " + e.message;
  }
}
init();
