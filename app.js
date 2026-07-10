/**
 * Degen Club - Основной JavaScript
 * Общие функции для Mini App
 */

// ============== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ==============

let currentUser = null;
let currentBalance = 0;
let isPoorBonusAvailable = true;

// ============== ИНИЦИАЛИЗАЦИЯ ==============

document.addEventListener('DOMContentLoaded', async () => {
    // Инициализируем Telegram WebApp
    if (window.Telegram && Telegram.WebApp) {
        Telegram.WebApp.ready();
        Telegram.WebApp.expand();
        
        // Получаем данные пользователя
        const userData = Telegram.WebApp.initDataUnsafe;
        if (userData && userData.user) {
            currentUser = userData.user;
            await loadUserData();
        }
    }
    
    // Запускаем live-ленту
    startLiveTicker();
});

// ============== API ФУНКЦИИ ==============

/**
 * Универсальная функция для запросов к API
 * @param {string} endpoint - Эндпоинт API
 * @param {Object} data - Данные для отправки
 * @param {string} method - HTTP метод (GET или POST)
 * @returns {Promise<Object>} Ответ сервера
 */
async function apiRequest(endpoint, data = null, method = 'GET') {
    const baseUrl = window.location.origin;
    const url = `${baseUrl}${endpoint}`;
    
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
        }
    };
    
    if (data && method === 'POST') {
        options.body = JSON.stringify(data);
    }
    
    try {
        const response = await fetch(url, options);
        
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Произошла ошибка');
        }
        
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

/**
 * Получить данные текущего пользователя
 */
async function loadUserData() {
    if (!currentUser) return;
    
    try {
        const user = await apiRequest(`/api/user/${currentUser.id}`);
        currentBalance = user.balance;
        updateBalanceDisplay(user.balance);
        updateRankDisplay(user.rank_emoji, user.rank_title);
        updateUsernameDisplay(user.username || currentUser.first_name || 'Anonymous');
    } catch (error) {
        console.error('Ошибка загрузки данных пользователя:', error);
        showToast('Ошибка загрузки данных', 'error');
    }
}

/**
 * Получить ежедневный бонус
 */
async function claimDailyBonus() {
    if (!currentUser) return;
    
    try {
        const result = await apiRequest(`/api/daily/${currentUser.id}`, null, 'POST');
        
        if (result.success) {
            showToast(result.message, 'success');
            currentBalance = result.new_balance;
            updateBalanceDisplay(result.new_balance);
            
            // Блокируем кнопку на 24 часа
            disableDailyButton();
        } else {
            showToast(result.message, 'error');
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

/**
 * Получить бонус нищего
 */
async function claimPoorBonus() {
    if (!currentUser || !isPoorBonusAvailable) return;
    
    try {
        const result = await apiRequest(`/api/poor-bonus/${currentUser.id}`, null, 'POST');
        
        if (result.success) {
            showToast(result.message, 'success');
            currentBalance = result.new_balance;
            updateBalanceDisplay(result.new_balance);
            isPoorBonusAvailable = false;
        } else {
            showToast(result.message, 'error');
        }
    } catch (error) {
        showToast(error.message, 'error');
    }
}

/**
 * Получить историю игр пользователя
 */
async function getGameHistory(gameType = null, limit = 5) {
    if (!currentUser) return [];
    
    try {
        const result = await apiRequest(`/api/history/${currentUser.id}?limit=${limit}`);
        let history = result.history || [];
        
        if (gameType) {
            history = history.filter(h => h.game_type === gameType);
        }
        
        return history;
    } catch (error) {
        console.error('Ошибка загрузки истории:', error);
        return [];
    }
}

/**
 * Получить топ игроков
 */
async function getTopPlayers() {
    try {
        const result = await apiRequest('/api/top');
        return result.players || [];
    } catch (error) {
        console.error('Ошибка загрузки топа:', error);
        return [];
    }
}

// ============== ФУНКЦИИ ОТОБРАЖЕНИЯ ==============

/**
 * Обновить отображение баланса
 */
function updateBalanceDisplay(balance) {
    const balanceElements = document.querySelectorAll('.balance-amount');
    balanceElements.forEach(el => {
        el.textContent = formatNumber(balance);
    });
    
    // Анимация при выигрыше
    const mainBalance = document.querySelector('.balance-amount');
    if (mainBalance) {
        mainBalance.classList.add('winning');
        setTimeout(() => mainBalance.classList.remove('winning'), 500);
    }
    
    // Проверяем баланс для бонуса нищего
    if (balance === 0 && isPoorBonusAvailable) {
        showPoorBonusOffer();
    }
}

/**
 * Обновить отображение ранга
 */
function updateRankDisplay(emoji, title) {
    const rankElements = document.querySelectorAll('.user-rank');
    rankElements.forEach(el => {
        el.textContent = `${emoji} ${title}`;
    });
}

/**
 * Обновить имя пользователя
 */
function updateUsernameDisplay(name) {
    const nameElements = document.querySelectorAll('.user-name');
    nameElements.forEach(el => {
        el.textContent = name;
    });
}

/**
 * Форматирование числа (1000 -> 1,000)
 */
function formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Показать тост-уведомление
 */
function showToast(message, type = 'info') {
    // Удаляем предыдущие тосты
    const existingToasts = document.querySelectorAll('.toast');
    existingToasts.forEach(t => t.remove());
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    // Убираем через 3 секунды
    setTimeout(() => {
        toast.classList.add('hidden');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

/**
 * Показать модальное окно с результатом игры
 */
function showResult(win, amount, multiplier = null) {
    const modal = document.getElementById('resultModal') || createResultModal();
    
    const iconEl = modal.querySelector('.modal-icon');
    const titleEl = modal.querySelector('.modal-title');
    const amountEl = modal.querySelector('.modal-amount');
    const multiplierEl = modal.querySelector('.modal-multiplier');
    
    if (win) {
        iconEl.textContent = '🎉';
        titleEl.textContent = 'ПОБЕДА!';
        titleEl.className = 'modal-title win';
        modal.className = 'modal win';
        
        if (multiplier) {
            amountEl.textContent = `+${formatNumber(amount)} (×${multiplier})`;
        } else {
            amountEl.textContent = `+${formatNumber(amount)}`;
        }
        
        // Обновляем баланс с анимацией
        currentBalance += amount;
        updateBalanceDisplay(currentBalance);
    } else {
        iconEl.textContent = '💸';
        titleEl.textContent = 'ПРОИГРЫШ';
        titleEl.className = 'modal-title lose';
        modal.className = 'modal lose';
        amountEl.textContent = `-${formatNumber(amount)}`;
    }
    
    modal.classList.remove('hidden');
}

/**
 * Создать модальное окно результата
 */
function createResultModal() {
    const modal = document.createElement('div');
    modal.id = 'resultModal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal">
            <div class="modal-icon">🎉</div>
            <div class="modal-title">ПОБЕДА!</div>
            <div class="modal-amount">+0</div>
            <div class="modal-multiplier hidden"></div>
            <button class="modal-btn" onclick="closeResultModal()">Продолжить</button>
        </div>
    `;
    document.body.appendChild(modal);
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeResultModal();
        }
    });
    
    return modal;
}

/**
 * Закрыть модальное окно результата
 */
function closeResultModal() {
    const modal = document.getElementById('resultModal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

/**
 * Показать предложение бонуса нищего
 */
function showPoorBonusOffer() {
    if (!isPoorBonusAvailable) return;
    
    const modal = createResultModal();
    modal.querySelector('.modal-icon').textContent = '🗑️';
    modal.querySelector('.modal-title').textContent = 'БОНУС НИЩЕГО';
    modal.querySelector('.modal-title').className = 'modal-title';
    modal.className = 'modal';
    modal.querySelector('.modal-amount').textContent = '+500 монет';
    modal.querySelector('.modal-btn').textContent = 'ПОЛУЧИТЬ';
    modal.querySelector('.modal-btn').onclick = async () => {
        closeResultModal();
        await claimPoorBonus();
    };
    modal.classList.remove('hidden');
}

/**
 * Заблокировать кнопку ежедневного бонуса
 */
function disableDailyButton() {
    const dailyBtn = document.querySelector('.action-btn.daily');
    if (dailyBtn) {
        dailyBtn.classList.add('claimed');
        dailyBtn.innerHTML = '⏰ Получено';
        dailyBtn.disabled = true;
    }
}

/**
 * Проверить доступность ежедневного бонуса
 */
async function checkDailyAvailability() {
    if (!currentUser) return;
    
    try {
        const user = await apiRequest(`/api/user/${currentUser.id}`);
        
        if (user.balance !== undefined) {
            const dailyBtn = document.querySelector('.action-btn.daily');
            if (dailyBtn && user.balance >= 0) {
                // Кнопка доступна, пользователь сам проверит
            }
        }
    } catch (error) {
        console.error('Ошибка проверки ежедневного бонуса:', error);
    }
}

// ============== LIVE ЛЕНТА ==============

let tickerInterval = null;

/**
 * Запустить live-ленту выигрышей
 */
async function startLiveTicker() {
    const ticker = document.querySelector('.ticker-track');
    if (!ticker) return;
    
    try {
        const result = await apiRequest('/api/live-wins?limit=20');
        const wins = result.wins || [];
        
        if (wins.length === 0) {
            ticker.innerHTML = '<div class="ticker-content"><span class="ticker-item">Пока нет выигрышей. Будь первым!</span></div>';
            return;
        }
        
        // Создаём дублирующийся контент для бесконечной прокрутки
        const content = wins.map(win => {
            const username = win.username || 'Anonymous';
            const gameNames = {
                'crash': 'Crash',
                'mines': 'Mines',
                'dice': 'Dice',
                'coinflip': 'Coinflip',
                'roulette': 'Roulette',
                'plinko': 'Plinko',
                'tower': 'Tower',
                'slots': 'Slots'
            };
            const gameName = gameNames[win.game_type] || win.game_type;
            
            return `<span class="ticker-item">
                <span class="win-user">${username}</span> выиграл 
                <span class="win-amount">${formatNumber(win.payout)}</span> в 
                <span class="game-type">${gameName}</span>!
            </span>`;
        }).join('');
        
        ticker.innerHTML = `
            <div class="ticker-content">${content}</div>
            <div class="ticker-content">${content}</div>
        `;
        
        // Обновляем каждые 30 секунд
        tickerInterval = setInterval(async () => {
            try {
                const newResult = await apiRequest('/api/live-wins?limit=20');
                const newWins = newResult.wins || [];
                
                if (newWins.length > 0) {
                    const newContent = newWins.map(win => {
                        const username = win.username || 'Anonymous';
                        const gameNames = {
                            'crash': 'Crash',
                            'mines': 'Mines',
                            'dice': 'Dice',
                            'coinflip': 'Coinflip',
                            'roulette': 'Roulette',
                            'plinko': 'Plinko',
                            'tower': 'Tower',
                            'slots': 'Slots'
                        };
                        const gameName = gameNames[win.game_type] || win.game_type;
                        
                        return `<span class="ticker-item">
                            <span class="win-user">${username}</span> выиграл 
                            <span class="win-amount">${formatNumber(win.payout)}</span> в 
                            <span class="game-type">${gameName}</span>!
                        </span>`;
                    }).join('');
                    
                    ticker.innerHTML = `
                        <div class="ticker-content">${newContent}</div>
                        <div class="ticker-content">${newContent}</div>
                    `;
                }
            } catch (error) {
                console.error('Ошибка обновления ленты:', error);
            }
        }, 30000);
        
    } catch (error) {
        console.error('Ошибка загрузки live-ленты:', error);
        ticker.innerHTML = '<div class="ticker-content"><span class="ticker-item">Ошибка загрузки...</span></div>';
    }
}

/**
 * Остановить live-ленту
 */
function stopLiveTicker() {
    if (tickerInterval) {
        clearInterval(tickerInterval);
        tickerInterval = null;
    }
}

// ============== УПРАВЛЕНИЕ СТАВКОЙ ==============

/**
 * Изменить ставку
 */
function changeBet(multiplier) {
    const input = document.getElementById('betInput');
    if (!input) return;
    
    let currentBet = parseInt(input.value.replace(/,/g, '')) || 0;
    let newBet = Math.floor(currentBet * multiplier);
    
    // Ограничиваем
    newBet = Math.max(10, Math.min(100000, newBet));
    
    input.value = formatNumber(newBet);
}

/**
 * Установить максимальную ставку
 */
function setMaxBet() {
    const input = document.getElementById('betInput');
    if (!input || currentBalance <= 0) return;
    
    const maxBet = Math.min(currentBalance, 100000);
    input.value = formatNumber(maxBet);
}

/**
 * Установить быструю ставку
 */
function setQuickBet(percent) {
    const input = document.getElementById('betInput');
    if (!input || currentBalance <= 0) return;
    
    const bet = Math.floor(currentBalance * percent);
    const limitedBet = Math.max(10, Math.min(bet, 100000));
    input.value = formatNumber(limitedBet);
}

/**
 * Получить текущую ставку
 */
function getCurrentBet() {
    const input = document.getElementById('betInput');
    if (!input) return 0;
    
    return parseInt(input.value.replace(/,/g, '')) || 0;
}

// ============== ВАЛИДАЦИЯ ==============

/**
 * Проверить, хватает ли баланса для ставки
 */
function canAffordBet(bet) {
    return bet >= 10 && bet <= currentBalance && bet <= 100000;
}

/**
 * Показать ошибку ставки
 */
function showBetError(message) {
    showToast(message, 'error');
    
    const input = document.getElementById('betInput');
    if (input) {
        input.style.borderColor = '#e74c3c';
        setTimeout(() => {
            input.style.borderColor = '';
        }, 2000);
    }
}

// ============== УТИЛИТЫ ==============

/**
 * Копировать текст в буфер обмена
 */
async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        showToast('Скопировано!', 'success');
    } catch (error) {
        // Fallback для старых браузеров
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        showToast('Скопировано!', 'success');
    }
}

/**
 * Генерировать реферальную ссылку
 */
function getReferralLink() {
    if (!currentUser) return '';
    
    const botUsername = Telegram.WebApp.initDataUnsafe.chat_type ? '' : 'YOUR_BOT_USERNAME';
    return `https://t.me/${botUsername}?start=ref_${currentUser.id}`;
}

/**
 * Показать топ игроков в модальном окне
 */
async function showTopPlayers() {
    const players = await getTopPlayers();
    
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal" style="max-width: 360px; max-height: 80vh; overflow-y: auto;">
            <div class="modal-icon">🏆</div>
            <div class="modal-title" style="color: var(--gold);">ТОП-10 ИГРОКОВ</div>
            <div class="top-players-list" style="margin-top: 16px;">
                ${players.map((player, i) => {
                    const posClass = i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '';
                    const posSymbol = i === 0 ? '1' : i === 1 ? '2' : i === 2 ? '3' : `${i + 1}.`;
                    
                    return `
                        <div class="top-player">
                            <div class="player-position ${posClass}">${posSymbol}</div>
                            <div class="player-info">
                                <div class="player-name">${player.username || 'Anonymous'}</div>
                                <div class="player-rank">${player.rank_emoji} ${player.rank_title}</div>
                            </div>
                            <div class="player-balance">${formatNumber(player.balance)}</div>
                        </div>
                    `;
                }).join('')}
            </div>
            <button class="modal-btn" onclick="this.closest('.modal-overlay').remove()" style="margin-top: 16px;">Закрыть</button>
        </div>
    `;
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
    
    document.body.appendChild(modal);
}

/**
 * Показать историю игр
 */
async function showGameHistory(gameType) {
    const history = await getGameHistory(gameType, 10);
    
    const historyNames = {
        'crash': 'Crash',
        'mines': 'Mines',
        'dice': 'Dice',
        'coinflip': 'Coinflip',
        'roulette': 'Roulette',
        'plinko': 'Plinko',
        'tower': 'Tower',
        'slots': 'Slots'
    };
    
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal" style="max-width: 360px; max-height: 80vh; overflow-y: auto;">
            <div class="modal-title" style="color: var(--gold);">История: ${historyNames[gameType] || gameType}</div>
            <div class="history-list" style="margin-top: 16px;">
                ${history.length === 0 ? '<div style="color: var(--text-secondary); text-align: center; padding: 20px;">Нет игр</div>' : ''}
                ${history.map(game => `
                    <div class="history-item ${game.result}">
                        <span class="result ${game.result}">${game.result === 'win' ? 'WIN' : 'LOSE'}</span>
                        <span class="amount">${formatNumber(game.payout)} монет</span>
                    </div>
                `).join('')}
            </div>
            <button class="modal-btn" onclick="this.closest('.modal-overlay').remove()" style="margin-top: 16px;">Закрыть</button>
        </div>
    `;
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
    
    document.body.appendChild(modal);
}

// ============== ЭКСПОРТ ДЛЯ ИГР ==============

// Делаем функции глобальными для использования в HTML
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
window.getReferralLink = getReferralLink;
window.showTopPlayers = showTopPlayers;
window.showGameHistory = showGameHistory;
window.currentUser = currentUser;
