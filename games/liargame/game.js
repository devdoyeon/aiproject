const WORDS = {
    "동물": ["사자", "호랑이", "코끼리", "기린", "원숭이", "판다", "캥거루", "하마", "악어", "펭귄", "토끼", "강아지", "고양이", "돼지", "소"],
    "직업": ["의사", "선생님", "경찰관", "소방관", "요리사", "프로그래머", "가수", "배우", "유튜버", "변호사", "판사", "농부", "건축가", "간호사", "디자이너"],
    "음식": ["피자", "치킨", "햄버거", "떡볶이", "삼겹살", "초밥", "파스타", "짜장면", "라면", "김밥", "스테이크", "냉면", "돈까스", "비빔밥", "국밥"],
    "사물": ["스마트폰", "컴퓨터", "텔레비전", "냉장고", "세탁기", "자전거", "자동차", "비행기", "시계", "안경", "책상", "의자", "연필", "가방", "지갑"]
};

class LiarGame extends Phaser.Scene {
    constructor() {
        super('LiarGame');
        this.gameState = 'MENU';
        this.totalPlayers = 4;
        this.currentPlayer = 1;
        this.liarIndex = -1;
        this.currentCategory = "";
        this.currentWord = "";
        this.uiElements = [];
        
        // 귀여운 파스텔 컬러 팔레트
        this.colors = {
            bgMenu: '#FFF0F5',   // Lavender Blush
            bgReady: '#FFFACD',  // Lemon Chiffon
            bgNormal: '#E0FFF0', // Mint Cream
            bgLiar: '#FFE4E1',   // Misty Rose
            bgPass: '#E6E6FA',   // Lavender
            bgEnd: '#F0F8FF',    // Alice Blue
            textMain: '#5D4037', // Brown
            textSub: '#795548',  // Light Brown
            btnPrimary: 0xFFB6C1,// Light Pink
            btnSecondary: 0x87CEFA // Light Sky Blue
        };
    }

    getFont(size) {
        const ratio = Math.max(Math.min(this.width / 600, 1), 0.5);
        return `${Math.floor(size * ratio)}px`;
    }

    create() {
        this.width = this.sys.game.config.width;
        this.height = this.sys.game.config.height;

        this.input.on('pointerdown', () => this.handlePointerDown());
        
        this.scale.on('resize', (gameSize) => {
            this.width = gameSize.width;
            this.height = gameSize.height;
            if(this.gameState === 'MENU') this.showMenu();
            else if(this.gameState === 'READY') this.showReady();
            else if(this.gameState === 'REVEAL') this.showReveal();
            else if(this.gameState === 'PASS') this.showPass();
            else if(this.gameState === 'END') this.showEnd();
        });

        this.showMenu();
    }

    clearUI() {
        this.uiElements.forEach(el => el.destroy());
        this.uiElements = [];
    }

    addUI(element) {
        this.uiElements.push(element);
        return element;
    }

    // 둥근 모서리 버튼 텍스처 생성 유틸리티
    createRoundedButton(x, y, width, height, color, textStr) {
        let graphics = this.add.graphics();
        graphics.fillStyle(color, 1);
        graphics.fillRoundedRect(-width/2, -height/2, width, height, 25);
        graphics.lineStyle(4, 0xFFFFFF, 1);
        graphics.strokeRoundedRect(-width/2, -height/2, width, height, 25);
        
        let container = this.add.container(x, y);
        container.add(graphics);
        container.setSize(width, height);
        container.setInteractive();

        let label = this.add.text(0, 0, textStr, {
            fontFamily: 'Noto Sans KR', fontSize: this.getFont(32), fontWeight: '900', color: '#FFFFFF',
            shadow: { offsetX: 1, offsetY: 1, color: 'rgba(0,0,0,0.2)', blur: 2, fill: true }
        }).setOrigin(0.5);
        
        container.add(label);
        this.addUI(container);
        
        return container;
    }

    showMenu() {
        this.gameState = 'MENU';
        this.clearUI();
        this.cameras.main.setBackgroundColor(this.colors.bgMenu);

        // 떠다니는 장식 애니메이션
        let icon1 = this.addUI(this.add.text(this.width * 0.15, this.height * 0.15, '🕵️', { fontSize: '40px' }).setOrigin(0.5));
        let icon2 = this.addUI(this.add.text(this.width * 0.85, this.height * 0.25, '✨', { fontSize: '40px' }).setOrigin(0.5));
        this.tweens.add({ targets: [icon1, icon2], y: '-=15', yoyo: true, repeat: -1, duration: 1500, ease: 'Sine.easeInOut' });

        this.addUI(this.add.text(this.width / 2, this.height * 0.25, '라이어 게임', {
            fontFamily: 'Noto Sans KR', fontSize: this.getFont(72), fontWeight: '900', color: '#FF6B6B',
            stroke: '#FFFFFF', strokeThickness: 8,
            shadow: { offsetX: 2, offsetY: 4, color: 'rgba(255,107,107,0.3)', blur: 0, fill: true },
            wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
        }).setOrigin(0.5));

        this.addUI(this.add.text(this.width / 2, this.height * 0.4, '몇 명이서 플레이할까요? 🤔', {
            fontFamily: 'Noto Sans KR', fontSize: this.getFont(28), color: this.colors.textMain, fontWeight: 'bold',
            wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
        }).setOrigin(0.5));

        let btnW = Math.max(this.width * 0.35, 120);
        let btnH = Math.max(this.height * 0.09, 60);
        let offsetX = this.width * 0.22;
        let offsetY1 = this.height * 0.55;
        let offsetY2 = this.height * 0.68;

        const makeBtn = (x, y, count) => {
            let btn = this.createRoundedButton(x, y, btnW, btnH, this.colors.btnPrimary, `${count}명`);
            btn.on('pointerdown', () => {
                this.tweens.add({ targets: btn, scale: 0.9, yoyo: true, duration: 100, onComplete: () => {
                    this.startGame(count);
                }});
            });
        };

        makeBtn(this.width / 2 - offsetX, offsetY1, 3);
        makeBtn(this.width / 2 + offsetX, offsetY1, 4);
        makeBtn(this.width / 2 - offsetX, offsetY2, 5);
        makeBtn(this.width / 2 + offsetX, offsetY2, 6);
    }

    startGame(count) {
        this.totalPlayers = count;
        this.currentPlayer = 1;
        this.liarIndex = Math.floor(Math.random() * this.totalPlayers) + 1;
        
        const categories = Object.keys(WORDS);
        this.currentCategory = categories[Math.floor(Math.random() * categories.length)];
        const wordsInCategory = WORDS[this.currentCategory];
        this.currentWord = wordsInCategory[Math.floor(Math.random() * wordsInCategory.length)];

        this.showReady();
    }

    showReady() {
        this.gameState = 'READY';
        this.clearUI();
        this.cameras.main.setBackgroundColor(this.colors.bgReady);

        this.addUI(this.add.text(this.width / 2, this.height * 0.35, `👀 플레이어 ${this.currentPlayer} 👀`, {
            fontFamily: 'Noto Sans KR', fontSize: this.getFont(52), fontWeight: '900', color: this.colors.textMain,
            stroke: '#FFFFFF', strokeThickness: 6,
            wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
        }).setOrigin(0.5));

        let tapText = this.addUI(this.add.text(this.width / 2, this.height * 0.55, '화면을 톡! 터치해서\n제시어를 확인하세요 ✨', {
            fontFamily: 'Noto Sans KR', fontSize: this.getFont(28), color: this.colors.textSub, fontWeight: 'bold',
            wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center', lineSpacing: 10
        }).setOrigin(0.5));

        this.tweens.add({ targets: tapText, y: '+=10', yoyo: true, repeat: -1, duration: 800, ease: 'Sine.easeInOut' });
    }

    showReveal() {
        this.gameState = 'REVEAL';
        this.clearUI();

        const isLiar = (this.currentPlayer === this.liarIndex);

        if (isLiar) {
            this.cameras.main.setBackgroundColor(this.colors.bgLiar);
            this.addUI(this.add.text(this.width / 2, this.height * 0.25, `👉 카테고리: ${this.currentCategory} 👈`, {
                fontFamily: 'Noto Sans KR', fontSize: this.getFont(26), color: '#D32F2F', fontWeight: 'bold',
                wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
            }).setOrigin(0.5));
            this.addUI(this.add.text(this.width / 2, this.height * 0.45, '헉! 😱\n당신은 라이어입니다!', {
                fontFamily: 'Noto Sans KR', fontSize: this.getFont(48), fontWeight: '900', color: '#D32F2F',
                stroke: '#FFFFFF', strokeThickness: 6, lineSpacing: 15,
                wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
            }).setOrigin(0.5));
            this.addUI(this.add.text(this.width / 2, this.height * 0.65, '들키지 않게 자연스럽게 연기하세요 😈', {
                fontFamily: 'Noto Sans KR', fontSize: this.getFont(24), color: '#C62828', fontWeight: 'bold',
                wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
            }).setOrigin(0.5));
        } else {
            this.cameras.main.setBackgroundColor(this.colors.bgNormal);
            this.addUI(this.add.text(this.width / 2, this.height * 0.25, `👉 카테고리: ${this.currentCategory} 👈`, {
                fontFamily: 'Noto Sans KR', fontSize: this.getFont(26), color: '#2E7D32', fontWeight: 'bold',
                wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
            }).setOrigin(0.5));
            this.addUI(this.add.text(this.width / 2, this.height * 0.45, `📜\n${this.currentWord}`, {
                fontFamily: 'Noto Sans KR', fontSize: this.getFont(64), fontWeight: '900', color: '#2E7D32',
                stroke: '#FFFFFF', strokeThickness: 8, lineSpacing: 10,
                wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
            }).setOrigin(0.5));
            this.addUI(this.add.text(this.width / 2, this.height * 0.65, '라이어에게 들키지 않게 설명하세요! 🤫', {
                fontFamily: 'Noto Sans KR', fontSize: this.getFont(24), color: '#1B5E20', fontWeight: 'bold',
                wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
            }).setOrigin(0.5));
        }

        let tapText = this.addUI(this.add.text(this.width / 2, this.height * 0.85, '다 봤으면 화면을 터치! 👆', {
            fontFamily: 'Noto Sans KR', fontSize: this.getFont(24), color: this.colors.textSub, fontWeight: 'bold',
            wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
        }).setOrigin(0.5));
        this.tweens.add({ targets: tapText, alpha: 0.3, yoyo: true, repeat: -1, duration: 600 });
    }

    showPass() {
        this.gameState = 'PASS';
        this.clearUI();
        this.cameras.main.setBackgroundColor(this.colors.bgPass);

        this.addUI(this.add.text(this.width / 2, this.height * 0.4, '🙈 단어 쉿! 숨김 🙈', {
            fontFamily: 'Noto Sans KR', fontSize: this.getFont(48), fontWeight: '900', color: '#4A148C',
            stroke: '#FFFFFF', strokeThickness: 6,
            wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
        }).setOrigin(0.5));

        this.addUI(this.add.text(this.width / 2, this.height * 0.6, '기기를 다음 분에게 넘겨주고\n화면을 터치해주세요 🤝', {
            fontFamily: 'Noto Sans KR', fontSize: this.getFont(28), color: '#6A1B9A', fontWeight: 'bold',
            lineSpacing: 15,
            wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
        }).setOrigin(0.5));
    }

    showEnd() {
        this.gameState = 'END';
        this.clearUI();
        this.cameras.main.setBackgroundColor(this.colors.bgEnd);

        this.addUI(this.add.text(this.width / 2, this.height * 0.3, '🎉 모두 확인 완료! 🎉', {
            fontFamily: 'Noto Sans KR', fontSize: this.getFont(48), fontWeight: '900', color: '#0D47A1',
            stroke: '#FFFFFF', strokeThickness: 6,
            wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
        }).setOrigin(0.5));

        this.addUI(this.add.text(this.width / 2, this.height * 0.45, '과연 라이어는 누구일까요?\n즐겁게 토론을 시작하세요! 🕵️‍♂️', {
            fontFamily: 'Noto Sans KR', fontSize: this.getFont(28), color: '#1565C0', fontWeight: 'bold',
            lineSpacing: 15,
            wordWrap: { width: this.width * 0.9, useAdvancedWrap: true }, align: 'center'
        }).setOrigin(0.5));

        let btnW = Math.max(this.width * 0.5, 200);
        let btnH = Math.max(this.height * 0.09, 60);
        let btn = this.createRoundedButton(this.width / 2, this.height * 0.7, btnW, btnH, this.colors.btnSecondary, '다시하기 🔄');
        
        btn.on('pointerdown', () => {
            this.tweens.add({ targets: btn, scale: 0.9, yoyo: true, duration: 100, onComplete: () => {
                this.showMenu();
            }});
        });
    }

    handlePointerDown() {
        if (this.gameState === 'READY') {
            this.showReveal();
        } else if (this.gameState === 'REVEAL') {
            if (this.currentPlayer < this.totalPlayers) {
                this.showPass();
            } else {
                this.showEnd();
            }
        } else if (this.gameState === 'PASS') {
            this.currentPlayer++;
            this.showReady();
        }
    }
}

const config = {
    type: Phaser.AUTO,
    scale: {
        mode: Phaser.Scale.RESIZE,
        parent: 'game-container',
        width: '100%',
        height: '100%'
    },
    backgroundColor: '#FFF0F5',
    scene: LiarGame
};

const game = new Phaser.Game(config);
