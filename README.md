# DLsite Audio Helper

![dlsite-audio-helper Version](https://img.shields.io/amo/v/dlsite-audio-helper%40kinokoroom.net?style=for-the-badge)　![Mozilla Add-on Users](https://img.shields.io/amo/users/dlsite-audio-helper%40kinokoroom.net?style=for-the-badge)

DLsiteの音声作品を聴くときに操作を簡単にするブラウザ拡張機能です。

Firefox基準で作成していますが、Chromeでも動かせるようにする予定です。

## 機能一覧

* DLSite
  * 作品ページに「上部へ戻る」ボタンを追加
* DLSite Play
  * 左右矢印キーで「音声作品」を10秒飛ばし・戻しができる。
  * 上下矢印キーで音量調整ができるようにする。
  * 作品ページの「サークルページ」リンクと「作品ページ」リンクの追加
  * ABリピート機能の追加（リピートボタンを3回ほどクリックで可能）
  * スリープタイマーの追加
  * タブの作品名を伏せる設定を追加


## 開発時の読み込み手順

### Firefox の場合
1. アドレスバーに `about:debugging#/runtime/this-firefox` を入力して開きます。
2. **「一時的なアドオンを読み込む...」** をクリックします。
3. プロジェクトルートの `manifest.json` を選択します。

### 【非推奨】Google Chrome の場合
1. アドレスバーに `chrome://extensions/` を入力して開きます。
2. 右上の **「デベロッパー モード」** をオンにします。
3. **「パッケージ化されていない拡張機能を読み込む」** をクリックします。
4. このプロジェクトのルートフォルダ（`dlsite-audio-extension`）を選択します。

## LICENSE
このリポジトリのライセンスは、[GNU General Public License v3.0](https://www.gnu.org/licenses/gpl-3.0.html)です。
