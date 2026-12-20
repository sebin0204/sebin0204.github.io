// 티스토리 RSS 중계용 Cloudflare Worker
// GitHub Actions 서버에서는 티스토리에 직접 연결이 안 돼서 이 Worker를 거쳐서 가져와요.
// Cloudflare 대시보드 → Workers & Pages → Create → Worker 에 이 코드를 붙여넣고 Deploy.
const RSS = "https://sebin0204.tistory.com/rss";

export default {
  async fetch() {
    const r = await fetch(RSS, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; blog-rss-sync)" },
      cf: { cacheTtl: 300 },
    });
    return new Response(r.body, {
      status: r.status,
      headers: { "Content-Type": "application/xml; charset=utf-8" },
    });
  },
};
