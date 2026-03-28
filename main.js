// 全局状态
let persons = [];
let currentPersonId = null;
let currentAudio = null;
let playingVoiceKey = null;
let playHistory = [];

// ========== 数据持久化 ==========
function initDefaultData() {
    const stored = localStorage.getItem("voice_persons");
    if (stored) {
        persons = JSON.parse(stored);
    } else {
        persons = [{
            id: "p1",
            name: "槟榔舒涵",
            voices: { ...DEFAULT_AUDIOS }
        }];
    }
    const historyStore = localStorage.getItem("voice_history");
    if (historyStore) playHistory = JSON.parse(historyStore);
    else playHistory = [];
}

function savePersons() {
    localStorage.setItem("voice_persons", JSON.stringify(persons));
}

function saveHistory() {
    localStorage.setItem("voice_history", JSON.stringify(playHistory));
}

// ========== UI 渲染 ==========
function renderHome() {
    const grid = document.getElementById('personGrid');
    grid.innerHTML = '';
    if (persons.length === 0) {
        grid.innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:60px;">暂无人物，点击「新建人物」开始创建~</div>';
        return;
    }
    persons.forEach(person => {
        const card = document.createElement('div');
        card.className = 'person-card';
        card.setAttribute('data-id', person.id);
        card.innerHTML = `
            <div class="avatar"><i class="fas fa-user-astronaut"></i></div>
            <div class="person-name">${escapeHtml(person.name)}</div>
            <div class="voice-count"><i class="fas fa-head-side-vr"></i> 5个语音包</div>
            <div class="enter-hint"><i class="fas fa-arrow-right"></i> 点击进入</div>
        `;
        card.addEventListener('click', () => goToDetail(person.id));
        grid.appendChild(card);
    });
}

function goToDetail(personId) {
    const person = persons.find(p => p.id === personId);
    if (!person) return;
    currentPersonId = personId;
    document.getElementById('detailPersonName').innerText = person.name;
    renderVoiceDetail(person);
    document.getElementById('homePage').classList.add('hidden-page');
    document.getElementById('detailPage').classList.remove('hidden-page');
    stopCurrentAudio();
}

function renderVoiceDetail(person) {
    const container = document.getElementById('voiceButtonsContainer');
    const voiceKeys = [
        { key: 'welcome', label: '妈妈妈妈', icon: 'fas fa-hand-peace' },
        { key: 'greet', label: '气急败坏', icon: 'fas fa-smile' },
        { key: 'thanks', label: '靠！', icon: 'fas fa-heart' },
        { key: 'cancel', label: '你几个意思', icon: 'fas fa-times-circle' },
        { key: 'custom', label: '占位文本', icon: 'fas fa-star' }
    ];
    const firstRow = voiceKeys.slice(0, 3);
    const secondRow = voiceKeys.slice(3, 5);
    const html = `
        <div class="voice-grid">
            <div class="voice-row">
                ${firstRow.map(v => generateVoiceCardHtml(v.key, v.label, v.icon, person.voices[v.key])).join('')}
            </div>
            <div class="voice-row">
                ${secondRow.map(v => generateVoiceCardHtml(v.key, v.label, v.icon, person.voices[v.key])).join('')}
            </div>
        </div>
    `;
    container.innerHTML = html;
    voiceKeys.forEach(v => {
        const card = container.querySelector(`.voice-card[data-key="${v.key}"]`);
        if (card) {
            card.addEventListener('click', (e) => {
                e.stopPropagation();
                playVoiceByKey(person.id, v.key);
            });
        }
    });
    updatePlayingHighlight();
}

function generateVoiceCardHtml(key, label, icon, audioData) {
    const isDefault = typeof audioData === 'string' && 
        (audioData === DEFAULT_AUDIOS[key] || audioData === FALLBACK_AUDIO);
    const statusText = isDefault ? '默认音效' : '已自定义';
    return `
        <div class="voice-card" data-type="${key}" data-key="${key}">
            <div class="voice-icon"><i class="${icon}"></i></div>
            <div class="voice-label">${label}</div>
            <div class="play-status">${statusText}</div>
        </div>
    `;
}

function updatePlayingHighlight() {
    document.querySelectorAll('.voice-card').forEach(card => {
        card.classList.remove('playing');
        const key = card.getAttribute('data-key');
        if (key === playingVoiceKey && currentAudio) {
            card.classList.add('playing');
            const statusDiv = card.querySelector('.play-status');
            if (statusDiv) statusDiv.innerText = '播放中...';
        } else if (key && persons.find(p => p.id === currentPersonId)) {
            const person = persons.find(p => p.id === currentPersonId);
            const audioData = person?.voices[key];
            const isDefault = typeof audioData === 'string' && 
                (audioData === DEFAULT_AUDIOS[key] || audioData === FALLBACK_AUDIO);
            const statusDiv = card.querySelector('.play-status');
            if (statusDiv) statusDiv.innerText = isDefault ? '默认音效' : '已自定义';
        }
    });
}

// ========== 播放控制 ==========
function playVoiceByKey(personId, voiceKey) {
    const person = persons.find(p => p.id === personId);
    if (!person) return;
    let audioSrc = person.voices[voiceKey];
    if (!audioSrc) audioSrc = DEFAULT_AUDIOS[voiceKey] || FALLBACK_AUDIO;
    stopCurrentAudio();
    const audio = new Audio(audioSrc);
    currentAudio = audio;
    playingVoiceKey = voiceKey;
    audio.play().catch(e => {
        showToast('播放失败，音频文件可能无效');
        console.warn(e);
    });
    audio.onended = () => {
        if (currentAudio === audio) {
            currentAudio = null;
            playingVoiceKey = null;
            updatePlayingHighlight();
        }
    };
    updatePlayingHighlight();
    // 记录历史
    const voiceLabels = { welcome: '欢迎语', greet: '问候', thanks: '感谢', cancel: '取消', custom: '自定义' };
    playHistory.unshift({
        personName: person.name,
        voiceLabel: voiceLabels[voiceKey],
        timestamp: new Date().toLocaleString()
    });
    if (playHistory.length > 20) playHistory.pop();
    saveHistory();
    showToast(`🎵 播放：${voiceLabels[voiceKey]}`);
}

function stopCurrentAudio() {
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
        currentAudio = null;
        playingVoiceKey = null;
        updatePlayingHighlight();
    }
}

function globalPause() {
    stopCurrentAudio();
}

// ========== 人物管理 ==========
function createPerson(name) {
    if (!name.trim()) {
        showToast('请输入人物名称');
        return false;
    }
    const newId = 'p' + Date.now();
    const newPerson = {
        id: newId,
        name: name.trim(),
        voices: { ...DEFAULT_AUDIOS }
    };
    persons.push(newPerson);
    savePersons();
    renderHome();
    showToast(`人物“${name}”创建成功`);
    return true;
}

// ========== 上传管理 ==========
function showUploadModal() {
    const person = persons.find(p => p.id === currentPersonId);
    if (!person) return;
    const voiceKeys = [
        { key: 'welcome', label: '妈妈妈妈', icon: 'fas fa-hand-peace' },
        { key: 'greet', label: '气急败坏', icon: 'fas fa-smile' },
        { key: 'thanks', label: '靠', icon: 'fas fa-heart' },
        { key: 'cancel', label: '你几个意思', icon: 'fas fa-times-circle' },
        { key: 'custom', label: '占位文本', icon: 'fas fa-star' }
    ];
    const listHtml = voiceKeys.map(v => `
        <div class="upload-item" data-key="${v.key}">
            <div><i class="${v.icon}"></i> ${v.label}</div>
            <div>
                <button class="mini-btn upload-file-btn" data-key="${v.key}"><i class="fas fa-upload"></i> 上传音频</button>
                <button class="mini-btn reset-file-btn" data-key="${v.key}" style="background:#fee2e2;">重置默认</button>
            </div>
            <input type="file" id="fileInput_${v.key}" accept="audio/mpeg,audio/mp4,audio/mp3" style="display:none;" />
        </div>
    `).join('');
    const uploadDiv = document.getElementById('uploadVoiceList');
    uploadDiv.innerHTML = listHtml;

    for (const v of voiceKeys) {
        const uploadBtn = uploadDiv.querySelector(`.upload-file-btn[data-key="${v.key}"]`);
        const resetBtn = uploadDiv.querySelector(`.reset-file-btn[data-key="${v.key}"]`);
        const fileInput = document.getElementById(`fileInput_${v.key}`);
        if (uploadBtn && fileInput) {
            uploadBtn.addEventListener('click', () => fileInput.click());
            fileInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (!file) return;
                if (!file.type.startsWith('audio/') && !file.name.match(/\.(mp3|mp4)$/i)) {
                    showToast('请选择 mp3/mp4 音频文件');
                    return;
                }
                const reader = new FileReader();
                reader.onload = (ev) => {
                    const base64 = ev.target.result;
                    person.voices[v.key] = base64;
                    savePersons();
                    showToast(`✅ 已更新：${v.label}`);
                    renderVoiceDetail(person);
                };
                reader.readAsDataURL(file);
                fileInput.value = '';
            });
        }
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                person.voices[v.key] = DEFAULT_AUDIOS[v.key] || FALLBACK_AUDIO;
                savePersons();
                showToast(`🔄 已重置：${v.label}`);
                renderVoiceDetail(person);
            });
        }
    }
    document.getElementById('modalUpload').style.display = 'flex';
}

// ========== 历史记录 ==========
function showHistoryModal() {
    const historyContainer = document.getElementById('historyList');
    if (playHistory.length === 0) {
        historyContainer.innerHTML = '<div style="text-align:center;padding:20px;">暂无播放记录</div>';
    } else {
        historyContainer.innerHTML = playHistory.map(item => `
            <div style="padding: 12px 0; border-bottom: 1px solid #eee; display: flex; justify-content: space-between;">
                <span><strong>${escapeHtml(item.personName)}</strong> - ${escapeHtml(item.voiceLabel)}</span>
                <span style="color:#6c86a3; font-size:0.75rem;">${item.timestamp}</span>
            </div>
        `).join('');
    }
    document.getElementById('modalHistory').style.display = 'flex';
}

// ========== 导入/导出 ==========
function exportConfig() {
    const exportData = { persons, playHistory };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `voice_config_${new Date().toISOString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('导出成功');
}

function importConfig(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const imported = JSON.parse(e.target.result);
            if (imported.persons && Array.isArray(imported.persons)) {
                persons = imported.persons;
                if (imported.playHistory) playHistory = imported.playHistory;
                savePersons();
                saveHistory();
                renderHome();
                if (currentPersonId && !persons.find(p => p.id === currentPersonId)) {
                    document.getElementById('homePage').classList.remove('hidden-page');
                    document.getElementById('detailPage').classList.add('hidden-page');
                } else if (currentPersonId) {
                    const person = persons.find(p => p.id === currentPersonId);
                    if (person) renderVoiceDetail(person);
                }
                showToast('导入成功');
            } else throw new Error('无效格式');
        } catch (err) {
            showToast('配置文件解析失败');
        }
    };
    reader.readAsText(file);
}

// ========== 事件绑定 ==========
function bindEvents() {
    document.getElementById('globalPauseBtn').addEventListener('click', globalPause);
    document.getElementById('recentPlayBtn').addEventListener('click', showHistoryModal);
    document.getElementById('importConfigBtn').addEventListener('click', () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = (e) => {
            if (e.target.files[0]) importConfig(e.target.files[0]);
        };
        input.click();
    });
    document.getElementById('exportConfigBtn').addEventListener('click', exportConfig);
    document.getElementById('createPersonBtn').addEventListener('click', () => {
        document.getElementById('modalPerson').style.display = 'flex';
    });
    document.getElementById('backToHomeBtn').addEventListener('click', () => {
        document.getElementById('homePage').classList.remove('hidden-page');
        document.getElementById('detailPage').classList.add('hidden-page');
        stopCurrentAudio();
    });
    document.getElementById('batchUploadBtn').addEventListener('click', showUploadModal);

    // 弹窗按钮
    document.getElementById('cancelPersonBtn').addEventListener('click', () => document.getElementById('modalPerson').style.display = 'none');
    document.getElementById('confirmPersonBtn').addEventListener('click', () => {
        const name = document.getElementById('personNameInput').value;
        createPerson(name);
        document.getElementById('modalPerson').style.display = 'none';
        document.getElementById('personNameInput').value = '';
    });
    document.getElementById('closeUploadModal').addEventListener('click', () => document.getElementById('modalUpload').style.display = 'none');
    document.getElementById('closeHistoryBtn').addEventListener('click', () => document.getElementById('modalHistory').style.display = 'none');
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) e.target.style.display = 'none';
    });
}

// ========== 启动 ==========
initDefaultData();
renderHome();
bindEvents();