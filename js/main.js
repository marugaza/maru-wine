/**
 * 와인사이트 - 3D 와인셀러 메인 스크립트
 * 까사비노 라벨뷰 CSV-WS180
 */

// ===== 전역 변수 =====
let scene, camera, renderer, controls;
let wineCellar;
let shelves = [];
let shelfHitboxes = [];
let isRotating = true;
let currentView = 'overview';
let selectedShelf = null;
let selectedShelfMesh = null;
let raycaster, mouse;
let isMobile = false;
let isAnimating = false;

// 파티클
let particles;

// 선반 뷰 배경 (어두운 오버레이)
let shelfBackdrop = null;

// 테마 관련
let currentTheme = 'blue';
const themes = ['blue', 'green', 'magenta'];  // blue(기본) → green → magenta → blue 순서
const themeColors = {
    blue: {
        primary: 0x0066ff,
        soft: 0x1a4a8c,
        deep: 0x0033aa,
        accent: 0x4488ff,
        glow: 0x0088ff,
        particle: 0x4488ff,
        fog: 0x040810,
        ambient: 0x1a2a40,
        floorHighlight: 0x0a1830,
        glowRing: 0x0066ff
    },
    magenta: {
        primary: 0xcc0066,
        soft: 0x8c1a4a,
        deep: 0xaa0044,
        accent: 0xff4488,
        glow: 0xff0088,
        particle: 0xff4488,
        fog: 0x100408,
        ambient: 0x401a2a,
        floorHighlight: 0x300a18,
        glowRing: 0xcc0066
    },
    green: {
        primary: 0x00663a,
        soft: 0x1a4a3c,
        deep: 0x00aa55,
        accent: 0x44aa77,
        glow: 0x00aa66,
        particle: 0x44aa77,
        fog: 0x040a08,
        ambient: 0x1a402a,
        floorHighlight: 0x0a3018,
        glowRing: 0x00663a
    }
};

// 조명 참조 저장
let ledLights = [];
let glowMeshes = [];

// ===== 초기화 =====
function init() {
    isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
               || window.innerWidth < 768;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040810);
    scene.fog = new THREE.Fog(0x040810, 10, 35);

    camera = new THREE.PerspectiveCamera(
        isMobile ? 65 : 55,
        window.innerWidth / window.innerHeight,
        0.1,
        1000
    );
    // 초기 카메라 위치는 나중에 반응형으로 설정
    camera.position.set(0, 5, 10);
    camera.lookAt(0, 0, 0);

    renderer = new THREE.WebGLRenderer({
        canvas: document.getElementById('wine-cellar-canvas'),
        antialias: !isMobile,
        alpha: true,
        powerPreference: 'high-performance'
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 2 : 2.5));
    renderer.shadowMap.enabled = !isMobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.4;
    controls.minPolarAngle = Math.PI / 5;
    controls.maxPolarAngle = Math.PI / 2.5;
    controls.target.set(0, 0.5, 0);

    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    setupLights();
    createWineCellar();
    createFloor();
    createParticles();
    setupEventListeners();

    // 초기 카메라 위치를 반응형으로 설정
    const { position, lookAt } = calculateOverviewCamera();
    camera.position.set(position.x, position.y, position.z);
    camera.lookAt(lookAt.x, lookAt.y, lookAt.z);
    controls.target.set(lookAt.x, lookAt.y, lookAt.z);

    setTimeout(() => {
        document.getElementById('loading-screen').classList.add('hidden');
    }, 2000);

    animate();
}

// ===== 조명 설정 (고급스러운 블루 LED 분위기) =====
function setupLights() {
    // 은은한 환경광 (약간 블루 틴트)
    const ambientLight = new THREE.AmbientLight(0x1a2a40, 0.5);
    scene.add(ambientLight);

    // 메인 스포트라이트 (위에서 비추는 쿨톤 조명)
    const spotLight = new THREE.SpotLight(0xe8f0ff, 1.3);
    spotLight.position.set(0, 14, 5);
    spotLight.angle = Math.PI / 5;
    spotLight.penumbra = 0.7;
    spotLight.decay = 2;
    spotLight.distance = 35;
    if (!isMobile) {
        spotLight.castShadow = true;
        spotLight.shadow.mapSize.width = 2048;
        spotLight.shadow.mapSize.height = 2048;
        spotLight.shadow.bias = -0.0001;
    }
    scene.add(spotLight);

    // 블루 악센트 조명 (왼쪽)
    const accentLight1 = new THREE.SpotLight(0x4488ff, 0.5);
    accentLight1.position.set(-5, 5, 3);
    accentLight1.angle = Math.PI / 6;
    accentLight1.penumbra = 0.8;
    accentLight1.name = 'accentLight1';
    scene.add(accentLight1);

    // 블루 악센트 조명 (오른쪽)
    const accentLight2 = new THREE.SpotLight(0x4488ff, 0.5);
    accentLight2.position.set(5, 5, 3);
    accentLight2.angle = Math.PI / 6;
    accentLight2.penumbra = 0.8;
    accentLight2.name = 'accentLight2';
    scene.add(accentLight2);

    // 고급스러운 딥 블루 림 라이트
    const rimLight1 = new THREE.DirectionalLight(0x002266, 0.5);
    rimLight1.position.set(-4, 4, -4);
    scene.add(rimLight1);

    const rimLight2 = new THREE.DirectionalLight(0x001144, 0.4);
    rimLight2.position.set(4, 4, -4);
    scene.add(rimLight2);

    // 부드러운 전면 필 라이트 (쿨톤)
    const frontLight = new THREE.DirectionalLight(0xddeeff, 0.35);
    frontLight.position.set(0, 3, 10);
    scene.add(frontLight);

    // 하단 반사광 (블루 틴트)
    const bottomLight = new THREE.PointLight(0x112233, 0.4, 10);
    bottomLight.position.set(0, -1, 2);
    scene.add(bottomLight);

    // 추가: 앰비언트 블루 글로우 (전체 분위기)
    const blueAmbient = new THREE.PointLight(0x0044aa, 0.3, 20);
    blueAmbient.position.set(0, 5, 0);
    scene.add(blueAmbient);
}

// ===== 까사비노 라벨뷰 와인셀러 생성 (프리미엄 디자인) =====
function createWineCellar() {
    wineCellar = new THREE.Group();

    const cabinetWidth = 1.2;  // 좌우 폭 더 줄여서 와인이 겹치게
    const cabinetHeight = 4.2;  // 12행을 위해 높이 증가
    const cabinetDepth = 1.8;
    const compressorHeight = 0.35;
    const mainBodyHeight = cabinetHeight - compressorHeight;

    // ===== 프리미엄 외부 프레임 (브러시드 블랙 스테인리스) =====
    const stainlessMaterial = new THREE.MeshStandardMaterial({
        color: 0x1a1a1a,
        metalness: 0.92,
        roughness: 0.12,
        envMapIntensity: 1.2
    });

    const darkStainlessMaterial = new THREE.MeshStandardMaterial({
        color: 0x0d0d0d,
        metalness: 0.88,
        roughness: 0.15
    });

    // 골드 악센트 재질
    const goldAccentMaterial = new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        metalness: 0.95,
        roughness: 0.1,
        envMapIntensity: 1.5
    });

    // 상단 프레임 (골드 라인 포함)
    const topGeometry = new THREE.BoxGeometry(cabinetWidth + 0.08, 0.07, cabinetDepth + 0.08);
    const top = new THREE.Mesh(topGeometry, stainlessMaterial);
    top.position.y = mainBodyHeight / 2 + compressorHeight / 2;
    wineCellar.add(top);

    // 상단 골드 라인 장식
    const topGoldLineGeometry = new THREE.BoxGeometry(cabinetWidth + 0.1, 0.008, cabinetDepth + 0.1);
    const topGoldLine = new THREE.Mesh(topGoldLineGeometry, goldAccentMaterial);
    topGoldLine.position.y = mainBodyHeight / 2 + compressorHeight / 2 + 0.04;
    wineCellar.add(topGoldLine);

    // 좌우 프레임 (더 두껍고 고급스럽게)
    const sideGeometry = new THREE.BoxGeometry(0.06, mainBodyHeight, cabinetDepth);
    const leftSide = new THREE.Mesh(sideGeometry, stainlessMaterial);
    leftSide.position.set(-cabinetWidth / 2, compressorHeight / 2, 0);
    wineCellar.add(leftSide);

    const rightSide = new THREE.Mesh(sideGeometry, stainlessMaterial);
    rightSide.position.set(cabinetWidth / 2, compressorHeight / 2, 0);
    wineCellar.add(rightSide);

    // 좌우 골드 세로 라인 장식
    const sideGoldLineGeometry = new THREE.BoxGeometry(0.006, mainBodyHeight + 0.02, 0.006);
    const leftGoldLine = new THREE.Mesh(sideGoldLineGeometry, goldAccentMaterial);
    leftGoldLine.position.set(-cabinetWidth / 2 - 0.03, compressorHeight / 2, cabinetDepth / 2);
    wineCellar.add(leftGoldLine);

    const rightGoldLine = new THREE.Mesh(sideGoldLineGeometry, goldAccentMaterial);
    rightGoldLine.position.set(cabinetWidth / 2 + 0.03, compressorHeight / 2, cabinetDepth / 2);
    wineCellar.add(rightGoldLine);

    // 중앙 분리대 (좌우 열 구분) - 블랙 스테인리스
    const dividerGeometry = new THREE.BoxGeometry(0.025, mainBodyHeight - 0.1, cabinetDepth - 0.1);
    const divider = new THREE.Mesh(dividerGeometry, stainlessMaterial);
    divider.position.set(0, compressorHeight / 2, 0);
    wineCellar.add(divider);

    // 하단 컴프레서
    const compressorGeometry = new THREE.BoxGeometry(cabinetWidth + 0.08, compressorHeight, cabinetDepth + 0.08);
    const compressor = new THREE.Mesh(compressorGeometry, darkStainlessMaterial);
    compressor.position.y = -mainBodyHeight / 2 + compressorHeight / 2 - 0.03;
    wineCellar.add(compressor);

    // 통풍구 그릴
    for (let i = 0; i < 10; i++) {
        const grillGeometry = new THREE.BoxGeometry(0.12, 0.015, 0.01);
        const grillMaterial = new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.8, roughness: 0.3 });
        const grill = new THREE.Mesh(grillGeometry, grillMaterial);
        grill.position.set(-0.55 + i * 0.12, -mainBodyHeight / 2 + compressorHeight / 2 - 0.03, cabinetDepth / 2 + 0.05);
        wineCellar.add(grill);
    }

    // 뒷면
    const backMaterial = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.3, roughness: 0.7 });
    const backGeometry = new THREE.BoxGeometry(cabinetWidth - 0.02, mainBodyHeight - 0.02, 0.03);
    const back = new THREE.Mesh(backGeometry, backMaterial);
    back.position.set(0, compressorHeight / 2, -cabinetDepth / 2 + 0.02);
    wineCellar.add(back);

    // ===== 프리미엄 풀 글라스 도어 (스모크 틴트) =====
    const glassMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x080808,
        metalness: 0.05,
        roughness: 0.02,
        transmission: 0.9,
        thickness: 0.03,
        transparent: true,
        opacity: 0.12,
        reflectivity: 0.5,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05
    });
    const glassGeometry = new THREE.BoxGeometry(cabinetWidth - 0.08, mainBodyHeight - 0.08, 0.01);
    const glass = new THREE.Mesh(glassGeometry, glassMaterial);
    glass.position.set(0, compressorHeight / 2, cabinetDepth / 2 - 0.01);
    glass.name = 'cellarGlass';
    wineCellar.add(glass);

    // 도어 프레임 (프리미엄 블랙)
    const doorFrameMaterial = new THREE.MeshStandardMaterial({
        color: 0x1a1a1a,
        metalness: 0.9,
        roughness: 0.15
    });

    const doorFrameTopGeometry = new THREE.BoxGeometry(cabinetWidth - 0.04, 0.03, 0.035);
    const doorFrameTop = new THREE.Mesh(doorFrameTopGeometry, doorFrameMaterial);
    doorFrameTop.position.set(0, mainBodyHeight / 2 + compressorHeight / 2 - 0.035, cabinetDepth / 2);
    wineCellar.add(doorFrameTop);

    const doorFrameBottom = new THREE.Mesh(doorFrameTopGeometry, doorFrameMaterial);
    doorFrameBottom.position.set(0, -mainBodyHeight / 2 + compressorHeight / 2 + 0.035, cabinetDepth / 2);
    wineCellar.add(doorFrameBottom);

    // 하단 골드 라인
    const bottomGoldLineGeometry = new THREE.BoxGeometry(cabinetWidth - 0.08, 0.006, 0.04);
    const bottomGoldLine = new THREE.Mesh(bottomGoldLineGeometry, goldAccentMaterial);
    bottomGoldLine.position.set(0, -mainBodyHeight / 2 + compressorHeight / 2 + 0.055, cabinetDepth / 2);
    wineCellar.add(bottomGoldLine);

    const doorFrameSideGeometry = new THREE.BoxGeometry(0.03, mainBodyHeight - 0.04, 0.035);
    const doorFrameLeft = new THREE.Mesh(doorFrameSideGeometry, doorFrameMaterial);
    doorFrameLeft.position.set(-cabinetWidth / 2 + 0.035, compressorHeight / 2, cabinetDepth / 2);
    wineCellar.add(doorFrameLeft);

    const doorFrameRight = new THREE.Mesh(doorFrameSideGeometry, doorFrameMaterial);
    doorFrameRight.position.set(cabinetWidth / 2 - 0.035, compressorHeight / 2, cabinetDepth / 2);
    wineCellar.add(doorFrameRight);

    // 프리미엄 핸들 (골드 악센트가 있는 블랙)
    const handleMaterial = new THREE.MeshStandardMaterial({
        color: 0x1a1a1a,
        metalness: 0.95,
        roughness: 0.08
    });
    // 메인 핸들 바
    const handleGeometry = new THREE.BoxGeometry(0.025, 0.5, 0.015);
    const handle = new THREE.Mesh(handleGeometry, handleMaterial);
    handle.position.set(cabinetWidth / 2 - 0.12, compressorHeight / 2, cabinetDepth / 2 + 0.025);
    wineCellar.add(handle);

    // 핸들 골드 인레이
    const handleGoldGeometry = new THREE.BoxGeometry(0.008, 0.45, 0.005);
    const handleGold = new THREE.Mesh(handleGoldGeometry, goldAccentMaterial);
    handleGold.position.set(cabinetWidth / 2 - 0.12, compressorHeight / 2, cabinetDepth / 2 + 0.035);
    wineCellar.add(handleGold);

    // 핸들 마운트 (상하)
    const mountGeometry = new THREE.BoxGeometry(0.04, 0.03, 0.025);
    const topMount = new THREE.Mesh(mountGeometry, handleMaterial);
    topMount.position.set(cabinetWidth / 2 - 0.12, compressorHeight / 2 + 0.28, cabinetDepth / 2 + 0.015);
    wineCellar.add(topMount);

    const bottomMount = new THREE.Mesh(mountGeometry, handleMaterial);
    bottomMount.position.set(cabinetWidth / 2 - 0.12, compressorHeight / 2 - 0.28, cabinetDepth / 2 + 0.015);
    wineCellar.add(bottomMount);

    // 프리미엄 디지털 패널
    const panelGeometry = new THREE.BoxGeometry(0.28, 0.1, 0.02);
    const panelMaterial = new THREE.MeshStandardMaterial({
        color: 0x0a0a0a,
        metalness: 0.85,
        roughness: 0.15
    });
    const panel = new THREE.Mesh(panelGeometry, panelMaterial);
    panel.position.set(cabinetWidth / 2 - 0.22, mainBodyHeight / 2 + compressorHeight / 2 - 0.09, cabinetDepth / 2 + 0.015);
    wineCellar.add(panel);

    // 패널 골드 테두리
    const panelBorderGeometry = new THREE.BoxGeometry(0.29, 0.105, 0.008);
    const panelBorder = new THREE.Mesh(panelBorderGeometry, goldAccentMaterial);
    panelBorder.position.set(cabinetWidth / 2 - 0.22, mainBodyHeight / 2 + compressorHeight / 2 - 0.09, cabinetDepth / 2 + 0.005);
    wineCellar.add(panelBorder);

    // 고급스러운 앰버 LED 디스플레이
    const displayMaterial = new THREE.MeshBasicMaterial({
        color: 0xffaa00,
        transparent: true,
        opacity: 0.85
    });
    const displayGeometry = new THREE.BoxGeometry(0.14, 0.05, 0.006);
    const display = new THREE.Mesh(displayGeometry, displayMaterial);
    display.position.set(cabinetWidth / 2 - 0.22, mainBodyHeight / 2 + compressorHeight / 2 - 0.09, cabinetDepth / 2 + 0.025);
    display.name = 'display';
    wineCellar.add(display);

    // 브랜드 로고 위치 (좌상단)
    const logoPlateGeometry = new THREE.BoxGeometry(0.18, 0.04, 0.008);
    const logoPlate = new THREE.Mesh(logoPlateGeometry, goldAccentMaterial);
    logoPlate.position.set(-cabinetWidth / 2 + 0.15, mainBodyHeight / 2 + compressorHeight / 2 - 0.06, cabinetDepth / 2 + 0.02);
    wineCellar.add(logoPlate);

    // 히트박스
    const hitboxMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide });
    const hitboxGeometry = new THREE.BoxGeometry(cabinetWidth + 0.5, cabinetHeight + 0.5, cabinetDepth + 1);
    const hitbox = new THREE.Mesh(hitboxGeometry, hitboxMaterial);
    hitbox.name = 'cellarHitbox';
    wineCellar.add(hitbox);

    // ===== 내부 조명 (은은하게) =====
    const blueLedColor = 0x0066ff;
    const blueLedColorSoft = 0x1a4a8c;

    // 상단 LED (약하게)
    const ledTopLight = new THREE.PointLight(blueLedColor, 0.3, 3);
    ledTopLight.position.set(0, mainBodyHeight / 2 + compressorHeight / 2 - 0.12, 0.3);
    wineCellar.add(ledTopLight);

    // 중앙 분위기 조명 (매우 은은하게)
    const ledCenterLight = new THREE.PointLight(blueLedColorSoft, 0.15, 3);
    ledCenterLight.position.set(0, compressorHeight / 2, 0);
    wineCellar.add(ledCenterLight);

    // 상단 글로우 바 (얇고 은은하게)
    const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0x0088ff,
        transparent: true,
        opacity: 0.25
    });
    const topGlowGeometry = new THREE.BoxGeometry(cabinetWidth - 0.12, 0.008, 0.008);
    const topGlow = new THREE.Mesh(topGlowGeometry, glowMaterial);
    topGlow.position.set(0, mainBodyHeight / 2 + compressorHeight / 2 - 0.06, cabinetDepth / 2 - 0.12);
    wineCellar.add(topGlow);

    // 하단 글로우 바
    const bottomGlow = new THREE.Mesh(topGlowGeometry, glowMaterial);
    bottomGlow.position.set(0, -mainBodyHeight / 2 + compressorHeight / 2 + 0.06, cabinetDepth / 2 - 0.12);
    wineCellar.add(bottomGlow);

    // ===== 12개 행 선반 생성 (각 행에 2열) =====
    const shelfRows = 12;
    const shelfAreaHeight = mainBodyHeight - 0.15;
    const shelfHeight = shelfAreaHeight / shelfRows;
    const sectionWidth = (cabinetWidth - 0.1) / 2;  // 좌/우 열 너비

    for (let row = 0; row < shelfRows; row++) {
        const shelfData = createStainlessShelf(cabinetWidth - 0.1, shelfHeight, cabinetDepth - 0.15, row);
        const shelfY = -mainBodyHeight / 2 + compressorHeight / 2 + 0.08 + (shelfHeight * row) + shelfHeight / 2;
        shelfData.group.position.set(0, shelfY, 0);
        shelfData.group.userData = { shelfIndex: row, originalZ: 0 };
        shelfData.group.name = `shelf_${row}`;

        shelves.push(shelfData.group);
        shelfHitboxes.push(shelfData.hitbox);
        wineCellar.add(shelfData.group);

        // 와인 배치 (왼쪽 열 + 오른쪽 열, 단차 적용)
        const wines = getWinesByShelf(row);
        placeWinesOnShelfWithStagger(shelfData.group, wines, sectionWidth, shelfHeight, cabinetDepth, row);
    }

    wineCellar.position.y = cabinetHeight / 2 - 1.5;
    scene.add(wineCellar);
}

// ===== 프리미엄 스테인리스 스틸 선반 생성 (좌우 단차 적용) =====
function createStainlessShelf(width, height, depth, index) {
    const shelfGroup = new THREE.Group();

    // 프리미엄 블랙 스테인리스 스틸 재질
    const stainlessMaterial = new THREE.MeshStandardMaterial({
        color: 0x2a2a2a,
        metalness: 0.92,
        roughness: 0.12
    });

    const railMaterial = new THREE.MeshStandardMaterial({
        color: 0x333333,
        metalness: 0.88,
        roughness: 0.15
    });

    // 골드 악센트 재질
    const goldAccentMaterial = new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        metalness: 0.95,
        roughness: 0.08
    });

    // 단차 높이
    const levelDiff = 0.045;

    // 왼쪽 선반 바닥 (아래 단)
    const railCount = 5;
    const railSpacing = depth * 0.8 / railCount;
    for (let i = 0; i < railCount; i++) {
        const railGeometry = new THREE.CylinderGeometry(0.005, 0.005, width / 2 - 0.02, 8);
        const rail = new THREE.Mesh(railGeometry, railMaterial);
        rail.rotation.z = Math.PI / 2;
        rail.position.x = -width / 4;
        rail.position.y = -height / 2 + 0.015;
        rail.position.z = -depth * 0.35 + i * railSpacing;
        shelfGroup.add(rail);
    }

    // 오른쪽 선반 바닥 (위 단 - 단차 적용)
    for (let i = 0; i < railCount; i++) {
        const railGeometry = new THREE.CylinderGeometry(0.005, 0.005, width / 2 - 0.02, 8);
        const rail = new THREE.Mesh(railGeometry, railMaterial);
        rail.rotation.z = Math.PI / 2;
        rail.position.x = width / 4;
        rail.position.y = -height / 2 + 0.015 + levelDiff;
        rail.position.z = -depth * 0.35 + i * railSpacing;
        shelfGroup.add(rail);
    }

    // 세로 지지대 (좌우 끝)
    const supportGeometry = new THREE.BoxGeometry(0.015, 0.025, depth * 0.8);
    const leftSupport = new THREE.Mesh(supportGeometry, stainlessMaterial);
    leftSupport.position.set(-width / 2 + 0.015, -height / 2 + 0.02, -0.05);
    shelfGroup.add(leftSupport);

    const rightSupport = new THREE.Mesh(supportGeometry, stainlessMaterial);
    rightSupport.position.set(width / 2 - 0.015, -height / 2 + 0.02 + levelDiff, -0.05);
    shelfGroup.add(rightSupport);

    // 중앙 단차 연결부 (경사면)
    const dividerGeometry = new THREE.BoxGeometry(0.02, levelDiff + 0.02, depth * 0.8);
    const divider = new THREE.Mesh(dividerGeometry, stainlessMaterial);
    divider.position.set(0, -height / 2 + 0.02 + levelDiff / 2, -0.05);
    shelfGroup.add(divider);

    // 왼쪽 전면 스토퍼 (아래 단)
    const stopperLeftGeometry = new THREE.BoxGeometry(width / 2 - 0.02, 0.02, 0.01);
    const stopperLeft = new THREE.Mesh(stopperLeftGeometry, stainlessMaterial);
    stopperLeft.position.set(-width / 4, -height / 2 + 0.035, depth / 2 - 0.25);
    shelfGroup.add(stopperLeft);

    // 오른쪽 전면 스토퍼 (위 단)
    const stopperRight = new THREE.Mesh(stopperLeftGeometry, stainlessMaterial);
    stopperRight.position.set(width / 4, -height / 2 + 0.035 + levelDiff, depth / 2 - 0.25);
    shelfGroup.add(stopperRight);

    // 골드 라인 (왼쪽)
    const goldLineGeometry = new THREE.BoxGeometry(width / 2 - 0.06, 0.003, 0.012);
    const goldLineLeft = new THREE.Mesh(goldLineGeometry, goldAccentMaterial);
    goldLineLeft.position.set(-width / 4, -height / 2 + 0.048, depth / 2 - 0.25);
    shelfGroup.add(goldLineLeft);

    // 골드 라인 (오른쪽)
    const goldLineRight = new THREE.Mesh(goldLineGeometry, goldAccentMaterial);
    goldLineRight.position.set(width / 4, -height / 2 + 0.048 + levelDiff, depth / 2 - 0.25);
    shelfGroup.add(goldLineRight);

    // 히트박스
    const hitboxMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide });
    const hitboxGeometry = new THREE.BoxGeometry(width + 0.1, height, depth + 0.5);
    const hitbox = new THREE.Mesh(hitboxGeometry, hitboxMaterial);
    hitbox.position.z = 0.25;
    hitbox.name = `shelfHitbox_${index}`;
    hitbox.userData = { shelfIndex: index };
    shelfGroup.add(hitbox);

    return { group: shelfGroup, hitbox: hitbox };
}

// ===== 와인 배치 (1층: 4+4=8개, 2-12층: 6+6=12개, 단차 적용) =====
function placeWinesOnShelfWithStagger(shelf, wines, sectionWidth, shelfHeight, cabinetDepth, shelfIndex) {
    // 1층은 왼쪽 4개 + 오른쪽 4개 = 8개
    // 2-12층은 왼쪽 6개 + 오른쪽 6개 = 12개
    const isFirstFloor = shelfIndex === 0;
    const leftCount = isFirstFloor ? 4 : 6;
    const rightCount = isFirstFloor ? 4 : 6;
    const levelDifference = 0.045;
    const depthSpacing = isFirstFloor ? 0.25 : 0.20;

    let wineIndex = 0;

    // 왼쪽 열 배치 (아래 단)
    for (let depthIdx = 0; depthIdx < leftCount; depthIdx++) {
        if (wineIndex < wines.length && wines[wineIndex]) {
            const leftBottle = createWineBottle(wines[wineIndex], 'left');

            const leftX = -sectionWidth / 2 + 0.08;
            const zPos = 0.45 - depthIdx * depthSpacing;
            const leftY = -shelfHeight / 2 + 0.05;

            leftBottle.position.set(leftX, leftY, zPos);
            leftBottle.userData = { wine: wines[wineIndex] };
            leftBottle.name = `wine_${wines[wineIndex].id}`;
            shelf.add(leftBottle);
        }
        wineIndex++;
    }

    // 오른쪽 열 배치 (위 단 - 단차 적용)
    for (let depthIdx = 0; depthIdx < rightCount; depthIdx++) {
        if (wineIndex < wines.length && wines[wineIndex]) {
            const rightBottle = createWineBottle(wines[wineIndex], 'right');

            const rightX = sectionWidth / 2 - 0.08;
            const zPos = 0.45 - depthIdx * depthSpacing - 0.10;
            const rightY = -shelfHeight / 2 + 0.05 + levelDifference;

            rightBottle.position.set(rightX, rightY, zPos);
            rightBottle.userData = { wine: wines[wineIndex] };
            rightBottle.name = `wine_${wines[wineIndex].id}`;
            shelf.add(rightBottle);
        }
        wineIndex++;
    }
}

// 텍스처 로더 (전역)
const textureLoader = new THREE.TextureLoader();

// ===== 와인 생성 (병 전체에 이미지 텍스처 감싸기) =====
function createWineBottle(wine, side) {
    const bottleGroup = new THREE.Group();

    // 와인병 프로파일 (단면) - 바닥부터 입구까지 전체
    const points = [];
    // 바닥
    points.push(new THREE.Vector2(0.000, -0.14));
    points.push(new THREE.Vector2(0.032, -0.14));
    // 몸통 아래
    points.push(new THREE.Vector2(0.038, -0.13));
    points.push(new THREE.Vector2(0.040, -0.10));
    // 몸통 중간 (가장 넓은 부분)
    points.push(new THREE.Vector2(0.042, -0.02));
    points.push(new THREE.Vector2(0.042, 0.04));
    // 어깨 부분 (좁아지기 시작)
    points.push(new THREE.Vector2(0.040, 0.06));
    points.push(new THREE.Vector2(0.035, 0.08));
    points.push(new THREE.Vector2(0.025, 0.10));
    // 목 부분
    points.push(new THREE.Vector2(0.015, 0.12));
    points.push(new THREE.Vector2(0.012, 0.14));
    points.push(new THREE.Vector2(0.012, 0.17));
    // 캡 부분
    points.push(new THREE.Vector2(0.014, 0.17));
    points.push(new THREE.Vector2(0.014, 0.20));
    points.push(new THREE.Vector2(0.000, 0.20));

    // LatheGeometry로 병 전체 형태 생성
    const bottleGeometry = new THREE.LatheGeometry(points, 32);

    // 이미지 경로 결정 (image 필드가 있으면 사용, 없으면 positionCode로 생성)
    let imagePath = null;
    if (wine) {
        if (wine.image) {
            imagePath = `data/${wine.image}`;
        } else if (wine.positionCode) {
            imagePath = `data/images/${wine.positionCode}.png`;
        }
    }

    // 이미지가 있으면 텍스처 적용, 없으면 기본 색상
    let bottleMaterial;

    if (imagePath) {
        const texture = textureLoader.load(
            imagePath,
            (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
            }
        );

        bottleMaterial = new THREE.MeshStandardMaterial({
            map: texture,
            side: THREE.DoubleSide,
            metalness: 0.15,
            roughness: 0.35
        });
    } else {
        // 이미지 없으면 기본 와인색
        bottleMaterial = new THREE.MeshStandardMaterial({
            color: 0x2d1420,
            metalness: 0.3,
            roughness: 0.25,
            side: THREE.DoubleSide
        });
    }

    const bottle = new THREE.Mesh(bottleGeometry, bottleMaterial);
    bottleGroup.add(bottle);

    // 병을 가로로 눕히기
    bottleGroup.rotation.z = Math.PI / 2;

    // 라벨이 카메라를 향하도록
    if (side === 'left') {
        bottleGroup.rotation.y = Math.PI;
    } else {
        bottleGroup.rotation.y = 0;
    }

    return bottleGroup;
}

// ===== 와인 색상 결정 =====
function getWineColor(grape) {
    const whiteGrapes = ['Chardonnay', 'Sauvignon Blanc', 'Riesling', 'Sémillon'];
    if (!grape) return 0x3d1a2a;

    const grapeLower = grape.toLowerCase();
    for (const white of whiteGrapes) {
        if (grapeLower.includes(white.toLowerCase())) {
            return 0xb8a040;
        }
    }
    if (grapeLower.includes('champagne') || grapeLower.includes('sparkling')) {
        return 0xc4b880;
    }
    return 0x3d1a2a;
}

// ===== 바닥 생성 (전체 화면 반사 바닥 - 블루 틴트) =====
function createFloor() {
    // 메인 바닥 (어두운 블루 대리석 느낌)
    const floorGeometry = new THREE.PlaneGeometry(100, 100);
    const floorMaterial = new THREE.MeshStandardMaterial({
        color: 0x050810,
        metalness: 0.6,
        roughness: 0.3
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.4;
    floor.receiveShadow = true;
    scene.add(floor);

    // 전체 반사 레이어 (블루 틴트 거울 효과)
    const reflectorGeometry = new THREE.PlaneGeometry(100, 100);
    const reflectorMaterial = new THREE.MeshStandardMaterial({
        color: 0x0a1525,
        metalness: 0.85,
        roughness: 0.15,
        transparent: true,
        opacity: 0.35
    });
    const reflector = new THREE.Mesh(reflectorGeometry, reflectorMaterial);
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.y = -1.39;
    scene.add(reflector);

    // 와인셀러 바로 아래 하이라이트 반사 (블루 글로우)
    const highlightGeometry = new THREE.PlaneGeometry(3, 4);
    const highlightMaterial = new THREE.MeshStandardMaterial({
        color: 0x0a1830,
        metalness: 0.95,
        roughness: 0.05,
        transparent: true,
        opacity: 0.6
    });
    const highlight = new THREE.Mesh(highlightGeometry, highlightMaterial);
    highlight.rotation.x = -Math.PI / 2;
    highlight.position.set(0, -1.38, 0.5);
    scene.add(highlight);

    // 블루 LED 글로우 링 (바닥 효과)
    const glowRingGeometry = new THREE.RingGeometry(1.5, 2.5, 64);
    const glowRingMaterial = new THREE.MeshBasicMaterial({
        color: 0x0066ff,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide
    });
    const glowRing = new THREE.Mesh(glowRingGeometry, glowRingMaterial);
    glowRing.rotation.x = -Math.PI / 2;
    glowRing.position.set(0, -1.37, 0.5);
    scene.add(glowRing);
}

// ===== 파티클 효과 =====
function createParticles() {
    const particleCount = isMobile ? 40 : 80;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i += 3) {
        positions[i] = (Math.random() - 0.5) * 15;
        positions[i + 1] = Math.random() * 8;
        positions[i + 2] = (Math.random() - 0.5) * 15;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
        color: 0x4488ff,
        size: isMobile ? 0.03 : 0.02,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending
    });

    particles = new THREE.Points(geometry, material);
    particles.name = 'particles';
    scene.add(particles);
}

// ===== 이벤트 리스너 =====
function setupEventListeners() {
    window.addEventListener('resize', onWindowResize);
    renderer.domElement.addEventListener('click', onCanvasClick);
    renderer.domElement.addEventListener('touchend', onCanvasTouchEnd, { passive: false });

    document.getElementById('back-btn').addEventListener('click', goBack);
    document.getElementById('back-btn').addEventListener('touchend', (e) => {
        e.preventDefault();
        goBack();
    });

    document.getElementById('close-card').addEventListener('click', closeWineCard);
    document.getElementById('close-card').addEventListener('touchend', (e) => {
        e.preventDefault();
        closeWineCard();
    });

    document.getElementById('wine-card-overlay').addEventListener('click', (e) => {
        if (e.target.id === 'wine-card-overlay') closeWineCard();
    });

    // 테마 스위치 버튼
    document.getElementById('theme-switch').addEventListener('click', switchTheme);
    document.getElementById('theme-switch').addEventListener('touchend', (e) => {
        e.preventDefault();
        switchTheme();
    });

    // 층 선택 버튼
    document.querySelectorAll('.floor-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const floorIndex = parseInt(e.target.dataset.floor);
            if (!isNaN(floorIndex)) {
                openShelf(floorIndex);
            }
        });
        btn.addEventListener('touchend', (e) => {
            e.preventDefault();
            const floorIndex = parseInt(e.target.dataset.floor);
            if (!isNaN(floorIndex)) {
                openShelf(floorIndex);
            }
        });
    });
}

function onWindowResize() {
    isMobile = window.innerWidth < 768;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.fov = isMobile ? 65 : 55;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);

    // 현재 뷰에 따라 카메라 위치 재조정
    if (currentView === 'overview' && !isAnimating) {
        const { position, lookAt } = calculateOverviewCamera();
        camera.position.set(position.x, position.y, position.z);
        camera.lookAt(lookAt.x, lookAt.y, lookAt.z);
        controls.target.set(lookAt.x, lookAt.y, lookAt.z);
    } else if (currentView === 'front' && !isAnimating) {
        const { position, lookAt } = calculateFrontViewCamera();
        camera.position.set(position.x, position.y, position.z);
        camera.lookAt(lookAt.x, lookAt.y, lookAt.z);
    } else if (currentView === 'shelf' && selectedShelfMesh && !isAnimating) {
        // 선반 뷰일 때 카메라 재계산
        recalculateShelfViewCamera();
    }
}

// 선반 뷰 카메라 재계산
function recalculateShelfViewCamera() {
    if (!selectedShelfMesh) return;

    const shelf = selectedShelfMesh;
    const shelfWorldPos = new THREE.Vector3();
    shelf.getWorldPosition(shelfWorldPos);
    const shelfY = shelfWorldPos.y;

    // 카메라: 선반보다 1.2 위 (12층과 동일한 상대 위치)
    const cameraHeight = shelfY + 1.2;
    const cameraDistance = isMobile ? 3.0 : 2.8;
    const targetZ = 2.0;

    camera.position.set(0, cameraHeight, cameraDistance);
    camera.lookAt(0, shelfY, targetZ);
}

function onCanvasTouchEnd(event) {
    event.preventDefault();
    if (event.changedTouches.length > 0) {
        const touch = event.changedTouches[0];
        handleInteraction(touch.clientX, touch.clientY);
    }
}

function onCanvasClick(event) {
    handleInteraction(event.clientX, event.clientY);
}

function handleInteraction(clientX, clientY) {
    if (isAnimating) return;

    mouse.x = (clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);

    if (currentView === 'overview') {
        const intersects = raycaster.intersectObject(wineCellar, true);
        if (intersects.length > 0) {
            transitionToFrontView();
        }
    } else if (currentView === 'front') {
        const intersects = raycaster.intersectObjects(shelfHitboxes, false);
        if (intersects.length > 0) {
            const hitbox = intersects[0].object;
            const shelfIndex = hitbox.userData.shelfIndex;
            if (shelfIndex !== undefined) {
                openShelf(shelfIndex);
            }
        }
    } else if (currentView === 'shelf') {
        const wineBottles = [];
        if (selectedShelfMesh) {
            selectedShelfMesh.traverse((child) => {
                if (child.userData && child.userData.wine) {
                    wineBottles.push(child);
                }
            });
        }

        const intersects = raycaster.intersectObjects(wineBottles, true);
        if (intersects.length > 0) {
            let obj = intersects[0].object;
            while (obj && !obj.userData?.wine) {
                obj = obj.parent;
            }
            if (obj && obj.userData?.wine) {
                showWineCard(obj.userData.wine);
            }
        }
    }
}

function transitionToFrontView() {
    if (isAnimating) return;
    isAnimating = true;

    currentView = 'front';
    controls.autoRotate = false;
    controls.enabled = false;

    // 테마 스위치 버튼 숨기기
    hideThemeSwitch();

    // 반응형 카메라 위치 계산
    const { position, lookAt } = calculateFrontViewCamera();

    animateCamera(position, lookAt, 1200, () => {
        isAnimating = false;
        document.getElementById('hint').classList.add('hidden');
        document.getElementById('back-btn').classList.remove('hidden');
        document.getElementById('floor-selector').classList.remove('hidden');
        showShelfHint();
    });
}

// 프론트 뷰 카메라 위치 계산 (반응형)
function calculateFrontViewCamera() {
    const fov = camera.fov * (Math.PI / 180);
    const aspect = camera.aspect;

    // 와인셀러 전체 크기 (폭 줄임)
    const cellarWidth = 2.4;
    const cellarHeight = 4.5;

    // 수평/수직 FOV 기반 거리 계산
    const hFov = 2 * Math.atan(Math.tan(fov / 2) * aspect);
    const distanceForWidth = (cellarWidth / 2) / Math.tan(hFov / 2);
    const distanceForHeight = (cellarHeight / 2) / Math.tan(fov / 2);

    // 더 큰 값 사용 + 여유
    let baseDistance = Math.max(distanceForWidth, distanceForHeight) * 1.2;

    // 모바일 보정
    const mobileBonus = isMobile ? 0.8 : 0;

    const cameraDistance = Math.max(baseDistance + mobileBonus, 5.5);
    const cameraHeight = 2.0 + (isMobile ? 0.3 : 0);
    const lookAtHeight = 1.0;

    return {
        position: { x: 0, y: cameraHeight, z: cameraDistance },
        lookAt: { x: 0, y: lookAtHeight, z: 0 }
    };
}

function showShelfHint() {
    const hint = document.getElementById('hint');
    hint.querySelector('span').textContent = '원하는 선반을 클릭하세요';
    hint.classList.remove('hidden');
}

function openShelf(shelfIndex) {
    if (isAnimating) return;
    isAnimating = true;

    currentView = 'shelf';
    selectedShelf = shelfIndex;
    selectedShelfMesh = shelves[shelfIndex];

    document.getElementById('hint').classList.add('hidden');
    document.getElementById('floor-selector').classList.add('hidden');

    const shelf = shelves[shelfIndex];

    // 선반의 월드 좌표에서 Y 위치 가져오기
    const shelfWorldPos = new THREE.Vector3();
    shelf.getWorldPosition(shelfWorldPos);
    const shelfY = shelfWorldPos.y;

    // 선반을 앞으로 슬라이드
    const targetZ = 2.0;
    animateShelfSlide(shelf, targetZ, 800);

    // ===== 뒤쪽 배경 어둡게 처리 =====
    showShelfBackdrop(shelfIndex);

    // === 12층 시점 그대로 유지하며 카메라도 같이 이동 ===
    const cameraHeight = shelfY + 1.2;
    const cameraDistance = isMobile ? 3.0 : 2.8;
    const lookAtY = shelfY;

    const targetPosition = { x: 0, y: cameraHeight, z: cameraDistance };
    const targetLookAt = { x: 0, y: lookAtY, z: targetZ };

    animateCamera(targetPosition, targetLookAt, 1000, () => {
        isAnimating = false;
        // 와인 라벨 표시
        showWineLabels(shelfIndex);
        const hint = document.getElementById('hint');
        hint.querySelector('span').textContent = '와인을 클릭하여 상세 정보를 확인하세요';
        hint.classList.remove('hidden');
    });
}

// ===== 와인 라벨 표시/숨기기 =====
let wineLabelsVisible = false;
let labelUpdateRAF = null;

function showWineLabels(shelfIndex) {
    const container = document.getElementById('wine-labels-container');
    container.innerHTML = '';

    const wines = getWinesByShelf(shelfIndex);
    const shelf = shelves[shelfIndex];

    // 1층은 4+4, 나머지는 6+6
    const isFirstFloor = shelfIndex === 0;
    const leftCount = isFirstFloor ? 4 : 6;

    wines.forEach((wine, index) => {
        if (!wine) return;

        // 와인 오브젝트 찾기
        const wineObj = shelf.getObjectByName(`wine_${wine.id}`);
        if (!wineObj) return;

        const label = document.createElement('div');
        label.className = 'wine-label';
        label.dataset.wineId = wine.id;

        // 왼쪽/오른쪽 구분
        const isLeft = index < leftCount;
        label.classList.add(isLeft ? 'label-left' : 'label-right');

        // 애니메이션 딜레이
        label.style.animationDelay = `${index * 0.04}s`;

        // 짧은 이름 (최대 12자)
        const shortName = (wine.nameKr || wine.name).length > 12
            ? (wine.nameKr || wine.name).substring(0, 12) + '…'
            : (wine.nameKr || wine.name);

        label.innerHTML = `
            <div class="label-content">
                <span class="label-vintage">${wine.vintage}</span>
                <span class="label-name">${shortName}</span>
            </div>
        `;

        // 라벨 클릭 시 와인 카드 표시
        label.addEventListener('click', () => {
            showWineCard(wine);
        });

        container.appendChild(label);
    });

    wineLabelsVisible = true;
    updateWineLabels();
}

function hideWineLabels() {
    const container = document.getElementById('wine-labels-container');
    container.innerHTML = '';
    wineLabelsVisible = false;

    if (labelUpdateRAF) {
        cancelAnimationFrame(labelUpdateRAF);
        labelUpdateRAF = null;
    }
}

function updateWineLabels() {
    if (!wineLabelsVisible || !selectedShelfMesh) return;

    const container = document.getElementById('wine-labels-container');
    const labels = container.querySelectorAll('.wine-label');

    labels.forEach(label => {
        const wineId = parseInt(label.dataset.wineId);
        const wineObj = selectedShelfMesh.getObjectByName(`wine_${wineId}`);

        if (!wineObj) return;

        // 와인의 월드 좌표
        const worldPos = new THREE.Vector3();
        wineObj.getWorldPosition(worldPos);

        // 화면 좌표로 변환
        const screenPos = worldPos.clone();
        screenPos.project(camera);

        const x = (screenPos.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-screenPos.y * 0.5 + 0.5) * window.innerHeight - 35; // 위로 35px 올림

        // 화면 밖이면 숨기기
        if (screenPos.z > 1 || x < -50 || x > window.innerWidth + 50 || y < -30 || y > window.innerHeight + 30) {
            label.style.visibility = 'hidden';
        } else {
            label.style.visibility = 'visible';
            label.style.left = `${x}px`;
            label.style.top = `${y}px`;
        }
    });

    // 계속 업데이트
    if (wineLabelsVisible) {
        labelUpdateRAF = requestAnimationFrame(updateWineLabels);
    }
}

// ===== 선반 뷰 배경 어둡게 처리 =====
let originalMaterials = new Map();
let selectedShelfObjects = new Set();  // 선택된 선반의 모든 오브젝트 uuid

function showShelfBackdrop(selectedShelfIndex) {
    const darkFactor = 0.15;

    // 먼저 선택된 선반의 모든 자식 오브젝트 uuid 수집
    selectedShelfObjects.clear();
    const selectedShelf = shelves[selectedShelfIndex];
    selectedShelf.traverse((obj) => {
        selectedShelfObjects.add(obj.uuid);
    });

    // 와인셀러의 프레임, 유리 등 (선반 제외한 부분) 어둡게
    wineCellar.children.forEach((child) => {
        // 선반들은 건너뛰기 (나중에 별도 처리)
        if (child.name && child.name.startsWith('shelf_')) {
            return;
        }

        child.traverse((obj) => {
            if (obj.isMesh && obj.material) {
                const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
                materials.forEach((mat) => {
                    if (!originalMaterials.has(mat.uuid)) {
                        originalMaterials.set(mat.uuid, {
                            color: mat.color ? mat.color.clone() : null,
                            emissive: mat.emissive ? mat.emissive.clone() : null
                        });
                    }
                    if (mat.color) mat.color.multiplyScalar(darkFactor);
                    if (mat.emissive) mat.emissive.multiplyScalar(darkFactor);
                });
            }
        });
    });

    // 선택되지 않은 선반들만 어둡게 + 와인 숨기기
    shelves.forEach((shelf, index) => {
        if (index !== selectedShelfIndex) {
            shelf.traverse((obj) => {
                if (obj.isMesh && obj.material) {
                    // 와인은 숨기기
                    if (obj.name && obj.name.startsWith('wine_')) {
                        if (!originalMaterials.has(obj.uuid)) {
                            originalMaterials.set(obj.uuid, { visible: obj.visible });
                        }
                        obj.visible = false;
                        return;
                    }

                    // 선반 자체는 어둡게
                    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
                    materials.forEach((mat) => {
                        if (!originalMaterials.has(mat.uuid)) {
                            originalMaterials.set(mat.uuid, {
                                color: mat.color ? mat.color.clone() : null,
                                emissive: mat.emissive ? mat.emissive.clone() : null
                            });
                        }
                        if (mat.color) mat.color.multiplyScalar(darkFactor);
                        if (mat.emissive) mat.emissive.multiplyScalar(darkFactor);
                    });
                }
            });
        }
    });

    // 파티클 숨기기
    if (particles) particles.visible = false;

    // 씬의 안개도 더 짙게
    if (scene.fog) {
        scene.fog.near = 2;
        scene.fog.far = 8;
    }
}

function hideShelfBackdrop() {
    // 모든 오브젝트 원래 상태로 복원
    wineCellar.traverse((obj) => {
        if (obj.isMesh && obj.material) {
            // 숨겨진 오브젝트 복원
            if (originalMaterials.has(obj.uuid)) {
                const original = originalMaterials.get(obj.uuid);
                if (original.visible !== undefined) {
                    obj.visible = original.visible;
                }
            }

            const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
            materials.forEach((mat) => {
                if (originalMaterials.has(mat.uuid)) {
                    const original = originalMaterials.get(mat.uuid);
                    if (original.color) mat.color.copy(original.color);
                    if (original.emissive) mat.emissive.copy(original.emissive);
                }
            });
        }
    });

    // 선반들도 복원
    shelves.forEach((shelf) => {
        shelf.traverse((obj) => {
            if (obj.isMesh) {
                if (originalMaterials.has(obj.uuid)) {
                    const original = originalMaterials.get(obj.uuid);
                    if (original.visible !== undefined) {
                        obj.visible = original.visible;
                    }
                }
                if (obj.material) {
                    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
                    materials.forEach((mat) => {
                        if (originalMaterials.has(mat.uuid)) {
                            const original = originalMaterials.get(mat.uuid);
                            if (original.color) mat.color.copy(original.color);
                            if (original.emissive) mat.emissive.copy(original.emissive);
                        }
                    });
                }
            }
        });
    });

    // 파티클 다시 보이기
    if (particles) particles.visible = true;

    // 안개 원래대로
    if (scene.fog) {
        scene.fog.near = 10;
        scene.fog.far = 35;
    }

    // 클리어
    originalMaterials.clear();
    selectedShelfObjects.clear();
}

function animateShelfSlide(shelf, targetZ, duration) {
    const startZ = shelf.position.z;
    const startTime = Date.now();

    function animate() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = easeOutCubic(progress);
        shelf.position.z = startZ + (targetZ - startZ) * eased;

        if (progress < 1) {
            requestAnimationFrame(animate);
        }
    }
    animate();
}

function animateCamera(targetPosition, targetLookAt, duration, onComplete) {
    const startPosition = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
    const startTime = Date.now();

    const currentLookAt = new THREE.Vector3();
    camera.getWorldDirection(currentLookAt);
    currentLookAt.multiplyScalar(5).add(camera.position);

    function animate() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = easeOutCubic(progress);

        camera.position.x = startPosition.x + (targetPosition.x - startPosition.x) * eased;
        camera.position.y = startPosition.y + (targetPosition.y - startPosition.y) * eased;
        camera.position.z = startPosition.z + (targetPosition.z - startPosition.z) * eased;

        const lookX = currentLookAt.x + (targetLookAt.x - currentLookAt.x) * eased;
        const lookY = currentLookAt.y + (targetLookAt.y - currentLookAt.y) * eased;
        const lookZ = currentLookAt.z + (targetLookAt.z - currentLookAt.z) * eased;
        camera.lookAt(lookX, lookY, lookZ);

        if (progress < 1) {
            requestAnimationFrame(animate);
        } else {
            // 애니메이션 완료 시 정확한 최종 위치로 설정
            camera.position.set(targetPosition.x, targetPosition.y, targetPosition.z);
            camera.lookAt(targetLookAt.x, targetLookAt.y, targetLookAt.z);
            if (onComplete) {
                onComplete();
            }
        }
    }
    animate();
}

function showWineCard(wine) {
    if (isAnimating) return;

    currentView = 'wine';
    document.getElementById('hint').classList.add('hidden');

    // 와인 라벨 숨기기
    hideWineLabels();

    document.getElementById('card-vintage').textContent = wine.vintage;
    document.getElementById('card-country').textContent = wine.country;
    // 한글 이름이 있으면 한글 이름 표시, 없으면 영문명
    document.getElementById('card-wine-name').textContent = wine.nameKr || wine.name;
    // 지역 정보 (중복 제거: region만 있으면 region, 없으면 국가명만)
    document.getElementById('card-region').textContent = wine.region || wine.countryName || '';
    document.getElementById('card-position').textContent = wine.position;
    document.getElementById('card-grape').textContent = wine.grape || '-';

    // 가격 표시
    document.getElementById('card-price').textContent = wine.price && wine.price > 0
        ? wine.price.toLocaleString('ko-KR') + '원'
        : '-';

    // 구매처 표시
    document.getElementById('card-purchase').textContent = wine.purchasePlace || '-';

    // Wine Searcher 해외 평균가
    document.getElementById('card-searcher-price').textContent = wine.wineSearcherPrice && wine.wineSearcherPrice > 0
        ? '$' + wine.wineSearcherPrice.toLocaleString()
        : '-';

    // VIVINO 평점 (소수점 그대로)
    document.getElementById('card-vivino').textContent = wine.vivinoRating && wine.vivinoRating > 0
        ? wine.vivinoRating.toFixed(1)
        : '-';

    // 비고 표시
    const descEl = document.getElementById('card-description');
    const descWrap = document.getElementById('card-description-wrap');
    if (wine.description && wine.description.trim()) {
        descEl.textContent = wine.description;
        descWrap.style.display = 'block';
    } else {
        descWrap.style.display = 'none';
    }

    const imgEl = document.getElementById('card-wine-image');
    // 이미지 경로 결정 (image 필드가 있으면 사용, 없으면 positionCode로 생성)
    if (wine.image) {
        imgEl.src = `data/${wine.image}`;
    } else if (wine.positionCode) {
        imgEl.src = `data/images/${wine.positionCode}.png`;
    } else {
        // 둘 다 없는 경우 대체 이미지
        imgEl.src = 'data/a11.png';
    }
    imgEl.onerror = function() {
        const isWhite = wine.grape && (
            wine.grape.toLowerCase().includes('chardonnay') ||
            wine.grape.toLowerCase().includes('sauvignon blanc') ||
            wine.grape.toLowerCase().includes('riesling')
        );
        const bottleColor = isWhite ? '%23b8a040' : '%233d1a2a';
        this.src = `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 300"><defs><linearGradient id="bottle" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" style="stop-color:${bottleColor}"/><stop offset="100%" style="stop-color:%231a0a10"/></linearGradient></defs><rect x="42" y="0" width="16" height="35" rx="3" fill="%23C41E3A"/><rect x="38" y="35" width="24" height="15" rx="2" fill="${bottleColor}"/><rect x="32" y="50" width="36" height="200" rx="8" fill="url(%23bottle)"/><rect x="28" y="100" width="44" height="90" rx="4" fill="%23f8f4e8" opacity="0.95"/><rect x="32" y="115" width="36" height="20" rx="2" fill="%238B0000" opacity="0.8"/></svg>`;
    };

    const overlay = document.getElementById('wine-card-overlay');
    overlay.classList.remove('hidden');
    requestAnimationFrame(() => overlay.classList.add('visible'));
}

function closeWineCard() {
    if (isAnimating) return;

    const overlay = document.getElementById('wine-card-overlay');
    overlay.classList.remove('visible');

    setTimeout(() => {
        overlay.classList.add('hidden');
        currentView = 'shelf';
        // 와인 라벨 다시 표시
        if (selectedShelf !== null) {
            showWineLabels(selectedShelf);
        }
        const hint = document.getElementById('hint');
        hint.querySelector('span').textContent = '와인을 클릭하여 상세 정보를 확인하세요';
        hint.classList.remove('hidden');
    }, 300);
}

function goBack() {
    if (isAnimating) return;

    if (currentView === 'wine') {
        closeWineCard();
    } else if (currentView === 'shelf') {
        isAnimating = true;

        // 와인 라벨 숨기기
        hideWineLabels();

        // 어두운 배경 제거
        hideShelfBackdrop();

        if (selectedShelfMesh) {
            animateShelfSlide(selectedShelfMesh, 0, 600);
        }

        // 반응형 카메라 위치 사용
        const { position, lookAt } = calculateFrontViewCamera();

        animateCamera(position, lookAt, 800, () => {
            isAnimating = false;
            currentView = 'front';
            selectedShelf = null;
            selectedShelfMesh = null;
            document.getElementById('floor-selector').classList.remove('hidden');
            showShelfHint();
        });
    } else if (currentView === 'front') {
        isAnimating = true;

        currentView = 'overview';
        document.getElementById('hint').querySelector('span').textContent = '와인셀러를 클릭하여 탐색하세요';
        document.getElementById('hint').classList.remove('hidden');
        document.getElementById('back-btn').classList.add('hidden');
        document.getElementById('floor-selector').classList.add('hidden');

        // 테마 스위치 버튼 다시 표시
        showThemeSwitch();

        // 반응형 overview 카메라 위치
        const { position, lookAt } = calculateOverviewCamera();

        animateCamera(position, lookAt, 1200, () => {
            isAnimating = false;
            controls.enabled = true;
            controls.autoRotate = true;
            controls.target.set(0, lookAt.y, 0);
        });
    }
}

// 오버뷰 카메라 위치 계산 (반응형)
function calculateOverviewCamera() {
    const fov = camera.fov * (Math.PI / 180);
    const aspect = camera.aspect;

    // 와인셀러 전체 + 여유 공간 (폭 줄임)
    const viewWidth = 3.0;
    const viewHeight = 5.0;

    const hFov = 2 * Math.atan(Math.tan(fov / 2) * aspect);
    const distanceForWidth = (viewWidth / 2) / Math.tan(hFov / 2);
    const distanceForHeight = (viewHeight / 2) / Math.tan(fov / 2);

    let baseDistance = Math.max(distanceForWidth, distanceForHeight) * 1.3;
    const mobileBonus = isMobile ? 1.2 : 0;

    const cameraDistance = Math.max(baseDistance + mobileBonus, 8.0);
    const cameraHeight = 4.0 + (isMobile ? 0.5 : 0);

    return {
        position: { x: 0, y: cameraHeight, z: cameraDistance },
        lookAt: { x: 0, y: 0.5, z: 0 }
    };
}

function getRatingStars(rating) {
    const fullStars = Math.floor(rating);
    const hasHalf = rating % 1 >= 0.5;
    let stars = '★'.repeat(fullStars);
    if (hasHalf) stars += '☆';
    return stars || '★★★';
}

function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}

function animate() {
    requestAnimationFrame(animate);

    if (particles) {
        particles.rotation.y += 0.0002;
        const positions = particles.geometry.attributes.position.array;
        for (let i = 1; i < positions.length; i += 3) {
            positions[i] += Math.sin(Date.now() * 0.0006 + i) * 0.0006;
        }
        particles.geometry.attributes.position.needsUpdate = true;
    }

    // 디스플레이 부드러운 깜박임 효과
    const display = scene.getObjectByName('display');
    if (display) {
        const pulse = 0.7 + Math.sin(Date.now() * 0.003) * 0.15;
        display.material.opacity = pulse;
    }

    // OrbitControls는 overview 모드에서만 업데이트
    if (currentView === 'overview') {
        controls.update();
    }

    renderer.render(scene, camera);
}

// ===== 테마 전환 기능 =====
function switchTheme() {
    const currentIndex = themes.indexOf(currentTheme);
    const nextIndex = (currentIndex + 1) % themes.length;
    currentTheme = themes[nextIndex];

    // CSS 테마 변수 변경
    if (currentTheme === 'blue') {
        document.body.removeAttribute('data-theme');
    } else {
        document.body.setAttribute('data-theme', currentTheme);
    }

    // 3D 조명 색상 변경
    applyThemeToScene(currentTheme);
}

function applyThemeToScene(themeName) {
    const colors = themeColors[themeName];

    // 안개 색상 변경
    scene.fog.color.setHex(colors.fog);
    scene.background.setHex(colors.fog);

    // 악센트 조명 직접 찾아서 색상 변경 (멀리 있는 파란색 두 개)
    const accentLight1 = scene.getObjectByName('accentLight1');
    const accentLight2 = scene.getObjectByName('accentLight2');
    if (accentLight1) accentLight1.color.setHex(colors.accent);
    if (accentLight2) accentLight2.color.setHex(colors.accent);

    // 조명 색상 변경 - scene 전체 순회
    scene.traverse((obj) => {
        // PointLight, SpotLight 색상 변경
        if (obj.isPointLight || obj.isSpotLight) {
            // 이미 처리한 악센트 조명은 건너뜀
            if (obj.name === 'accentLight1' || obj.name === 'accentLight2') return;

            // 메인 LED 조명들
            if (obj.color) {
                const originalHex = obj.color.getHex();
                // 블루/마젠타/그린 계열 조명 변경
                if (isBlueFamily(originalHex) || isMagentaFamily(originalHex) || isGreenFamily(originalHex)) {
                    // 강도에 따라 primary, soft, deep 중 선택
                    if (obj.intensity >= 1.0) {
                        obj.color.setHex(colors.primary);
                    } else if (obj.intensity >= 0.5) {
                        obj.color.setHex(colors.soft);
                    } else {
                        obj.color.setHex(colors.deep);
                    }
                }
            }
        }

        // MeshBasicMaterial 글로우 효과 변경 (sideGlow는 제외)
        if (obj.isMesh && obj.material && obj.material.isMeshBasicMaterial) {
            // sideGlow는 검은색 유지, 색상 변경 제외
            if (obj.name === 'sideGlow') return;

            const matColor = obj.material.color.getHex();
            if (isBlueFamily(matColor) || isMagentaFamily(matColor) || isGreenFamily(matColor)) {
                if (obj.material.opacity >= 0.5) {
                    obj.material.color.setHex(colors.glow);
                } else {
                    obj.material.color.setHex(colors.soft);
                }
            }
        }
    });

    // 파티클 색상 변경
    if (particles && particles.material) {
        particles.material.color.setHex(colors.particle);
    }

    // 와인셀러 내부 조명 변경
    if (wineCellar) {
        wineCellar.traverse((obj) => {
            if (obj.isPointLight) {
                const originalHex = obj.color.getHex();
                if (isBlueFamily(originalHex) || isMagentaFamily(originalHex) || isGreenFamily(originalHex)) {
                    if (obj.intensity >= 1.0) {
                        obj.color.setHex(colors.primary);
                    } else if (obj.intensity >= 0.5) {
                        obj.color.setHex(colors.soft);
                    } else {
                        obj.color.setHex(colors.deep);
                    }
                }
            }

            // 글로우 메쉬 (sideGlow는 제외)
            if (obj.isMesh && obj.material && obj.material.isMeshBasicMaterial) {
                // sideGlow는 검은색 유지
                if (obj.name === 'sideGlow') return;

                const matColor = obj.material.color.getHex();
                if (isBlueFamily(matColor) || isMagentaFamily(matColor) || isGreenFamily(matColor)) {
                    obj.material.color.setHex(colors.glow);
                }
            }
        });
    }

    // 바닥 글로우 링 색상 변경
    scene.traverse((obj) => {
        if (obj.isMesh && obj.geometry && obj.geometry.type === 'RingGeometry') {
            if (obj.material && obj.material.isMeshBasicMaterial) {
                obj.material.color.setHex(colors.glowRing);
            }
        }
    });
}

// 색상 계열 판별 함수
function isBlueFamily(hex) {
    // 블루 계열: 파란색 위주
    const r = (hex >> 16) & 0xff;
    const g = (hex >> 8) & 0xff;
    const b = hex & 0xff;
    return b > r && b > g * 0.8;
}

function isMagentaFamily(hex) {
    // 마젠타 계열: 빨간색 + 파란색
    const r = (hex >> 16) & 0xff;
    const g = (hex >> 8) & 0xff;
    const b = hex & 0xff;
    return r > g && b < r;
}

function isGreenFamily(hex) {
    // 그린 계열: 녹색 위주
    const r = (hex >> 16) & 0xff;
    const g = (hex >> 8) & 0xff;
    const b = hex & 0xff;
    return g > r && g > b * 0.8;
}

// 테마 스위치 버튼 표시/숨김
function showThemeSwitch() {
    document.getElementById('theme-switch').classList.remove('hidden');
}

function hideThemeSwitch() {
    document.getElementById('theme-switch').classList.add('hidden');
}

window.addEventListener('DOMContentLoaded', init);
