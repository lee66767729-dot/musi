// 시각 보정 모듈 - 전체 화면 캡션 기반
const Calibration = {
    isCalibrating: false,
    calibrationPoints: [
        { x: 0.1, y: 0.1 },
        { x: 0.5, y: 0.1 },
        { x: 0.9, y: 0.1 },
        { x: 0.1, y: 0.5 },
        { x: 0.5, y: 0.5 },
        { x: 0.9, y: 0.5 },
        { x: 0.1, y: 0.9 },
        { x: 0.5, y: 0.9 },
        { x: 0.9, y: 0.9 }
    ],
    currentPointIndex: 0,
    pointDuration: 3000,
    calibrationData: [],
    timerInterval: null,
    canvas: null,
    ctx: null,
    animationId: null,

    start() {
        this.isCalibrating = true;
        this.currentPointIndex = 0;
        this.calibrationData = [];
        this.showScreen('calibration-screen');
        this.createFullscreenCanvas();
        this.startCalibrationLoop();
    },

    createFullscreenCanvas() {
        // 기존 캔버스 제거
        const existing = document.getElementById('calib-canvas');
        if (existing) existing.remove();

        // 새 캔버스 생성
        this.canvas = document.createElement('canvas');
        this.canvas.id = 'calib-canvas';
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        this.canvas.style.position = 'absolute';
        this.canvas.style.top = '0';
        this.canvas.style.left = '0';
        this.canvas.style.zIndex = '50';
        this.canvas.style.cursor = 'none';
        this.ctx = this.canvas.getContext('2d');

        const calibScreen = document.getElementById('calibration-screen');
        calibScreen.appendChild(this.canvas);

        window.addEventListener('resize', () => this.resizeCanvas());
    },

    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    },

    startCalibrationLoop() {
        const animationLoop = () => {
            this.drawCalibration();
            this.animationId = requestAnimationFrame(animationLoop);
        };
        animationLoop();
        this.showNextPoint();
    },

    showNextPoint() {
        if (this.currentPointIndex >= this.calibrationPoints.length) {
            this.finish();
            return;
        }

        const progress = this.currentPointIndex + 1;
        document.getElementById('calib-status').textContent =
            `${progress} / ${this.calibrationPoints.length}`;

        let remainingTime = this.pointDuration / 1000;
        const updateTimer = () => {
            if (remainingTime <= 0) {
                clearInterval(this.timerInterval);
                this.currentPointIndex++;
                setTimeout(() => this.showNextPoint(), 300);
            } else {
                remainingTime -= 0.1;
            }
        };

        this.timerInterval = setInterval(updateTimer, 100);
    },

    drawCalibration() {
        // 배경 (투명한 검정색)
        this.ctx.fillStyle = 'rgba(10, 10, 22, 0.85)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // 현재 포인트 그리기
        if (this.currentPointIndex < this.calibrationPoints.length) {
            const point = this.calibrationPoints[this.currentPointIndex];
            const screenX = point.x * this.canvas.width;
            const screenY = point.y * this.canvas.height;

            // 포인트 배경원 (사이안)
            this.ctx.fillStyle = 'rgba(0, 255, 255, 0.15)';
            this.ctx.beginPath();
            this.ctx.arc(screenX, screenY, 70, 0, Math.PI * 2);
            this.ctx.fill();

            // 포인트 외곽 (사이안)
            this.ctx.strokeStyle = '#00ffff';
            this.ctx.lineWidth = 3;
            this.ctx.beginPath();
            this.ctx.arc(screenX, screenY, 70, 0, Math.PI * 2);
            this.ctx.stroke();

            // 포인트 중심 (마젠타)
            this.ctx.fillStyle = '#ff00ff';
            this.ctx.beginPath();
            this.ctx.arc(screenX, screenY, 10, 0, Math.PI * 2);
            this.ctx.fill();

            // 펄스 효과
            const pulseSize = 100 + Math.sin(Date.now() / 150) * 25;
            this.ctx.strokeStyle = 'rgba(0, 255, 255, 0.3)';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(screenX, screenY, pulseSize, 0, Math.PI * 2);
            this.ctx.stroke();
        }

        // 시선 포인트 (흰 점) - 항상 표시
        const gazePos = EyeTracker.getGazePoint();
        this.drawGazePoint(gazePos.x, gazePos.y);

        // 상태 텍스트
        this.ctx.fillStyle = '#00ffff';
        this.ctx.font = 'bold 24px Courier New';
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'top';
        this.ctx.fillText(
            `${this.currentPointIndex + 1} / ${this.calibrationPoints.length}`,
            this.canvas.width / 2,
            30
        );

        // 지시 텍스트
        this.ctx.font = '16px Courier New';
        this.ctx.fillText(
            '화면의 점들을 따라보세요',
            this.canvas.width / 2,
            70
        );
    },

    drawGazePoint(x, y) {
        // 흰 점 (큰 원)
        this.ctx.fillStyle = 'white';
        this.ctx.beginPath();
        this.ctx.arc(x, y, 8, 0, Math.PI * 2);
        this.ctx.fill();

        // 흰 점 외곽 (반투명)
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(x, y, 12, 0, Math.PI * 2);
        this.ctx.stroke();

        // 십자선 (선택사항)
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        this.ctx.moveTo(x - 20, y);
        this.ctx.lineTo(x + 20, y);
        this.ctx.moveTo(x, y - 20);
        this.ctx.lineTo(x, y + 20);
        this.ctx.stroke();
    },

    finish() {
        this.isCalibrating = false;
        clearInterval(this.timerInterval);
        cancelAnimationFrame(this.animationId);

        document.getElementById('calib-status').textContent = '보정 완료!';

        // 캔버스 제거
        setTimeout(() => {
            const canvas = document.getElementById('calib-canvas');
            if (canvas) canvas.remove();

            this.showScreen('game-screen');
            Game.createWaves();

            setTimeout(() => {
                Game.startGame();
            }, 500);
        }, 1500);
    },

    skip() {
        if (this.isCalibrating) {
            clearInterval(this.timerInterval);
            cancelAnimationFrame(this.animationId);
            this.isCalibrating = false;

            // 캔버스 제거
            const canvas = document.getElementById('calib-canvas');
            if (canvas) canvas.remove();

            document.getElementById('calib-status').textContent = '보정 건너뜀';

            setTimeout(() => {
                this.showScreen('game-screen');
                Game.createWaves();
                Game.startGame();
            }, 1000);
        }
    },

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        document.getElementById(screenId).classList.add('active');
    }
};
