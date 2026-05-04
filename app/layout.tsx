import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '谁是卧底 - 发牌助手',
  description: '谁是卧底游戏在线发牌助手，主持人创建房间，玩家扫码加入',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        {children}
      </body>
    </html>
  );
}