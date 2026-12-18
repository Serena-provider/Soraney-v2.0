import "@fontsource-variable/nunito";
import "./style.css";
import type { ReactNode } from "react";
export const metadata = {
  title: "Soraney | Learn together. Fly higher.",
  description: "Học tiếng Nhật cùng bạn bè",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
