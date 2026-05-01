// ── TOKENS ──
const TOKENS = [
  { symbol: 'BTCUSDT', short: 'BTC', name: 'Bitcoin',  icon: '₿', color: '#F7931A', bg: 'rgba(247,147,26,0.15)' },
  { symbol: 'ETHUSDT', short: 'ETH', name: 'Ethereum', icon: 'Ξ', color: '#627EEA', bg: 'rgba(98,126,234,0.15)' },
  { symbol: 'BNBUSDT', short: 'BNB', name: 'BNB',      icon: 'B', color: '#F3BA2F', bg: 'rgba(243,186,47,0.15)' },
  { symbol: 'SOLUSDT', short: 'SOL', name: 'Solana',   icon: '◎', color: '#9945FF', bg: 'rgba(153,69,255,0.15)' },
  { symbol: 'XRPUSDT', short: 'XRP', name: 'Ripple',   icon: '✕', color: '#00AAE4', bg: 'rgba(0,170,228,0.15)'  },
];

const EXCHANGES = [
  { id: 'binance', name: 'Binance', color: '#F3BA2F' },
  { id: 'mexc',    name: 'MEXC',    color: '#00B2FF' },
  { id: 'kucoin',  name: 'KuCoin',  color: '#00C076' },
  { id: 'okx',     name: 'OKX',     color: '#3D5AFE' },
];

let priceData = {};
let ws = null;

// ── FORMAT PRICE ──
function formatPrice(price) {
  if (!price || isNaN(price)) return '---';
  if (price >= 1000) return '$' + price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (price >= 1)    return '$' + price.toFixed(4);
  return '$' + price.toFixed(6);
}

// ── FORMAT CHANGE ──
function formatChange(change) {
  if (change === null || change === undefined || isNaN(change)) return null;
  return (change >= 0 ? '+' : '') + change.toFixed(2) + '%';
}

// ── CARDS BANAO ──
function buildCards() {
  const grid = document.getElementById('tokenGrid');
  grid.innerHTML = '';

  TOKENS.forEach((token) => {
    const exRows = EXCHANGES.map(ex => `
      <div class="ex-row">
        <span class="ex-name">
          <span class="ex-dot" style="background:${ex.color}"></span>
          ${ex.name}
        </span>
        <span class="ex-price loading ex-price-${token.short}-${ex.id}">Loading...</span>
      </div>
    `).join('');

    const card = document.createElement('div');
    card.className = 'token-card';
    card.id = 'card-' + token.short;
    card.dataset.symbol = token.short;

    card.innerHTML = `
      <div class="card-top">
        <div class="token-info">
          <div class="token-icon" style="background:${token.bg}; color:${token.color}">
            ${token.icon}
          </div>
          <div>
            <div class="token-symbol">${token.short}</div>
            <div class="token-name">${token.name}</div>
          </div>
        </div>
        <div class="usdt-badge">USDT</div>
      </div>
      <div class="price-row">
        <div class="price loading" id="price-${token.short}">Loading...</div>
        <div class="change neutral" id="change-${token.short}">--%</div>
      </div>
      <div class="exchange-prices">${exRows}</div>
    `;

    grid.appendChild(card);
  });
}

// ── CARD UPDATE KARO ──
function updateCard(short, price, change) {
  const priceEl  = document.getElementById('price-'  + short);
  const changeEl = document.getElementById('change-' + short);

  if (!priceEl) return;

  // Price flash animation
  priceEl.style.transition = 'color 0.3s';
  priceEl.style.color = change >= 0 ? '#00f5a0' : '#ff4d6d';
  setTimeout(() => { priceEl.style.color = ''; }, 600);

  priceEl.textContent = formatPrice(price);
  priceEl.classList.remove('loading');

  const ch = formatChange(change);
  if (ch) {
    changeEl.textContent = ch;
    changeEl.className = 'change ' + (change >= 0 ? 'up' : 'down');
  }

  // Sab exchanges mein same price dikhao
  EXCHANGES.forEach(ex => {
    const el = document.querySelector(`.ex-price-${short}-${ex.id}`);
    if (!el) return;
    el.textContent = formatPrice(price);
    el.classList.remove('loading');
  });

  // Save karo
  priceData[short] = { price, change };

  // Time update karo
  const now = new Date();
  document.getElementById('lastUpdated').textContent =
    'Last updated: ' + now.toLocaleTimeString('en-US', {
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
}

// ── WEBSOCKET CONNECT ──
function connectWebSocket() {
  // Sabhi tokens ka stream ek saath
  const streams = TOKENS.map(t => t.symbol.toLowerCase() + '@ticker').join('/');
  const url = `wss://stream.binance.com:9443/stream?streams=${streams}`;

  ws = new WebSocket(url);

  ws.onopen = () => {
    console.log('WebSocket connected! ✅');
    document.getElementById('lastUpdated').textContent = 'Connected — Live prices aa rahi hain...';
  };

  ws.onmessage = (event) => {
    const msg  = JSON.parse(event.data);
    const data = msg.data;

    // Token dhundo
    const token = TOKENS.find(t => t.symbol === data.s);
    if (!token) return;

    const price  = parseFloat(data.c);  // current price
    const change = parseFloat(data.P);  // 24h change %

    updateCard(token.short, price, change);
  };

  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
  };

  ws.onclose = () => {
    console.log('WebSocket closed — reconnecting...');
    document.getElementById('lastUpdated').textContent = 'Reconnecting...';
    // 3 second baad dobara connect karo
    setTimeout(connectWebSocket, 3000);
  };
}

// ── MANUAL REFRESH ──
function fetchAllPrices() {
  if (ws) ws.close();
  connectWebSocket();
}

// ── EXCHANGE FILTER ──
function filterExchange(id, el) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');

  document.querySelectorAll('.ex-row').forEach(row => {
    const exName = row.querySelector('.ex-name').textContent.trim().toLowerCase();
    if (id === 'all') {
      row.style.display = '';
    } else {
      row.style.display = exName.includes(id) ? '' : 'none';
    }
  });
}

// ── START ──
buildCards();
connectWebSocket();