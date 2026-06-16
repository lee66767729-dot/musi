// 음악 분석 및 재생
const AudioManager = {
    audioContext: null,
    analyser: null,
    audioElement: null,
    source: null,
    isPlaying: false,
    frequencyData: new Uint8Array(256),
    waveformData: new Uint8Array(256),
    bassEnergy: 0,
    midEnergy: 0,
    trebleEnergy: 0,

    // 비트 감지
    beatHistory: [],
    beatThreshold: 0.3,
    lastBeatTime: 0,
    beatCooldown: 200, // ms

    init() {
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyser.connect(this.audioContext.destination);

            this.audioElement = document.createElement('audio');
            this.audioElement.crossOrigin = 'anonymous';

            // createMediaElementAudioSource 존재 확인
            if (typeof this.audioContext.createMediaElementAudioSource === 'function') {
                this.source = this.audioContext.createMediaElementAudioSource(this.audioElement);
                this.source.connect(this.analyser);
            } else {
                console.warn('createMediaElementAudioSource not available, using direct analyser');
                // 대체 방식: 오디오 분석만 직접 수행
                this.source = null;
            }

            console.log('AudioManager initialized successfully');
        } catch (err) {
            console.error('AudioManager init error:', err);
        }
    },

    loadAudio(file) {
        return new Promise((resolve) => {
            // File 객체인 경우
            if (file instanceof File || file instanceof Blob) {
                const url = URL.createObjectURL(file);
                this.audioElement.src = url;
                console.log('Audio loaded from File/Blob');
                resolve();
            }
            // 문자열 경로인 경우
            else if (typeof file === 'string') {
                this.audioElement.src = file;
                console.log('Audio loaded from path');
                resolve();
            } else {
                console.error('Invalid audio input');
                resolve();
            }
        });
    },

    play() {
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        this.audioElement.play();
        this.isPlaying = true;
        this.beatHistory = [];
    },

    pause() {
        this.audioElement.pause();
        this.isPlaying = false;
    },

    stop() {
        this.audioElement.pause();
        this.audioElement.currentTime = 0;
        this.isPlaying = false;
    },

    setVolume(vol) {
        this.audioElement.volume = Math.max(0, Math.min(1, vol));
    },

    getCurrentTime() {
        return this.audioElement.currentTime;
    },

    getDuration() {
        return this.audioElement.duration;
    },

    updateFrequencyData() {
        this.analyser.getByteFrequencyData(this.frequencyData);
        this.analyser.getByteTimeDomainData(this.waveformData);

        // 주파수 대역 에너지 계산
        const bass = this.frequencyData.slice(0, 20).reduce((a, b) => a + b, 0) / 20;
        const mid = this.frequencyData.slice(20, 100).reduce((a, b) => a + b, 0) / 80;
        const treble = this.frequencyData.slice(100, 256).reduce((a, b) => a + b, 0) / 156;

        this.bassEnergy = bass / 255;
        this.midEnergy = mid / 255;
        this.trebleEnergy = treble / 255;

        // 비트 감지 (저음역대 에너지 기반)
        this.detectBeat();
    },

    detectBeat() {
        const currentTime = Date.now();
        const energy = this.bassEnergy;

        // 비트 히스토리에 추가
        this.beatHistory.push(energy);
        if (this.beatHistory.length > 10) {
            this.beatHistory.shift();
        }

        // 평균 에너지 계산
        const avgEnergy = this.beatHistory.reduce((a, b) => a + b, 0) / this.beatHistory.length;

        // 비트 감지: 현재 에너지가 평균보다 충분히 크면 비트
        if (energy > avgEnergy + this.beatThreshold &&
            currentTime - this.lastBeatTime > this.beatCooldown) {
            this.lastBeatTime = currentTime;
            this.onBeatDetected();
        }
    },

    onBeatDetected() {
        // 비트 감지 이벤트 (게임에서 처리)
        if (window.onBeatCallback) {
            window.onBeatCallback();
        }
    },

    getFrequencyData() {
        return this.frequencyData;
    },

    getWaveformData() {
        return this.waveformData;
    },

    getBassEnergy() {
        return this.bassEnergy;
    },

    getMidEnergy() {
        return this.midEnergy;
    },

    getTrebleEnergy() {
        return this.trebleEnergy;
    },

    getAverageEnergy() {
        return (this.bassEnergy + this.midEnergy + this.trebleEnergy) / 3;
    }
};
