# 이모저모 밤하늘

글 한 편이 별 하나가 되는 개인 블로그. 같은 주제의 글은 별자리로 이어집니다.
빌드 도구 없이 HTML / CSS / JS 만으로 동작하는 정적 사이트라 GitHub Pages에 그대로 올리면 됩니다.

## 구조

```
index.html          페이지 뼈대
assets/style.css    디자인 (색은 맨 위 :root 변수에서 바꾸기)
assets/sky.js       밤하늘 캔버스 (별 · 별자리 · 별똥별)
assets/app.js       프로필 · 목차 · 글 목록 · 타임라인 그리기
data/profile.json   내 정보, 링크, 카테고리 순서, 경험 타임라인
data/posts.json     글 목록 (외부 블로그 링크)
```

## 글 추가하기

`data/posts.json` 배열에 한 줄 추가하면 목록과 밤하늘에 별이 하나 생깁니다.

```json
{
  "title": "글 제목",
  "category": "개발",
  "date": "2026-12-01",
  "source": "Tistory",
  "url": "https://내블로그.tistory.com/10",
  "views": 120,
  "summary": "목록에 보일 두 줄 요약"
}
```

- `category` — `profile.json` 의 `categories` 에 있는 이름을 쓰면 그 순서대로 목차가 나옵니다. 새 이름을 쓰면 자동으로 뒤에 붙어요.
- `views` — 조회수. 클수록 별이 커집니다. (없으면 가장 작은 별)
- 별 위치는 제목+날짜로 정해져서 새로고침해도 그대로예요.

## CSS / JS 를 고쳤을 때

GitHub Pages는 파일을 10분 정도 캐시해서, 고친 직후엔 새 HTML + 옛 CSS/JS 가 섞여 깨져 보일 수 있어요.
`assets/` 파일을 고치면 `index.html` 의 `?v=날짜` 숫자를 바꿔 주세요. (글/프로필 JSON만 고칠 땐 필요 없어요)

## 로컬에서 보기

`index.html` 을 더블클릭하면 JSON을 못 읽어요. 이 폴더에서 로컬 서버로 여세요.

```
npx serve .
```

## GitHub Pages 배포

1. GitHub에서 `sebin0204.github.io` 라는 이름으로 새 public 저장소를 만든다.
2. 이 폴더에서:
   ```
   git remote add origin https://github.com/sebin0204/sebin0204.github.io.git
   git push -u origin main
   ```
3. 저장소 Settings → Pages → Source: `Deploy from a branch`, Branch: `main` / `(root)`.
4. 1~2분 뒤 https://sebin0204.github.io 에서 확인.
