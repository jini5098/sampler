# 9패드 송메이커 (Sample·9)

브라우저에서 바로 연주하는 웹 샘플러입니다. 3×3 패드에 악기를 담아 두드리고,
16스텝 시퀀서로 패턴을 만들고, A→B→C→D 로 이어 붙여 한 곡을 재생할 수 있어요.
악기 46종은 모두 Web Audio 로 실시간 합성되어(`AudioBuffer` 로 한 번만 렌더링 후 재사용)
별도 음원 파일 없이 동작합니다.

- 라이브: https://jini5098.github.io/sampler/
- 저장소: https://github.com/jini5098/sampler

## 폴더 구조

```
sampler/
├── index.html            마크업만 — 모듈(js/app.js)과 스타일(styles/main.css) 연결
├── styles/
│   └── main.css          전체 스타일시트 (장비 느낌의 다크 UI, 모바일/데스크톱 반응형)
├── lib/
│   ├── instruments.js    악기 라이브러리 + DSP 합성 엔진
│   │                     · CATS  카테고리 6종(드럼·베이스·건반·플럭·오케스트라·보컬/FX)
│   │                     · INSTR 46종 악기 정의(음높이·길이·게인·합성 함수)
│   │                     · KITS  프리셋 키트 4종 + 데모 패턴
│   │                     · DSP: 사인/톱니/노이즈/스윕/Karplus-Strong/포먼트 합성,
│   │                       biquad 필터, 필터 엔벨로프, 정규화
│   │                     · Sampler 클래스: 악기를 AudioBuffer 로 렌더·캐시하고 패드 재생
│   ├── effects.js        마스터 이펙트 엔진 (FxChain)
│   │                     · 컨볼루션 리버브(스튜디오 룸 임펄스 생성)
│   │                     · 테이프 딜레이(피드백 에코)
│   │                     · 로우패스 톤, 드라이브(웨이브셰이퍼), 컴프레서, 리미터
│   │                     · L/R 레벨미터용 분석기, 템포 연동 딜레이
│   └── sequencer.js      곡 상태와 트랜스포트
│                         · 패드/패턴/체인/이펙트 상태 + localStorage 저장·복원
│                         · 16스텝 스케줄러, 실시간 녹음, A/B/C/D 송 체인
│                         · 메트로놈, 키트 적용
└── js/
    └── app.js            화면 전체 — 3×3 패드, 모드 탭(SOUND/SEQ/FX/SONG),
                          노브 드래그, 레벨미터·스코프, 내보내기/가져오기, 이벤트 바인딩
```

## 모듈 의존 관계

```
index.html
  └── js/app.js ──┬── lib/instruments.js
                  ├── lib/effects.js
                  └── lib/sequencer.js ── lib/instruments.js
```

`sequencer.js` 는 화면을 직접 그리지 않고, `trigger / head / pattern / transport` 같은
훅으로 `app.js` 에 알려 줍니다. 덕분에 시퀀서 로직만 따로 떼어 시험할 수 있습니다.

## 실행

```bash
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000/ 열기
```

ES 모듈을 쓰므로 `file://` 로 바로 열지 말고 HTTP 로 열어 주세요.
브라우저 자동재생 정책 때문에 첫 소리는 화면을 한 번 누른 뒤에 납니다.

## 조작

| 위치 | 동작 |
| --- | --- |
| 패드 | 누르면 소리 · 키보드 1~9 |
| 패드 노브 | PITCH · ATTACK · REL · VOL (위아래 드래그, 더블클릭 초기화) |
| SOUND | 카테고리에서 악기 미리듣기(▶) / 선택한 패드에 담기(→ P#) |
| SEQ | 16스텝 켜고 끄기, 패턴 A~D, 다음 패턴으로 복사 |
| FX | REVERB · ECHO · LOWPASS · DRIVE |
| SONG | 체인 칸을 눌러 A→B→C→D 배치, SONG 재생, JSON 내보내기/가져오기 |
| PLAY / REC | 재생·정지(스페이스) / 재생 중 두드린 패드를 시퀀스에 녹음 |

## 참고

- 원본 미니앱(`mini-apps/song-sampler/index.html`)은 한 파일짜리 버전으로 그대로 남아 있습니다.
  이 저장소는 같은 앱을 역할별 파일로 나눈 배포판입니다.
