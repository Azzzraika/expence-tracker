// === СОСТОЯНИЕ ПРИЛОЖЕНИЯ ===
let transactions = JSON.parse(localStorage.getItem('expenses')) || [];
let currentCurrency = localStorage.getItem('currency') || 'KZT';
let exchangeRates = { USD: 0.0022, EUR: 0.0020, RUB: 0.20, KZT: 1 };
let chartInstance = null;

const symbols = { KZT: '₸', USD: '$', EUR: '€', RUB: '₽' };
const colors = {
    'Еда': '#ef4444', 'Транспорт': '#f59e0b', 'Развлечения': '#8b5cf6',
    'Здоровье': '#10b981', 'Одежда': '#ec4899', 'Жилье': '#3b82f6', 'Прочее': '#6b7280'
};

// === ЭЛЕМЕНТЫ DOM ===
const mainScreen = document.getElementById('mainScreen');
const addScreen = document.getElementById('addScreen');
const transactionForm = document.getElementById('transactionForm');
const themeBtn = document.getElementById('themeBtn');

// === НАВИГАЦИЯ МЕЖДУ ЭКРАНАМИ ===
document.getElementById('toAddScreenBtn').addEventListener('click', () => {
    mainScreen.classList.add('screen--hidden');
    addScreen.classList.remove('screen--hidden');
});

document.getElementById('toMainScreenBtn').addEventListener('click', () => {
    addScreen.classList.add('screen--hidden');
    mainScreen.classList.remove('screen--hidden');
});

// === ЛОГИКА API (КУРСЫ ВАЛЮТ) ===
async function fetchRates() {
    try {
        const res = await fetch('https://api.exchangerate-api.com/v4/latest/KZT');
        if (!res.ok) throw new Error();
        const data = await res.json();
        exchangeRates = data.rates;
    } catch (e) {
        console.warn('Используются локальные курсы валют');
    } finally {
        updateUI();
    }
}

// === ОСНОВНОЕ ОБНОВЛЕНИЕ ИНТЕРФЕЙСА ===
function updateUI() {
    // Сохранение
    localStorage.setItem('expenses', JSON.stringify(transactions));
    localStorage.setItem('currency', currentCurrency);
    
    // Расчеты
    const income = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const total = income - expense;

    // Вывод баланса
    document.getElementById('balanceAmount').textContent = format(total);
    document.getElementById('incomeValue').textContent = '+' + format(income);
    document.getElementById('expenseValue').textContent = '-' + format(expense);
    
    // Курс под селектором
    const rate = exchangeRates[currentCurrency];
    document.getElementById('currencyRate').textContent = 
        currentCurrency === 'KZT' ? '' : `1 ₸ = ${rate.toFixed(4)} ${symbols[currentCurrency]}`;

    renderList();
    renderChart();
}

// === ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ===
function format(num) {
    const val = currentCurrency === 'KZT' ? num : num * exchangeRates[currentCurrency];
    return val.toLocaleString('ru-RU') + ' ' + symbols[currentCurrency];
}

function renderList() {
    const list = document.getElementById('transactionList');
    list.innerHTML = '';
    
    const hasData = transactions.length > 0;
    document.getElementById('emptyMessage').style.display = hasData ? 'none' : 'block';

    transactions.slice().reverse().forEach(t => {
        const li = document.createElement('li');
        li.className = 'list__item';
        li.innerHTML = `
            <div class="list__info">
                <strong>${t.title}</strong>
                <small>${t.category}</small>
            </div>
            <div class="list__action">
                <span class="${t.type === 'income' ? 'list__amount--income' : 'list__amount--expense'}">
                    ${t.type === 'income' ? '+' : '-'}${format(t.amount)}
                </span>
                <button class="list__delete" onclick="deleteItem(${t.id})" aria-label="Удалить">✕</button>
            </div>
        `;
        list.appendChild(li);
    });
}

function renderChart() {
    const canvas = document.getElementById('expenseChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    const dataMap = {};
    transactions.filter(t => t.type === 'expense').forEach(t => {
        dataMap[t.category] = (dataMap[t.category] || 0) + t.amount;
    });

    if (chartInstance) chartInstance.destroy();
    if (Object.keys(dataMap).length === 0) return;

    // Получаем текущий цвет текста для легенды (важно для Accessibility)
    const textColor = getComputedStyle(document.body).color;

    chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(dataMap),
            datasets: [{
                data: Object.values(dataMap),
                backgroundColor: Object.keys(dataMap).map(c => colors[c]),
                borderWidth: 0
            }]
        },
        options: {
            plugins: { 
                legend: { 
                    position: 'bottom', 
                    labels: { color: textColor, padding: 20 } 
                } 
            },
            maintainAspectRatio: false,
            cutout: '70%'
        }
    });
}

// === ОБРАБОТЧИКИ СОБЫТИЙ ===

// Добавление транзакции
transactionForm.onsubmit = (e) => {
    e.preventDefault();
    
    const newTransaction = {
        id: Date.now(),
        title: document.getElementById('title').value,
        amount: parseFloat(document.getElementById('amount').value),
        type: document.getElementById('type').value,
        category: document.getElementById('category').value,
        date: new Date().toISOString()
    };

    transactions.push(newTransaction);
    e.target.reset();
    
    updateUI();
    
    // Возвращаемся на главный экран
    addScreen.classList.add('screen--hidden');
    mainScreen.classList.remove('screen--hidden');
};

// Удаление
window.deleteItem = (id) => {
    if(confirm('Удалить эту операцию?')) {
        transactions = transactions.filter(t => t.id !== id);
        updateUI();
    }
};

// Смена валюты
document.getElementById('currencySelect').onchange = (e) => {
    currentCurrency = e.target.value;
    updateUI();
};

// Переключение темы
themeBtn.onclick = () => {
    document.body.classList.toggle('dark');
    const isDark = document.body.classList.contains('dark');
    themeBtn.textContent = isDark ? '☀️' : '🌙';
    
    // Небольшая задержка, чтобы стили успели примениться перед отрисовкой графика
    setTimeout(renderChart, 150);
};

// Инициализация
fetchRates();