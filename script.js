// --- Kiosk State ---
const state = {
    step: 1,
    prices: { adult: 100, senior: 0, audio: 5, special: 10 },
    cart: { adult: 0, senior: 0 },
    extras: { audio: false, special: false },
    isMember: false,
    total: 0
};

let idleTimeout;
const IDLE_TIME = 30000; // 30 seconds

// --- DOM Elements ---
const screens = document.querySelectorAll('.screen');
const header = document.getElementById('kiosk-header');
const backBtn = document.getElementById('back-btn');
const totalDisplay = document.getElementById('live-total');
const progressDots = document.querySelectorAll('.step-dot');

// --- Navigation Wizard ---
function showStep(stepNum) {
    state.step = stepNum;
    
    screens.forEach((screen, index) => {
        screen.classList.remove('active');
        if (index + 1 === stepNum) screen.classList.add('active');
    });

    if (stepNum === 1 || stepNum === 6) header.classList.add('hidden');
    else header.classList.remove('hidden');

    if (stepNum > 1 && stepNum < 6) {
        progressDots.forEach((dot, index) => {
            dot.classList.toggle('active', index < stepNum - 1);
        });
    }

    if (stepNum === 4) renderSummary();
    if (stepNum === 5) document.getElementById('payment-instruction').textContent = '';
    
    // NEW: THIS IS THE FIX. IT TELLS THE KIOSK TO PRINT THE RECEIPT ON STEP 6
    if (stepNum === 6) renderReceipt(); 
    
    resetIdleTimer();
}

function nextStep() { showStep(state.step + 1); playSound(); }
backBtn.addEventListener('click', () => { showStep(state.step - 1); playSound(); });

// --- Ticket Logic (Accurate Pricing) ---
function toggleMember() {
    playSound();
    state.isMember = !state.isMember;
    document.getElementById('member-toggle-box').classList.toggle('selected');
    
    const priceAdult = document.getElementById('price-adult');
    if (state.isMember) {
        priceAdult.innerHTML = '<del>$100</del> $70';
        priceAdult.style.color = 'var(--primary-color)';
    } else {
        priceAdult.innerHTML = '$100';
        priceAdult.style.color = 'var(--accent-color)';
    }
    
    calculateTotal();
}

function updateTicket(type, delta) {
    playSound();
    const newQty = state.cart[type] + delta;
    if (newQty >= 0 && newQty <= 10) { 
        state.cart[type] = newQty;
        document.getElementById(`qty-${type}`).textContent = newQty;
        calculateTotal();
    }
}

function toggleExtra(type) {
    playSound();
    state.extras[type] = !state.extras[type];
    document.getElementById(`card-${type}`).classList.toggle('selected');
    calculateTotal();
}

function calculateTotal() {
    let total = 0;
    let ticketCount = 0;

    const adultPrice = state.isMember ? 70 : 100;

    for (const [type, qty] of Object.entries(state.cart)) {
        let price = (type === 'adult') ? adultPrice : state.prices[type];
        total += qty * price;
        ticketCount += qty;
    }

    if (state.extras.audio) total += (ticketCount * state.prices.audio); 
    if (state.extras.special) total += state.prices.special;

    state.total = total;
    totalDisplay.textContent = `Total: $${total}`;
    document.getElementById('btn-step-2').disabled = (ticketCount === 0);
}

// --- Summary & Payment ---
function renderSummary() {
    const list = document.getElementById('summary-list');
    list.innerHTML = '';
    let ticketCount = 0;
    const adultPrice = state.isMember ? 70 : 100;

    for (const [type, qty] of Object.entries(state.cart)) {
        if (qty > 0) {
            ticketCount += qty;
            let price = (type === 'adult') ? adultPrice : state.prices[type];
            let label = (type === 'adult') ? (state.isMember ? 'Member Admission' : 'General Admission') : 'Senior (65+)';
            
            const li = document.createElement('li');
            li.innerHTML = `<span>${qty}x ${label}</span> <span>$${qty * price}</span>`;
            list.appendChild(li);
        }
    }

    if (state.extras.audio) {
        const li = document.createElement('li');
        li.innerHTML = `<span>Audio Guide (x${ticketCount})</span> <span>$${ticketCount * state.prices.audio}</span>`;
        list.appendChild(li);
    }
    
    if (state.extras.special) {
        const li = document.createElement('li');
        li.innerHTML = `<span>Special Exhibition</span> <span>$${state.prices.special}</span>`;
        list.appendChild(li);
    }

    document.getElementById('summary-total-price').textContent = `$${state.total}`;
}

function processPayment(method) {
    playSound();
    const instruction = document.getElementById('payment-instruction');
    if (method === 'Credit Card') instruction.textContent = "Please insert or tap your card on the reader below.";
    if (method === 'Mobile Pay') instruction.textContent = "Hold your phone near the NFC reader.";
    if (method === 'Cash') instruction.textContent = "Please insert bills into the acceptor.";

    setTimeout(() => { nextStep(); }, 2500);
}

// --- NEW: THE MISSING RECEIPT FUNCTION ---
function renderReceipt() {
    const receiptBox = document.getElementById('receipt-details');
    let html = '';
    let ticketCount = 0;

    for (const [type, qty] of Object.entries(state.cart)) {
        if (qty > 0) {
            ticketCount += qty;
            let label = (type === 'adult') ? (state.isMember ? 'Member' : 'General') : 'Senior';
            html += `<p><strong>${qty}x</strong> ${label}</p>`;
        }
    }

    if (state.extras.audio) html += `<p>+ Audio Guide (x${ticketCount})</p>`;
    if (state.extras.special) html += `<p>+ Special Exhibition</p>`;

    html += `<div class="receipt-total">Total: $${state.total}</div>`;

    receiptBox.innerHTML = html;
}

// --- Kiosk Reset & Timeout ---
function resetKiosk() {
    state.cart = { adult: 0, senior: 0 };
    state.extras = { audio: false, special: false };
    state.isMember = false;
    state.total = 0;
    
    ['adult', 'senior'].forEach(type => {
        document.getElementById(`qty-${type}`).textContent = '0';
    });
    ['audio', 'special'].forEach(type => {
        document.getElementById(`card-${type}`).classList.remove('selected');
    });
    
    document.getElementById('member-toggle-box').classList.remove('selected');
    const priceAdult = document.getElementById('price-adult');
    priceAdult.innerHTML = '$100';
    priceAdult.style.color = 'var(--accent-color)';

    totalDisplay.textContent = 'Total: $0';
    document.getElementById('btn-step-2').disabled = true;

    // Reset language to English automatically
    setLanguage('en', document.querySelector('.lang-btn')); 

    showStep(1);
}

function resetIdleTimer() {
    clearTimeout(idleTimeout);
    if (state.step > 1 && state.step < 6) {
        idleTimeout = setTimeout(() => { resetKiosk(); }, IDLE_TIME);
    }
}

document.body.addEventListener('click', resetIdleTimer);
document.body.addEventListener('touchstart', resetIdleTimer);

// --- Extras & Interactions ---
document.getElementById('theme-toggle').addEventListener('click', () => {
    playSound();
    const isDark = document.body.getAttribute('data-theme') === 'dark';
    document.body.setAttribute('data-theme', isDark ? 'light' : 'dark');
});

function playSound() {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = 'sine'; osc.frequency.setValueAtTime(600, ctx.currentTime);
        gain.gain.setValueAtTime(0.05, ctx.currentTime);
        osc.start(); gain.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 0.1);
        osc.stop(ctx.currentTime + 0.1);
    } catch (e) { }
}

// --- Language Translation Engine ---
const translations = {
    en: {
        title: "Welcome to the<br>Grand Heritage Museum",
        subtitle: "Touch the screen to begin",
        start: "Start ➔"
    },
    es: {
        title: "Bienvenido al<br>Gran Museo del Patrimonio",
        subtitle: "Toque la pantalla para comenzar",
        start: "Comenzar ➔"
    },
    fr: {
        title: "Bienvenue au<br>Grand Musée du Patrimoine",
        subtitle: "Touchez l'écran pour commencer",
        start: "Commencer ➔"
    }
};

function setLanguage(lang, btnElement) {
    playSound(); 

    const langBtns = document.querySelectorAll('.lang-btn');
    langBtns.forEach(btn => btn.classList.remove('active'));

    btnElement.classList.add('active');

    document.getElementById('welcome-title').innerHTML = translations[lang].title;
    document.getElementById('welcome-subtitle').textContent = translations[lang].subtitle;
    document.getElementById('start-btn').textContent = translations[lang].start;
}