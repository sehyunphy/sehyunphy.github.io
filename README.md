# 개인 연구 웹사이트

GitHub Pages로 무료 호스팅되는 개인 연구 웹사이트예요. 주소는 `https://sehyunphy.github.io`가 됩니다.

| 페이지 | 내용 | 업데이트 방법 |
| --- | --- | --- |
| About (홈) | 한 줄 소개, 약력, 최신 arXiv 추천, 최근 리뷰, 논문 목록 | `_config.yml`, `_data/publications.yml` 수정 |
| arXiv picks | 매일 추천 논문 기록 | paper-digest가 평일 아침마다 자동으로 추가 |
| Reviews | 논문 리뷰 | `_reviews/` 폴더에 Markdown 파일 추가 |
| Files | CV, 발표 자료, 노트 | `files/` 폴더에 파일 업로드 |

## 1. 처음 올리기

1. GitHub에서 **+ → New repository**를 누르세요.
   - 이름은 정확히 `sehyunphy.github.io`로 해야 해요.
   - **Public**을 선택하세요. 무료 플랜에서는 공개 저장소만 홈페이지로 쓸 수 있어요.
   - **Add a README file**에 체크하세요. 그래야 바로 업로드할 수 있어요.
2. `website.zip`의 압축을 풀고, 폴더 **안의 내용물 전부**(`_config.yml`, `_layouts` 폴더 등)를 선택하세요.
3. 저장소의 **Add file → Upload files**에 끌어다 놓고 **Commit changes**를 누르세요.
4. 저장소 **Settings → Pages**로 가세요.
   - Source: **Deploy from a branch**
   - Branch: **main**, 폴더 **/ (root)**
   - **Save**를 누르세요.
5. 1~2분 뒤 https://sehyunphy.github.io 에 사이트가 나타나요.

## 2. 내 정보 넣기

`_config.yml`을 열고 연필 아이콘을 눌러 수정하세요.

- `statement`: 홈 화면에 크게 나오는 한 문장 연구 소개. **지금은 예시 문구**라 꼭 바꿔주세요.
- `byline`: 소속 (예: PhD student, Department of Physics, University of Chicago)
- `bio`: About 섹션 소개글
- `photo`: 사진을 쓰려면 `assets/img/`에 올리고 경로를 적으세요 (예: `/assets/img/me.jpg`)
- `links`: 이메일, CV, Google Scholar 등. 안 쓰는 줄은 지우세요.

커밋하면 1~2분 뒤 사이트에 반영돼요.

## 3. 파일 올리기 (Files)

`files` 폴더로 들어가서 **Add file → Upload files**로 올리면, Files 페이지에 자동으로 목록이 생겨요.

- CV는 `cv.pdf`라는 이름으로 올리면 홈 화면의 CV 링크와 연결돼요.
- `files/slides/`처럼 하위 폴더를 만들어도 돼요. 목록에 폴더 이름이 함께 표시돼요.
- 파일 이름의 `-`와 `_`는 화면에 띄어쓰기로 보여요. `group-meeting-2026-12.pdf`는 "group meeting 2026 12"로 표시돼요.

## 4. 리뷰 쓰기 (Reviews)

1. `_reviews` 폴더에서 **Add file → Create new file**을 누르세요.
2. 파일 이름을 `2026-12-28-paper-short-title.md` 형식으로 지으세요. 날짜 뒤 부분이 웹 주소가 돼요.
3. `2026-12-26-review-template.md`의 내용을 복사해서 붙여넣고, 맨 위 `---` 사이 정보와 본문을 고쳐 쓰세요.
4. **Commit changes**를 누르세요.

수식은 `$$E = \hbar\omega$$`처럼 달러 기호 두 개로 감싸세요. 한 줄에 따로 쓰면 가운데 정렬된 수식이 돼요. 첫 리뷰를 올린 뒤에는 템플릿 파일을 지우세요. 지우지 않으면 사이트에 계속 보여요.

## 5. 논문 목록 (Publications)

`_data/publications.yml`에 적으면 홈 화면 맨 아래에 나와요. 파일 안의 예시에서 줄 앞의 `# `를 지우고 내용을 바꾸면 돼요. 목록이 비어 있으면 Publications 섹션은 아예 안 보여요.

## 6. 매일 arXiv 추천 자동 연동

paper-digest가 평일 아침 메일을 보낼 때, 같은 추천 논문을 이 사이트의 `_data/daily_papers.json`에도 자동으로 추가해요. 사이트에는 영어 요약이 올라가요. 메일은 지금처럼 한국어로 와요.

### 6-1. 토큰 만들기

paper-digest가 이 사이트 저장소에 글을 쓸 수 있도록 허락하는 열쇠예요.

1. https://github.com/settings/personal-access-tokens/new 로 가세요.
2. 아래처럼 설정하세요.
   - **Token name**: `paper-digest-site`
   - **Expiration**: 고를 수 있는 가장 긴 기간
   - **Repository access**: **Only select repositories** → `sehyunphy.github.io`
   - **Permissions → Repository permissions → Contents**: **Read and write**
3. **Generate token**을 누르고, `github_pat_...`로 시작하는 토큰을 복사하세요. 이 화면을 닫으면 다시 볼 수 없어요.

### 6-2. paper-digest 저장소에 등록

https://github.com/sehyunphy/paper-digest/settings/secrets/actions/new 에서 아래처럼 등록하세요.

- Name: `SITE_TOKEN`
- Secret: 방금 복사한 토큰

### 6-3. paper-digest 파일 업데이트

- `paper_digest.py`: 새 파일로 덮어쓰기 (https://github.com/sehyunphy/paper-digest/upload/main)
- `.github/workflows/digest.yml`: 열어서 내용 전체를 새 내용으로 바꾸기
- `config.yaml`: 덮어쓰지 말고, `email:` 바로 위에 아래 블록만 추가하기

```yaml
website:
  enabled: true
  data_file: site/_data/daily_papers.json
  keep_days: 120
  summary_language: en
```

### 6-4. 테스트

1. paper-digest의 **Actions → Daily paper digest → Run workflow**를 누르세요.
2. **Re-score papers already seen**에 체크하고 **Run workflow**를 누르세요. 이미 본 논문까지 다시 평가해요.
3. 실행이 끝나고 1~2분 뒤 사이트의 arXiv picks에 논문이 올라와요.

토큰이 만료되면 사이트 업데이트만 멈추고 메일은 계속 와요. GitHub에서 만료 전에 알림 메일을 보내주니, 그때 새 토큰을 만들어 `SITE_TOKEN`을 바꿔주면 돼요.

## 연구 페이지 관리

- Publications와 홈은 _data/publications.yml 목록을 공유합니다. url에는 DOI 링크를, pdf에는 선택적으로 공개 파일 경로를 넣습니다.
- 공개 가능한 리뷰 PDF를 review-pdfs/에 올리면 Reviews에 표시됩니다. 예시 파일명은 2026-12-26_Cuprate_phonons.pdf입니다. 파일명에 #, ? 기호는 피하세요. 이 저장소의 PDF는 누구나 볼 수 있습니다.
- arXiv picks 지도는 daily_papers.json 업데이트 후 빌드될 때 갱신됩니다. keywords, tags와 제목에서 찾은 주제를 사용하며 없으면 첫 카테고리로 묶습니다. 각 논문은 공통 태그나 제목 단어가 많은 앞선 논문 중 최대 두 편에 연결됩니다. 인용 관계를 나타내지 않습니다. 필터를 적용한 뒤 최대 180편을 표시합니다. 연도는 출판일, arXiv ID, 추천일 순으로 보완합니다.
- 방문 통계는 기본적으로 꺼져 있습니다. Umami Cloud에서 개인 계정에 sehyunphy.github.io를 등록하고 _config.yml의 umami_website_id에 공개 Website ID만 입력하세요. 대시보드 공유 링크는 생성하지 마세요. 비밀번호와 API 키는 넣지 마세요. 활성화한 뒤 개인 대시보드에서 Visitors, Referrers, Countries를 확인하세요.
