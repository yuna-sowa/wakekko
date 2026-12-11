// わけっこ API中継サーバー（Cloudflare Workers）
//
// アプリにAPIキーを埋め込まないためのプロキシ。
//   POST /vision  … Google Cloud Vision API へ中継（キーはサーバー側で付与）
//   POST /claude  … Anthropic Claude API へ中継（キーはサーバー側で付与）
//
// 必要なシークレット（wrangler secret put で登録）:
//   GOOGLE_API_KEY   … Vision APIキー
//   ANTHROPIC_API_KEY … Claude APIキー
//
// 将来の拡張ポイント:
//   - 端末IDごとの月間読み取り回数カウント（KV）
//   - 有料プラン判定（ストアのレシート検証）
//   - 写真を直接AIに見せる高精度解析

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Device-Id',
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS_HEADERS });
    }
    if (request.method !== 'POST') {
      return jsonResponse({ error: 'method not allowed' }, 405);
    }

    const url = new URL(request.url);
    const bodyText = await request.text();

    // 大きすぎるリクエストは弾く（写真1枚分のBase64を想定）
    if (bodyText.length > 15 * 1024 * 1024) {
      return jsonResponse({ error: 'request too large' }, 413);
    }

    if (url.pathname === '/vision') {
      if (!env.GOOGLE_API_KEY) {
        return jsonResponse({ error: 'server not configured' }, 500);
      }
      const res = await fetch(
        `https://vision.googleapis.com/v1/images:annotate?key=${env.GOOGLE_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: bodyText,
        }
      );
      return new Response(await res.text(), {
        status: res.status,
        headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
      });
    }

    if (url.pathname === '/claude') {
      if (!env.ANTHROPIC_API_KEY) {
        return jsonResponse({ error: 'server not configured' }, 500);
      }
      // モデルとトークン上限はサーバー側で固定し、想定外の利用を防ぐ
      let payload;
      try {
        payload = JSON.parse(bodyText);
      } catch (e) {
        return jsonResponse({ error: 'invalid json' }, 400);
      }
      payload.model = 'claude-haiku-4-5-20251001';
      payload.max_tokens = Math.min(Number(payload.max_tokens) || 8192, 8192);

      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(payload),
      });
      return new Response(await res.text(), {
        status: res.status,
        headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
      });
    }

    return jsonResponse({ error: 'not found' }, 404);
  },
};
