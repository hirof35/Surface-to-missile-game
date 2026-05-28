# 地対空ミサイルゲーム (Surface-to-Air Missile Game)

Node.js (Express + Socket.io) と HTML5 Canvas で作られた、ブラウザで遊べるレトロ風シューティングゲームです。
<img width="1459" height="1032" alt="スクリーンショット 2026-05-28 205038" src="https://github.com/user-attachments/assets/554839dc-4ff4-458a-b987-b101ad5882d4" />

## 特徴
- **誘導ミサイルシステム**: 物理演算（三角関数）を用いた、もっさりリアルな敵追尾ロジック。
- **難易度選択**: EASY / NORMAL / HARD の3段階。
- **パーティクル演出**: 敵撃破時や被弾時にド派手な火花が散るエフェクト。
- **ボス戦**: スコア3,000点突破で、巨大爆撃機（ヘビーボマー）が出現！

## 起動方法
1. クローンまたはダウンロード後、フォルダ内でパッケージをインストール
   ```bash
   npm install
サーバーを起動

Bash
node server.js
ブラウザで http://localhost:3000 にアクセス
