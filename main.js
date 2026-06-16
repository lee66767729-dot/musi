// 메인 초기화 및 게임 루프
let gameRunning = false;
let animationId = null;
let audioLoaded = false;

document.addEventListener('DOMContentLoaded', async () => {
    const canvas = document.getElementById('gameCanvas');
    const audioUpload = document.getElementById('audio-upload');
    const startBtn = document.getElementById('start-btn');
    const pauseBtn = document.getElementById('pause-btn');
    const resetBtn = document.getElementById('reset-btn');
    const skipCalibBtn = document.getElementById('skip-calib-btn');
    const statusText = document.getElementById('status-text');
    const trackingStatus = document.getElementById('tracking-status');
    const fileNameDisplay = document.getElementById('file-name');

    // 초기화
    AudioManager.init();
    Game.init(canvas);

    // 시선 추적 초기화
    try {
        await EyeTracker.init();
        trackingStatus.textContent = '활성화됨';
        trackingStatus.classList.add('active');
    } catch (err) {
        console.error('Eye tracking init error:', err);
        trackingStatus.textContent = '비활성화됨';
    }

    // 음악 로드 함수
    const loadAudio = () => {
        const audioPath = 'assets/music/round1.mp3.mp4';
        AudioManager.audioElement.src = audioPath;

        // 실시간 로드 상태 확인
        const checkAudio = setInterval(() => {
            if (AudioManager.audioElement.readyState >= 2) { // HAVE_CURRENT_DATA
                clearInterval(checkAudio);
                fileNameDisplay.textContent = '✅ round1.mp3.mp4';
                startBtn.disabled = false;
                audioLoaded = true;
                console.log('Audio ready to play');
            }
        }, 100);

        // 타임아웃
        setTimeout(() => {
            clearInterval(checkAudio);
            if (!audioLoaded) {
                console.warn('Audio loading - forcing enable button');
                startBtn.disabled = false;
                audioLoaded = true;
                fileNameDisplay.textContent = '⚠️ round1.mp3.mp4';
            }
        }, 3000);
    };

    // 음악 로드 시작
    loadAudio();

    // 음악 파일 선택 (선택사항)
    if (audioUpload) {
        audioUpload.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (file) {
                try {
                    await AudioManager.loadAudio(file);
                    fileNameDisplay.textContent = `✅ ${file.name}`;
                    startBtn.disabled = false;
                    audioLoaded = true;
                } catch (err) {
                    fileNameDisplay.textContent = '❌ 파일 로드 실패';
                    console.error('Audio load error:', err);
                    startBtn.disabled = true;
                }
            }
        });
    }

    // 게임 시작 (캘리브레이션으로 이동)
    startBtn.addEventListener('click', () => {
        if (audioLoaded) {
            // 메인 화면 숨기고 캘리브레이션 시작
            Calibration.showScreen('calibration-screen');
            startBtn.disabled = true;
            pauseBtn.disabled = true;
            Calibration.start();
        }
    });

    // 캘리브레이션 건너뛰기
    skipCalibBtn.addEventListener('click', () => {
        Calibration.skip();
    });

    // 게임 일시정지
    pauseBtn.addEventListener('click', () => {
        Game.pauseGame();
        startBtn.disabled = false;
        pauseBtn.disabled = true;
        statusText.textContent = '일시정지 중... (계속하려면 게임 시작)';
        gameRunning = false;
    });

    // 게임 초기화
    resetBtn.addEventListener('click', () => {
        Game.resetGame();
        Calibration.showScreen('main-screen');
        startBtn.disabled = true;
        pauseBtn.disabled = true;
        statusText.textContent = '';
        audioUpload.value = '';
        fileNameDisplay.textContent = '파일이 선택되지 않음';
        gameRunning = false;
        audioLoaded = false;
        clearInterval(checkRoundEnd);
        updateUI();
    });

    // 게임 루프
    function gameLoop() {
        Game.update();
        Game.draw();
        updateUI();

        animationId = requestAnimationFrame(gameLoop);
    }

    function updateUI() {
        document.getElementById('current-round').textContent = Game.round;
        document.getElementById('score').textContent = Game.score;
        document.getElementById('accuracy').textContent = Game.accuracy;
    }

    // 게임 루프 시작
    gameLoop();

    // 게임 시작 후 시작 버튼을 다시 활성화하기 위한 오버라이드
    const originalStartGame = Game.startGame;
    Game.startGame = function() {
        originalStartGame.call(this);
        gameRunning = true;
        pauseBtn.disabled = false;
        startBtn.disabled = true;
        statusText.textContent = '게임 진행 중...';
    };

    // 라운드 종료 감지 (20초 기반)
    let checkRoundEnd = null;
    const originalStartGame2 = Game.startGame;
    Game.startGame = function() {
        originalStartGame2.call(this);

        // 라운드 종료 감지 시작
        if (checkRoundEnd) clearInterval(checkRoundEnd);

        checkRoundEnd = setInterval(() => {
            if (gameRunning && !Game.gameActive) {
                // 게임이 끝남 (20초 경과)
                Game.pauseGame();
                gameRunning = false;

                if (Game.nextRound()) {
                    statusText.textContent = `🎵 라운드 ${Game.round} 준비 중...`;
                    startBtn.disabled = false;
                    pauseBtn.disabled = true;
                    setTimeout(() => {
                        statusText.textContent = '다음 라운드를 시작하세요!';
                    }, 1500);
                } else {
                    statusText.textContent = '🎉 모든 라운드 완료! 최종 점수: ' + Game.score;
                    startBtn.disabled = true;
                    pauseBtn.disabled = true;
                }
            }
        }, 100);
    };

    window.addEventListener('beforeunload', () => {
        if (checkRoundEnd) clearInterval(checkRoundEnd);
        EyeTracker.destroy();
    });
});
