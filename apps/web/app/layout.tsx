import "@openluogu/ui/styles.css";
import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: {
    default: "OpenLuogu - 开源算法学习社区",
    template: "%s - OpenLuogu",
  },
  description:
    "可自托管的开源在线评测、算法社区、比赛、训练、网校与帮助中心。",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
