const socket = io();
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');

// 難易度ごとの設定パラメーター
const DIFFICULTY_SETTINGS = {
    EASY: { maxEnemies: 3, spawnChance: 0.01, enemySpeedMin: 1.5, enemySpeedMax: 2.5, bombChance: 0.008, bombSpeed: 3 },
    NORMAL: { maxEnemies: 5, spawnChance: 0.02, enemySpeedMin: 2.0, enemySpeedMax: 4.5, bombChance: 0.015, bombSpeed: 4.5 },
    HARD: { maxEnemies: 8, spawnChance: 0.04, enemySpeedMin: 3.5, enemySpeedMax: 6.5, bombChance: 0.025, bombSpeed: 6 }
};

let currentDifficulty = 'EASY';

// ゲーム状態
const player = { 
    x: canvas.width / 2, 
    y: canvas.height - 40, 
    width: 40, 
    height: 20, 
    speed: 7,
    maxHp: 5,       
    hp: 5,          
    invincibleFrames: 0 
};

let missiles = []; 
let enemies = [];   
let bombs = [];     
let particles = []; 
let score = 0;
let gameOver = false;
let gameClear = false; // ★ゲームクリアフラグ
let gameOverReason = "";

// ★ボス関連の状態管理
const boss = {
    active: false,
    spawned: false,
    x: -200,
    y: 80,
    width: 160,    // 通常の敵の3倍以上の大きさ！
    height: 50,
    speed: 3,
    direction: 1,
    hp: 30,
    maxHp: 30,
    attackTimer: 0
};

const keys = { ArrowLeft: false, ArrowRight: false, Space: false };

window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft') keys.ArrowLeft = true;
    if (e.code === 'ArrowRight') keys.ArrowRight = true;
    if (e.code === 'Space' && !keys.Space) {
        keys.Space = true;
        if (!gameOver && !gameClear) fireMissile();
    }
    if ((gameOver || gameClear) && e.code === 'KeyR') restartGame();
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft') keys.ArrowLeft = false;
    if (e.code === 'ArrowRight') keys.ArrowRight = false;
    if (e.code === 'Space') keys.Space = false;
});

function setDifficulty(level) {
    currentDifficulty = level;
    const buttons = document.querySelectorAll('.diff-btn');
    buttons.forEach(btn => {
        if (btn.innerText === level) btn.classList.add('active');
        else btn.classList.remove('active');
    });
    if (gameOver || gameClear || (enemies.length === 0 && score === 0)) restartGame();
}

function fireMissile() {
    missiles.push({ x: player.x + player.width / 2, y: player.y - 10, vx: 0, vy: -8, speed: 8, size: 5 });
}

function createExplosion(x, y, color, count = 20) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1 + Math.random() * 5; 
        particles.push({
            x: x, y: y,
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
            size: 2 + Math.random() * 4, alpha: 1, 
            decay: 0.02 + Math.random() * 0.03, color: color
        });
    }
}

function restartGame() {
    player.x = canvas.width / 2;
    player.hp = player.maxHp; 
    player.invincibleFrames = 0;
    missiles = [];
    enemies = [];
    bombs = [];
    particles = []; 
    score = 0;
    gameOver = false;
    gameClear = false;
    gameOverReason = "";
    
    // ボスのリセット
    boss.active = false;
    boss.spawned = false;
    boss.hp = boss.maxHp;
    boss.x = -200;
    boss.direction = 1;
    boss.attackTimer = 0;

    scoreElement.innerText = score;
    requestAnimationFrame(update);
}

function update() {
    if (gameOver || gameClear) return;

    const config = DIFFICULTY_SETTINGS[currentDifficulty];

    if (player.invincibleFrames > 0) player.invincibleFrames--;

    // 1. プレイヤーの移動
    if (keys.ArrowLeft && player.x > 0) player.x -= player.speed;
    if (keys.ArrowRight && player.x < canvas.width - player.width) player.x += player.speed;

    // ★ボス出現チェック（3000点以上でボス戦フラグON）
    if (score >= 3000 && !boss.spawned) {
        boss.active = true;
        boss.spawned = true;
    }

    // 2. 敵（航空機）の自動生成と移動（ボス戦中はザコ敵が出ない）
    if (!boss.active) {
        if (Math.random() < config.spawnChance && enemies.length < config.maxEnemies) {
            const direction = Math.random() < 0.5 ? 1 : -1;
            const speedMagnitude = config.enemySpeedMin + Math.random() * (config.enemySpeedMax - config.enemySpeedMin);
            enemies.push({
                x: direction === 1 ? -50 : canvas.width + 50,
                y: 50 + Math.random() * 200,
                width: 50, height: 20,
                speed: speedMagnitude * direction, direction: direction
            });
        }
    }

    enemies.forEach((e, index) => {
        e.x += e.speed;
        if ((e.direction === 1 && e.x > canvas.width + 60) || (e.direction === -1 && e.x < -60)) {
            enemies.splice(index, 1);
        }
        if (Math.random() < config.bombChance) {
            bombs.push({ x: e.x + e.width / 2, y: e.y + e.height, width: 8, height: 15, speed: config.bombSpeed });
        }
    });

    // ★新機能：ボスの行動ロジック
    if (boss.active) {
        // 左右往復移動
        boss.x += boss.speed * boss.direction;
        if (boss.x + boss.width > canvas.width || boss.x < 0) {
            boss.direction *= -1;
        }

        // 攻撃タイマー
        boss.attackTimer++;
        
        // 攻撃パターン1：絨毯爆撃（約1.5秒に1回、まとめて3発落とす）
        if (boss.attackTimer % 90 === 0) {
            bombs.push({ x: boss.x + 20, y: boss.y + boss.height, width: 10, height: 18, speed: config.bombSpeed });
            bombs.push({ x: boss.x + boss.width / 2, y: boss.y + boss.height, width: 10, height: 18, speed: config.bombSpeed });
            bombs.push({ x: boss.x + boss.width - 20, y: boss.y + boss.height, width: 10, height: 18, speed: config.bombSpeed });
        }

        // 攻撃パターン2：狙い撃ち爆撃（約2.5秒に1回、自機をめがけて少し斜めに落とす）
        if (boss.attackTimer % 150 === 0) {
            // プレイヤーの方向への速度を計算
            const targetX = player.x + player.width / 2;
            const angle = Math.atan2(player.y - (boss.y + boss.height), targetX - (boss.x + boss.width/2));
            
            bombs.push({
                x: boss.x + boss.width / 2,
                y: boss.y + boss.height,
                width: 12,
                height: 20,
                vx: Math.cos(angle) * (config.bombSpeed + 1), // 斜め移動用
                speed: Math.sin(angle) * (config.bombSpeed + 1)
            });
        }
    }

    // 3. 爆弾の移動とプレイヤーへの被弾判定
    for (let bIdx = bombs.length - 1; bIdx >= 0; bIdx--) {
        const b = bombs[bIdx];
        
        // ボスの狙い撃ち爆弾用の横移動
        if (b.vx !== undefined) b.x += b.vx;
        b.y += b.speed;

        if (b.x < player.x + player.width && b.x + b.width > player.x &&
            b.y < player.y + player.height && b.y + b.height > player.y) {
            
            if (player.invincibleFrames === 0) {
                player.hp--; 
                player.invincibleFrames = 60; 
                createExplosion(b.x, b.y, '#ff3333', 25);

                if (player.hp <= 0) {
                    createExplosion(player.x + player.width / 2, player.y, '#00ff00', 50);
                    gameOver = true;
                    gameOverReason = "基地が完全に破壊されました！";
                    return;
                }
            }
            bombs.splice(bIdx, 1);
            continue;
        }

        if (b.y > canvas.height) {
            createExplosion(b.x, canvas.height - 5, '#555555', 5);
            bombs.splice(bIdx, 1);
        }
    }

    // 4. 誘導ミサイルの移動
    for (let mIdx = missiles.length - 1; mIdx >= 0; mIdx--) {
        const m = missiles[mIdx];

        // ターゲット選定（ボスがいればボスを最優先で追尾）
        let targetX, targetY;

        if (boss.active) {
            if (m.targetNoiseX === undefined) {
                m.targetNoiseX = (Math.random() - 0.5) * (boss.width * 0.8);
                m.targetNoiseY = (Math.random() - 0.5) * (boss.height * 0.8);
            }
            targetX = boss.x + boss.width / 2 + m.targetNoiseX;
            targetY = boss.y + boss.height / 2 + m.targetNoiseY;
        } else if (enemies.length > 0) {
            let closestEnemy = enemies[0];
            let minDist = Infinity;
            enemies.forEach(e => {
                const dist = Math.hypot((e.x + e.width/2) - m.x, (e.y + e.height/2) - m.y);
                if (dist < minDist) { minDist = dist; closestEnemy = e; }
            });

            if (m.targetNoiseX === undefined) {
                m.targetNoiseX = (Math.random() - 0.5) * 80;
                m.targetNoiseY = (Math.random() - 0.5) * 40;
            }
            targetX = closestEnemy.x + closestEnemy.width / 2 + m.targetNoiseX;
            targetY = closestEnemy.y + closestEnemy.height / 2 + m.targetNoiseY;
        }

        if (targetX !== undefined) {
            const angle = Math.atan2(targetY - m.y, targetX - m.x);
            const ease = 0.06; 
            m.vx += (Math.cos(angle) * m.speed - m.vx) * ease;
            m.vy += (Math.sin(angle) * m.speed - m.vy) * ease;
        }

        m.x += m.vx;
        m.y += m.vy;

        if (m.y < -50 || m.x < -50 || m.x > canvas.width + 50) {
            missiles.splice(mIdx, 1);
            continue;
        }

        // ボスへの命中判定
        if (boss.active && m.x > boss.x && m.x < boss.x + boss.width && m.y > boss.y && m.y < boss.y + boss.height) {
            boss.hp--;
            createExplosion(m.x, m.y, '#ffff33', 8); // 被弾火花
            missiles.splice(mIdx, 1);

            // ボス撃破！
            if (boss.hp <= 0) {
                boss.active = false;
                // ド派手な大爆発
                for (let k = 0; k < 5; k++) {
                    setTimeout(() => {
                        createExplosion(boss.x + Math.random() * boss.width, boss.y + Math.random() * boss.height, '#ff3333', 40);
                        createExplosion(boss.x + Math.random() * boss.width, boss.y + Math.random() * boss.height, '#ffaa00', 40);
                    }, k * 150);
                }
                score += 5000;
                scoreElement.innerText = score;
                gameClear = true;
            }
            continue;
        }

        // ザコ敵への命中判定
        for (let eIdx = enemies.length - 1; eIdx >= 0; eIdx--) {
            const e = enemies[eIdx];
            if (m.x > e.x && m.x < e.x + e.width && m.y > e.y && m.y < e.y + e.height) {
                createExplosion(e.x + e.width / 2, e.y + e.height / 2, '#ff6600', 15);
                createExplosion(e.x + e.width / 2, e.y + e.height / 2, '#ffff33', 15);

                missiles.splice(mIdx, 1);
                enemies.splice(eIdx, 1);
                score += 150;
                scoreElement.innerText = score;
                break;
            }
        }
    }

    // 5. パーティクルの移動
    for (let pIdx = particles.length - 1; pIdx >= 0; pIdx--) {
        const p = particles[pIdx];
        p.x += p.vx; p.y += p.vy; p.alpha -= p.decay;
        if (p.alpha <= 0) particles.splice(pIdx, 1);
    }

    draw();
    requestAnimationFrame(update);
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. プレイヤー
    if (player.invincibleFrames === 0 || Math.floor(player.invincibleFrames / 4) % 2 === 0) {
        ctx.fillStyle = player.invincibleFrames > 0 ? '#00ffff' : '#00ff00'; 
        ctx.fillRect(player.x, player.y, player.width, player.height);
        ctx.fillRect(player.x + player.width / 2 - 5, player.y - 10, 10, 10);
    }

    // 2. 通常の航空機
    enemies.forEach(e => {
        ctx.fillStyle = e.direction === 1 ? '#33ccff' : '#ff9933';
        ctx.fillRect(e.x, e.y, e.width, e.height);
        ctx.fillStyle = '#ffffff';
        if (e.direction === 1) ctx.fillRect(e.x + e.width - 15, e.y + 2, 10, 8);
        else ctx.fillRect(e.x + 5, e.y + 2, 10, 8);
    });

    // ★新機能：ボスの描画（赤黒い巨大ステルス爆撃機風）
    if (boss.active) {
        ctx.fillStyle = '#331111'; // 主翼ベース
        ctx.beginPath();
        ctx.moveTo(boss.x, boss.y);
        ctx.lineTo(boss.x + boss.width, boss.y);
        ctx.lineTo(boss.x + boss.width - 30, boss.y + boss.height);
        ctx.lineTo(boss.x + 30, boss.y + boss.height);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#aa2222'; // コックピット周り・装甲
        ctx.fillRect(boss.x + boss.width / 2 - 25, boss.y + 10, 50, 25);
        ctx.fillStyle = '#ff3333'; // 不気味に光る赤いキャノピー
        ctx.fillRect(boss.x + boss.width / 2 - 15, boss.y + 15, 30, 8);

        // ★ボスHPバーの描画
        ctx.fillStyle = '#555555';
        ctx.fillRect(canvas.width / 2 - 200, 20, 400, 15); // 背景
        const hpWidth = (boss.hp / boss.maxHp) * 400;
        ctx.fillStyle = '#ff0033';
        ctx.fillRect(canvas.width / 2 - 200, 20, hpWidth, 15); // 残りHP
        
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HEAVY BOMBER BOSS', canvas.width / 2, 32);
    }

    // 3. 爆弾
    bombs.forEach(b => {
        ctx.fillStyle = b.vx !== undefined ? '#ff00ff' : '#ffff33'; // 狙い撃ち爆弾は紫、通常は黄色
        ctx.beginPath();
        ctx.arc(b.x + b.width/2, b.y + b.height/2, b.width/2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(b.x, b.y, b.width, b.height / 2);
    });

    // 4. 誘導ミサイル
    missiles.forEach(m => {
        ctx.fillStyle = '#ff3333';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
    });

    // 5. パーティクル
    particles.forEach(p => {
        ctx.save(); ctx.globalAlpha = p.alpha; ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    });

    // 6. UI：自機HP
    ctx.fillStyle = '#ffffff';
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BASE HP: ', 20, 30);
    let hearts = '';
    for (let i = 0; i < player.maxHp; i++) hearts += i < player.hp ? '💖' : '🖤';
    ctx.font = '20px sans-serif';
    ctx.fillText(hearts, 110, 31);

    // ★ボスアラートの演出（スコアが近くなったら警告表示）
    if (score >= 2500 && score < 3000 && Math.floor(Date.now() / 400) % 2 === 0) {
        ctx.fillStyle = '#ff3333';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚠️ WARNING: ENEMY BOMBER APPROACHING ⚠️', canvas.width / 2, canvas.height / 2 - 100);
    }

    // ゲームオーバー画面
    if (gameOver) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#ff3333';
        ctx.font = '48px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 40);
        ctx.fillStyle = '#ffffff';
        ctx.font = '20px sans-serif';
        ctx.fillText(gameOverReason, canvas.width / 2, canvas.height / 2 + 10);
        ctx.fillText("Press 'R' to Restart", canvas.width / 2, canvas.height / 2 + 70);
    }

    // ★新機能：ゲームクリア画面
    if (gameClear) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#00ff00';
        ctx.font = 'bold 54px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('MISSION ACCOMPLISHED', canvas.width / 2, canvas.height / 2 - 40);
        ctx.fillStyle = '#ffffff';
        ctx.font = '22px sans-serif';
        ctx.fillText(`最終スコア: ${score} 点 !!`, canvas.width / 2, canvas.height / 2 + 15);
        ctx.fillText("Press 'R' to Play Again", canvas.width / 2, canvas.height / 2 + 70);
    }
}

// ゲーム開始
draw();
requestAnimationFrame(update);