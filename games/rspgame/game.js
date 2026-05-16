const config = {
    type: Phaser.AUTO,
    width: 800,
    height: 600,
    parent: 'game-container',
    backgroundColor: '#1a1a2e',
    scene: {
        preload: preload,
        create: create
    }
};

const game = new Phaser.Game(config);

let playerScore = 0;
let computerScore = 0;

let playerScoreText;
let computerScoreText;
let resultText;
let computerChoiceText;

const CHOICES = ['✌️', '✊', '✋'];

function preload() {
    // 이모지를 텍스트로 사용하므로 에셋 로딩이 필요 없습니다.
}

function create() {
    const width = this.sys.game.config.width;
    const height = this.sys.game.config.height;

    // 배경 그라데이션 (선택적)
    let graphics = this.add.graphics();
    graphics.fillGradientStyle(0x1a1a2e, 0x1a1a2e, 0x0f0f1a, 0x0f0f1a, 1);
    graphics.fillRect(0, 0, width, height);

    // 게임 제목
    this.add.text(width / 2, 60, '가위 바위 보', {
        fontFamily: 'Noto Sans KR, sans-serif',
        fontSize: '48px',
        color: '#00ffcc',
        fontStyle: 'bold',
        shadow: { fill: true, blur: 15, color: 'rgba(0, 255, 204, 0.6)' }
    }).setOrigin(0.5);

    // 점수판
    playerScoreText = this.add.text(150, 150, '나: 0', { 
        fontFamily: 'Noto Sans KR, sans-serif', 
        fontSize: '32px', 
        color: '#fff',
        fontStyle: 'bold'
    }).setOrigin(0.5);
    
    computerScoreText = this.add.text(width - 150, 150, '컴퓨터: 0', { 
        fontFamily: 'Noto Sans KR, sans-serif', 
        fontSize: '32px', 
        color: '#fff',
        fontStyle: 'bold'
    }).setOrigin(0.5);

    // 컴퓨터의 선택 표시 영역
    this.add.text(width / 2, 200, '컴퓨터의 선택', { 
        fontFamily: 'Noto Sans KR, sans-serif', 
        fontSize: '24px', 
        color: '#aaaaaa' 
    }).setOrigin(0.5);
    
    computerChoiceText = this.add.text(width / 2, 280, '❓', { fontSize: '80px' }).setOrigin(0.5);

    // 결과 텍스트
    resultText = this.add.text(width / 2, 380, '아래에서 선택하세요!', {
        fontFamily: 'Noto Sans KR, sans-serif',
        fontSize: '36px',
        color: '#ffcc00',
        fontStyle: 'bold'
    }).setOrigin(0.5);

    // 플레이어의 선택지 생성 (가위, 바위, 보)
    const scissors = this.add.text(width / 2 - 180, 500, '✌️', { fontSize: '90px' }).setOrigin(0.5).setInteractive();
    const rock = this.add.text(width / 2, 500, '✊', { fontSize: '90px' }).setOrigin(0.5).setInteractive();
    const paper = this.add.text(width / 2 + 180, 500, '✋', { fontSize: '90px' }).setOrigin(0.5).setInteractive();

    const options = [
        { obj: scissors, value: '✌️' },
        { obj: rock, value: '✊' },
        { obj: paper, value: '✋' }
    ];

    // 각 선택지에 마우스 이벤트 추가
    options.forEach(option => {
        // 마우스 호버 효과
        option.obj.on('pointerover', () => {
            this.tweens.add({
                targets: option.obj,
                scale: 1.2,
                duration: 100
            });
            document.body.style.cursor = 'pointer';
        });

        // 마우스 아웃 효과
        option.obj.on('pointerout', () => {
            this.tweens.add({
                targets: option.obj,
                scale: 1.0,
                duration: 100
            });
            document.body.style.cursor = 'default';
        });

        // 클릭(선택) 효과
        option.obj.on('pointerdown', () => {
            // 클릭 애니메이션
            this.tweens.add({
                targets: option.obj,
                y: 480,
                yoyo: true,
                duration: 50
            });
            playGame(this, option.value);
        });
    });
}

function playGame(scene, playerChoice) {
    // 컴퓨터의 랜덤 선택
    const compChoice = CHOICES[Math.floor(Math.random() * CHOICES.length)];
    
    // 컴퓨터가 선택하는 듯한 애니메이션 효과
    scene.tweens.add({
        targets: computerChoiceText,
        scale: 0.5,
        alpha: 0,
        duration: 150,
        yoyo: true,
        onYoyo: () => {
            // 가장 작아졌을 때 텍스트 변경
            computerChoiceText.setText(compChoice);
        },
        onComplete: () => {
            // 애니메이션 완료 후 승패 판별
            determineWinner(scene, playerChoice, compChoice);
        }
    });
}

function determineWinner(scene, playerChoice, compChoice) {
    let result = '';
    let color = '';

    if (playerChoice === compChoice) {
        result = '무승부!';
        color = '#cccccc'; // 회색
    } else if (
        (playerChoice === '✌️' && compChoice === '✋') || // 가위 > 보
        (playerChoice === '✊' && compChoice === '✌️') || // 바위 > 가위
        (playerChoice === '✋' && compChoice === '✊')   // 보 > 바위
    ) {
        result = '승리!';
        color = '#00ffcc'; // 민트색 (이김)
        playerScore++;
    } else {
        result = '패배...';
        color = '#ff3366'; // 빨간색 (짐)
        computerScore++;
    }

    // 결과 텍스트 업데이트 및 애니메이션
    resultText.setText(result);
    resultText.setColor(color);
    
    scene.tweens.add({
        targets: resultText,
        scale: { from: 1, to: 1.3 },
        duration: 150,
        yoyo: true
    });

    // 점수 업데이트
    playerScoreText.setText(`나: ${playerScore}`);
    computerScoreText.setText(`컴퓨터: ${computerScore}`);
}
