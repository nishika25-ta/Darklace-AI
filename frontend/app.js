/**
 * Darklace - chat client
 * Talks to server.py over ws://localhost:8000 with JSON {type, content}.
 *   out: prompt {content, history}, context {history}, start_listening, stop_listening
 *   in:  token, done, error, status (ready | listening | processing), transcript
 */

const SERVER_URL = 'ws://localhost:8000';
const STORE_KEY = 'darklace.chats';
const CURRENT_KEY = 'darklace.current';
const MAX_CHATS = 50;
const TITLE_CHARS = 48;
const RECONNECT_MAX_MS = 5000;
const TOAST_MS = 5000;
const NEAR_BOTTOM_PX = 120;

const md = window.DarklaceMarkdown;
const $ = (id) => document.getElementById(id);
const ui = {
    app: $('app'), sidebar: $('sidebar'), scrim: $('scrim'),
    openSidebar: $('openSidebarBtn'), closeSidebar: $('closeSidebarBtn'),
    newChat: $('newChatBtn'), chatList: $('chatList'), chatsEmpty: $('chatsEmpty'), conn: $('connStatus'),
    title: $('chatTitle'), status: $('statusPill'), closeWindow: $('closeWindowBtn'),
    thread: $('thread'), welcome: $('welcome'), messages: $('messages'), starters: $('starters'),
    composer: $('composer'), input: $('promptInput'), send: $('sendBtn'), live: $('liveBtn'), liveLabel: $('liveLabel'), hint: $('composerHint'),
    toast: $('toast'), toastText: $('toastText'), toastAction: $('toastAction'),
};

const state = {
    chats: loadChats(),
    currentId: localStorage.getItem(CURRENT_KEY),
    ws: null,
    connected: false,
    reconnectMs: 500,
    streaming: null, // { chatId, index }
    live: false,
};

/* ---------- storage ---------- */

function loadChats() {
    try {
        const raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
        return Array.isArray(raw) ? raw.filter((c) => c && Array.isArray(c.messages)) : [];
    } catch {
        return [];
    }
}

function saveChats() {
    const clean = state.chats.slice(0, MAX_CHATS).map((chat) => ({
        ...chat,
        messages: chat.messages.map(({ role, content, via, error }) => ({ role, content, via, error })),
    }));
    try {
        localStorage.setItem(STORE_KEY, JSON.stringify(clean));
        if (state.currentId) localStorage.setItem(CURRENT_KEY, state.currentId);
        else localStorage.removeItem(CURRENT_KEY);
    } catch (error) {
        console.warn('Chats not saved:', error);
    }
}

const currentChat = () => state.chats.find((c) => c.id === state.currentId) || null;

function ensureChat() {
    let chat = currentChat();
    if (!chat) {
        chat = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, title: 'New chat', updated: Date.now(), messages: [] };
        state.chats.unshift(chat);
        state.currentId = chat.id;
    }
    return chat;
}

function historyOf(messages) {
    return messages
        .filter((m) => !m.error && m.content && m.content.trim())
        .map(({ role, content }) => ({ role, content }));
}

function touch(chat) {
    chat.updated = Date.now();
    const firstUser = chat.messages.find((m) => m.role === 'user');
    if (firstUser) {
        const text = firstUser.content.replace(/\s+/g, ' ').trim();
        chat.title = text.length > TITLE_CHARS ? `${text.slice(0, TITLE_CHARS - 1)}…` : text;
    }
    state.chats = [chat, ...state.chats.filter((c) => c.id !== chat.id)];
}

/* ---------- elements ---------- */

function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
        if (v === null || v === undefined || v === false) return;
        if (k === 'className') node.className = v;
        else if (k === 'html') node.innerHTML = v; // only ever fed by DarklaceMarkdown, which escapes
        else if (k.startsWith('on')) node.addEventListener(k.slice(2).toLowerCase(), v);
        else node.setAttribute(k, v === true ? '' : v);
    });
    children.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) node.append(c instanceof Node ? c : String(c)); });
    return node;
}

function icon(path) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = path;
    return svg;
}

const ICONS = {
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    retry: '<path d="M4 4v6h6"/><path d="M20 12a8 8 0 0 0-14.3-5L4 10M4 12a8 8 0 0 0 14.3 5"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
};

/* ---------- rendering ---------- */

function renderSidebar() {
    ui.chatList.replaceChildren(...state.chats.map((chat) => el('li', { className: 'chat-item' },
        el('button', {
            type: 'button',
            className: 'chat-item__open',
            'aria-current': chat.id === state.currentId ? 'true' : null,
            title: chat.title,
            onClick: () => openChat(chat.id),
        }, chat.title),
        el('button', {
            type: 'button',
            className: 'chat-item__delete',
            'aria-label': `Delete ${chat.title}`,
            onClick: () => deleteChat(chat.id),
        }, icon(ICONS.trash)))));
    ui.chatsEmpty.hidden = state.chats.length > 0;
}

function messageNode(msg, index, chat) {
    if (msg.role === 'user') {
        return el('li', { className: 'msg msg--user' },
            msg.via === 'voice' ? el('span', { className: 'msg__via' }, icon(ICONS.mic), 'Heard') : null,
            el('div', { className: 'msg__body' }, msg.content));
    }

    const isStreaming = state.streaming && state.streaming.chatId === chat.id && state.streaming.index === index;
    const body = el('div', { className: 'msg__body' });
    fillAssistantBody(body, msg, isStreaming);

    const isLast = index === chat.messages.length - 1;
    const actions = isStreaming ? null : el('div', { className: 'msg__actions' },
        msg.content ? el('button', { type: 'button', className: 'act', onClick: () => copy(msg.content, 'Reply') }, icon(ICONS.copy), 'Copy') : null,
        isLast ? el('button', { type: 'button', className: 'act', onClick: () => retry(chat.id, index) }, icon(ICONS.retry), msg.error ? 'Try again' : 'Retry') : null);

    return el('li', { className: `msg msg--assistant${msg.error ? ' msg--error' : ''}`, 'data-index': index },
        el('img', { className: 'msg__avatar', src: 'logo-mark.svg', width: 28, height: 28, alt: '' }),
        el('div', { className: 'msg__content' }, body, actions));
}

function fillAssistantBody(body, msg, isStreaming) {
    if (msg.error && !msg.content) {
        body.textContent = msg.error;
        return;
    }
    if (isStreaming && !msg.content) {
        body.replaceChildren(el('span', { className: 'thinking', 'aria-label': 'Thinking' }, el('span'), el('span'), el('span')));
        return;
    }
    body.innerHTML = md.render(msg.content);
    if (isStreaming) {
        const target = body.lastElementChild && body.lastElementChild.matches('p, ul, ol') ? (body.lastElementChild.querySelector('li:last-child') || body.lastElementChild) : body;
        target.append(el('span', { className: 'cursor', 'aria-hidden': 'true' }));
    }
    if (msg.error) body.append(el('p', {}, msg.error));
}

function renderThread({ scroll = true } = {}) {
    const chat = currentChat();
    const messages = chat ? chat.messages : [];
    ui.welcome.hidden = messages.length > 0;
    ui.messages.replaceChildren(...messages.map((m, i) => messageNode(m, i, chat)));
    ui.title.textContent = chat ? chat.title : 'New chat';
    document.title = chat ? `${chat.title} | Darklace` : 'Darklace';
    renderSidebar();
    if (scroll) scrollToBottom();
}

function updateStreamingMessage() {
    const s = state.streaming;
    const chat = state.chats.find((c) => c.id === s.chatId);
    if (!chat || chat.id !== state.currentId) return;
    const node = ui.messages.querySelector(`[data-index="${s.index}"] .msg__body`);
    if (!node) return renderThread();
    const nearBottom = ui.thread.scrollHeight - ui.thread.scrollTop - ui.thread.clientHeight < NEAR_BOTTOM_PX;
    fillAssistantBody(node, chat.messages[s.index], true);
    if (nearBottom) scrollToBottom();
}

function scrollToBottom() {
    ui.thread.scrollTop = ui.thread.scrollHeight;
}

function setHint(text, tone) {
    ui.hint.textContent = text || '';
    ui.hint.dataset.tone = tone || '';
}

function setStatus(value) {
    const labels = { ready: 'Ready', listening: 'Listening', processing: 'Thinking', offline: 'Offline', connecting: 'Connecting' };
    ui.status.dataset.state = value;
    ui.status.textContent = labels[value] || value;
}

function setConnection(online) {
    state.connected = online;
    ui.conn.dataset.state = online ? 'online' : 'offline';
    ui.conn.textContent = online ? 'Connected to server' : 'Server offline, retrying';
    ui.live.disabled = !online;
    if (!online) setStatus('offline');
    updateSendState();
}

function updateSendState() {
    ui.send.disabled = !ui.input.value.trim() || Boolean(state.streaming);
}

let toastTimer = null;
function toast(text, action) {
    ui.toastText.textContent = text;
    ui.toastAction.hidden = !action;
    ui.toastAction.onclick = action ? () => { action(); ui.toast.hidden = true; } : null;
    ui.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { ui.toast.hidden = true; }, TOAST_MS);
}

async function copy(text, label) {
    try {
        await navigator.clipboard.writeText(text);
        toast(`${label} copied`);
    } catch (error) {
        toast(`Could not copy: ${error.message}`);
    }
}

/* ---------- conversation actions ---------- */

function startTurn(chat, prompt, history) {
    chat.messages.push({ role: 'assistant', content: '' });
    state.streaming = { chatId: chat.id, index: chat.messages.length - 1 };
    touch(chat);
    renderThread();
    updateSendState();
    if (prompt !== null) send({ type: 'prompt', content: prompt, history });
}

function submit(text) {
    const prompt = text.trim();
    if (!prompt) return;
    if (state.streaming) return setHint('Wait for the current answer to finish.');
    if (!state.connected) return setHint('Not connected. Start the server with python server.py.', 'error');

    const chat = ensureChat();
    const history = historyOf(chat.messages);
    chat.messages.push({ role: 'user', content: prompt });
    ui.input.value = '';
    autosize();
    setHint('');
    startTurn(chat, prompt, history);
}

function retry(chatId, index) {
    const chat = state.chats.find((c) => c.id === chatId);
    if (!chat || state.streaming) return;
    if (!state.connected) return setHint('Not connected. Start the server with python server.py.', 'error');
    const userIndex = chat.messages.slice(0, index).map((m) => m.role).lastIndexOf('user');
    if (userIndex === -1) return;
    const prompt = chat.messages[userIndex].content;
    chat.messages = chat.messages.slice(0, userIndex + 1);
    startTurn(chat, prompt, historyOf(chat.messages.slice(0, userIndex)));
}

function finishTurn(errorText) {
    const s = state.streaming;
    if (!s) return;
    const chat = state.chats.find((c) => c.id === s.chatId);
    if (chat) {
        const msg = chat.messages[s.index];
        if (errorText) msg.error = errorText;
        else if (!msg.content.trim()) msg.error = 'The model sent an empty reply.';
        touch(chat);
    }
    state.streaming = null;
    saveChats();
    renderThread({ scroll: false });
    updateSendState();
    if (chat && chat.id === state.currentId) scrollToBottom();
}

function openChat(id) {
    if (state.streaming && state.streaming.chatId !== id) {
        // the reply keeps arriving into its own chat; we only change the view
    }
    state.currentId = id;
    saveChats();
    renderThread();
    syncContext();
    closeDrawer();
    ui.input.focus();
}

function newChat() {
    state.currentId = null;
    saveChats();
    renderThread();
    syncContext();
    closeDrawer();
    ui.input.focus();
}

function deleteChat(id) {
    const index = state.chats.findIndex((c) => c.id === id);
    if (index === -1) return;
    if (state.streaming && state.streaming.chatId === id) return toast('Wait for the answer to finish before deleting this chat.');
    const [removed] = state.chats.splice(index, 1);
    const wasCurrent = state.currentId === id;
    if (wasCurrent) state.currentId = null;
    saveChats();
    renderThread();
    if (wasCurrent) syncContext();
    toast('Chat deleted', () => {
        state.chats.splice(index, 0, removed);
        if (wasCurrent) state.currentId = removed.id;
        saveChats();
        renderThread();
        if (wasCurrent) syncContext();
    });
}

/* ---------- socket ---------- */

function send(payload) {
    if (state.ws && state.ws.readyState === WebSocket.OPEN) state.ws.send(JSON.stringify(payload));
}

function syncContext() {
    const chat = currentChat();
    send({ type: 'context', history: chat ? historyOf(chat.messages) : [] });
}

function connect() {
    setStatus('connecting');
    let ws;
    try {
        ws = new WebSocket(SERVER_URL);
    } catch (error) {
        console.warn('Socket failed to open:', error);
        return scheduleReconnect();
    }
    state.ws = ws;

    ws.addEventListener('open', () => {
        state.reconnectMs = 500;
        setConnection(true);
        setStatus('ready');
        setHint('');
        syncContext();
    });

    ws.addEventListener('message', (event) => {
        let data;
        try { data = JSON.parse(event.data); } catch { return; }
        handleServer(data.type, data.content);
    });

    ws.addEventListener('close', () => {
        const wasLive = state.live;
        setLive(false);
        setConnection(false);
        if (state.streaming) finishTurn('The connection dropped before the answer finished.');
        if (wasLive) toast('Live mode stopped: the server disconnected.');
        scheduleReconnect();
    });
}

function scheduleReconnect() {
    setTimeout(connect, state.reconnectMs);
    state.reconnectMs = Math.min(state.reconnectMs * 2, RECONNECT_MAX_MS);
}

function handleServer(type, content) {
    switch (type) {
        case 'token': {
            if (!state.streaming) {
                // a voice answer that arrived without a transcript: give it its own turn
                startTurn(ensureChat(), null);
            }
            const chat = state.chats.find((c) => c.id === state.streaming.chatId);
            chat.messages[state.streaming.index].content += content;
            updateStreamingMessage();
            break;
        }
        case 'done':
            finishTurn();
            break;
        case 'error':
            if (state.streaming) finishTurn(content);
            else setHint(content, 'error');
            break;
        case 'transcript': {
            if (state.streaming) break; // already answering; the server queues behind it
            const chat = ensureChat();
            chat.messages.push({ role: 'user', content, via: 'voice' });
            startTurn(chat, null);
            break;
        }
        case 'status':
            setStatus(content);
            break;
        default:
            break;
    }
}

function setLive(on) {
    state.live = on;
    ui.live.setAttribute('aria-pressed', String(on));
    ui.liveLabel.textContent = on ? 'Listening' : 'Go live';
}

/* ---------- composer ---------- */

function autosize() {
    ui.input.style.height = 'auto';
    ui.input.style.height = `${Math.min(ui.input.scrollHeight, 200)}px`;
    ui.input.style.overflowY = ui.input.scrollHeight > 200 ? 'auto' : 'hidden';
}

ui.composer.addEventListener('submit', (event) => {
    event.preventDefault();
    submit(ui.input.value);
});
ui.input.addEventListener('input', () => { autosize(); updateSendState(); });
ui.input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        submit(ui.input.value);
    }
});
ui.live.addEventListener('click', () => {
    if (!state.connected) return;
    const on = !state.live;
    setLive(on);
    send({ type: on ? 'start_listening' : 'stop_listening' });
    setHint(on ? 'Listening through your microphone. Press again to stop.' : '');
});
ui.starters.addEventListener('click', (event) => {
    const button = event.target.closest('.starter');
    if (button) submit(button.textContent);
});
ui.messages.addEventListener('click', (event) => {
    const button = event.target.closest('[data-copy-code]');
    if (button) copy(button.closest('.code').querySelector('code').textContent, 'Code');
});
ui.thread.addEventListener('scroll', () => {
    document.querySelector('.composer-wrap').classList.toggle('is-lifted', ui.thread.scrollTop > 0);
}, { passive: true });

/* ---------- sidebar drawer ---------- */

function openDrawer() {
    ui.app.classList.add('sidebar-open');
    ui.scrim.hidden = false;
    ui.openSidebar.setAttribute('aria-expanded', 'true');
    ui.newChat.focus();
}
function closeDrawer() {
    if (!ui.app.classList.contains('sidebar-open')) return;
    ui.app.classList.remove('sidebar-open');
    ui.scrim.hidden = true;
    ui.openSidebar.setAttribute('aria-expanded', 'false');
}
ui.openSidebar.addEventListener('click', openDrawer);
ui.closeSidebar.addEventListener('click', () => { closeDrawer(); ui.openSidebar.focus(); });
ui.scrim.addEventListener('click', closeDrawer);
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeDrawer();
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'o') { event.preventDefault(); newChat(); }
});
ui.newChat.addEventListener('click', newChat);

/* ---------- desktop overlay ---------- */

if (/Electron/i.test(navigator.userAgent)) {
    document.documentElement.classList.add('is-electron');
    ui.closeWindow.addEventListener('click', () => window.close());
}

/* ---------- start ---------- */

if (state.currentId && !currentChat()) state.currentId = null;
renderThread();
setConnection(false);
connect();
ui.input.focus();
