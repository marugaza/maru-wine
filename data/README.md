# 와인 데이터 관리 가이드

## 폴더 구조

```
와인사이트/
├── assets/
│   ├── wines/           # 와인 병 이미지 (PNG/JPG)
│   └── textures/        # 기타 텍스처 이미지
├── data/
│   ├── wines.xlsx       # 와인 정보 엑셀 파일 (여기에 추가)
│   └── wines_sample.json # JSON 샘플 데이터
├── css/
├── js/
│   ├── main.js          # 메인 3D 렌더링
│   └── wines.js         # 와인 데이터 (이 파일 수정)
└── index.html
```

## 와인 이미지 추가 방법

1. 와인 병 사진을 `assets/wines/` 폴더에 저장
2. 파일명 예시: `chateau_margaux_2015.png`, `opus_one_2018.jpg`
3. 권장 크기: 300x600px (세로로 긴 이미지)
4. 배경: 투명 PNG 권장

## 엑셀 데이터 형식

엑셀 파일(`data/wines.xlsx`)에 다음 컬럼으로 작성:

| 컬럼명 | 설명 | 예시 |
|--------|------|------|
| id | 고유 번호 | 1 |
| name | 와인 이름 | Château Margaux |
| vintage | 빈티지 연도 | 2015 |
| country | 국가 이모지 | 🇫🇷 |
| countryName | 국가명 | France |
| region | 지역 | Bordeaux, Margaux |
| grape | 포도 품종 | Cabernet Sauvignon |
| shelf | 선반 층 (0-5) | 0 (1층) |
| position | 위치 | 1층 A-1 |
| description | 설명 | 우아하고 섬세한... |
| review | 한줄 후기 | 완벽한 밸런스... |
| rating | 별점 (1-5) | 5 |
| image | 이미지 파일명 | chateau_margaux.png |

## 엑셀 → JavaScript 변환

엑셀 데이터를 `js/wines.js` 파일의 `WINE_DATA` 객체로 변환합니다.

### 변환 예시:

**엑셀 한 행:**
```
id: 1
name: Château Margaux
vintage: 2015
country: 🇫🇷
...
```

**JavaScript 객체:**
```javascript
{
    id: 1,
    name: "Château Margaux",
    vintage: 2015,
    country: "🇫🇷",
    countryName: "France",
    region: "Bordeaux, Margaux",
    grape: "Cabernet Sauvignon",
    shelf: 0,
    position: "1층 A-1",
    description: "우아하고 섬세한 탄닌...",
    review: "완벽한 밸런스와 긴 여운",
    rating: 5,
    image: "chateau_margaux.png"
}
```

## 선반 구조

까사비노 CSV-WS180 기준:
- **총 6개 층** (shelf: 0~5, 0이 맨 아래 1층)
- **각 층 6개 슬롯** (빈 슬롯은 null로 표시)

```javascript
WINE_DATA = {
    shelf_0: [와인1, 와인2, null, 와인3, null, 와인4],  // 1층
    shelf_1: [...],  // 2층
    shelf_2: [...],  // 3층
    shelf_3: [...],  // 4층
    shelf_4: [...],  // 5층
    shelf_5: [...],  // 6층
}
```

## 국가 이모지 목록

| 국가 | 이모지 |
|------|--------|
| 프랑스 | 🇫🇷 |
| 이탈리아 | 🇮🇹 |
| 스페인 | 🇪🇸 |
| 미국 | 🇺🇸 |
| 호주 | 🇦🇺 |
| 칠레 | 🇨🇱 |
| 아르헨티나 | 🇦🇷 |
| 독일 | 🇩🇪 |
| 포르투갈 | 🇵🇹 |
| 뉴질랜드 | 🇳🇿 |
| 남아공 | 🇿🇦 |
| 오스트리아 | 🇦🇹 |

## 빠른 시작

1. 와인 이미지를 `assets/wines/`에 저장
2. `data/wines.xlsx`에 와인 정보 입력
3. `js/wines.js`의 `WINE_DATA` 객체 업데이트
4. 브라우저에서 `index.html` 열기

## 문의

데이터 구조 변경이나 기능 추가가 필요하면 요청해주세요!
