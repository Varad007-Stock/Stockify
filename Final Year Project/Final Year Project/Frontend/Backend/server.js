// backend/server.js - Main server file
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const WebSocket = require('ws');
require('dotenv').config();

// Import services
const marketService = require('./services/marketService');
const dataStoreService = require('./services/dataStoreService');

// Import controllers
const marketController = require('./controllers/marketController');
const stockController = require('./controllers/stockController');
const cryptoController = require('./controllers/cryptoController');
const newsController = require('./controllers/newsController');

// Import utilities
const { validateSymbol, validateInterval } = require('./utils/validators');

// Initialize app
const app = express();
const PORT = process.env.PORT || 5000;
const WS_PORT = process.env.WS_PORT || 8080;

// Security middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com"],
            imgSrc: ["'self'", "data:", "https:"],
            scriptSrc: ["'self'", "'unsafe-inline'"]
        }
    }
}));

// Compression middleware
app.use(compression());

// CORS configuration
const corsOptions = {
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : '*',
    optionsSuccessStatus: 200,
    credentials: true
};
app.use(cors(corsOptions));

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Request logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
});

// API Routes
app.get('/api/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        data: dataStoreService.getStats()
    });
});

// Market data endpoints
app.get('/api/market-data', marketController.getAllMarketData);
app.get('/api/market-data/live', marketController.getLiveMarketData);
app.get('/api/market-data/summary', marketController.getMarketSummary);

// Stock endpoints
app.get('/api/stocks', stockController.getAllStocks);
app.get('/api/stocks/:symbol', stockController.getStockBySymbol);
app.get('/api/stocks/:symbol/historical', stockController.getStockHistorical);
app.get('/api/stocks/search/:query', stockController.searchStocks);

// Cryptocurrency endpoints
app.get('/api/crypto', cryptoController.getAllCrypto);
app.get('/api/crypto/:id', cryptoController.getCryptoById);
app.get('/api/crypto/:id/historical', cryptoController.getCryptoHistorical);
app.get('/api/crypto/search/:query', cryptoController.searchCrypto);

// News endpoints
app.get('/api/news', newsController.getAllNews);
app.get('/api/news/latest', newsController.getLatestNews);
app.get('/api/news/category/:category', newsController.getNewsByCategory);

// Search endpoint (global)
app.get('/api/search/:query', (req, res) => {
    const query = req.params.query;
    
    Promise.all([
        stockController.searchStocks(req, res, true),
        cryptoController.searchCrypto(req, res, true)
    ]).then(results => {
        const [stocks, crypto] = results;
        res.json({
            stocks: stocks || [],
            crypto: crypto || [],
            query
        });
    }).catch(error => {
        res.status(500).json({ error: 'Search failed' });
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Server Error:', err.stack);
    
    res.status(err.status || 500).json({
        error: {
            message: err.message || 'Internal Server Error',
            ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
        }
    });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        error: 'Endpoint not found',
        availableEndpoints: [
            'GET /api/health',
            'GET /api/market-data',
            'GET /api/stocks',
            'GET /api/crypto',
            'GET /api/news',
            'GET /api/search/:query'
        ]
    });
});

// WebSocket Server for Real-time Updates
const wss = new WebSocket.Server({ port: WS_PORT });
const clients = new Map(); // Map of clientId -> WebSocket

wss.on('connection', (ws, req) => {
    const clientId = Date.now().toString() + Math.random().toString(36).substr(2, 9);
    clients.set(clientId, ws);
    
    console.log(`WebSocket client connected: ${clientId}`);
    
    // Send initial data
    ws.send(JSON.stringify({
        type: 'welcome',
        clientId,
        timestamp: new Date().toISOString(),
        message: 'Connected to Stockify Real-time Data'
    }));
    
    // Send current market data
    const marketData = dataStoreService.getMarketData();
    ws.send(JSON.stringify({
        type: 'market-data',
        data: marketData,
        timestamp: new Date().toISOString()
    }));
    
    // Heartbeat
    const heartbeatInterval = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
                type: 'heartbeat',
                timestamp: new Date().toISOString()
            }));
        }
    }, parseInt(process.env.WS_HEARTBEAT_INTERVAL) || 30000);
    
    // Handle messages from client
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            
            switch(data.type) {
                case 'subscribe':
                    handleSubscription(ws, clientId, data.channel);
                    break;
                case 'unsubscribe':
                    handleUnsubscription(ws, clientId, data.channel);
                    break;
                case 'ping':
                    ws.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
                    break;
            }
        } catch (error) {
            console.error('WebSocket message error:', error);
        }
    });
    
    // Handle client disconnect
    ws.on('close', () => {
        clearInterval(heartbeatInterval);
        clients.delete(clientId);
        console.log(`WebSocket client disconnected: ${clientId}`);
    });
    
    // Handle errors
    ws.on('error', (error) => {
        console.error(`WebSocket error for client ${clientId}:`, error);
        clients.delete(clientId);
    });
});

function handleSubscription(ws, clientId, channel) {
    console.log(`Client ${clientId} subscribed to ${channel}`);
    
    ws.send(JSON.stringify({
        type: 'subscription-confirmed',
        channel,
        timestamp: new Date().toISOString()
    }));
}

function handleUnsubscription(ws, clientId, channel) {
    console.log(`Client ${clientId} unsubscribed from ${channel}`);
    
    ws.send(JSON.stringify({
        type: 'unsubscription-confirmed',
        channel,
        timestamp: new Date().toISOString()
    }));
}

// Broadcast market updates to all connected clients
function broadcastMarketUpdate(data) {
    const message = JSON.stringify({
        type: 'market-update',
        data: data,
        timestamp: new Date().toISOString()
    });
    
    clients.forEach((ws, clientId) => {
        if (ws.readyState === WebSocket.OPEN) {
            try {
                ws.send(message);
            } catch (error) {
                console.error(`Error sending to client ${clientId}:`, error);
            }
        }
    });
}

// Start the server
async function startServer() {
    try {
        // Initialize data store
        await dataStoreService.initialize();
        
        // Start periodic data updates
        startDataUpdateCycle();
        
        // Start HTTP server
        const server = app.listen(PORT, () => {
            console.log(`🚀 Server running on port ${PORT}`);
            console.log(`📡 WebSocket server running on port ${WS_PORT}`);
            console.log(`🌍 Environment: ${process.env.NODE_ENV}`);
            console.log(`🔗 Health check: http://localhost:${PORT}/api/health`);
        });
        
        // Graceful shutdown
        process.on('SIGTERM', () => {
            console.log('SIGTERM received. Shutting down gracefully...');
            
            // Close WebSocket server
            wss.close();
            
            // Close HTTP server
            server.close(() => {
                console.log('HTTP server closed');
                process.exit(0);
            });
        });
        
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

// Periodic data update cycle
function startDataUpdateCycle() {
    // Initial update
    updateAllMarketData();
    
    // Update every 60 seconds
    setInterval(updateAllMarketData, 60000);
    
    // Update news every 5 minutes
    setInterval(updateNewsData, 300000);
    
    // Update crypto every 2 minutes (more frequent due to volatility)
    setInterval(updateCryptoData, 120000);
}

async function updateAllMarketData() {
    try {
        console.log('🔄 Updating all market data...');
        
        const [
            stocks,
            crypto,
            indices,
            news
        ] = await Promise.allSettled([
            marketService.fetchStockData(),
            marketService.fetchCryptoData(),
            marketService.fetchMarketIndices(),
            marketService.fetchMarketNews()
        ]);
        
        const updatedData = {
            stocks: stocks.status === 'fulfilled' ? stocks.value : [],
            crypto: crypto.status === 'fulfilled' ? crypto.value : [],
            indices: indices.status === 'fulfilled' ? indices.value : [],
            news: news.status === 'fulfilled' ? news.value : [],
            lastUpdate: new Date().toISOString()
        };
        
        // Update data store
        dataStoreService.updateMarketData(updatedData);
        
        // Broadcast to WebSocket clients
        broadcastMarketUpdate(updatedData);
        
        console.log('✅ Market data updated successfully');
        
    } catch (error) {
        console.error('❌ Error updating market data:', error);
    }
}

async function updateNewsData() {
    try {
        console.log('📰 Updating news data...');
        
        const news = await marketService.fetchMarketNews();
        dataStoreService.updateNewsData(news);
        
        // Broadcast news update
        broadcastMarketUpdate({
            type: 'news-update',
            news: news,
            timestamp: new Date().toISOString()
        });
        
        console.log('✅ News data updated');
    } catch (error) {
        console.error('❌ Error updating news:', error);
    }
}

async function updateCryptoData() {
    try {
        console.log('💰 Updating cryptocurrency data...');
        
        const crypto = await marketService.fetchCryptoData();
        dataStoreService.updateCryptoData(crypto);
        
        // Broadcast crypto update
        broadcastMarketUpdate({
            type: 'crypto-update',
            crypto: crypto,
            timestamp: new Date().toISOString()
        });
        
        console.log('✅ Crypto data updated');
    } catch (error) {
        console.error('❌ Error updating crypto:', error);
    }
}

// Start the application
startServer();

module.exports = { app, wss, broadcastMarketUpdate };