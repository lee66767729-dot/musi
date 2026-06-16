// 게임 로직 - 비트 기반 리듬 게임
const Game = {
    canvas: null,
    ctx: null,
    round: 1,
    maxRounds: 5,
    score: 0,
    accuracy: 0,
    gameActive: false,
    gameStartTime: 0,
    gameDuration: 20000, // 20초

    // 타겟 관련
    targetPos: { x: 0, y: 0 },
    targetRadius: 80,
    targetColor: 'rgba(255, 255, 0, 0.8)',
    isTargetActive: false,
    targetShowDuration: 400, // ms
    targetShowStart: 0,

    // 점수 관련
    hitCount: 0,
    totalTargets: 0,

    // 궤도 관련
    orbitRadius: 200,
    orbitAngle: 0,

    init(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        window.addEventListener('resize', () => this.onWindowResize());
    },

    onWindowResize() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    },

    startGame() {
        this.gameActive = true;
        this.score = 0;
        this.hitCount = 0;
        this.totalTargets = 0;
        this.gameStartTime = Date.now();
        this.orbitAngle = 0;
        this.updateDifficultyByRound();

        // 비트 콜백 등록
        window.onBeatCallback = () => this.onBeatDetected();

        AudioManager.play();
    },

    pauseGame() {
        if (this.gameActive) {
            AudioManager.pause();
            this.gameActive = false;
        }
    },

    resetGame() {
        this.round = 1;
        this.score = 0;
        this.accuracy = 0;
        this.hitCount = 0;
        this.totalTargets = 0;
        this.gameActive = false;
        AudioManager.stop();
        window.onBeatCallback = null;
    },

    nextRound() {
        if (this.round < this.maxRounds) {
            this.round++;
            this.hitCount = 0;
            this.totalTargets = 0;
            return true;
        }
        return false;
    },

    updateDifficultyByRound() {
        // 라운드가 높을수록 타겟 크기 감소
        this.targetRadius = 80 - (this.round - 1) * 15;
        this.targetRadius = Math.max(40, this.targetRadius);
    },

    createWaves() {
        // 게임 시작 준비 완료
    },

    onBeatDetected() {
        if (!this.gameActive) return;

        // 새로운 타겟 위치로 이동
        this.orbitAngle += (Math.PI * 2) / (6 - this.round); // 라운드마다 다른 각도 증가

        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;

        this.targetPos.x = centerX + Math.cos(this.orbitAngle) * this.orbitRadius;
        this.targetPos.y = centerY + Math.sin(this.orbitAngle) * this.orbitRadius;

        this.isTargetActive = true;
        this.targetShowStart = Date.now();
        this.totalTargets++;
    },

    checkGazeHit(gazeX, gazeY) {
        if (!this.isTargetActive) return;

        const dx = gazeX - this.targetPos.x;
        const dy = gazeY - this.targetPos.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < this.targetRadius) {
            this.score += (10 + this.round * 5);
            this.hitCount++;
        }
    },

    update() {
        if (!this.gameActive) return;

        AudioManager.updateFrequencyData();

        // 게임 시간 체크
        const elapsed = Date.now() - this.gameStartTime;
        if (elapsed >= this.gameDuration) {
            this.gameActive = false;
            return;
        }

        // 타겟 표시 시간 체크
        if (this.isTargetActive) {
            const targetElapsed = Date.now() - this.targetShowStart;
            if (targetElapsed >= this.targetShowDuration) {
                this.isTargetActive = false;
            }
        }

        // 시선 추적
        if (EyeTracker.isActive) {
            const gazePos = EyeTracker.getGazePoint();
            this.checkGazeHit(gazePos.x, gazePos.y);
        }

        // 정확도 계산
        if (this.totalTargets > 0) {
            this.accuracy = Math.round((this.hitCount / this.totalTargets) * 100);
        }
    },

    draw() {
        // 배경
        const gradient = this.ctx.createLinearGradient(0, 0, this.canvas.width, this.canvas.height);
        gradient.addColorStop(0, '#0a0e27');
        gradient.addColorStop(1, '#16213e');
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // 시선 포인트 (게임 시작 전에도 표시)
        this.drawGazePoint();

        if (!this.gameActive) return;

        // 중앙 가이드 원
        this.drawOrbit();

        // 타겟 그리기
        if (this.isTargetActive) {
            this.drawTarget();
        }

        // 게임 남은 시간 표시
        this.drawTimeBar();
    },

    drawOrbit() {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;

        // 궤도 원
        this.ctx.strokeStyle = 'rgba(0, 150, 255, 0.3)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, this.orbitRadius, 0, Math.PI * 2);
        this.ctx.stroke();

        // 중심점
        this.ctx.fillStyle = 'rgba(0, 255, 100, 0.5)';
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, 5, 0, Math.PI * 2);
        this.ctx.fill();
    },

    drawTarget() {
        const x = this.targetPos.x;
        const y = this.targetPos.y;
        const r = this.targetRadius;

        // 타겟 외곽
        this.ctx.strokeStyle = this.targetColor;
        this.ctx.lineWidth = 4;
        this.ctx.beginPath();
        this.ctx.arc(x, y, r, 0, Math.PI * 2);
        this.ctx.stroke();

        // 타겟 내부 (반투명)
        this.ctx.fillStyle = 'rgba(255, 255, 0, 0.15)';
        this.ctx.beginPath();
        this.ctx.arc(x, y, r, 0, Math.PI * 2);
        this.ctx.fill();

        // 타겟 중심
        this.ctx.fillStyle = '#ffff00';
        this.ctx.beginPath();
        this.ctx.arc(x, y, 8, 0, Math.PI * 2);
        this.ctx.fill();

        // 펄스 효과
        const pulseSize = r * 1.2;
        this.ctx.strokeStyle = 'rgba(255, 255, 0, 0.3)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(x, y, pulseSize, 0, Math.PI * 2);
        this.ctx.stroke();
    },

    drawGazePoint() {
        const gazePos = EyeTracker.getGazePoint();

        // 흰 점 (중심)
        this.ctx.fillStyle = 'white';
        this.ctx.beginPath();
        this.ctx.arc(gazePos.x, gazePos.y, 8, 0, Math.PI * 2);
        this.ctx.fill();

        // 흰 점 외곽
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(gazePos.x, gazePos.y, 12, 0, Math.PI * 2);
        this.ctx.stroke();

        // 십자선
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(gazePos.x - 15, gazePos.y);
        this.ctx.lineTo(gazePos.x + 15, gazePos.y);
        this.ctx.moveTo(gazePos.x, gazePos.y - 15);
        this.ctx.lineTo(gazePos.x, gazePos.y + 15);
        this.ctx.stroke();
    },

    drawTimeBar() {
        const elapsed = Date.now() - this.gameStartTime;
        const progress = Math.max(0, 1 - (elapsed / this.gameDuration));

        const barWidth = 300;
        const barHeight = 10;
        const x = (this.canvas.width - barWidth) / 2;
        const y = 50;

        // 배경
        this.ctx.fillStyle = 'rgba(100, 100, 100, 0.5)';
        this.ctx.fillRect(x, y, barWidth, barHeight);

        // 진행 막대
        this.ctx.fillStyle = 'rgba(0, 255, 150, 0.8)';
        this.ctx.fillRect(x, y, barWidth * progress, barHeight);

        // 테두리
        this.ctx.strokeStyle = 'rgba(0, 255, 150, 1)';
        this.ctx.lineWidth = 2;
        this.ctx.strokeRect(x, y, barWidth, barHeight);
    }
};
