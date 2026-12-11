# わけっこ API中継サーバー

アプリにAPIキーを埋め込まないための、Cloudflare Workers 上の中継サーバーです。

## セットアップ手順（初回のみ）

1. [Cloudflare](https://dash.cloudflare.com/sign-up) で無料アカウントを作成する
2. Macで Node.js が使える状態にして、wrangler をインストールする
   ```bash
   npm install -g wrangler
   wrangler login
   ```
3. この `worker/` フォルダでデプロイする
   ```bash
   cd worker
   wrangler deploy
   ```
   デプロイ後に表示されるURL（例: `https://wakekko-api.<アカウント名>.workers.dev`）を控える
4. APIキーをシークレットとして登録する（キーは画面に出力されません）
   ```bash
   wrangler secret put GOOGLE_API_KEY
   wrangler secret put ANTHROPIC_API_KEY
   ```
   それぞれ、プロンプトが出たらキーを貼り付けてEnter

## 動作確認

```bash
curl -X POST https://wakekko-api.<アカウント名>.workers.dev/claude \
  -H 'Content-Type: application/json' \
  -d '{"max_tokens":64,"messages":[{"role":"user","content":"こんにちは"}]}'
```

Claudeからの返答JSONが返ってくれば成功です。

## 注意

- APIキーはこのリポジトリにもアプリにも書かないこと
- 無料枠は1日10万リクエストまで。わけっこの規模では十分です
- 将来、読み取り回数カウント（月5回制限）や有料プラン判定をここに追加します
