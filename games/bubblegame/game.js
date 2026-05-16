class BootScene extends Phaser.Scene {
    constructor() { super('BootScene'); }
    
    createEmojiTexture(key, emoji, size) {
        let text = this.add.text(-100, -100, emoji, { fontSize: size + 'px', fontFamily: '"Segoe UI Emoji", "Apple Color Emoji", sans-serif' });
        // 여유 공간을 둬서 이모지가 잘리지 않게 설정
        let rt = this.add.renderTexture(0, 0, size * 1.5, size * 1.5);
        rt.draw(text, size * 0.2, size * 0.2); 
        rt.saveTexture(key);
        text.destroy();
        rt.destroy();
    }

    create() {
        this.createEmojiTexture('player', '🐸', 48);
        this.createEmojiTexture('door', '🚪', 64);
        this.createEmojiTexture('fire', '💥', 48);
        this.createEmojiTexture('cloud', '☁️', 80);
        
        this.scene.start('PlayScene', { level: 1 });
    }
}

class PlayScene extends Phaser.Scene {
    constructor() { super('PlayScene'); }

    init(data) {
        this.level = data.level || 1;
    }

    create() {
        this.isGameOver = false;
        this.cameras.main.setBackgroundColor('#87CEEB');
        
        this.add.image(150, 100, 'cloud');
        this.add.image(600, 200, 'cloud');
        this.add.image(400, 50, 'cloud').setScale(1.5);

        this.platforms = this.physics.add.staticGroup();
        this.fires = this.physics.add.staticGroup();

        // 공통 바닥
        this.createPlatform(400, 580, 800, 40); 

        // 레벨별 난이도 디자인 (상식적인 지그재그 구조로 수정!)
        if (this.level === 1) {
            // Stage 1: 아주 쉽고 널널한 발판 (지그재그 점프)
            this.createPlatform(200, 480, 200, 20); // 1층 (왼쪽)
            this.createPlatform(450, 380, 200, 20); // 2층 (중앙)
            this.createPlatform(700, 280, 200, 20); // 3층 (오른쪽)
            this.createPlatform(450, 160, 200, 20); // 4층 (중앙) - 여기서 왼쪽으로 점프해야 함
            this.createPlatform(200, 90, 200, 20);  // 탈출구 발판 (왼쪽)
            
            this.createFire(700, 530); 
            this.door = this.physics.add.staticImage(150, 30, 'door');

        } else if (this.level === 2) {
            // Stage 2: 발판이 약간 좁아지고 불이 늘어남
            this.createPlatform(200, 460, 150, 20);
            this.createPlatform(450, 360, 150, 20);
            this.createPlatform(700, 260, 150, 20);
            this.createPlatform(450, 160, 150, 20); 
            this.createPlatform(200, 80, 150, 20); 

            this.createFire(350, 530);
            this.createFire(450, 530);
            this.createFire(550, 530);
            this.createFire(450, 320); // 2층 중앙 발판 위 함정

            this.door = this.physics.add.staticImage(200, 20, 'door');

        } else {
            // Stage 3: 좁은 발판과 지옥불
            this.createPlatform(200, 460, 100, 20);
            this.createPlatform(450, 360, 100, 20);
            this.createPlatform(700, 260, 100, 20);
            this.createPlatform(450, 160, 100, 20);
            this.createPlatform(200, 80, 100, 20); 

            for(let i=250; i<=800; i+=60) {
                this.createFire(i, 530); // 바닥은 용암
            }
            this.createFire(450, 320);
            this.createFire(700, 220);

            this.door = this.physics.add.staticImage(200, 20, 'door');
        }

        // 플레이어
        this.player = this.physics.add.sprite(50, 500, 'player');
        this.player.setCollideWorldBounds(true); 
        this.player.setBounce(0.0); // 착지 오차를 줄이기 위해 바운스 제거
        
        // 히트박스를 더 깎아서 맞았다고 억울하지 않게 설정
        this.player.body.setSize(30, 30);
        this.player.body.setOffset(15, 20);

        this.physics.add.collider(this.player, this.platforms);
        this.physics.add.overlap(this.player, this.door, this.reachGoal, null, this);
        this.physics.add.overlap(this.player, this.fires, this.hitHazard, null, this);

        // 입력 설정
        this.cursors = this.input.keyboard.createCursorKeys();
        this.enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
        
        // UI
        this.add.text(16, 16, '방향키(←, →, ↑) 이동 | 엔터(Enter) 재시작', { 
            fontFamily: 'Noto Sans KR', fontSize: '18px', fill: '#000000', fontStyle: 'bold'
        });
        
        this.add.text(16, 45, `STAGE ${this.level}`, { 
            fontFamily: 'Noto Sans KR', fontSize: '36px', fill: '#D32F2F', fontStyle: '900',
            stroke: '#FFFFFF', strokeThickness: 6
        });
    }

    createPlatform(x, y, w, h) {
        let rect = this.add.rectangle(x, y, w, h, 0x8B4513);
        rect.setStrokeStyle(4, 0x5C4033); 
        this.physics.add.existing(rect, true); 
        this.platforms.add(rect);
    }

    createFire(x, y) {
        let fire = this.fires.create(x, y, 'fire');
        // 히트박스 보정 (불은 시각적 크기보다 판정이 작아야 합리적임)
        fire.body.setSize(20, 20);
        fire.body.setOffset(15, 15);

        this.tweens.add({
            targets: fire,
            scale: 1.2,
            yoyo: true,
            repeat: -1,
            duration: 300
        });
    }

    update() {
        if (this.isGameOver) {
            // 사망 시 엔터로 즉시 재시작
            if (Phaser.Input.Keyboard.JustDown(this.enterKey)) {
                this.scene.restart();
            }
            return;
        }

        if (this.cursors.left.isDown) {
            this.player.setVelocityX(-250);
            this.player.flipX = true; 
        } else if (this.cursors.right.isDown) {
            this.player.setVelocityX(250);
            this.player.flipX = false;
        } else {
            this.player.setVelocityX(0);
        }

        if (this.cursors.up.isDown && this.player.body.touching.down) {
            this.player.setVelocityY(-580); // 점프 파워 상향
        }
    }

    hitHazard() {
        this.isGameOver = true;
        this.physics.pause(); 
        this.player.setTint(0xff0000); 
        
        let text = this.add.text(400, 300, '앗, 뜨거워! 🔥\nEnter 키를 눌러 다시 시작', {
            fontFamily: 'Noto Sans KR', fontSize: '40px', fill: '#ff0000', align: 'center', fontWeight: '900',
            stroke: '#ffffff', strokeThickness: 6
        }).setOrigin(0.5);
    }

    reachGoal() {
        this.isGameOver = true;
        this.physics.pause();

        this.tweens.add({
            targets: this.player,
            angle: 360,
            scale: 0,
            duration: 500,
            onComplete: () => {
                this.scene.start('WinScene', { level: this.level });
            }
        });
    }
}

class WinScene extends Phaser.Scene {
    constructor() { super('WinScene'); }

    init(data) {
        this.level = data.level || 1;
    }

    create() {
        this.cameras.main.setBackgroundColor('#2ecc71');

        let isFinal = this.level >= 3;
        
        let titleText = isFinal ? '🎉 게임 올 클리어!! 🎉' : '✨ 스테이지 클리어! ✨';
        this.add.text(400, 250, titleText, {
            fontFamily: 'Noto Sans KR', fontSize: '64px', fill: '#ffffff', fontWeight: '900',
            stroke: '#27ae60', strokeThickness: 8
        }).setOrigin(0.5);

        let subText = isFinal ? '모든 스테이지를 통과했습니다!\nEnter 키를 누르면 1단계부터 다시 시작합니다.' : `Enter 키를 누르면 ${this.level + 1}단계로 넘어갑니다.`;

        let restartText = this.add.text(400, 400, subText, {
            fontFamily: 'Noto Sans KR', fontSize: '24px', fill: '#ffffff', fontWeight: 'bold', align: 'center', lineSpacing: 10
        }).setOrigin(0.5);

        this.tweens.add({ targets: restartText, alpha: 0.2, yoyo: true, repeat: -1, duration: 800 });

        let enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
        
        // 씬 전환 지연(더블 타이핑 방지)
        this.time.delayedCall(300, () => {
            enterKey.on('down', () => {
                if (isFinal) {
                    this.scene.start('PlayScene', { level: 1 });
                } else {
                    this.scene.start('PlayScene', { level: this.level + 1 });
                }
            });
        });
    }
}

const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    parent: 'game-container',
    physics: {
        default: 'arcade',
        arcade: {
            gravity: { y: 1200 }, 
            debug: false
        }
    },
    scene: [BootScene, PlayScene, WinScene]
};

const game = new Phaser.Game(config);
