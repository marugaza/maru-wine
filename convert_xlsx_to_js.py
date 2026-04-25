# -*- coding: utf-8 -*-
import zipfile
import xml.etree.ElementTree as ET
import json
import re
import os
import sys

sys.stdout.reconfigure(encoding='utf-8')

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
xlsx_path = os.path.join(BASE_DIR, 'data', '와인 스터디 .xlsm')
output_path = os.path.join(BASE_DIR, 'js', 'wines.js')
images_dir = os.path.join(BASE_DIR, 'data', 'images')

ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
RELS_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

with zipfile.ZipFile(xlsx_path, 'r') as z:
    # sharedStrings
    with z.open('xl/sharedStrings.xml') as f:
        strings_root = ET.parse(f).getroot()

    shared_strings = []
    for si in strings_root.findall(f'.//{{{ns}}}si'):
        text = ''.join(t.text or '' for t in si.findall(f'.//{{{ns}}}t'))
        shared_strings.append(text)

    # '📦 셀러 위치' 시트 파일 찾기
    with z.open('xl/workbook.xml') as f:
        wb_root = ET.parse(f).getroot()
    with z.open('xl/_rels/workbook.xml.rels') as f:
        rels_root = ET.parse(f).getroot()

    target_rid = None
    for sheet in wb_root.findall(f'.//{{{ns}}}sheet'):
        if '셀러 위치' in sheet.get('name', ''):
            target_rid = sheet.get(f'{{{RELS_NS}}}id')
            break

    if not target_rid:
        print('오류: 셀러 위치 시트를 찾을 수 없습니다.')
        sys.exit(1)

    sheet_file = None
    for rel in rels_root:
        if rel.get('Id') == target_rid:
            sheet_file = rel.get('Target')
            break

    with z.open(f'xl/{sheet_file}') as f:
        sheet_root = ET.parse(f).getroot()


def get_col(ref):
    return ''.join(c for c in ref if c.isalpha())


def get_cell_value(cell):
    cell_type = cell.get('t')
    value_el = cell.find(f'{{{ns}}}v')
    if value_el is None:
        return ''
    if cell_type == 's':
        return shared_strings[int(value_el.text)]
    return value_el.text


# 행 데이터 추출 (row 1=제목, row 2=헤더 → row 3부터 데이터)
rows_data = []
for row in sheet_root.findall(f'.//{{{ns}}}row'):
    row_num = int(row.get('r'))
    if row_num <= 2:
        continue
    row_data = {}
    for cell in row.findall(f'.//{{{ns}}}c'):
        col = get_col(cell.get('r'))
        row_data[col] = get_cell_value(cell)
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
    # 새 형식: 0-based (0-1, 1-1, ...) → shelf = 앞 숫자, slot = 뒷 숫자 - 1
    match = re.match(r'^(\d+)-(\d+)$', pos_str.strip())
    if match:
        shelf = int(match.group(1))
        slot = int(match.group(2)) - 1
        return shelf, slot
    return None, None


# 이미지 파일 존재 여부 확인
existing_images = set()
if os.path.exists(images_dir):
    for f in os.listdir(images_dir):
        if f.lower().endswith(('.png', '.jpg')):
            existing_images.add(f)

# 와인 데이터 구조 생성 (shelf 0~12)
wine_data = {}
wine_data['shelf_0'] = [None] * 8
for i in range(1, 13):
    wine_data[f'shelf_{i}'] = [None] * 12

wine_id = 1

for row_num, row in rows_data:
    pos = row.get('A', '').strip()

    # 섹션 헤더 행 스킵 (위치 코드 형식이 아닌 경우)
    if not pos or not re.match(r'^\d+-\d+$', pos):
        continue

    shelf, slot = parse_position(pos)
    if shelf is None:
        continue

    shelf_key = f'shelf_{shelf}'
    if shelf_key not in wine_data:
        continue

    max_slot = 8 if shelf == 0 else 12
    if slot >= max_slot:
        continue

    # 이름 파싱 (줄바꿈으로 한글/영문 분리)
    full_name = row.get('B', '').strip()
    if not full_name or full_name == '-':
        wine_data[shelf_key][slot] = None
        continue

    name_parts = full_name.split('\n')
    name_kr = name_parts[0].strip() if name_parts else ''
    name_en = name_parts[1].strip() if len(name_parts) > 1 else name_kr

    # 빈티지 (NV 처리)
    vintage_raw = row.get('C', '').strip()
    if vintage_raw.upper() == 'NV':
        vintage = 'NV'
    else:
        try:
            vintage = int(float(vintage_raw)) if vintage_raw else 0
        except ValueError:
            vintage = vintage_raw

    # 국가 (D열)
    country_name = row.get('D', '').strip()
    country_flag = country_flags.get(country_name, '🍷')

    # 품종 (E열)
    grape_full = row.get('E', '').strip()
    grape = grape_full.replace('\n', ', ') if grape_full else ''

    # 구매가 (F열)
    price = row.get('F', '0')
    try:
        price = int(float(price))
    except (ValueError, TypeError):
        price = 0

    # 구매처 (G열)
    purchase_place = row.get('G', '').strip().replace('\n', ' ')

    # Wine Searcher 가격 (H열)
    wine_searcher_price = row.get('H', '0')
    try:
        wine_searcher_price = int(float(wine_searcher_price))
    except (ValueError, TypeError):
        wine_searcher_price = 0

    # Vivino 평점 (I열)
    vivino_rating = row.get('I', '0')
    try:
        vivino_rating = round(float(vivino_rating), 1)
    except (ValueError, TypeError):
        vivino_rating = 0

    # 비고 (J열)
    description = row.get('J', '').strip().replace('\n', ' ')

    # 이미지 파일 확인
    image_file = f'{pos}.png'
    if image_file not in existing_images:
        image_file = f'{pos}.jpg'
        if image_file not in existing_images:
            image_file = None

    # 지역 (영문 이름 쉼표 뒤)
    region = ''
    if ',' in name_en:
        region = name_en.split(',')[-1].strip()

    # 위치 문자열
    max_left = 4 if shelf == 0 else 6
    if slot < max_left:
        position_str = f'SHELF {shelf} L-{slot + 1}'
    else:
        offset = max_left
        position_str = f'SHELF {shelf} R-{slot - offset + 1}'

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
 * 와인 스터디 .xlsm > 📦 셀러 위치 시트에서 자동 변환됨
 */

'''

js_content += 'const WINE_DATA = '
js_content += json.dumps(wine_data, ensure_ascii=False, indent=2)
js_content += ';\n\n'

js_content += '''
// 선반별 슬롯 수 (shelf_0 = 8, 나머지 = 12)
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
