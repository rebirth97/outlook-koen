# Outlook 한영 대조 플러그인 빌드 브리프

작업 폴더: ~/workspace/outlook-koen/ (이 폴더 안에 결과물 생성. BRIEF.md는 남겨둬도 됨)

## 목적
Outlook 메일을 문장별 한국어-영어 대조로 보여주는 Office Add-in + 설치 없이 쓰는 웹페이지 버전.
사용자는 영어 공부 목적으로 메일을 한영 대조로 보고 싶어 함.

## 검증된 번역 API (실제로 호출 테스트 완료, 2026-12-31)
1. **주 API: Google 번역 비공식 엔드포인트** (키 불필요, CORS `Access-Control-Allow-Origin: *` 확인)
   `GET https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=en&dt=t&q=<URL인코딩 텍스트>`
   응답: `[[["번역문장 ","원문문장 ",null,null,3,...], ...], null, "ko", ...]`
   - `data[0]` 배열의 각 항목 [0]=번역, [1]=원문 → 문장 단위 쌍이 그대로 나옴. 이걸 대조 표시에 활용.
   - sl=auto 가능하지만 방향은 클라이언트에서 감지해 명시할 것.
   - 긴 텍스트는 문단 단위로 쪼개서 호출 (q 길이 1500자 이하 권장).
2. **대체 API: MyMemory** (키 불필요, CORS * 확인, 단 익명 일일 한도 있음 — 공유 IP에서 429 확인됨)
   `GET https://api.mymemory.translated.net/get?q=<텍스트>&langpair=ko|en`
   응답 `responseData.translatedText`, `responseStatus` 200 확인 필요. 문장별로 호출.
   - 주 API 실패 시 자동 전환. 둘 다 실패하면 오류 메시지와 재시도 버튼.

## 결과물 파일
1. `taskpane.html` — **단일 파일** (인라인 CSS/JS). Office.js CDN 스크립트 태그 포함:
   `<script src="https://appsforoffice.microsoft.com/lib/1/hosted/office.js"></script>`
   - Outlook 안에서 열리면: Office.onReady 후 `Office.context.mailbox.item.subject`와
     `item.body.getAsync(Office.CoercionType.Text, cb)`로 본문을 읽어 자동 번역.
     `Office.context.mailbox.addHandlerAsync(Office.EventType.ItemChanged, ...)`로 메일 전환 시 다시 읽기 (지원 안 하면 무시).
   - Outlook 밖(일반 브라우저/로컬 파일)에서 열리면: 붙여넣기 입력창 모드로 동작.
     Office.js 로드 실패/타임아웃(예: 1.5초 내 onReady 안 오면) 시에도 붙여넣기 모드로 폴백해야 함. 오프라인 로컬 파일로 열어도 UI가 깨지지 않을 것.
2. `index.html` — taskpane.html과 동일 내용 복사본 (GitHub Pages 루트 + 붙여넣기 웹버전 겸용).
3. `manifest.xml` — Outlook 추가 기능 매니페스트.
   - 베이스 URL: `https://rebirth97.github.io/outlook-koen/` (SourceLocation = .../taskpane.html, 아이콘도 이 베이스 기준)
   - Id GUID: `1fc7fe28-3d84-48da-ab69-8576ab2ee136`
   - DisplayName: `한영 대조 메일` / ProviderName: `NeoSpace Lab`
   - Host: Mailbox, Permissions: ReadItem
   - Rule: ItemIs Message, FormType Read
   - VersionOverrides: 리본 버튼(ShowTaskpane) + 아이콘 16/32/80, 레이블 `한영 대조`
   - AppDomains: translate.googleapis.com, api.mymemory.translated.net
   - Requirements Mailbox MinVersion 1.1
   - 유효한 XML, Office 매니페스트 스키마 순서/요소 정확히 지킬 것 (VersionOverrides 구조 주의).
4. `assets/icon-16.png, icon-32.png, icon-64.png, icon-80.png, icon-128.png`
   - Python Pillow 사용 가능. 파란 배경 둥근 사각형에 "한/A" 또는 "KO/EN" 글자. 폰트는 시스템 폰트 탐색 (DejaVu 등), 한글 폰트 없으면 "A/가" 대신 "EN/KO" 영문으로.
5. `README.md` — 한국어 설치 안내 (아래 내용 포함).
6. `설치안내.html` — 같은 내용을 보기 좋은 단일 HTML로 (사용자에게 파일로 전달용). 인쇄/모바일 대응, 단계별 번호, 주의 박스.

## 앱 기능 요구사항
- 언어 자동 감지: 한글 문자 비율로 ko→en / en→ko 결정. 수동 방향 전환 버튼도 제공.
- 문장별 대조 카드: 원문 / 번역 쌍으로 표시. 문단 구분 유지 (빈 줄).
- 학습 모드: "번역 가리기" 토글 — 번역이 흐려지고 클릭하면 보임.
- 순서 토글: 원문 먼저 / 번역 먼저.
- 영어 문장 듣기 버튼 (speechSynthesis, en-US) — 영어 쪽 문장마다 작은 스피커 버튼.
- 전체 복사 버튼 (원문+번역 대조 텍스트).
- 글자 크기 조절 (+/-).
- 인용/서명 제외 토글 (기본 꺼짐): 켜면 `-----Original Message-----`, `보낸 사람:`, `From:`, `-- ` 서명 이후를 잘라냄.
- 긴 메일 처리: 문단 단위 순차 번역, 진행 표시 (n/m 문단), 실패 문단 재시도.
- 개인정보 주의 문구: 번역 시 본문이 Google/MyMemory 서버로 전송됨을 UI 하단과 README에 명시. 회사 기밀 메일 주의.
- 디자인: 깔끔한 카드형, Outlook 패널 폭(약 350px)에서도, 넓은 화면에서도 잘 보이게 반응형. 다크모드 대응 (prefers-color-scheme).
- 샘플 텍스트 버튼: 한국어 샘플 메일 / 영어 샘플 메일을 넣어 바로 테스트 가능하게.
- XSS 방지: 메일 본문은 textContent로만 삽입.

## README/설치안내 내용
1. 웹버전 사용법 (설치 없이): index.html 열기 또는 Pages 주소, 붙여넣기 → 대조.
2. Outlook 추가 기능 설치 (사용자 지정 추가 기능, manifest.xml 업로드):
   - 웹 Outlook (outlook.office.com / outlook.live.com): 설정 또는 앱 메뉴 → 추가 앱 → 사용자 지정 앱 추가 → 파일에서 추가 → manifest.xml 선택. (메뉴 명칭이 버전에 따라 다를 수 있음을 병기: "앱 가져오기 > 내 추가 기능 > 사용자 지정 추가 기능 추가" 경로도 함께)
   - 새 Outlook (Windows): 홈 리본 → 앱 → 앱 추가 → 사용자 지정 앱 추가 → 파일 업로드.
   - 클래식 Outlook: 파일 → 추가 기능 관리 → (웹으로 이동) 내 추가 기능 → 사용자 지정 추가 기능 추가.
   - 설치 후: 메일 열기 → 리본 "한영 대조" 버튼 → 옆 패널에 대조 표시.
3. 회사 정책으로 막힐 때: "사용자 지정 앱" 메뉴가 없거나 업로드가 차단되면 관리자 정책 때문일 수 있음 → 웹버전 사용 안내, 관리자에게 요청하는 방법 한 줄.
4. 한계/주의: 번역 서버로 본문 전송, Google 비공식 엔드포인트라 예고 없이 막힐 수 있음(그때 MyMemory 폴백), MyMemory 일일 한도, 긴 메일은 시간이 걸림.
5. GitHub Pages 주소: https://rebirth97.github.io/outlook-koen/ (manifest는 저장소의 manifest.xml 다운로드)

## 검증 (빌드 후 스스로 수행하고 결과 보고)
- manifest.xml XML 파싱 유효성 (python xml.etree).
- JS 문법 검사 (node --check 로 인라인 스크립트 추출 검사 또는 동등 방법).
- 번역 API 실제 호출로 ko→en, en→ko 문장 쌍 파싱이 되는지 node 또는 python으로 재현 테스트.
- 헤드리스 크롬 스크린샷: ~/workspace/toolchain/browsers/chrome-headless-shell/linux-159.0.8154.112/chrome-headless-shell-linux64/chrome-headless-shell 사용.
  샘플 모드(?sample=ko 같은 쿼리로 자동 실행되게 만들면 스크린샷 검증 쉬움 — 실제 번역 API 호출까지 포함해 캡처, --virtual-time-budget 활용).
  스크린샷 파일: screenshot-ko.png, screenshot-en.png, screenshot-guide.png (설치안내).
  네트워크는 프록시 환경변수(https_proxy 등)가 이미 설정돼 있음. 크롬에 프록시 필요하면 --proxy-server=$https_proxy 전달.
- 파일 목록과 각 파일 크기 보고.

주의: 개인 정보(이름/이메일) 코드에 넣지 말 것. 외부 라이브러리 CDN은 Office.js만 허용 (나머지 인라인).
