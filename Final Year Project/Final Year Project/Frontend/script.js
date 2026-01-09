// script.js - Shared JavaScript for All Pages

// Global Data Store
let marketData = {
    indianIndices: [],
    globalIndices: [],
    topStocks: [],
    userPortfolio: [],
    lastUpdate: new Date()
};

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Initialize mobile menu
    initMobileMenu();
    
    // Initialize notifications
    initNotifications();
    
    // Load data if on stocks or dashboard page
    if (document.body.classList.contains('stocks-page') || 
        document.body.classList.contains('dashboard-page')) {
        loadMarketData();
    }
});

// Mobile Menu Functionality
function initMobileMenu() {
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const mobileNav = document.getElementById('mobileNav');
    
    if (mobileMenuBtn && mobileNav) {
        mobileMenuBtn.addEventListener('click', () => {
            mobileNav.classList.toggle('active');
            mobileMenuBtn.innerHTML = mobileNav.classList.contains('active') ? 
                '<i class="fas fa-times"></i>' : '<i class="fas fa-bars"></i>';
        });
        
        // Close mobile menu when clicking on links
        const mobileLinks = document.querySelectorAll('.mobile-nav a');
        mobileLinks.forEach(link => {
            link.addEventListener('click', () => {
                mobileNav.classList.remove('active');
                mobileMenuBtn.innerHTML = '<i class="fas fa-bars"></i>';
            });
        });
    }
}

// Load Market Data
async function loadMarketData() {
    try {
        // For demo purposes, we'll use simulated data
        // In production, replace with actual API calls
        
        // Indian Market Data
        marketData.indianIndices = [
            { symbol: 'NIFTY 50', price: 22415.65, change: 145.20, changePercent: 0.65 },
            { symbol: 'SENSEX', price: 73842.57, change: 482.36, changePercent: 0.66 },
            { symbol: 'BANK NIFTY', price: 48312.80, change: 312.45, changePercent: 0.65 },
            { symbol: 'NIFTY IT', price: 36842.15, change: -125.40, changePercent: -0.34 }
        ];
        
        // Global Market Data
        marketData.globalIndices = [
            { symbol: 'Dow Jones', price: 38791.35, change: 130.30, changePercent: 0.34 },
            { symbol: 'S&P 500', price: 5149.42, change: 52.60, changePercent: 1.03 },
            { symbol: 'NASDAQ', price: 16103.45, change: 241.83, changePercent: 1.51 },
            { symbol: 'FTSE 100', price: 7936.22, change: 49.49, changePercent: 0.63 }
        ];
        
        // Top Indian Stocks
        marketData.topStocks = [
            { symbol: 'RELIANCE', name: 'Reliance Industries', price: 2845.60, change: 1.25, exchange: 'NSE' },
            { symbol: 'TCS', name: 'Tata Consultancy Services', price: 3812.75, change: -0.85, exchange: 'NSE' },
            { symbol: 'HDFCBANK', name: 'HDFC Bank', price: 1642.30, change: 0.92, exchange: 'NSE' },
            { symbol: 'INFY', name: 'Infosys', price: 1550.20, change: 0.45, exchange: 'NSE' },
            { symbol: 'ICICIBANK', name: 'ICICI Bank', price: 1098.45, change: 1.12, exchange: 'NSE' },
            { symbol: 'SBIN', name: 'State Bank of India', price: 765.80, change: 0.65, exchange: 'NSE' },
            { symbol: 'AAPL', name: 'Apple Inc.', price: 176.55, change: -0.32, exchange: 'NASDAQ' },
            { symbol: 'MSFT', name: 'Microsoft', price: 415.86, change: 0.45, exchange: 'NASDAQ' },
            { symbol: 'GOOGL', name: 'Alphabet', price: 151.23, change: 0.82, exchange: 'NASDAQ' },
            { symbol: 'TSLA', name: 'Tesla Inc.', price: 245.30, change: 1.85, exchange: 'NASDAQ' }
        ];
        
        // Update timestamp
        marketData.lastUpdate = new Date();
        
        // Update UI if elements exist
        updateMarketUI();
        
        // Start real-time updates
        startRealTimeUpdates();
        
    } catch (error) {
        console.error('Error loading market data:', error);
        showNotification('Error loading market data. Using simulated data.', 'error');
    }
}

// Update Market UI
function updateMarketUI() {
    // Update timestamp
    const timestampElement = document.getElementById('marketTimestamp');
    if (timestampElement) {
        timestampElement.textContent = marketData.lastUpdate.toLocaleTimeString();
    }
    
    // Update Indian indices if element exists
    const indianIndicesElement = document.getElementById('indianIndices');
    if (indianIndicesElement) {
        updateIndicesUI(indianIndicesElement, marketData.indianIndices);
    }
    
    // Update global indices if element exists
    const globalIndicesElement = document.getElementById('globalIndices');
    if (globalIndicesElement) {
        updateIndicesUI(globalIndicesElement, marketData.globalIndices);
    }
    
    // Update top stocks if element exists
    const topStocksElement = document.getElementById('topStocks');
    if (topStocksElement) {
        updateStocksUI(topStocksElement);
    }
}

// Update Indices UI
function updateIndicesUI(container, indices) {
    container.innerHTML = '';
    
    indices.forEach(index => {
        const changeClass = index.change >= 0 ? 'positive' : 'negative';
        const changeIcon = index.change >= 0 ? 'fa-arrow-up' : 'fa-arrow-down';
        
        const indexCard = document.createElement('div');
        indexCard.className = 'card';
        indexCard.innerHTML = `
            <div class="card-header">
                <h3 class="card-title">${index.symbol}</h3>
                <div class="card-icon">
                    <i class="fas fa-chart-line"></i>
                </div>
            </div>
            <div class="price">${formatCurrency(index.price, index.symbol.includes('NIFTY') || index.symbol.includes('SENSEX'))}</div>
            <div class="change ${changeClass}">
                <i class="fas ${changeIcon}"></i>
                ${index.change >= 0 ? '+' : ''}${index.change} (${index.changePercent >= 0 ? '+' : ''}${index.changePercent}%)
            </div>
        `;
        
        container.appendChild(indexCard);
    });
}

// Update Stocks UI
function updateStocksUI(container) {
    container.innerHTML = '';
    
    marketData.topStocks.forEach(stock => {
        const changeClass = stock.change >= 0 ? 'positive' : 'negative';
        const changeIcon = stock.change >= 0 ? 'fa-arrow-up' : 'fa-arrow-down';
        
        const stockCard = document.createElement('div');
        stockCard.className = 'card';
        stockCard.innerHTML = `
            <div class="card-header">
                <h3 class="card-title">${stock.symbol}</h3>
                <div class="card-icon ${stock.exchange === 'NSE' ? 'indian' : ''}">
                    <i class="fas ${stock.exchange === 'NSE' ? 'fa-flag' : 'fa-globe'}"></i>
                </div>
            </div>
            <div class="stock-name">${stock.name}</div>
            <div class="price">${formatCurrency(stock.price, stock.exchange === 'NSE')}</div>
            <div class="change ${changeClass}">
                <i class="fas ${changeIcon}"></i>
                ${stock.change >= 0 ? '+' : ''}${stock.change}%
            </div>
            <div class="exchange-badge">${stock.exchange}</div>
        `;
        
        container.appendChild(stockCard);
    });
}

// Format Currency
function formatCurrency(value, isIndian = false) {
    if (isIndian) {
        return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    } else {
        return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
}

// Start Real-Time Updates
function startRealTimeUpdates() {
    // Update data every 10 seconds
    setInterval(() => {
        simulateMarketMovement();
        updateMarketUI();
        showNotification('Market data updated', 'success');
    }, 10000);
}

// Simulate Market Movement
function simulateMarketMovement() {
    // Update Indian indices
    marketData.indianIndices.forEach(index => {
        const change = (Math.random() - 0.5) * 0.2;
        index.price *= (1 + change / 100);
        index.change += change;
        index.changePercent = (index.change / (index.price - index.change)) * 100;
    });
    
    // Update global indices
    marketData.globalIndices.forEach(index => {
        const change = (Math.random() - 0.5) * 0.15;
        index.price *= (1 + change / 100);
        index.change += change;
        index.changePercent = (index.change / (index.price - index.change)) * 100;
    });
    
    // Update stocks
    marketData.topStocks.forEach(stock => {
        const change = (Math.random() - 0.5) * 0.5;
        stock.price *= (1 + change / 100);
        stock.change += change;
    });
    
    marketData.lastUpdate = new Date();
}

// Notification System
function initNotifications() {
    // Add notification container to body if it doesn't exist
    if (!document.getElementById('notification-container')) {
        const notificationContainer = document.createElement('div');
        notificationContainer.id = 'notification-container';
        notificationContainer.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 10000;
            display: flex;
            flex-direction: column;
            gap: 10px;
            max-width: 350px;
        `;
        document.body.appendChild(notificationContainer);
    }
}

function showNotification(message, type = 'info') {
    const container = document.getElementById('notification-container');
    
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
        background: ${type === 'success' ? '#16c784' : type === 'error' ? '#e74c3c' : '#3498db'};
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        animation: slideIn 0.3s ease, fadeOut 0.3s ease 2.7s forwards;
        display: flex;
        align-items: center;
        gap: 12px;
    `;
    
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-check-circle';
    if (type === 'error') icon = 'fa-exclamation-circle';
    
    notification.innerHTML = `
        <i class="fas ${icon}"></i>
        <span>${message}</span>
    `;
    
    container.appendChild(notification);
    
    // Remove notification after 3 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.remove();
        }
    }, 3000);
}

// Add CSS for notifications
const notificationStyles = document.createElement('style');
notificationStyles.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes fadeOut {
        from { opacity: 1; }
        to { opacity: 0; }
    }
`;
document.head.appendChild(notificationStyles);

// Export functions for use in other files
window.Stockify = {
    loadMarketData,
    showNotification,
    formatCurrency
};