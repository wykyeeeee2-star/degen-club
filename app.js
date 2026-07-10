/**
 * Degen Club - Premium App Logic
 * Fast, optimized, beautiful
 */

// ============== CONFIG ==============
const API_BASE = 'http://localhost:8000'; // Change to your server URL

// ============== STATE ==============
let currentUser = null;
let currentBalance = 0;
let isDemoMode = true; // Set to false when server is running

// ============== INIT ==============
document.addEventListener('DOMContentLoaded', () => {
    if (window.Telegram && Telegram.WebApp) {
        Telegram.WebApp.ready();
        Telegram.WebApp.expand();
        currentUser = Telegram.WebApp.initDataUnsafe.user;
    }
    
    // Set demo user if no Telegram
    if (!currentUser) {
        currentUser = {
            id: Date.now(),
            first_name: 'Игрок',
            username: 'demo_player'
        };
    }
    
    // Load initial data
    loadUserData();
});

// ============== API ==============
async function apiRequest(endpoint, data = null, method = 'GET') {
    if (isDemoMode) {
        return demoResponse(endpoint, data);
    }
    
    try {
        const url = `${API_BASE}${endpoint}`;
        const options = {
            method,
            headers: { 'Content-Type': 'application/json' }
        };
        
        if (data && method === 'POST') {
            options.body = JSON.stringify(data);
        }
        
        const response = await fetch(url, options);
        if (!response.ok) throw new Error('API Error');
        return await response.json();
    } catch (error) {
        console.warn('API unavailable, using demo mode');
        isDemoMode = true;
        return demoResponse(endpoint, data);
    }
}

// Demo responses for offline play
function demoResponse(endpoint, data) {
    isDemoMode = true;
    
    // Daily bonus
    if (endpoint.includes('/daily/')) {
        return {
            success: true,
            message: 'Бонус получен! +1000 🪙',
            amount: 1000,
            new_balance: currentBalance + 1000
        };
    }
    
    // User data
    if (endpoint.match(/\/user\/\d+/)) {
        const balance = parseInt(localStorage.getItem('demoBalance')) || 10000;
        return {
            user_id: currentUser.id,
            username: currentUser.username || currentUser.first_name,
            balance: balance,
            games_played: parseInt(localStorage.getItem('demoGamesPlayed')) || 0,
            referral_count: 0,
            rank_emoji: getRank(balance).emoji,
            rank_title: getRank(balance).title
        };
    }
    
    // Top players
    if (endpoint.includes('/top')) {
        return {
            players: [
                { position: 1, username: 'CryptoKing', balance: 5247000, rank_emoji: '🏆', rank_title: 'Легенда' },
                { position: 2, username: 'LuckyGambler', balance: 3124500, rank_emoji: '💎', rank_title: 'Шейх' },
                { position: 3, username: 'SlotMaster', balance: 1856200, rank_emoji: '💎', rank_title: 'Шейх' },
                { position: 4, username: 'DegenLord', balance: 987400, rank_emoji: '👑', rank_title: 'Король' },
                { position: 5, username: 'RiskTaker', balance: 654300, rank_emoji: '👑', rank_title: 'Король' },
                { position: 6, username: 'HighRoller', balance: 432100, rank_emoji: '💰', rank_title: 'Мажор' },
                { position: 7, username: 'NeonCasher', balance: 287500, rank_emoji: '💰', rank_title: 'Мажор' },
                { position: 8, username: 'LuckyStar', balance: 156200, rank_emoji: '🎮', rank_title: 'Игрок' },
                { position: 9, username: 'NewPlayer', balance: 89400, rank_emoji: '🎮', rank_title: 'Игрок' },
                { position: 10, username: 'Beginner', balance: 45100, rank_emoji: '🎮', rank_title: 'Игрок' }
            ]
        };
    }
    
    // History
    if (endpoint.includes('/history/')) {
        return { history: JSON.parse(localStorage.getItem('demoHistory') || '[]') };
    }
    
    // Live wins
    if (endpoint.includes('/live-wins')) {
        return {
            wins: [
                { username: 'CryptoKing', payout: 45200, game_type: 'crash' },
                { username: 'LuckyGambler', payout: 12800, game_type: 'slots' },
                { username: 'SlotMaster', payout: 67500, game_type: 'plinko' },
                { username: 'DegenLord', payout: 3400, game_type: 'dice' },
                { username: 'RiskTaker', payout: 8900, game_type: 'mines' },
                { username: 'HighRoller', payout: 15600, game_type: 'roulette' },
                { username: 'NeonCasher', payout: 2200, game_type: 'tower' },
                { username: 'LuckyStar', payout: 4100, game_type: 'coinflip' },
                { username: 'NewPlayer', payout: 7800, game_type: 'crash' },
                { username: 'Beginner', payout: 5600, game_type: 'slots' }
            ]
        };
    }
    
    // Game responses
    if (endpoint.includes('/crash/start') || endpoint.includes('/dice/play') || 
        endpoint.includes('/coinflip/play') || endpoint.includes('/roulette/play') ||
        endpoint.includes('/plinko/play') || endpoint.includes('/slots/play')) {
        return generateDemoGameResult(data);
    }
    
    return { success: true };
}

function generateDemoGameResult(data) {
    const bet = data?.bet || 1000;
    const win = Math.random() > 0.45; // 55% win rate for fun
    const multiplier = win ? (1.5 + Math.random() * 3.5).toFixed(2) : 0;
    const payout = win ? Math.floor(bet * multiplier) : 0;
    
    // Update local balance
    currentBalance = currentBalance - bet + payout;
    if (currentBalance < 0) currentBalance = 10000;
    localStorage.setItem('demoBalance', currentBalance);
    
    // Log to history
    const history = JSON.parse(localStorage.getItem('demoHistory') || '[]');
    history.unshift({
        game_type: data?.game_type || 'crash',
        bet_amount: bet,
        result: win ? 'win' : 'lose',
        payout: payout
    });
    localStorage.setItem('demoHistory', JSON.stringify(history.slice(0, 20)));
    
    const gamesPlayed = parseInt(localStorage.getItem('demoGamesPlayed') || '0') + 1;
    localStorage.setItem('demoGamesPlayed', gamesPlayed);
    
    return {
        success: true,
        won: win,
        payout: payout,
        multiplier: parseFloat(multiplier),
        balance: currentBalance,
        symbols: ['🍒', '🍋', '7️⃣'],
        roll: Math.floor(Math.random() * 100) + 1,
        path: Array(8).fill().map(() => Math.random() > 0.5 ? 1 : -1),
        final_position: Math.floor(Math.random() * 11)
    };
}

// ============== USER DATA ==============
async function loadUserData() {
    try {
        const user = await apiRequest(`/api/user/${currentUser.id}`);
        currentBalance = user.balance;
        updateBalanceDisplay(currentBalance);
        updateRankDisplay(user.rank_emoji, user.rank_title);
        updateUsernameDisplay(user.username || currentUser.first_name);
    } catch (error) {
        // Use demo data
        currentBalance = parseInt(localStorage.getItem('demoBalance')) || 10000;
        updateBalanceDisplay(currentBalance);
        const rank = getRank(currentBalance);
        updateRankDisplay(rank.emoji, rank.title);
        updateUsernameDisplay(currentUser.first_name || 'Игрок');
    }
}

// ============== RANK SYSTEM ==============
function getRank(balance) {
    if (balance >= 1000000) return { emoji: '🏆', title: 'Легенда' };
    if (balance >= 200000) return { emoji: '💎', title: 'Шейх' };
    if (balance >= 50000) return { emoji: '👑', title: 'Король' };
    if (balance >= 10000) return { emoji: '💰', title: 'Мажор' };
    if (balance >= 1000) return { emoji: '🎮', title: 'Игрок' };
    return { emoji: '🗑️', title: 'Бомж' };
}

// ============== DISPLAY UPDATES ==============
function updateBalanceDisplay(balance) {
    document.querySelectorAll('.balance-amount').forEach(el => {
        el.textContent = formatNumber(balance);
        el.classList.add('winning');
        setTimeout(() => el.classList.remove('winning'), 500);
    });
}

function updateRankDisplay(emoji, title) {
    document.querySelectorAll('.user-rank').forEach(el => {
        const icon = el.querySelector('[id="rankIcon"]') || el.children[0];
        const text = el.querySelector('[id="rankText"]') || el.children[1];
        if (icon) icon.textContent = emoji;
        if (text) text.textContent = title;
    });
}

function updateUsernameDisplay(name) {
    document.querySelectorAll('.user-name').forEach(el => {
        el.textContent = name;
    });
}

// ============== FORMATTING ==============
function formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// ============== BONUSES ==============
async function claimDailyBonus() {
    const btn = document.getElementById('dailyBtn');
    if (btn.classList.contains('claimed')) return;
    
    try {
        const result = await apiRequest(`/api/daily/${currentUser.id}`, null, 'POST');
        
        if (result.success) {
            currentBalance = result.new_balance;
            updateBalanceDisplay(currentBalance);
            showToast(result.message, 'success');
            btn.classList.add('claimed');
            btn.querySelector('.action-text').textContent = 'Получено!';
        } else {
            showToast(result.message, 'error');
        }
    } catch (error) {
        // Demo mode
        currentBalance += 1000;
        updateBalanceDisplay(currentBalance);
        localStorage.setItem('demoBalance', currentBalance);
        showToast('+1,000 🪙 Бонус получен!', 'success');
        btn.classList.add('claimed');
        btn.querySelector('.action-text').textContent = 'Получено!';
    }
}

// ============== TOAST ==============
function showToast(message, type = 'info') {
    const existing = document.querySelectorAll('.toast');
    existing.forEach(t => t.remove());
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('hidden');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ============== MODAL ==============
function showResult(win, amount, multiplier = null) {
    const modal = document.getElementById('resultModal') || createResultModal();
    const m = modal.querySelector('.modal');
    
    modal.classList.remove('hidden');
    
    const iconEl = m.querySelector('.modal-icon');
    const titleEl = m.querySelector('.modal-title');
    const amountEl = m.querySelector('.modal-amount');
    
    if (win) {
        iconEl.textContent = '🎉';
        titleEl.textContent = 'ПОБЕДА!';
        titleEl.className = 'modal-title win';
        m.className = 'modal win';
        amountEl.textContent = `+${formatNumber(amount)}${multiplier ? ` ×${multiplier}` : ''}`;
        currentBalance += amount;
    } else {
        iconEl.textContent = '💸';
        titleEl.textContent = 'ПРОИГРЫШ';
        titleEl.className = 'modal-title lose';
        m.className = 'modal lose';
        amountEl.textContent = `-${formatNumber(amount)}`;
    }
    
    updateBalanceDisplay(currentBalance);
    localStorage.setItem('demoBalance', currentBalance);
}

function closeResultModal() {
    const modal = document.getElementById('resultModal');
    if (modal) modal.classList.add('hidden');
}

function createResultModal() {
    const modal = document.createElement('div');
    modal.id = 'resultModal';
    modal.className = 'modal-overlay hidden';
    modal.innerHTML = `
        <div class="modal">
            <div class="modal-icon">🎉</div>
            <div class="modal-title">ПОБЕДА!</div>
            <div class="modal-amount">+0</div>
            <button class="modal-btn" onclick="closeResultModal()">Продолжить</button>
        </div>
    `;
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeResultModal();
    });
    document.body.appendChild(modal);
    return modal;
}

// ============== BET CONTROLS ==============
function changeBet(multiplier) {
    const input = document.getElementById('betInput');
    if (!input) return;
    let current = parseInt(input.value.replace(/,/g, '')) || 0;
    let newBet = Math.floor(current * multiplier);
    newBet = Math.max(10, Math.min(100000, newBet));
    input.value = formatNumber(newBet);
}

function setMaxBet() {
    const input = document.getElementById('betInput');
    if (!input) return;
    input.value = formatNumber(Math.min(currentBalance, 100000));
}

function setQuickBet(percent) {
    const input = document.getElementById('betInput');
    if (!input) return;
    const bet = Math.floor(currentBalance * percent);
    input.value = formatNumber(Math.max(10, Math.min(bet, 100000)));
}

function getCurrentBet() {
    const input = document.getElementById('betInput');
    return parseInt(input?.value.replace(/,/g, '') || '1000');
}

function canAffordBet(bet) {
    return bet >= 10 && bet <= currentBalance && bet <= 100000;
}

function showBetError(message) {
    showToast(message, 'error');
    const input = document.getElementById('betInput');
    if (input) {
        input.style.borderColor = 'var(--neon-red)';
        setTimeout(() => input.style.borderColor = '', 2000);
    }
}

// ============== UTILITIES ==============
async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
    } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
    }
}

async function showTopPlayers() {
    const result = await apiRequest('/api/top');
    const players = result.players || [];
    
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal" style="max-width: 360px; max-height: 80vh; overflow-y: auto;">
            <div class="modal-icon">🏆</div>
            <div class="modal-title" style="color: var(--gold);">ТОП-10 ИГРОКОВ</div>
            <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 20px;">
                ${players.map(p => {
                    const posClass = p.position === 1 ? 'gold' : p.position === 2 ? 'silver' : p.position === 3 ? 'bronze' : '';
                    const posSymbol = p.position <= 3 ? ['🥇','🥈','🥉'][p.position-1] : `${p.position}.`;
                    return `
                        <div style="display: flex; align-items: center; gap: 12px; padding: 12px; background: var(--bg-dark); border-radius: 12px;">
                            <div style="width: 32px; height: 32px; background: ${p.position === 1 ? '#ffd700' : p.position === 2 ? '#c0c0c0' : p.position === 3 ? '#cd7f32' : 'var(--bg-card)'}; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; color: ${p.position <= 3 ? '#000' : 'var(--text-secondary)'};">${posSymbol}</div>
                            <div style="flex: 1;">
                                <div style="font-weight: 600;">${p.username}</div>
                                <div style="font-size: 12px; color: var(--gold);">${p.rank_emoji} ${p.rank_title}</div>
                            </div>
                            <div style="font-weight: 700; color: var(--neon-green);">${formatNumber(p.balance)}</div>
                        </div>
                    `;
                }).join('')}
            </div>
            <button class="modal-btn" onclick="this.closest('.modal-overlay').remove()" style="margin-top: 20px;">Закрыть</button>
        </div>
    `;
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });
    
    document.body.appendChild(modal);
}

// ============== EXPORTS ==============
window.apiRequest = apiRequest;
window.loadUserData = loadUserData;
window.claimDailyBonus = claimDailyBonus;
window.updateBalanceDisplay = updateBalanceDisplay;
window.formatNumber = formatNumber;
window.showToast = showToast;
window.showResult = showResult;
window.closeResultModal = closeResultModal;
window.getCurrentBet = getCurrentBet;
window.canAffordBet = canAffordBet;
window.showBetError = showBetError;
window.changeBet = changeBet;
window.setMaxBet = setMaxBet;
window.setQuickBet = setQuickBet;
window.copyToClipboard = copyToClipboard;
window.showTopPlayers = showTopPlayers;
window.currentUser = currentUser;
