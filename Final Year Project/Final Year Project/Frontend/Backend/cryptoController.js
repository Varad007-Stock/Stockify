// backend/controllers/cryptoController.js
const coinGeckoService = require('../services/coinGeckoService');
const dataStoreService = require('../services/dataStoreService');
const { cacheMiddleware } = require('../utils/cache');

// Cache configuration
const CACHE_TTL = parseInt(process.env.CACHE_TTL_SECONDS) || 300;

/**
 * Get all cryptocurrencies
 */
const getAllCrypto = [
    cacheMiddleware('all-crypto', CACHE_TTL),
    async (req, res) => {
        try {
            const crypto = dataStoreService.getCrypto();
            
            res.json({
                success: true,
                count: crypto.length,
                data: crypto,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            console.error('Error fetching cryptocurrencies:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to fetch cryptocurrencies',
                message: error.message
            });
        }
    }
];

/**
 * Get cryptocurrency by ID
 */
const getCryptoById = async (req, res) => {
    try {
        const id = req.params.id.toLowerCase();
        
        // Try to get from cache first
        const cachedCrypto = dataStoreService.getCryptoById(id);
        if (cachedCrypto) {
            return res.json({
                success: true,
                data: cachedCrypto,
                source: 'cache',
                timestamp: new Date().toISOString()
            });
        }
        
        // Fetch from API
        const cryptoData = await coinGeckoService.fetchCryptoById(id);
        
        if (!cryptoData) {
            return res.status(404).json({
                success: false,
                error: 'Cryptocurrency not found'
            });
        }
        
        // Cache the result
        dataStoreService.updateCrypto([cryptoData]);
        
        res.json({
            success: true,
            data: cryptoData,
            source: 'api',
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error(`Error fetching crypto ${req.params.id}:`, error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch cryptocurrency data',
            message: error.message
        });
    }
};

/**
 * Get historical data for a cryptocurrency
 */
const getCryptoHistorical = async (req, res) => {
    try {
        const id = req.params.id.toLowerCase();
        const days = parseInt(req.query.days) || 30;
        const interval = req.query.interval || 'daily';
        
        // Validate days
        if (days < 1 || days > 365) {
            return res.status(400).json({
                success: false,
                error: 'Days must be between 1 and 365'
            });
        }
        
        // Generate cache key
        const cacheKey = `crypto-historical-${id}-${days}-${interval}`;
        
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
        const historicalData = await coinGeckoService.fetchCryptoHistorical(id, days, interval);
        
        if (!historicalData || historicalData.length === 0) {
            return res.status(404).json({
                success: false,
                error: 'Historical data not found for this cryptocurrency'
            });
        }
        
        // Cache the result
        if (req.cache) {
            req.cache.set(cacheKey, historicalData, CACHE_TTL);
        }
        
        res.json({
            success: true,
            id,
            days,
            interval,
            count: historicalData.length,
            data: historicalData,
            source: 'api',
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error(`Error fetching historical data for ${req.params.id}:`, error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch historical data',
            message: error.message
        });
    }
};

/**
 * Search cryptocurrencies
 */
const searchCrypto = async (req, res, internal = false) => {
    try {
        const query = req.params.query.toLowerCase();
        
        if (!query || query.length < 2) {
            if (internal) return [];
            return res.status(400).json({
                success: false,
                error: 'Search query must be at least 2 characters'
            });
        }
        
        // Search in cached crypto first
        const cachedCrypto = dataStoreService.getCrypto();
        const matches = cachedCrypto.filter(crypto => 
            crypto.symbol.toLowerCase() === query.toLowerCase() || 
            crypto.id.toLowerCase().includes(query.toLowerCase()) ||
            crypto.name.toLowerCase().includes(query.toLowerCase())
        );
        
        if (matches.length > 0) {
            const result = {
                success: true,
                count: matches.length,
                data: matches,
                source: 'cache',
                timestamp: new Date().toISOString()
            };
            
            if (internal) return matches;
            return res.json(result);
        }
        
        // Search using CoinGecko API
        const searchResults = await coinGeckoService.searchCrypto(query);
        
        if (internal) return searchResults;
        
        res.json({
            success: true,
            count: searchResults.length,
            data: searchResults,
            source: 'api',
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error('Error searching cryptocurrencies:', error);
        
        if (internal) return [];
        
        res.status(500).json({
            success: false,
            error: 'Failed to search cryptocurrencies',
            message: error.message
        });
    }
};

/**
 * Get cryptocurrency market chart
 */
const getCryptoMarketChart = async (req, res) => {
    try {
        const id = req.params.id.toLowerCase();
        const vs_currency = req.query.vs_currency || 'usd';
        const days = parseInt(req.query.days) || 7;
        
        // Validate inputs
        if (days < 1 || days > 90) {
            return res.status(400).json({
                success: false,
                error: 'Days must be between 1 and 90 for market charts'
            });
        }
        
        const validCurrencies = ['usd', 'eur', 'gbp', 'jpy', 'inr'];
        if (!validCurrencies.includes(vs_currency.toLowerCase())) {
            return res.status(400).json({
                success: false,
                error: 'Invalid currency'
            });
        }
        
        // Fetch market chart
        const marketChart = await coinGeckoService.fetchCryptoMarketChart(id, vs_currency, days);
        
        res.json({
            success: true,
            id,
            vs_currency,
            days,
            data: marketChart,
            timestamp: new Date().toISOString()
        });
        
    } catch (error) {
        console.error(`Error fetching market chart for ${req.params.id}:`, error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch market chart',
            message: error.message
        });
    }
};

module.exports = {
    getAllCrypto,
    getCryptoById,
    getCryptoHistorical,
}