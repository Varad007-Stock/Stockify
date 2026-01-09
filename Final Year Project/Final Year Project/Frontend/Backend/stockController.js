// backend/controllers/stockController.js
const marketService = require('../services/marketService');
const alphaVantageService = require('../services/alphaVantageService');
const dataStoreService = require('../services/dataStoreService');
const { validateSymbol, validateInterval } = require('../utils/validators');
const { cacheMiddleware } = require('../utils/cache');

// Cache configuration
const CACHE_TTL = parseInt(process.env.CACHE_TTL_SECONDS) || 300;

/**
 * Get all stocks
 */
const getAllStocks = [
    cacheMiddleware('all-stocks', CACHE_TTL),
    async (req, res) => {
        try {
            const stocks = dataStoreService.getStocks();
            
            res.json({
                success: true,
                count: stocks.length,
                data: stocks,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            console.error('Error fetching stocks:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to fetch stocks',
                message: error.message
            });
        }
    }
];

/**
 * Get stock by symbol
 */
const getStockBySymbol = async (req, res) => {
    try {
        const symbol = req.params.symbol.toUpperCase();
        
        // Validate symbol
        if (!validateSymbol(symbol)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid stock symbol'
            });
        }
        
        // Try to get from cache first
        const cachedStock = dataStoreService.getStockBySymbol(symbol);
        if (cachedStock) {
            return res.json({
                success: true,
                data: cachedStock,
                source: 'cache',
                timestamp: new Date().toISOString()
            });
        }
        
        // Fetch from API
        const stockData = await alphaVantageService.fetchStockQuote(symbol);
        
        if (!stockData) {
            return res.status(404).json({
                success: false,
                error: 'Stock not found'
            });
        }
        
        // Cache the result
        dataStoreService.updateStock(stockData);
        
        res.json({
            success: true,
            data: stockData,
            source: 'api',
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error(`Error fetching stock ${req.params.symbol}:`, error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch stock data',
            message: error.message
        });
    }
};

/**
 * Get historical data for a stock
 */
const getStockHistorical = async (req, res) => {
    try {
        const symbol = req.params.symbol.toUpperCase();
        const interval = req.query.interval || 'daily';
        const outputSize = req.query.outputsize || 'compact';
        
        // Validate inputs
        if (!validateSymbol(symbol)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid stock symbol'
            });
        }
        
        if (!validateInterval(interval)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid interval. Use daily, weekly, or monthly'
            });
        }
        
        // Generate cache key
        const cacheKey = `historical-${symbol}-${interval}-${outputSize}`;
        
        // Check cache first
        if (req.cache) {
            const cached = req.cache.get(cacheKey);
            if (cached) {
                return res.json({
                    success: true,
                    data: cached,
                    source: 'cache',
                    timestamp: new Date().toISOString()
                });
            }
        }
        
        // Fetch from API
        const historicalData = await alphaVantageService.fetchStockHistorical(symbol, interval, outputSize);
        
        if (!historicalData || historicalData.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Historical data not found for this symbol'
            });
        }
        
        // Cache the result
        if (req.cache) {
            req.cache.set(cacheKey, historicalData, CACHE_TTL);
        }
        
        res.json({
            success: true,
            symbol,
            interval,
            count: historicalData.length,
            data: historicalData,
            source: 'api',
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error(`Error fetching historical data for ${req.params.symbol}:`, error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch historical data',
            message: error.message
        });
    }
};

/**
 * Search stocks
 */
const searchStocks = async (req, res, internal = false) => {
    try {
        const query = req.params.query;
        
        if (!query || query.length < 2) {
            if (internal) return [];
            return res.status(400).json({
                success: false,
                error: 'Search query must be at least 2 characters'
            });
        }
        
        // Search in cached stocks first
        const cachedStocks = dataStoreService.getStocks();
        const exactMatches = cachedStocks.filter(stock => 
            stock.symbol === query.toUpperCase() || 
            stock.name.toLowerCase().includes(query.toLowerCase())
        );
        
        // If we found exact matches, return them
        if (exactMatches.length > 0) {
            const result = {
                success: true,
                count: exactMatches.length,
                data: exactMatches,
                source: 'cache',
                timestamp: new Date().toISOString()
            };
            
            if (internal) return exactMatches;
            return res.json(result);
        }
        
        // Search using Alpha Vantage API
        const searchResults = await alphaVantageService.searchStocks(query);
        
        if (internal) return searchResults;
        
        res.json({
            success: true,
            count: searchResults.length,
            data: searchResults,
            source: 'api',
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('Error searching stocks:', error);
        
        if (internal) return [];
        
        res.status(500).json({
            success: false,
            error: 'Failed to search stocks',
            message: error.message
        });
    }
};

/**
 * Get intraday data for a stock (for charts)
 */
const getStockIntraday = async (req, res) => {
    try {
        const symbol = req.params.symbol.toUpperCase();
        const interval = req.query.interval || '5min';
        
        // Validate
        if (!validateSymbol(symbol)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid stock symbol'
            });
        }
        
        const validIntervals = ['1min', '5min', '15min', '30min', '60min'];
        if (!validIntervals.includes(interval)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid interval'
            });
        }
        
        // Fetch intraday data
        const intradayData = await alphaVantageService.fetchStockIntraday(symbol, interval);
        
        res.json({
            success: true,
            symbol,
            interval,
            count: intradayData.length,
            data: intradayData,
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error(`Error fetching intraday data for ${req.params.symbol}:`, error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch intraday data',
            message: error.message
        });
    }
};

module.exports = {
    getAllStocks,
    getStockBySymbol,
    getStockHistorical,
    getStockIntraday,
    searchStocks
};