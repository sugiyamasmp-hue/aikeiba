import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '競馬研究所',
  description: 'クロちゃん・チャーリー・浩之さんの3者で競馬をテーマに継続的に議論する研究所アプリ',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
