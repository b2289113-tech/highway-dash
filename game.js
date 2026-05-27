const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const gameContainer = document.getElementById('game-container');

// UI Elements
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const hud = document.getElementById('hud');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const scoreDisplay = document.getElementById('score-display');
const timeDisplay = document.getElementById('time-display');
const finalScoreDisplay = document.getElementById('final-score');
const quitBtn = document.getElementById('quit-btn');

// Game State
let gameState = 'start'; 
let score = 0;
let timeLeft = 120; // 2 minutes
let lastTime = 0;
let timerInterval = null;
let animationId = null;

// Mouse Controls
const mouse = { x: canvas.width / 2, y: canvas.height - 100 };

gameContainer.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
});

// Audio
const crashSound = new Audio('./撞到音效.mp3');
const rewardSound = new Audio('./獎勵音效.mp3');

// Entities
const player = {
    x: canvas.width / 2,
    y: canvas.height - 100,
    width: 44,
    height: 84,
    hitEffectTime: 0
};

let obstacles = [];
let foods = [];
let roadOffset = 0;

// Settings
const baseGameSpeed = 400; // pixels per sec
let currentSpeedModifier = 1;

function initGame() {
    score = 0;
    timeLeft = 120;
    player.x = mouse.x;
    player.y = mouse.y;
    player.hitEffectTime = 0;
    obstacles = [];
    foods = [];
    currentSpeedModifier = 1;
    updateHUD();
    
    // UI transitions
    startScreen.classList.add('hidden');
    startScreen.classList.remove('active');
    gameOverScreen.classList.add('hidden');
    gameOverScreen.classList.remove('active');
    hud.classList.remove('hidden');
    
    gameState = 'playing';
    
    // Timer
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        if(gameState === 'playing') {
            timeLeft--;
            updateHUD();
            currentSpeedModifier = 1 + ((120 - timeLeft) / 120) * 1.0; 
            
            if (timeLeft <= 0) {
                endGame();
            }
        }
    }, 1000);
    
    lastTime = performance.now();
    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(gameLoop);
}

function endGame() {
    gameState = 'gameover';
    clearInterval(timerInterval);
    hud.classList.add('hidden');
    gameOverScreen.classList.remove('hidden');
    gameOverScreen.classList.add('active');
    finalScoreDisplay.innerText = score;
}

function quitGame() {
    gameState = 'start';
    clearInterval(timerInterval);
    hud.classList.add('hidden');
    startScreen.classList.remove('hidden');
    startScreen.classList.add('active');
}

function updateHUD() {
    scoreDisplay.innerText = score;
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    timeDisplay.innerText = `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function spawnObstacle() {
    if (Math.random() < 0.02 * currentSpeedModifier) {
        obstacles.push({
            x: Math.random() * (canvas.width - 40) + 20,
            y: -60,
            width: 30,
            height: 30, // hit box
            speed: (baseGameSpeed * 0.9 + Math.random() * baseGameSpeed * 0.2) * currentSpeedModifier
        });
    }
}

function spawnFood() {
    if (Math.random() < 0.015 * currentSpeedModifier) {
        foods.push({
            x: Math.random() * (canvas.width - 40) + 20,
            y: -40,
            radius: 12,
            speed: (baseGameSpeed * 0.8) * currentSpeedModifier
        });
    }
}

function drawRoad(dt) {
    const speed = baseGameSpeed * currentSpeedModifier;
    roadOffset += speed * dt;
    if (roadOffset > 100) roadOffset -= 100;

    // Asphalt base
    ctx.fillStyle = '#2c2c2c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Lane lines
    ctx.fillStyle = '#f0f0f0';
    const lanes = 3;
    const laneWidth = canvas.width / lanes;
    
    for (let i = 1; i < lanes; i++) {
        const x = i * laneWidth;
        for (let y = -100 + roadOffset; y < canvas.height; y += 100) {
            ctx.fillRect(x - 4, y, 8, 40);
        }
    }

    // Shoulders
    ctx.fillStyle = '#d4af37'; // yellow line
    ctx.fillRect(10, 0, 4, canvas.height);
    ctx.fillRect(canvas.width - 14, 0, 4, canvas.height);
}

function drawRealisticCar(x, y, width, height, isHit) {
    ctx.save();
    ctx.translate(x, y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(width/2, height/2 + 5, width/2 + 2, height/2 + 2, 0, 0, Math.PI*2);
    ctx.fill();

    // Body Gradient
    const bodyGrad = ctx.createLinearGradient(0, 0, width, 0);
    if (isHit) {
        bodyGrad.addColorStop(0, '#ff4d4d');
        bodyGrad.addColorStop(0.5, '#ff0000');
        bodyGrad.addColorStop(1, '#990000');
    } else {
        bodyGrad.addColorStop(0, '#4d4dff');
        bodyGrad.addColorStop(0.5, '#0000ff');
        bodyGrad.addColorStop(1, '#000066');
    }

    // Car Body
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(0, 0, width, height, 8);
    ctx.fill();

    // Windshield
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.moveTo(4, 20);
    ctx.lineTo(width - 4, 20);
    ctx.lineTo(width - 8, 35);
    ctx.lineTo(8, 35);
    ctx.fill();
    
    // Rear window
    ctx.beginPath();
    ctx.moveTo(6, height - 15);
    ctx.lineTo(width - 6, height - 15);
    ctx.lineTo(width - 8, height - 25);
    ctx.lineTo(8, height - 25);
    ctx.fill();

    // Headlights
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.roundRect(4, 2, 8, 4, 2);
    ctx.roundRect(width - 12, 2, 8, 4, 2);
    ctx.fill();

    // Taillights
    ctx.fillStyle = '#ff0000';
    ctx.beginPath();
    ctx.roundRect(4, height - 6, 10, 4, 2);
    ctx.roundRect(width - 14, height - 6, 10, 4, 2);
    ctx.fill();

    // Headlight Beams
    if (!isHit) {
        const beamGrad = ctx.createLinearGradient(0, 0, 0, -100);
        beamGrad.addColorStop(0, 'rgba(255,255,200,0.3)');
        beamGrad.addColorStop(1, 'rgba(255,255,200,0)');
        
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(8, 2);
        ctx.lineTo(-20, -100);
        ctx.lineTo(36, -100);
        ctx.lineTo(width - 8, 2);
        ctx.fill();
    }

    ctx.restore();
}

function drawTrafficCone(x, y, width) {
    ctx.save();
    ctx.translate(x, y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(width/2, width/2 + 5, width/2 + 5, width/4, 0, 0, Math.PI*2);
    ctx.fill();

    // Base
    ctx.fillStyle = '#d35400';
    ctx.fillRect(-5, width - 4, width + 10, 4);

    // Cone shape
    ctx.fillStyle = '#e67e22';
    ctx.beginPath();
    ctx.moveTo(width / 2, -width / 2);
    ctx.lineTo(width, width - 4);
    ctx.lineTo(0, width - 4);
    ctx.fill();

    // White Stripe
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(width / 2, 0);
    ctx.lineTo(width * 0.8, width * 0.6);
    ctx.lineTo(width * 0.2, width * 0.6);
    ctx.fill();

    ctx.restore();
}

function drawCoin(x, y, radius) {
    ctx.save();
    ctx.translate(x, y);
    
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.arc(0, 4, radius, 0, Math.PI * 2);
    ctx.fill();

    // Coin base
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Coin inner ring
    ctx.strokeStyle = '#f39c12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
}

function update(dt) {
    if (gameState !== 'playing') return;

    // Mouse follow with slight smoothing
    player.x += (mouse.x - player.width / 2 - player.x) * 10 * dt;
    player.y += (mouse.y - player.height / 2 - player.y) * 10 * dt;

    // Bounds checking
    if (player.x < 0) player.x = 0;
    if (player.x + player.width > canvas.width) player.x = canvas.width - player.width;
    if (player.y < 0) player.y = 0;
    if (player.y + player.height > canvas.height) player.y = canvas.height - player.height;
    
    if (player.hitEffectTime > 0) {
        player.hitEffectTime -= dt;
    }

    spawnObstacle();
    spawnFood();

    for (let i = obstacles.length - 1; i >= 0; i--) {
        let obs = obstacles[i];
        obs.y += obs.speed * dt;
        
        if (
            player.x < obs.x + obs.width &&
            player.x + player.width > obs.x &&
            player.y < obs.y + obs.height &&
            player.y + player.height > obs.y
        ) {
            score = Math.max(0, score - 50); // Penalty
            updateHUD();
            obstacles.splice(i, 1);
            player.hitEffectTime = 0.5; // flash hit for 0.5s
            
            // Play crash sound
            crashSound.currentTime = 0; // Reset to start in case it's already playing
            crashSound.play().catch(e => console.log('Audio play failed:', e));
            
            continue;
        }

        if (obs.y > canvas.height) {
            obstacles.splice(i, 1);
        }
    }

    for (let i = foods.length - 1; i >= 0; i--) {
        let food = foods[i];
        food.y += food.speed * dt;
        
        if (
            player.x < food.x + food.radius &&
            player.x + player.width > food.x - food.radius &&
            player.y < food.y + food.radius &&
            player.y + player.height > food.y - food.radius
        ) {
            score += 100;
            updateHUD();
            foods.splice(i, 1);
            
            // Play reward sound
            rewardSound.currentTime = 0; // Reset to start
            rewardSound.play().catch(e => console.log('Audio play failed:', e));
            
            continue;
        }

        if (food.y - food.radius > canvas.height) {
            foods.splice(i, 1);
        }
    }
}

function draw(dt) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (gameState !== 'playing') {
        drawRoad(0);
        return;
    }

    drawRoad(dt);

    for (let obs of obstacles) {
        drawTrafficCone(obs.x, obs.y, obs.width);
    }

    for (let food of foods) {
        drawCoin(food.x, food.y, food.radius);
    }

    drawRealisticCar(player.x, player.y, player.width, player.height, player.hitEffectTime > 0);
}

function gameLoop(time) {
    if (!lastTime) lastTime = time;
    const dt = (time - lastTime) / 1000;
    lastTime = time;

    update(dt);
    draw(dt);

    if (gameState === 'playing') {
        animationId = requestAnimationFrame(gameLoop);
    }
}

startBtn.addEventListener('click', initGame);
restartBtn.addEventListener('click', initGame);
quitBtn.addEventListener('click', quitGame);

drawRoad(0); // Initial draw
