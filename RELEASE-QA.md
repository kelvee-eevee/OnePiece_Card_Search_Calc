# 公開前確認（2026-12-17）

4426780 のコードをローカルの自己署名HTTPSで配信し、ChromiumのPC・スマホ相当幅で入力、停止、15行と見出しの結果を確認。Worker・計算モジュールは両方とも HTTP 200 / text/javascript。外部通信を遮断し、通常のレイアウト再現にはローカル生成のTailwind CSSを使用。CSSなしで結果欄が早期表示される問題を修正し、CSSなしの状態を再確認しました。

公開前に、配信先の `search/worker.mjs` と `search/engine.mjs` がJavaScriptとして取得できること、実機のSafari・Chrome、実際のCDNとネットワーク条件での動作を確認してください。公開ページには反映していません。
