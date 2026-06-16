// TensorFlow.js + MediaPipe FaceMesh 기반 정확한 눈 추적
const EyeTracker = {
    isActive: false,
    currentPos: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
    video: null,
    canvas: null,
    ctx: null,
    positionHistory: [],
    smoothingFrames: 6,
    faceMesh: null,

    async init() {
        return new Promise(async (resolve) => {
            try {
                // 비디오 요소
                this.video = document.createElement('video');
                this.video.style.display = 'none';
                this.video.setAttribute('playsinline', true);
                this.video.width = 640;
                this.video.height = 480;
                document.body.appendChild(this.video);

                // 캔버스
                this.canvas = document.createElement('canvas');
                this.canvas.width = 640;
                this.canvas.height = 480;
                this.canvas.style.display = 'none';
                document.body.appendChild(this.canvas);
                this.ctx = this.canvas.getContext('2d');

                console.log('✅ 웹캠 접근 중...');
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { width: 640, height: 480 }
                });
                this.video.srcObject = stream;
                this.video.play();

                // 비디오 로드 대기
                await new Promise(resolve => {
                    this.video.onloadedmetadata = resolve;
                });

                console.log('✅ 웹캠 연결 완료');

                // TensorFlow.js 모델 로드
                console.log('⏳ TensorFlow.js 모델 로딩 중...');
                await this.loadTensorFlowModels();

                console.log('✅ Eye tracker initialized');
                this.isActive = true;
                this.startTracking();
                resolve();
            } catch (error) {
                console.error('❌ 눈 추적 초기화 실패:', error.message);
                console.error('❌ 웹캠 접근을 확인하세요. 마우스 추적은 불가능합니다.');
                this.isActive = false;
                resolve();
            }
        });
    },

    async loadTensorFlowModels() {
        return new Promise((resolve, reject) => {
            const checkAndLoad = async (retries = 0) => {
                try {
                    // tf와 faceLandmarksDetection이 로드될 때까지 대기
                    if (typeof tf !== 'undefined' && typeof faceLandmarksDetection !== 'undefined') {
                        const model = faceLandmarksDetection.SupportedModels.MediaPipeFacemesh;
                        const detectorConfig = {
                            maxFaces: 1,
                            refineLandmarks: true
                        };

                        this.faceMesh = await faceLandmarksDetection.createDetector(model, detectorConfig);
                        console.log('✅ MediaPipe FaceMesh 모델 로드 완료');
                        resolve();
                    } else if (retries < 50) {
                        setTimeout(() => checkAndLoad(retries + 1), 200);
                    } else {
                        reject(new Error('TensorFlow.js 모델 로드 실패'));
                    }
                } catch (e) {
                    if (retries < 50) {
                        setTimeout(() => checkAndLoad(retries + 1), 200);
                    } else {
                        reject(e);
                    }
                }
            };
            checkAndLoad();
        });
    },

    startTracking() {
        // 웹캠 표시용 캔버스
        const debugCanvas = document.createElement('canvas');
        debugCanvas.width = 320;
        debugCanvas.height = 240;
        debugCanvas.style.position = 'fixed';
        debugCanvas.style.bottom = '10px';
        debugCanvas.style.right = '10px';
        debugCanvas.style.border = '2px solid #FF8800';
        debugCanvas.style.zIndex = '999';
        debugCanvas.style.opacity = '0.85';
        document.body.appendChild(debugCanvas);
        const debugCtx = debugCanvas.getContext('2d');

        const trackFrame = async () => {
            if (!this.video || !this.isActive || !this.faceMesh) {
                requestAnimationFrame(trackFrame);
                return;
            }

            try {
                // 얼굴 랜드마크 감지
                const predictions = await this.faceMesh.estimateFaces(this.video, false);

                debugCtx.drawImage(this.video, 0, 0, 320, 240);

                let eyeX = 320;
                let eyeY = 240;
                let foundEye = false;

                if (predictions.length > 0) {
                    const landmarks = predictions[0].landmarks;

                    // 눈 랜드마크 (MediaPipe FaceMesh)
                    // 왼쪽 눈: 133, 33, 160, 158, 159, 145, 153, 154, 155
                    // 오른쪽 눈: 362, 263, 387, 385, 386, 374, 380, 381, 382

                    // 왼쪽 눈 중심 (133, 33)
                    const leftEye = landmarks[33];
                    // 오른쪽 눈 중심 (362, 263)
                    const rightEye = landmarks[263];

                    // 양쪽 눈의 평균 (동공 위치)
                    eyeX = (leftEye[0] + rightEye[0]) / 2;
                    eyeY = (leftEye[1] + rightEye[1]) / 2;
                    foundEye = true;

                    // 디버그: 얼굴 랜드마크 그리기
                    debugCtx.fillStyle = 'rgba(0, 255, 0, 0.6)';
                    debugCtx.font = 'bold 12px Arial';

                    // 눈 표시
                    for (let i = 0; i < landmarks.length; i++) {
                        const point = landmarks[i];
                        // 눈 관련 포인트만 표시 (33, 263은 눈 중심)
                        if (i === 33 || i === 263) {
                            debugCtx.fillStyle = 'rgba(0, 255, 0, 0.9)';
                            debugCtx.beginPath();
                            debugCtx.arc(point[0] / 2, point[1] / 2, 3, 0, Math.PI * 2);
                            debugCtx.fill();
                        }
                    }

                    // 동공 위치 (두 눈의 중점)
                    debugCtx.fillStyle = 'rgba(255, 0, 255, 0.9)';
                    debugCtx.beginPath();
                    debugCtx.arc(eyeX / 2, eyeY / 2, 5, 0, Math.PI * 2);
                    debugCtx.fill();
                }

                // 상태 텍스트
                debugCtx.fillStyle = foundEye ? 'rgba(0, 255, 0, 0.8)' : 'rgba(255, 100, 100, 0.8)';
                debugCtx.font = 'bold 12px Arial';
                debugCtx.fillText(foundEye ? '✓ 얼굴감지' : '✗ 얼굴미감지', 5, 15);

                if (foundEye) {
                    // 위치 스무딩
                    this.positionHistory.push({ x: eyeX, y: eyeY });
                    if (this.positionHistory.length > this.smoothingFrames) {
                        this.positionHistory.shift();
                    }

                    const avgX = this.positionHistory.reduce((sum, p) => sum + p.x, 0) / this.positionHistory.length;
                    const avgY = this.positionHistory.reduce((sum, p) => sum + p.y, 0) / this.positionHistory.length;

                    // 화면 좌표로 변환
                    this.currentPos.x = (avgX / 640) * window.innerWidth;
                    this.currentPos.y = (avgY / 480) * window.innerHeight;

                    // 좌표 표시
                    debugCtx.fillStyle = 'rgba(255, 200, 0, 0.8)';
                    debugCtx.fillText(`X:${Math.round(avgX)}`, 5, 30);
                    debugCtx.fillText(`Y:${Math.round(avgY)}`, 5, 45);
                }
            } catch (e) {
                console.error('Tracking error:', e.message);
            }

            requestAnimationFrame(trackFrame);
        };
        trackFrame();
    },

    getGazePoint() {
        return { x: this.currentPos.x, y: this.currentPos.y };
    },

    calibrate() {
        console.log('캘리브레이션 시작');
    },

    stopCalibration() {
        console.log('캘리브레이션 종료');
    },

    destroy() {
        this.isActive = false;
        if (this.video && this.video.srcObject) {
            this.video.srcObject.getTracks().forEach(track => track.stop());
        }
    }
};
