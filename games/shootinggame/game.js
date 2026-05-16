class BootScene extends Phaser.Scene {
    constructor() { super('BootScene'); }
    create() {
        // 플레이어 우주선 (네온 청록색)
        let g = this.add.graphics();
        g.lineStyle(4, 0x00ffff, 1);
        g.fillStyle(0x008888, 0.5);
        g.beginPath();
        g.moveTo(32, 0); g.lineTo(64, 64); g.lineTo(32, 50); g.lineTo(0, 64); g.closePath();
        g.strokePath(); g.fillPath();
        g.generateTexture('player', 64, 64);
        g.destroy();

        // 적기 (네온 마젠타 사각형)
        g = this.add.graphics();
        g.lineStyle(4, 0xff00ff, 1);
        g.fillStyle(0x880088, 0.5);
        g.strokeRect(16, 16, 32, 32);
        g.fillRect(16, 16, 32, 32);
        g.generateTexture('enemy', 64, 64);
        g.destroy();

        // 레이저 (네온 노랑)
        g = this.add.graphics();
        g.fillStyle(0xffff00, 1);
        g.fillRoundedRect(0, 0, 8, 32, 4);
        g.generateTexture('laser', 8, 32);
        g.destroy();

        // 파티클
        g = this.add.graphics();
        g.fillStyle(0x00ffff, 1); g.fillCircle(4, 4, 4); g.generateTexture('part_cyan', 8, 8); g.destroy();
        g = this.add.graphics();
        g.fillStyle(0xff00ff, 1); g.fillCircle(4, 4, 4); g.generateTexture('part_pink', 8, 8); g.destroy();

        // 배경 별
        g = this.add.graphics();
        g.fillStyle(0xffffff, 0.8); g.fillCircle(2, 2, 2); g.generateTexture('star', 4, 4); g.destroy();

        this.scene.start('MenuScene');
    }
}

class MenuScene extends Phaser.Scene {
    constructor() { super('MenuScene'); }
    create() {
        const w = this.scale.width;
        const h = this.scale.height;

        this.add.text(w/2, h*0.3, 'NEON GALAXY', {
            fontFamily: 'Orbitron', fontSize: '72px', color: '#00ffff', fontStyle: '900',
            shadow: { color: '#00ffff', blur: 30, fill: true }
        }).setOrigin(0.5);

        let startText = this.add.text(w/2, h*0.6, 'TAP TO START', {
            fontFamily: 'Orbitron', fontSize: '36px', color: '#ff00ff', fontStyle: 'bold',
            shadow: { color: '#ff00ff', blur: 20, fill: true }
        }).setOrigin(0.5);

        this.tweens.add({ targets: startText, alpha: 0.1, yoyo: true, repeat: -1, duration: 800 });

        this.input.once('pointerdown', () => {
            this.scene.start('PlayScene');
        });
    }
}

class PlayScene extends Phaser.Scene {
    constructor() { super('PlayScene'); }
    create() {
        this.w = this.scale.width;
        this.h = this.scale.height;
        this.score = 0;

        // 배경 별 생성
        this.stars = this.add.group();
        for(let i=0; i<100; i++) {
            let star = this.add.image(Phaser.Math.Between(0, this.w), Phaser.Math.Between(0, this.h), 'star');
            star.alpha = Phaser.Math.FloatBetween(0.1, 0.8);
            star.speed = Phaser.Math.FloatBetween(1, 6);
            this.stars.add(star);
        }

        // 오브젝트 그룹
        this.lasers = this.physics.add.group({ classType: Phaser.Physics.Arcade.Image });
        this.enemies = this.physics.add.group({ classType: Phaser.Physics.Arcade.Image });

        // 플레이어 설정
        this.player = this.physics.add.image(this.w/2, this.h*0.8, 'player');
        this.player.setCollideWorldBounds(true);
        this.player.setBlendMode(Phaser.BlendModes.ADD);

        // 조작 (마우스 트래킹 - 클릭 없이 마우스 포인터를 무조건 따라옴)
        this.input.on('pointermove', (pointer) => {
            this.player.x = pointer.x;
            this.player.y = pointer.y;
        });
        
        this.input.on('pointerdown', (pointer) => {
            this.player.x = pointer.x;
            this.player.y = pointer.y;
        });

        // 자동 발사 타이머 (150ms 간격)
        this.time.addEvent({
            delay: 150,
            callback: this.shootLaser,
            callbackScope: this,
            loop: true
        });

        // 적 스폰 타이머 (초기 1초)
        this.enemySpawnDelay = 1000;
        this.spawnEvent = this.time.addEvent({
            delay: this.enemySpawnDelay,
            callback: this.spawnEnemy,
            callbackScope: this,
            loop: true
        });

        // 점수 텍스트
        this.scoreText = this.add.text(30, 30, 'SCORE: 0', {
            fontFamily: 'Orbitron', fontSize: '36px', color: '#00ffff', fontStyle: 'bold',
            shadow: { color: '#00ffff', blur: 15, fill: true }
        });

        // 충돌 설정
        this.physics.add.overlap(this.lasers, this.enemies, this.hitEnemy, null, this);
        this.physics.add.overlap(this.player, this.enemies, this.hitPlayer, null, this);
    }

    update() {
        // 별 이동 (패럴랙스 스크롤링 효과)
        this.stars.getChildren().forEach(star => {
            star.y += star.speed;
            if (star.y > this.h) {
                star.y = 0;
                star.x = Phaser.Math.Between(0, this.w);
            }
        });

        // 화면 밖으로 나간 레이저 및 적 제거
        this.lasers.getChildren().forEach(laser => { if (laser.y < -50) laser.destroy(); });
        this.enemies.getChildren().forEach(enemy => { if (enemy.y > this.h + 50) enemy.destroy(); });
    }

    shootLaser() {
        let laser = this.lasers.get(this.player.x, this.player.y - 40, 'laser');
        if (laser) {
            laser.setActive(true).setVisible(true);
            laser.setBlendMode(Phaser.BlendModes.ADD);
            this.physics.world.enable(laser);
            laser.body.velocity.y = -1000;
        }
    }

    spawnEnemy() {
        let x = Phaser.Math.Between(50, this.w - 50);
        let enemy = this.enemies.get(x, -50, 'enemy');
        if (enemy) {
            enemy.setActive(true).setVisible(true);
            enemy.setBlendMode(Phaser.BlendModes.ADD);
            this.physics.world.enable(enemy);
            
            // 회전 애니메이션
            this.tweens.add({
                targets: enemy,
                angle: 360,
                duration: Phaser.Math.Between(2000, 4000),
                repeat: -1
            });
            
            // 점수에 비례하여 적 속도 증가
            let speed = 250 + (this.score * 1.5);
            enemy.body.velocity.y = speed;

            // 스폰 주기 감소 (최소 250ms)
            if (this.enemySpawnDelay > 250) {
                this.enemySpawnDelay -= 10;
                this.spawnEvent.delay = this.enemySpawnDelay;
            }
        }
    }

    hitEnemy(laser, enemy) {
        laser.destroy();
        enemy.destroy();
        this.score += 10;
        this.scoreText.setText('SCORE: ' + this.score);
        this.createExplosion(enemy.x, enemy.y, 'part_pink');
        
        // 화면 미세하게 흔들림 (타격감)
        this.cameras.main.shake(100, 0.005);
    }

    hitPlayer(player, enemy) {
        this.createExplosion(player.x, player.y, 'part_cyan');
        player.destroy();
        
        // 사망 시 화면 강하게 흔들림
        this.cameras.main.shake(300, 0.02);
        
        this.time.delayedCall(800, () => {
            this.scene.start('GameOverScene', { score: this.score });
        });
    }

    createExplosion(x, y, particleKey) {
        // Phaser 3.60 최신 파티클 문법
        let emitter = this.add.particles(0, 0, particleKey, {
            x: x, y: y,
            speed: { min: -300, max: 300 },
            angle: { min: 0, max: 360 },
            scale: { start: 1, end: 0 },
            blendMode: 'ADD',
            lifespan: 500,
            quantity: 30
        });
        
        // 파티클 소멸 타이머
        this.time.delayedCall(500, () => { emitter.destroy(); });
    }
}

class GameOverScene extends Phaser.Scene {
    constructor() { super('GameOverScene'); }
    init(data) { this.score = data.score; }
    create() {
        const w = this.scale.width;
        const h = this.scale.height;

        this.add.text(w/2, h*0.3, 'GAME OVER', {
            fontFamily: 'Orbitron', fontSize: '72px', color: '#ff0000', fontStyle: '900',
            shadow: { color: '#ff0000', blur: 30, fill: true }
        }).setOrigin(0.5);

        this.add.text(w/2, h*0.45, `FINAL SCORE: ${this.score}`, {
            fontFamily: 'Orbitron', fontSize: '48px', color: '#ffffff',
            shadow: { color: '#ffffff', blur: 10, fill: true }
        }).setOrigin(0.5);

        let restartText = this.add.text(w/2, h*0.7, 'TAP TO RESTART', {
            fontFamily: 'Orbitron', fontSize: '36px', color: '#00ffff', fontStyle: 'bold',
            shadow: { color: '#00ffff', blur: 20, fill: true }
        }).setOrigin(0.5);
        this.tweens.add({ targets: restartText, alpha: 0.1, yoyo: true, repeat: -1, duration: 800 });

        // 더블 터치 방지를 위해 잠시 딜레이
        this.time.delayedCall(500, () => {
            this.input.once('pointerdown', () => {
                this.scene.start('PlayScene');
            });
        });
    }
}

const config = {
    type: Phaser.AUTO,
    scale: {
        mode: Phaser.Scale.FIT,
        parent: 'game-container',
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 720,
        height: 1280
    },
    physics: {
        default: 'arcade',
        arcade: { debug: false }
    },
    backgroundColor: '#050510',
    scene: [BootScene, MenuScene, PlayScene, GameOverScene]
};

const game = new Phaser.Game(config);
