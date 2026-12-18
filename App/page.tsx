"use client";

import { useEffect, useState } from "react";
import DOMPurify from "dompurify";
import { fetchJson, getSupabase } from "./supabase";

declare global {
  interface Window {
    sb: ReturnType<typeof getSupabase>;
    soraneyFetchJson: typeof fetchJson;
    soraneyHtml: (value: unknown) => string;
  }
}

export default function Home() {
  const [message, setMessage] = useState("Đang tải Soraney…");

  useEffect(() => {
    try {
      window.sb = getSupabase();
      window.soraneyFetchJson = fetchJson;
      window.soraneyHtml = (value) =>
        DOMPurify.sanitize(String(value ?? ""), {
          ALLOWED_TAGS: [
            "b",
            "br",
            "div",
            "em",
            "i",
            "p",
            "rp",
            "rt",
            "ruby",
            "span",
            "strong",
            "table",
            "tbody",
            "td",
            "th",
            "thead",
            "tr",
            "u",
          ],
          ALLOWED_ATTR: ["class", "colspan", "lang", "rowspan"],
          ALLOW_DATA_ATTR: false,
        });

      if (document.getElementById("soraney-script")) return;
      const script = document.createElement("script");
      script.id = "soraney-script";
      script.src = "/app.js";
      script.onerror = () => {
        script.remove();
        setMessage("Không tải được ứng dụng. Hãy tải lại trang.");
      };
      document.body.appendChild(script);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Không khởi tạo được Soraney.",
      );
    }
  }, []);

  return (
    <>
      <aside>
        <h1>
          Soraney~<span>Learn together. Fly higher.</span>
        </h1>
        <nav id="nav" aria-label="Điều hướng học tập" />
      </aside>
      <main>
        <header id="stats" />
        <p id="sync" className="mut" role="status" />
        <div id="view">{message}</div>
      </main>
      <section id="side" />
    </>
  );
}
