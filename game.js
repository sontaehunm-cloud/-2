// 게임 상수
const MAP_SIZE = 70;
const TILE_SIZE = 10;
const CANVAS_SIZE = MAP_SIZE * TILE_SIZE;

// 건물 타입
const BUILDING_TYPES = {
    NONE: 0,
    BASE: 1,
    FARM: 2,
    MINE: 3,
    BARRACKS: 4
};

// 자원 타입
const RESOURCE_TYPES = {
    NONE: 0,
    FOOD: 1,
    MINERAL: 2
};

// 지형 타입
const TERRAIN_TYPES = {
    PLAIN: 0,      // 평야 - 기본
    FOREST: 1,     // 숲 - 방어 보너스
    MOUNTAIN: 2,   // 산 - 이동 불가, 방어 보너스 높음
    LAKE: 3        // 호수 - 이동 불가
};

// 병사 타입
const SOLDIER_TYPES = {
    INFANTRY: 0,   // 보병 - 균형잡힌 능력
    ARCHER: 1,     // 궁수 - 공격력 높음, 방어력 낮음
    CAVALRY: 2     // 기병 - 이동력 높음, 평야에서 강함
};

// 병사 스탯
const SOLDIER_STATS = {
    [SOLDIER_TYPES.INFANTRY]: {
        name: '보병',
        icon: '🛡️',
        attack: 10,
        defense: 10,
        cost: { food: 15, mineral: 10 },
        forestBonus: 0.2,
        mountainBonus: 0.3
    },
    [SOLDIER_TYPES.ARCHER]: {
        name: '궁수',
        icon: '🏹',
        attack: 15,
        defense: 5,
        cost: { food: 20, mineral: 5 },
        forestBonus: 0.3,
        mountainBonus: 0.4
    },
    [SOLDIER_TYPES.CAVALRY]: {
        name: '기병',
        icon: '🐎',
        attack: 12,
        defense: 8,
        cost: { food: 25, mineral: 15 },
        plainBonus: 0.4,
        mountainBonus: -0.3
    }
};

// 게임 상태
const game = {
    map: [],
    players: [],
    currentPlayerIndex: 0,
    turnNumber: 1,
    selectedTile: null,
    selectedSoldierTile: null, // 병사 이동용
    numPlayers: 2,
    canvas: null,
    ctx: null,
    selectedSoldierType: SOLDIER_TYPES.INFANTRY,
    moveMode: false
};

// 타일 클래스
class Tile {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.owner = null;
        this.building = BUILDING_TYPES.NONE;
        this.resourceType = RESOURCE_TYPES.NONE;
        this.terrain = TERRAIN_TYPES.PLAIN;
        this.units = {
            [SOLDIER_TYPES.INFANTRY]: 0,
            [SOLDIER_TYPES.ARCHER]: 0,
            [SOLDIER_TYPES.CAVALRY]: 0
        };
    }

    getTotalUnits() {
        return this.units[SOLDIER_TYPES.INFANTRY] +
               this.units[SOLDIER_TYPES.ARCHER] +
               this.units[SOLDIER_TYPES.CAVALRY];
    }

    isPassable() {
        return this.terrain !== TERRAIN_TYPES.MOUNTAIN &&
               this.terrain !== TERRAIN_TYPES.LAKE;
    }
}

// 플레이어 클래스
class Player {
    constructor(index, name, color) {
        this.index = index;
        this.name = name;
        this.color = color;
        this.food = 200;      // 초기 자원 증가
        this.mineral = 100;   // 초기 자원 증가
        this.startX = 0;
        this.startY = 0;
    }

    getTotalSoldiers() {
        let total = 0;
        for (let y = 0; y < MAP_SIZE; y++) {
            for (let x = 0; x < MAP_SIZE; x++) {
                const tile = game.map[y][x];
                if (tile.owner === this.index) {
                    total += tile.getTotalUnits();
                }
            }
        }
        return total;
    }

    getTerritoryCount() {
        let count = 0;
        for (let y = 0; y < MAP_SIZE; y++) {
            for (let x = 0; x < MAP_SIZE; x++) {
                if (game.map[y][x].owner === this.index) {
                    count++;
                }
            }
        }
        return count;
    }
}

// 초기화
function init() {
    document.querySelectorAll('.player-count-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.player-count-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            game.numPlayers = parseInt(this.dataset.players);
        });
    });

    document.getElementById('startGameBtn').addEventListener('click', startGame);
}

// 게임 시작
function startGame() {
    document.getElementById('setupScreen').classList.add('hidden');
    document.getElementById('gameScreen').classList.remove('hidden');

    game.canvas = document.getElementById('gameCanvas');
    game.ctx = game.canvas.getContext('2d');
    game.canvas.width = CANVAS_SIZE;
    game.canvas.height = CANVAS_SIZE;

    initPlayers();
    initMap();
    generateTerrain();
    generateResourceZones();
    setupPlayerStartPositions();

    updateUI();
    renderMap();

    game.canvas.addEventListener('click', handleCanvasClick);
    document.getElementById('endTurnBtn').addEventListener('click', endTurn);

    document.getElementById('buildBaseBtn').addEventListener('click', () => buildBuilding(BUILDING_TYPES.BASE));
    document.getElementById('buildFarmBtn').addEventListener('click', () => buildBuilding(BUILDING_TYPES.FARM));
    document.getElementById('buildMineBtn').addEventListener('click', () => buildBuilding(BUILDING_TYPES.MINE));
    document.getElementById('buildBarracksBtn').addEventListener('click', () => buildBuilding(BUILDING_TYPES.BARRACKS));
    document.getElementById('recruitSoldierBtn').addEventListener('click', recruitSoldier);
    document.getElementById('attackBtn').addEventListener('click', attackOrConquer);
    document.getElementById('moveSoldierBtn')?.addEventListener('click', startMoveMode);

    // 병사 타입 선택 버튼 (동적 생성)
    const soldierSelectDiv = document.createElement('div');
    soldierSelectDiv.id = 'soldierTypeSelect';
    soldierSelectDiv.className = 'soldier-select';
    soldierSelectDiv.innerHTML = `
        <h4>병사 종류 선택</h4>
        <div class="soldier-type-buttons">
            <button class="soldier-type-btn active" data-type="${SOLDIER_TYPES.INFANTRY}">
                ${SOLDIER_STATS[SOLDIER_TYPES.INFANTRY].icon} 보병 (식량:15, 광물:10)
            </button>
            <button class="soldier-type-btn" data-type="${SOLDIER_TYPES.ARCHER}">
                ${SOLDIER_STATS[SOLDIER_TYPES.ARCHER].icon} 궁수 (식량:20, 광물:5)
            </button>
            <button class="soldier-type-btn" data-type="${SOLDIER_TYPES.CAVALRY}">
                ${SOLDIER_STATS[SOLDIER_TYPES.CAVALRY].icon} 기병 (식량:25, 광물:15)
            </button>
        </div>
    `;

    const recruitBtn = document.getElementById('recruitSoldierBtn');
    recruitBtn.parentNode.insertBefore(soldierSelectDiv, recruitBtn);

    document.querySelectorAll('.soldier-type-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.soldier-type-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            game.selectedSoldierType = parseInt(this.dataset.type);
        });
    });
}

// 플레이어 초기화
function initPlayers() {
    const colors = ['#ff4444', '#4444ff', '#44ff44'];
    const names = ['플레이어 1', '플레이어 2', '플레이어 3'];

    game.players = [];
    for (let i = 0; i < game.numPlayers; i++) {
        game.players.push(new Player(i, names[i], colors[i]));
    }
}

// 맵 초기화
function initMap() {
    game.map = [];
    for (let y = 0; y < MAP_SIZE; y++) {
        game.map[y] = [];
        for (let x = 0; x < MAP_SIZE; x++) {
            game.map[y][x] = new Tile(x, y);
        }
    }
}

// 지형 생성
function generateTerrain() {
    // 산 생성 (15-20개)
    const mountainCount = 15 + Math.floor(Math.random() * 6);
    for (let i = 0; i < mountainCount; i++) {
        const centerX = Math.floor(Math.random() * MAP_SIZE);
        const centerY = Math.floor(Math.random() * MAP_SIZE);
        const radius = 2 + Math.floor(Math.random() * 4);

        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                const x = centerX + dx;
                const y = centerY + dy;
                if (x >= 0 && x < MAP_SIZE && y >= 0 && y < MAP_SIZE) {
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist <= radius && Math.random() < 0.7) {
                        game.map[y][x].terrain = TERRAIN_TYPES.MOUNTAIN;
                    }
                }
            }
        }
    }

    // 호수 생성 (10-15개)
    const lakeCount = 10 + Math.floor(Math.random() * 6);
    for (let i = 0; i < lakeCount; i++) {
        const centerX = Math.floor(Math.random() * MAP_SIZE);
        const centerY = Math.floor(Math.random() * MAP_SIZE);
        const radius = 1 + Math.floor(Math.random() * 3);

        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                const x = centerX + dx;
                const y = centerY + dy;
                if (x >= 0 && x < MAP_SIZE && y >= 0 && y < MAP_SIZE) {
                    if (dx * dx + dy * dy <= radius * radius) {
                        if (game.map[y][x].terrain === TERRAIN_TYPES.PLAIN) {
                            game.map[y][x].terrain = TERRAIN_TYPES.LAKE;
                        }
                    }
                }
            }
        }
    }

    // 숲 생성 (20-30개)
    const forestCount = 20 + Math.floor(Math.random() * 11);
    for (let i = 0; i < forestCount; i++) {
        const centerX = Math.floor(Math.random() * MAP_SIZE);
        const centerY = Math.floor(Math.random() * MAP_SIZE);
        const radius = 2 + Math.floor(Math.random() * 4);

        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                const x = centerX + dx;
                const y = centerY + dy;
                if (x >= 0 && x < MAP_SIZE && y >= 0 && y < MAP_SIZE) {
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist <= radius && Math.random() < 0.5) {
                        if (game.map[y][x].terrain === TERRAIN_TYPES.PLAIN) {
                            game.map[y][x].terrain = TERRAIN_TYPES.FOREST;
                        }
                    }
                }
            }
        }
    }
}

// 자원 존 생성
function generateResourceZones() {
    // 식량 존
    const foodZones = 10 + Math.floor(Math.random() * 6);
    for (let i = 0; i < foodZones; i++) {
        const centerX = Math.floor(Math.random() * MAP_SIZE);
        const centerY = Math.floor(Math.random() * MAP_SIZE);
        const radius = 2 + Math.floor(Math.random() * 3);

        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                const x = centerX + dx;
                const y = centerY + dy;
                if (x >= 0 && x < MAP_SIZE && y >= 0 && y < MAP_SIZE) {
                    if (dx * dx + dy * dy <= radius * radius) {
                        if (game.map[y][x].isPassable()) {
                            game.map[y][x].resourceType = RESOURCE_TYPES.FOOD;
                        }
                    }
                }
            }
        }
    }

    // 광물 존
    const mineralZones = 8 + Math.floor(Math.random() * 5);
    for (let i = 0; i < mineralZones; i++) {
        const centerX = Math.floor(Math.random() * MAP_SIZE);
        const centerY = Math.floor(Math.random() * MAP_SIZE);
        const radius = 2 + Math.floor(Math.random() * 3);

        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                const x = centerX + dx;
                const y = centerY + dy;
                if (x >= 0 && x < MAP_SIZE && y >= 0 && y < MAP_SIZE) {
                    if (dx * dx + dy * dy <= radius * radius) {
                        if (game.map[y][x].resourceType !== RESOURCE_TYPES.FOOD && game.map[y][x].isPassable()) {
                            game.map[y][x].resourceType = RESOURCE_TYPES.MINERAL;
                        }
                    }
                }
            }
        }
    }
}

// 플레이어 시작 위치
function setupPlayerStartPositions() {
    const positions = [
        { x: 10, y: 10 },
        { x: MAP_SIZE - 11, y: MAP_SIZE - 11 },
        { x: 10, y: MAP_SIZE - 11 }
    ];

    for (let i = 0; i < game.numPlayers; i++) {
        const pos = positions[i];

        // 시작 위치 주변을 평야로 만들기
        for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                const x = pos.x + dx;
                const y = pos.y + dy;
                if (x >= 0 && x < MAP_SIZE && y >= 0 && y < MAP_SIZE) {
                    game.map[y][x].terrain = TERRAIN_TYPES.PLAIN;
                }
            }
        }

        game.players[i].startX = pos.x;
        game.players[i].startY = pos.y;

        const tile = game.map[pos.y][pos.x];
        tile.owner = i;
        tile.building = BUILDING_TYPES.BASE;
        tile.resourceType = RESOURCE_TYPES.NONE;

        // 시작 병력 추가
        tile.units[SOLDIER_TYPES.INFANTRY] = 3;
    }
}

// 맵 렌더링
function renderMap() {
    const ctx = game.ctx;
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    for (let y = 0; y < MAP_SIZE; y++) {
        for (let x = 0; x < MAP_SIZE; x++) {
            const tile = game.map[y][x];
            const px = x * TILE_SIZE;
            const py = y * TILE_SIZE;

            // 지형 색상
            let baseColor = '#e8f5e9';
            if (tile.terrain === TERRAIN_TYPES.FOREST) {
                baseColor = '#2d5016';
            } else if (tile.terrain === TERRAIN_TYPES.MOUNTAIN) {
                baseColor = '#8b7355';
            } else if (tile.terrain === TERRAIN_TYPES.LAKE) {
                baseColor = '#4a90e2';
            }

            // 자원 존 색상 오버레이
            if (tile.resourceType === RESOURCE_TYPES.FOOD && tile.isPassable()) {
                baseColor = '#c8e6c9';
            } else if (tile.resourceType === RESOURCE_TYPES.MINERAL && tile.isPassable()) {
                baseColor = '#b0b0b0';
            }

            ctx.fillStyle = baseColor;
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

            // 영토 표시
            if (tile.owner !== null) {
                ctx.fillStyle = game.players[tile.owner].color;
                ctx.globalAlpha = 0.3;
                ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
                ctx.globalAlpha = 1.0;
            }

            // 건물 표시
            if (tile.building !== BUILDING_TYPES.NONE) {
                ctx.fillStyle = '#333';
                const size = TILE_SIZE * 0.6;
                const offset = (TILE_SIZE - size) / 2;
                ctx.fillRect(px + offset, py + offset, size, size);

                if (tile.building === BUILDING_TYPES.BASE) {
                    ctx.fillStyle = '#ff0000';
                } else if (tile.building === BUILDING_TYPES.FARM) {
                    ctx.fillStyle = '#00ff00';
                } else if (tile.building === BUILDING_TYPES.MINE) {
                    ctx.fillStyle = '#888888';
                } else if (tile.building === BUILDING_TYPES.BARRACKS) {
                    ctx.fillStyle = '#0000ff';
                }
                const innerSize = TILE_SIZE * 0.3;
                const innerOffset = (TILE_SIZE - innerSize) / 2;
                ctx.fillRect(px + innerOffset, py + innerOffset, innerSize, innerSize);
            }

            // 병사 수 표시
            const totalUnits = tile.getTotalUnits();
            if (totalUnits > 0) {
                ctx.fillStyle = '#fff';
                ctx.strokeStyle = '#000';
                ctx.lineWidth = 1;
                ctx.font = 'bold 7px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.strokeText(totalUnits, px + TILE_SIZE / 2, py + TILE_SIZE / 2);
                ctx.fillText(totalUnits, px + TILE_SIZE / 2, py + TILE_SIZE / 2);
            }

            // 선택된 타일
            if (game.selectedTile && game.selectedTile.x === x && game.selectedTile.y === y) {
                ctx.strokeStyle = '#ffff00';
                ctx.lineWidth = 2;
                ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
            }

            // 이동 모드에서 선택된 병사 타일
            if (game.selectedSoldierTile && game.selectedSoldierTile.x === x && game.selectedSoldierTile.y === y) {
                ctx.strokeStyle = '#00ff00';
                ctx.lineWidth = 2;
                ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
            }

            // 그리드
            ctx.strokeStyle = '#ccc';
            ctx.lineWidth = 0.3;
            ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
        }
    }
}

// 캔버스 클릭
function handleCanvasClick(event) {
    const rect = game.canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) / TILE_SIZE);
    const y = Math.floor((event.clientY - rect.top) / TILE_SIZE);

    if (x >= 0 && x < MAP_SIZE && y >= 0 && y < MAP_SIZE) {
        const clickedTile = game.map[y][x];

        // 이동 모드인 경우
        if (game.moveMode && game.selectedSoldierTile) {
            moveSoldiers(clickedTile);
            return;
        }

        game.selectedTile = clickedTile;
        updateTileInfo();
        updateActionButtons();
        renderMap();
    }
}

// 타일 정보 업데이트
function updateTileInfo() {
    const infoDiv = document.getElementById('tileInfo');
    if (!game.selectedTile) {
        infoDiv.innerHTML = '<p>타일을 클릭하세요</p>';
        return;
    }

    const tile = game.selectedTile;
    let html = `<p><strong>위치:</strong> (${tile.x}, ${tile.y})</p>`;

    // 지형 정보
    const terrainNames = {
        [TERRAIN_TYPES.PLAIN]: '평야',
        [TERRAIN_TYPES.FOREST]: '🌲 숲 (방어+)',
        [TERRAIN_TYPES.MOUNTAIN]: '⛰️ 산 (통과불가)',
        [TERRAIN_TYPES.LAKE]: '🌊 호수 (통과불가)'
    };
    html += `<p><strong>지형:</strong> ${terrainNames[tile.terrain]}</p>`;

    if (tile.owner !== null) {
        html += `<p><strong>소유자:</strong> ${game.players[tile.owner].name}</p>`;
    } else {
        html += `<p><strong>소유자:</strong> 없음</p>`;
    }

    if (tile.resourceType === RESOURCE_TYPES.FOOD) {
        html += `<p><strong>자원:</strong> 🌾 식량 존</p>`;
    } else if (tile.resourceType === RESOURCE_TYPES.MINERAL) {
        html += `<p><strong>자원:</strong> ⛏️ 광물 존</p>`;
    }

    if (tile.building !== BUILDING_TYPES.NONE) {
        const buildingNames = {
            [BUILDING_TYPES.BASE]: '🏰 기지',
            [BUILDING_TYPES.FARM]: '🌾 농장',
            [BUILDING_TYPES.MINE]: '⛏️ 광산',
            [BUILDING_TYPES.BARRACKS]: '🏯 병영'
        };
        html += `<p><strong>건물:</strong> ${buildingNames[tile.building]}</p>`;
    }

    if (tile.getTotalUnits() > 0) {
        html += `<p><strong>병력:</strong></p>`;
        if (tile.units[SOLDIER_TYPES.INFANTRY] > 0) {
            html += `<p>🛡️ 보병: ${tile.units[SOLDIER_TYPES.INFANTRY]}명</p>`;
        }
        if (tile.units[SOLDIER_TYPES.ARCHER] > 0) {
            html += `<p>🏹 궁수: ${tile.units[SOLDIER_TYPES.ARCHER]}명</p>`;
        }
        if (tile.units[SOLDIER_TYPES.CAVALRY] > 0) {
            html += `<p>🐎 기병: ${tile.units[SOLDIER_TYPES.CAVALRY]}명</p>`;
        }
    }

    infoDiv.innerHTML = html;
}

// 액션 버튼 업데이트
function updateActionButtons() {
    const tile = game.selectedTile;
    const player = game.players[game.currentPlayerIndex];

    document.querySelectorAll('.action-btn').forEach(btn => btn.disabled = true);

    if (!tile) return;

    // 자기 영토
    if (tile.owner === game.currentPlayerIndex && tile.isPassable()) {
        if (tile.building === BUILDING_TYPES.NONE) {
            if (player.food >= 50 && player.mineral >= 30) {
                document.getElementById('buildBaseBtn').disabled = false;
            }
            if (player.food >= 30 && player.mineral >= 20) {
                document.getElementById('buildFarmBtn').disabled = false;
                document.getElementById('buildMineBtn').disabled = false;
            }
            if (player.food >= 40 && player.mineral >= 40) {
                document.getElementById('buildBarracksBtn').disabled = false;
            }
        }

        if (tile.building === BUILDING_TYPES.BARRACKS) {
            const cost = SOLDIER_STATS[game.selectedSoldierType].cost;
            if (player.food >= cost.food && player.mineral >= cost.mineral) {
                document.getElementById('recruitSoldierBtn').disabled = false;
            }
        }

        // 병사 이동
        if (tile.getTotalUnits() > 0) {
            const moveBtn = document.getElementById('moveSoldierBtn');
            if (moveBtn) moveBtn.disabled = false;
        }
    }

    // 공격/점령
    if (tile.owner !== game.currentPlayerIndex && isAdjacentToPlayer(tile, game.currentPlayerIndex) && tile.isPassable()) {
        if (player.getTotalSoldiers() > 0) {
            document.getElementById('attackBtn').disabled = false;
        }
    }
}

// 인접 확인
function isAdjacentToPlayer(tile, playerIndex) {
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dx, dy] of directions) {
        const nx = tile.x + dx;
        const ny = tile.y + dy;
        if (nx >= 0 && nx < MAP_SIZE && ny >= 0 && ny < MAP_SIZE) {
            if (game.map[ny][nx].owner === playerIndex) {
                return true;
            }
        }
    }
    return false;
}

// 건물 건설
function buildBuilding(buildingType) {
    const tile = game.selectedTile;
    const player = game.players[game.currentPlayerIndex];

    if (!tile || tile.owner !== game.currentPlayerIndex || tile.building !== BUILDING_TYPES.NONE || !tile.isPassable()) {
        alert('건물을 지을 수 없습니다!');
        return;
    }

    const costs = {
        [BUILDING_TYPES.BASE]: { food: 50, mineral: 30 },
        [BUILDING_TYPES.FARM]: { food: 30, mineral: 20 },
        [BUILDING_TYPES.MINE]: { food: 30, mineral: 20 },
        [BUILDING_TYPES.BARRACKS]: { food: 40, mineral: 40 }
    };

    const cost = costs[buildingType];
    if (player.food >= cost.food && player.mineral >= cost.mineral) {
        player.food -= cost.food;
        player.mineral -= cost.mineral;
        tile.building = buildingType;

        updateUI();
        updateTileInfo();
        updateActionButtons();
        renderMap();
    } else {
        alert('자원이 부족합니다!');
    }
}

// 병사 모집
function recruitSoldier() {
    const tile = game.selectedTile;
    const player = game.players[game.currentPlayerIndex];

    if (!tile || tile.owner !== game.currentPlayerIndex || tile.building !== BUILDING_TYPES.BARRACKS) {
        alert('병영이 필요합니다!');
        return;
    }

    const cost = SOLDIER_STATS[game.selectedSoldierType].cost;
    if (player.food >= cost.food && player.mineral >= cost.mineral) {
        player.food -= cost.food;
        player.mineral -= cost.mineral;
        tile.units[game.selectedSoldierType] += 1;

        updateUI();
        updateTileInfo();
        updateActionButtons();
        renderMap();
    } else {
        alert('자원이 부족합니다!');
    }
}

// 병사 이동 모드 시작
function startMoveMode() {
    const tile = game.selectedTile;
    if (!tile || tile.owner !== game.currentPlayerIndex || tile.getTotalUnits() === 0) {
        alert('이동할 병사가 없습니다!');
        return;
    }

    game.moveMode = true;
    game.selectedSoldierTile = tile;
    alert('이동할 목적지를 클릭하세요 (인접한 자기 영토만 가능)');
    renderMap();
}

// 병사 이동
function moveSoldiers(targetTile) {
    const sourceTile = game.selectedSoldierTile;
    const player = game.players[game.currentPlayerIndex];

    // 이동 조건 확인
    if (!targetTile.isPassable()) {
        alert('이동할 수 없는 지형입니다!');
        game.moveMode = false;
        game.selectedSoldierTile = null;
        renderMap();
        return;
    }

    if (targetTile.owner !== game.currentPlayerIndex) {
        alert('자기 영토로만 이동할 수 있습니다!');
        game.moveMode = false;
        game.selectedSoldierTile = null;
        renderMap();
        return;
    }

    // 인접 확인
    const dx = Math.abs(targetTile.x - sourceTile.x);
    const dy = Math.abs(targetTile.y - sourceTile.y);
    if (dx + dy !== 1) {
        alert('인접한 타일로만 이동할 수 있습니다!');
        game.moveMode = false;
        game.selectedSoldierTile = null;
        renderMap();
        return;
    }

    // 병사 이동 (절반 이동)
    for (let type in sourceTile.units) {
        const count = sourceTile.units[type];
        const moveCount = Math.floor(count / 2);
        if (moveCount > 0) {
            sourceTile.units[type] -= moveCount;
            targetTile.units[type] += moveCount;
        }
    }

    game.moveMode = false;
    game.selectedSoldierTile = null;
    updateUI();
    updateTileInfo();
    updateActionButtons();
    renderMap();
}

// 공격/점령
function attackOrConquer() {
    const tile = game.selectedTile;
    const player = game.players[game.currentPlayerIndex];

    if (!tile || tile.owner === game.currentPlayerIndex || !tile.isPassable()) {
        alert('공격할 수 없습니다!');
        return;
    }

    if (!isAdjacentToPlayer(tile, game.currentPlayerIndex)) {
        alert('인접한 타일만 공격할 수 있습니다!');
        return;
    }

    // 인접한 자기 타일에서 병사 찾기
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    let attackerTile = null;
    let maxUnits = 0;

    for (const [dx, dy] of directions) {
        const nx = tile.x + dx;
        const ny = tile.y + dy;
        if (nx >= 0 && nx < MAP_SIZE && ny >= 0 && ny < MAP_SIZE) {
            const adjacentTile = game.map[ny][nx];
            const units = adjacentTile.getTotalUnits();
            if (adjacentTile.owner === game.currentPlayerIndex && units > maxUnits) {
                maxUnits = units;
                attackerTile = adjacentTile;
            }
        }
    }

    if (!attackerTile || attackerTile.getTotalUnits() === 0) {
        alert('인접한 영토에 병사가 없습니다!');
        return;
    }

    // 전투력 계산
    let attackPower = calculateCombatPower(attackerTile, tile, true);
    let defensePower = calculateCombatPower(tile, tile, false);

    if (attackPower > defensePower) {
        // 승리
        const prevOwner = tile.owner;
        tile.owner = game.currentPlayerIndex;

        // 병사 일부 이동
        for (let type in attackerTile.units) {
            const count = attackerTile.units[type];
            const survivors = Math.floor(count * 0.6); // 40% 손실
            tile.units[type] = Math.floor(count * 0.3);
            attackerTile.units[type] = Math.max(0, survivors - tile.units[type]);
        }

        // 건물 파괴 가능성
        if (tile.building !== BUILDING_TYPES.NONE && Math.random() < 0.5) {
            tile.building = BUILDING_TYPES.NONE;
        }

        alert('공격 성공! 타일을 점령했습니다.');
    } else {
        // 패배
        for (let type in attackerTile.units) {
            attackerTile.units[type] = Math.floor(attackerTile.units[type] * 0.3); // 70% 손실
        }
        for (let type in tile.units) {
            tile.units[type] = Math.floor(tile.units[type] * 0.7); // 30% 손실
        }
        alert('공격 실패! 많은 병사를 잃었습니다.');
    }

    checkVictory();
    updateUI();
    updateTileInfo();
    updateActionButtons();
    renderMap();
}

// 전투력 계산
function calculateCombatPower(tile, battleTile, isAttacker) {
    let power = 0;

    for (let type in tile.units) {
        const count = tile.units[type];
        const stats = SOLDIER_STATS[type];
        const basePower = isAttacker ? stats.attack : stats.defense;

        let bonus = 1.0;
        // 지형 보너스
        if (battleTile.terrain === TERRAIN_TYPES.FOREST && stats.forestBonus) {
            bonus += stats.forestBonus;
        } else if (battleTile.terrain === TERRAIN_TYPES.MOUNTAIN && stats.mountainBonus) {
            bonus += stats.mountainBonus;
        } else if (battleTile.terrain === TERRAIN_TYPES.PLAIN && stats.plainBonus) {
            bonus += stats.plainBonus;
        }

        // 방어 측은 지형에서 추가 보너스
        if (!isAttacker) {
            if (battleTile.terrain === TERRAIN_TYPES.FOREST) bonus += 0.2;
            if (battleTile.terrain === TERRAIN_TYPES.MOUNTAIN) bonus += 0.3;
        }

        power += count * basePower * bonus;
    }

    return power;
}

// 턴 종료
function endTurn() {
    const player = game.players[game.currentPlayerIndex];

    for (let y = 0; y < MAP_SIZE; y++) {
        for (let x = 0; x < MAP_SIZE; x++) {
            const tile = game.map[y][x];
            if (tile.owner === game.currentPlayerIndex) {
                if (tile.building === BUILDING_TYPES.FARM) {
                    player.food += 10;
                } else if (tile.building === BUILDING_TYPES.MINE) {
                    player.mineral += 10;
                } else if (tile.building === BUILDING_TYPES.BASE) {
                    player.food += 5;
                    player.mineral += 5;
                }

                if (tile.resourceType === RESOURCE_TYPES.FOOD) {
                    player.food += 2;
                } else if (tile.resourceType === RESOURCE_TYPES.MINERAL) {
                    player.mineral += 2;
                }
            }
        }
    }

    game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.numPlayers;
    if (game.currentPlayerIndex === 0) {
        game.turnNumber++;
    }

    game.selectedTile = null;
    game.moveMode = false;
    game.selectedSoldierTile = null;

    updateUI();
    updateTileInfo();
    updateActionButtons();
    renderMap();

    checkVictory();
}

// UI 업데이트
function updateUI() {
    const player = game.players[game.currentPlayerIndex];
    document.getElementById('currentPlayerName').textContent = player.name;
    document.getElementById('currentPlayerName').style.color = player.color;
    document.getElementById('turnNumber').textContent = game.turnNumber;
    document.getElementById('foodCount').textContent = player.food;
    document.getElementById('mineralCount').textContent = player.mineral;
    document.getElementById('soldierCount').textContent = player.getTotalSoldiers();
}

// 승리 확인
function checkVictory() {
    const player = game.players[game.currentPlayerIndex];
    const territory = player.getTerritoryCount();
    const totalTiles = MAP_SIZE * MAP_SIZE;

    if (territory >= totalTiles * 0.5) {
        alert(`${player.name} 승리! 맵의 50% 이상을 점령했습니다!`);
        location.reload();
        return;
    }

    let activeOpponents = 0;
    for (let i = 0; i < game.numPlayers; i++) {
        if (i !== game.currentPlayerIndex) {
            if (game.players[i].getTerritoryCount() > 0) {
                activeOpponents++;
            }
        }
    }

    if (activeOpponents === 0) {
        alert(`${player.name} 승리! 모든 적을 제거했습니다!`);
        location.reload();
    }
}

window.addEventListener('load', init);
