# -*- coding: utf-8 -*-
import zipfile
import xml.etree.ElementTree as ET
import json
import re
import os

xlsx_path = r'C:\Users\cheecrma\Desktop\와인사이트\data\wines_study.xlsx'
output_path = r'C:\Users\cheecrma\Desktop\와인사이트\js\wines.js'

with zipfile.ZipFile(xlsx_path, 'r') as z:
    with z.open('xl/worksheets/sheet1.xml') as f:
        tree = ET.parse(f)
        root = tree.getroot()

    with z.open('xl/sharedStrings.xml') as f:
        strings_tree = ET.parse(f)
        strings_root = strings_tree.getroot()

ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
shared_strings = []
for si in strings_root.findall(f'.//{{{ns}}}si'):
    text = ''
    for t in si.findall(f'.//{{{ns}}}t'):
        if t.text:
            text += t.text
    shared_strings.append(text)

def get_col(ref):
    col = ''
    for c in ref:
        if c.isalpha():
            col += c
        else:
            break
    return col

# 행 데이터 추출
rows_data = []
for row in root.findall(f'.//{{{ns}}}row'):
    row_num = int(row.get('r'))
    row_data = {}
    for cell in row.findall(f'.//{{{ns}}}c'):
        cell_ref = cell.get('r')
        cell_type = cell.get('t')
        value_el = cell.find(f'{{{ns}}}v')

        if value_el is not None:
            if cell_type == 's':
                value = shared_strings[int(value_el.text)]
            else:
                value = value_el.text
            col = get_col(cell_ref)
            row_data[col] = value
    if row_data:
        rows_data.append((row_num, row_data))

# 국가별 국기 매핑
country_flags = {
    '프랑스': '🇫🇷',
    '이탈리아': '🇮🇹',
    '미국': '🇺🇸',
    '스페인': '🇪🇸',
    '호주': '🇦🇺',
    '칠레': '🇨🇱',
    '아르헨티나': '🇦🇷',
    '독일': '🇩🇪',
    '포르투갈': '🇵🇹',
    '뉴질랜드': '🇳🇿',
    '남아공': '🇿🇦',
    '오스트리아': '🇦🇹',
    '헝가리': '🇭🇺',
    '일본': '🇯🇵',
    '영국': '🇬🇧',
}

def parse_position(pos_str):
    match = re.match(r'(\d+)-(\d+)', pos_str)
    if match:
        floor = int(match.group(1))
        slot_num = int(match.group(2))
        shelf = floor - 1
        slot = slot_num - 1
        return shelf, slot, floor
    return None, None, None

# 이미지 파일 존재 여부 확인
images_dir = r'C:\Users\cheecrma\Desktop\와인사이트\data\images'
existing_images = set()
if os.path.exists(images_dir):
    for f in os.listdir(images_dir):
        if f.endswith('.png') or f.endswith('.jpg'):
            existing_images.add(f)

# 와인 데이터 구조 생성
wine_data = {}
wine_data['shelf_0'] = [None] * 8
for i in range(1, 12):
    wine_data[f'shelf_{i}'] = [None] * 12

wine_id = 1

for row_num, row in rows_data[1:]:
    pos = row.get('A', '')
    if not pos or not re.match(r'\d+-\d+', pos):
        continue

    shelf, slot, floor = parse_position(pos)
    if shelf is None:
        continue

    shelf_key = f'shelf_{shelf}'

    if shelf == 0:
        if slot >= 8:
            continue
    else:
        if slot >= 12:
            continue

    # 이름 파싱
    full_name = row.get('B', '').strip()
    if not full_name or full_name == '-':
        wine_data[shelf_key][slot] = None
        continue

    name_parts = full_name.split('\n')
    name_kr = name_parts[0].strip() if name_parts else ''
    name_en = name_parts[1].strip() if len(name_parts) > 1 else name_kr

    # 품종
    grape_full = row.get('D', '').strip()
    grape = grape_full.replace('\n', ', ') if grape_full else ''

    # 국가
    country_name = row.get('E', '').strip()
    country_flag = country_flags.get(country_name, '🍷')

    # 빈티지
    vintage = row.get('C', '')
    try:
        vintage = int(float(vintage)) if vintage else 2020
    except:
        vintage = 2020

    # 가격 (F열)
    price = row.get('F', '0')
    try:
        price = int(float(price))
    except:
        price = 0

    # 구매처 (G열)
    purchase_place = row.get('G', '').strip().replace('\n', ' ')

    # Wine Searcher 해외 평균가 (H열)
    wine_searcher_price = row.get('H', '0')
    try:
        wine_searcher_price = int(float(wine_searcher_price))
    except:
        wine_searcher_price = 0

    # VIVINO 평점 (I열) - 소수점 그대로 유지
    vivino_rating = row.get('I', '0')
    try:
        vivino_rating = round(float(vivino_rating), 1)
    except:
        vivino_rating = 0

    # 비고 (J열)
    description = row.get('J', '').strip().replace('\n', ' ')

    # 이미지 파일 확인
    image_file = f'{pos}.png'
    if image_file not in existing_images:
        image_file = f'{pos}.jpg'
        if image_file not in existing_images:
            image_file = None

    # 지역
    region = ''
    if ',' in name_en:
        region = name_en.split(',')[-1].strip()

    # 위치 문자열
    if shelf == 0:
        if slot < 4:
            position_str = f'{floor}층 L-{slot + 1}'
        else:
            position_str = f'{floor}층 R-{slot - 3}'
    else:
        if slot < 6:
            position_str = f'{floor}층 L-{slot + 1}'
        else:
            position_str = f'{floor}층 R-{slot - 5}'

    wine_entry = {
        'id': wine_id,
        'name': name_en if name_en else name_kr,
        'nameKr': name_kr,
        'vintage': vintage,
        'country': country_flag,
        'countryName': country_name,
        'region': region if region else country_name,
        'grape': grape,
        'shelf': shelf,
        'slot': slot,
        'position': position_str,
        'positionCode': pos,
        'description': description if description else '',
        'vivinoRating': vivino_rating,
        'image': f'images/{image_file}' if image_file else None,
        'price': price,
        'wineSearcherPrice': wine_searcher_price,
        'purchasePlace': purchase_place
    }

    wine_data[shelf_key][slot] = wine_entry
    wine_id += 1

# wines.js 파일 생성
js_content = '''/**
 * 와인 데이터 파일
 * wines_study.xlsx에서 자동 변환됨
 */

'''

js_content += 'const WINE_DATA = '
js_content += json.dumps(wine_data, ensure_ascii=False, indent=2)
js_content += ';\n\n'

js_content += '''
// 층별 슬롯 수 설정
function getSlotsPerShelf(shelfIndex) {
    return shelfIndex === 0 ? 8 : 12;
}

// 와인 데이터 가져오기 함수
function getWinesByShelf(shelfIndex) {
    const shelfKey = `shelf_${shelfIndex}`;
    const wines = WINE_DATA[shelfKey] || [];
    const slotsCount = getSlotsPerShelf(shelfIndex);

    const result = [];
    for (let i = 0; i < slotsCount; i++) {
        result.push(wines[i] || null);
    }
    return result;
}

// 특정 와인 정보 가져오기
function getWineById(id) {
    for (const shelfKey in WINE_DATA) {
        const wines = WINE_DATA[shelfKey];
        const wine = wines.find(w => w && w.id === id);
        if (wine) return wine;
    }
    return null;
}

// 가격 포맷팅 (원화)
function formatPrice(price) {
    if (!price || price === 0) return '-';
    return price.toLocaleString('ko-KR') + '원';
}
'''

with open(output_path, 'w', encoding='utf-8') as f:
    f.write(js_content)

print(f'wines.js 생성 완료!')
print(f'총 와인 수: {wine_id - 1}')
