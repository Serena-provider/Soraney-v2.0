"use client";

import { useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { fetchJson, getSupabase } from "../supabase";

type Question = {
  id: string;
  q: string;
  o: string[];
  v?: string;
  au?: [string, string][] | null;
  s?: "V" | "G" | "R" | "L";
  p?: string | null;
};
type Lesson = {
  id: string;
  v: string;
  n: string;
  s: string;
  g: number;
  p: string[];
  q: Question[];
  hidden?: boolean;
};
type StudioRow = {
  id: string;
  draft: Lesson;
  published: Lesson | null;
  revision: number;
};
type Groups = Record<string, { v: string }>;
type Role = "admin" | "teacher";

const newQuestion = (): Question => ({
  id: crypto.randomUUID(),
  q: "",
  o: ["", "", "", ""],
  v: "",
  s: "G",
});
const newLesson = (): Lesson => ({
  id: "custom-" + crypto.randomUUID(),
  v: "",
  n: "",
  s: "",
  g: 1,
  p: [],
  q: [newQuestion()],
});
const errorMessage = (error: unknown) =>
  typeof error === "object" && error !== null && "message" in error
    ? String(error.message)
    : "Đã xảy ra lỗi.";

function validate(draft: Lesson, groups: Groups) {
  if (
    !draft ||
    !/^[-a-zA-Z0-9_]{1,100}$/.test(draft.id) ||
    typeof draft.v !== "string" ||
    !draft.v.trim() ||
    !groups[draft.g] ||
    !Array.isArray(draft.p) ||
    draft.p.some((text) => typeof text !== "string") ||
    !Array.isArray(draft.q) ||
    !draft.q.length
  ) {
    throw Error("Kiểm tra mã bài, tiêu đề, chủ đề và nội dung.");
  }
  const ids = new Set<string>();
  for (const q of draft.q) {
    if (
      !q ||
      typeof q.id !== "string" ||
      !q.id.trim() ||
      ids.has(q.id) ||
      typeof q.q !== "string" ||
      !q.q.trim() ||
      !Array.isArray(q.o) ||
      q.o.length < 2 ||
      q.o.some((o) => typeof o !== "string" || !o.trim()) ||
      new Set(q.o.map((o) => o.trim())).size !== q.o.length
    ) {
      throw Error("Kiểm tra câu hỏi, mã câu và các đáp án khác nhau.");
    }
    if (
      q.au != null &&
      (!Array.isArray(q.au) ||
        q.au.some(
          (line) =>
            !Array.isArray(line) ||
            line.length !== 2 ||
            line.some((text) => typeof text !== "string"),
        ))
    ) {
      throw Error("Dữ liệu nghe phải gồm từng cặp vai và lời thoại.");
    }
    if (q.s != null && !["V", "G", "R", "L"].includes(q.s)) {
      throw Error("Mã kỹ năng phải là V, G, R hoặc L.");
    }
    ids.add(q.id);
  }
  return { ...draft, v: draft.v.trim(), n: draft.n || draft.v };
}

export default function Studio() {
  const [role, setRole] = useState<Role>();
  const [rows, setRows] = useState<StudioRow[]>([]);
  const [base, setBase] = useState<Lesson[]>([]);
  const [groups, setGroups] = useState<Groups>({});
  const [draft, setDraft] = useState<Lesson>();
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState("Đang kiểm tra quyền…");
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let disposed = false;
    async function load() {
      try {
        const db = getSupabase();
        const { data: session, error: sessionError } =
          await db.auth.getSession();
        if (sessionError) throw sessionError;
        if (!session.session) throw Error("Hãy đăng nhập tại trang học trước.");
        const { data: user, error: userError } = await db.auth.getUser();
        if (userError) throw userError;
        const { data: grant, error: roleError } = await db
          .from("studio_roles")
          .select("role")
          .eq("id", user.user.id)
          .maybeSingle();
        if (roleError) throw roleError;
        if (!grant) throw Error("Tài khoản chưa có quyền Studio.");
        const [catalog, stored] = await Promise.all([
          fetchJson("/lessons.json") as Promise<{ U: Lesson[]; GS: Groups }>,
          db.from("studio_lessons").select("id,draft,published,revision"),
        ]);
        if (stored.error) throw stored.error;
        if (disposed) return;
        setBase(catalog.U);
        setGroups(catalog.GS);
        setRows(stored.data);
        setRole(grant.role);
        setMessage("");
      } catch (error) {
        if (!disposed) setMessage(errorMessage(error));
      }
    }
    void load();
    return () => {
      disposed = true;
    };
  }, []);

  const teachOnly = role === "teacher";
  const rowById = new Map(rows.map((row) => [row.id, row]));
  const catalog = [
    ...base.map((lesson) => rowById.get(lesson.id)?.draft || lesson),
    ...rows
      .filter((row) => !base.some((lesson) => lesson.id === row.id))
      .map((row) => row.draft),
  ];
  function open(lesson: Lesson) {
    setDraft(structuredClone(lesson));
    setRevision(rowById.get(lesson.id)?.revision ?? 0);
    setPreview(false);
    setMessage("");
  }
  function edit(patch: Partial<Lesson>) {
    setDraft((current) => current && { ...current, ...patch });
  }
  function editQuestion(id: string, patch: Partial<Question>) {
    setDraft(
      (current) =>
        current && {
          ...current,
          q: current.q.map((q) => (q.id === id ? { ...q, ...patch } : q)),
        },
    );
  }
  async function save(publish: boolean) {
    if (!draft || saving) return;
    setSaving(true);
    try {
      const lesson = validate(draft, groups);
      const { data, error } = await getSupabase().rpc("soraney_save_lesson", {
        lesson,
        publish_now: publish,
        expected_revision: revision,
      });
      if (error) throw error;
      if (data == null)
        throw Error(
          "Bài đã đổi ở một phiên khác. Giữ lại phần bạn đang soạn trước khi tải lại trang.",
        );
      const nextRevision = Number(data);
      setRevision(nextRevision);
      setRows((current) => [
        ...current.filter((row) => row.id !== lesson.id),
        {
          id: lesson.id,
          revision: nextRevision,
          draft: lesson,
          published: publish
            ? lesson
            : (current.find((row) => row.id === lesson.id)?.published ?? null),
        },
      ]);
      setMessage(
        publish
          ? "Đã xuất bản. Học viên tải lại trang để xem bài."
          : "Đã lưu bản nháp.",
      );
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }
  async function importLesson(file: File) {
    try {
      const lesson = validate(JSON.parse(await file.text()), groups);
      open(lesson);
    } catch (error) {
      setMessage(errorMessage(error));
    }
  }

  return (
    <div className="studio">
      <a href="/">← Soraney</a>
      <div className="banner">
        <h1>Studio</h1>
        {role === "admin"
          ? "Quản trị viên"
          : role === "teacher"
            ? "Giáo viên"
            : "Quản trị nội dung"}
      </div>
      <p role="status">{message}</p>
      {role && (
        <>
          <div className="card">
            <h2>Kho bài học · {catalog.length}</h2>
            {!teachOnly && (
              <button disabled={saving} onClick={() => open(newLesson())}>
                ＋ Tạo bài học
              </button>
            )}
            <div className="studio-list">
              {catalog.map((lesson) => (
                <button
                  key={lesson.id}
                  disabled={saving}
                  onClick={() => open(lesson)}
                >
                  {lesson.v || lesson.n} ·{" "}
                  {rowById.get(lesson.id)?.published
                    ? "Đã xuất bản"
                    : rowById.has(lesson.id)
                      ? "Bản nháp"
                      : "Bài gốc"}
                </button>
              ))}
            </div>
          </div>
          {draft && (
            <div className="card">
              <h2>{teachOnly ? "Nội dung bài học" : "Biên tập bài học"}</h2>
              <fieldset disabled={teachOnly || saving}>
                <label>
                  Tên bài
                  <input
                    value={draft.v}
                    onChange={(e) => edit({ v: e.target.value })}
                  />
                </label>
                <label>
                  Tên tiếng Nhật
                  <input
                    lang="ja"
                    value={draft.n ?? ""}
                    onChange={(e) => edit({ n: e.target.value })}
                  />
                </label>
                <label>
                  Mô tả
                  <input
                    value={draft.s ?? ""}
                    onChange={(e) => edit({ s: e.target.value })}
                  />
                </label>
                <label>
                  Chủ đề
                  <select
                    value={draft.g}
                    onChange={(e) => edit({ g: Number(e.target.value) })}
                  >
                    {Object.entries(groups).map(([id, group]) => (
                      <option key={id} value={id}>
                        {group.v}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Kiến thức (mỗi dòng một mục)
                  <textarea
                    value={draft.p.join("\n")}
                    onChange={(e) => edit({ p: e.target.value.split("\n") })}
                  />
                </label>
                {draft.q.map((q, i) => (
                  <div className="card" key={q.id}>
                    <label>
                      Câu {i + 1}
                      <input
                        lang="ja"
                        value={q.q}
                        onChange={(e) =>
                          editQuestion(q.id, { q: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Kỹ năng
                      <select
                        value={q.s ?? (q.au ? "L" : "G")}
                        onChange={(e) =>
                          editQuestion(q.id, {
                            s: e.target.value as Question["s"],
                          })
                        }
                      >
                        <option value="V">Chữ Hán / Từ vựng</option>
                        <option value="G">Ngữ pháp</option>
                        <option value="R">Đọc hiểu</option>
                        <option value="L">Nghe hiểu</option>
                      </select>
                    </label>
                    {q.au && (
                      <p>Câu này có hội thoại được giữ nguyên khi lưu.</p>
                    )}
                    {q.o.map((option, index) => (
                      <label key={index}>
                        {index === 0 ? "Đáp án đúng" : `Đáp án nhiễu ${index}`}
                        <input
                          value={option}
                          onChange={(e) =>
                            editQuestion(q.id, {
                              o: q.o.map((value, j) =>
                                j === index ? e.target.value : value,
                              ),
                            })
                          }
                        />
                      </label>
                    ))}
                    <label>
                      Giải thích
                      <input
                        value={q.v ?? ""}
                        onChange={(e) =>
                          editQuestion(q.id, { v: e.target.value })
                        }
                      />
                    </label>
                    <button
                      onClick={() =>
                        edit({ q: draft.q.filter((item) => item.id !== q.id) })
                      }
                    >
                      Xóa câu
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => edit({ q: [...draft.q, newQuestion()] })}
                >
                  ＋ Câu hỏi
                </button>
                {!teachOnly && (
                  <label>
                    Nhập JSON bài học
                    <input
                      type="file"
                      accept=".json"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) void importLesson(file);
                      }}
                    />
                  </label>
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={!!draft.hidden}
                    onChange={(e) => edit({ hidden: e.target.checked })}
                  />
                  Ẩn bài khỏi lộ trình khi xuất bản
                </label>
              </fieldset>
              <button onClick={() => setPreview(!preview)}>
                {preview ? "Đóng bản xem trước" : "Xem trước"}
              </button>
              {preview && (
                <div className="card">
                  <h3>{draft.v}</h3>
                  {draft.p.map((text, i) => (
                    <div
                      key={i}
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(text),
                      }}
                    />
                  ))}
                  {draft.q.map((q) => (
                    <div key={q.id} lang="ja">
                      <p
                        dangerouslySetInnerHTML={{
                          __html: DOMPurify.sanitize(q.q),
                        }}
                      />
                      <p>{q.o.join(" / ")}</p>
                    </div>
                  ))}
                </div>
              )}
              {!teachOnly && (
                <>
                  <button disabled={saving} onClick={() => void save(false)}>
                    Lưu nháp
                  </button>
                  <button
                    disabled={saving}
                    className="primary"
                    onClick={() => void save(true)}
                  >
                    Xuất bản
                  </button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
