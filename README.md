# DLsite Audio Helper

DLsiteの音声作品を聴くときに操作を簡単にする、ブラウザ拡張機能です。

Firefox基準で作成していますが、Chromeでも動かせるようにする予定です。

## 開発時の読み込み手順

### Firefox の場合
1. アドレスバーに `about:debugging#/runtime/this-firefox` を入力して開きます。
2. **「一時的なアドオンを読み込む...」** をクリックします。
3. プロジェクトルートの `manifest.json` を選択します。

### Google Chrome の場合
1. アドレスバーに `chrome://extensions/` を入力して開きます。
2. 右上の **「デベロッパー モード」** をオンにします。
3. **「パッケージ化されていない拡張機能を読み込む」** をクリックします。
4. このプロジェクトのルートフォルダ（`dlsite-audio-extension`）を選択します。
