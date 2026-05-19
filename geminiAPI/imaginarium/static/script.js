let currentMode = '';
let chatHistory = [];

const homeScreen = document.getElementById('home-screen');
const chatScreen = document.getElementById('chat-screen');
const chatBox = document.getElementById('chat-box');
const userInput = document.getElementById('user-input');
const chatTitle = document.getElementById('chat-title');
const characterSelector = document.getElementById('character-selector');

function startMode(mode) {
    currentMode = mode;
    chatHistory = [];
    chatBox.innerHTML = '';
    
    homeScreen.classList.remove('active');
    setTimeout(() => {
        chatScreen.classList.add('active');
        
        if (mode === 'adventure') {
            chatTitle.innerHTML = '<i class="fa-solid fa-meteor" style="color: #a78bfa; margin-right: 8px;"></i> 평행우주 모험기';
            characterSelector.style.display = 'none';
            addSystemMessage("모험을 시작합니다. 당신의 이름과 모험하고 싶은 배경(예: 사이버펑크, 중세 판타지, 스페이스 오페라 등)을 알려주세요.");
        } else {
            chatTitle.innerHTML = '<i class="fa-solid fa-mug-hot" style="color: #38bdf8; margin-right: 8px;"></i> 역사 인물 티타임';
            characterSelector.style.display = 'block';
            const char = document.getElementById('character-select').value;
            addSystemMessage(`${char}와의 티타임이 준비되었습니다. 인사를 건네보세요!`);
        }
    }, 500);
}

function goHome() {
    chatScreen.classList.remove('active');
    setTimeout(() => {
        homeScreen.classList.add('active');
    }, 500);
}

function changeCharacter() {
    const char = document.getElementById('character-select').value;
    chatHistory = [];
    chatBox.innerHTML = '';
    addSystemMessage(`${char}와의 티타임으로 변경되었습니다. 인사를 건네보세요!`);
}

function handleKeyPress(event) {
    if (event.key === 'Enter') {
        sendMessage();
    }
}

function addMessage(text, role) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${role}`;
    
    if (role === 'model') {
        // Use marked to render markdown
        msgDiv.innerHTML = marked.parse(text);
    } else {
        msgDiv.textContent = text;
    }
    
    chatBox.appendChild(msgDiv);
    scrollToBottom();
}

function addSystemMessage(text) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message model`;
    msgDiv.style.opacity = '0.7';
    msgDiv.style.fontStyle = 'italic';
    msgDiv.textContent = text;
    chatBox.appendChild(msgDiv);
    scrollToBottom();
}

function showLoading() {
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'loading';
    loadingDiv.id = 'loading-indicator';
    loadingDiv.innerHTML = `
        <div class="loading-dot"></div>
        <div class="loading-dot"></div>
        <div class="loading-dot"></div>
    `;
    chatBox.appendChild(loadingDiv);
    scrollToBottom();
}

function removeLoading() {
    const loadingDiv = document.getElementById('loading-indicator');
    if (loadingDiv) {
        loadingDiv.remove();
    }
}

function scrollToBottom() {
    chatBox.scrollTop = chatBox.scrollHeight;
}

async function sendMessage() {
    const text = userInput.value.trim();
    if (!text) return;
    
    // Add user message
    addMessage(text, 'user');
    userInput.value = '';
    
    const requestData = {
        mode: currentMode,
        message: text,
        history: chatHistory
    };
    
    if (currentMode === 'teatime') {
        requestData.character = document.getElementById('character-select').value;
    }
    
    // Update local history
    chatHistory.push({ role: 'user', content: text });
    
    showLoading();
    
    try {
        const response = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestData)
        });
        
        const data = await response.json();
        removeLoading();
        
        if (response.ok) {
            addMessage(data.response, 'model');
            chatHistory.push({ role: 'model', content: data.response });
        } else {
            addMessage(`오류 발생: ${data.error}`, 'model');
        }
    } catch (error) {
        removeLoading();
        addMessage(`서버 연결 오류: ${error.message}`, 'model');
    }
}
