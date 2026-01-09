// backend/controllers/marketController.js
const marketService = require('../services/marketService');
const dataStoreService = require('../services/dataStoreService');
const { cacheMiddleware } = require('../utils/cache');

// Cache configuration
const CACHE_TTL = parseInt(process.env.CACHE_TTL_SECONDS) || 300;

/**
 * Get all market data (stocks, crypto, indices, news)
 */
const getAllMarketData = [
    cacheMiddleware('market-data', CACHE_TTL),
    async (req, res) => {
        try {
            const marketData = dataStoreService.getMarketData();
            
            res.json({
                success: true,
                data: marketData,
                timestamp: new Date().toISOString(),
                source: 'cache'
            });
        } catch (error) {
            console.error('Error fetching market data:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to fetch market data',
                message: error.message
            });
        }
    }
];

/**
 * Get live market data (force fresh fetch)
 */
const getLiveMarketData = async (req, res) => {
    try {
        const marketData = await marketService.fetchAllMarketData();
        
        res.json({
            success: true,
            data: marketData,
            timestamp: new Date().toISOString(),
            source: 'live'
        });
    } catch (error) {
        console.error('Error fetching live market data:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch live market data',
            message: error.message
        });
    }
};

/**
 * Get market summary (key statistics)
 */
const getMarketSummary = [
    cacheMiddleware('market-summary', CACHE_TTL),
    async (req, res) => {
        try {
            const marketData = dataStoreService.getMarketData();
            
            const summary = {
                totalStocks: marketData.stocks?.length || 0,
                totalCrypto: marketData.crypto?.length || 0,
                totalIndices: marketData.indices?.length || 0,
                totalNews: marketData.news?.length || 0,
                lastUpdate: marketData.lastUpdate,
                
                // Market sentiment (simplified)
                marketSentiment: calculateMarketSentiment(marketData),
                
                // Top gainers
                topGainers: getTopGainers(marketData),
                
                // Top losers
                topLosers: getTopLosers(marketData),
                
                // Most active
                mostActive: getMostActive(marketData)
            };
            
            res.json({
                success: true,
                data: summary,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            console.error('Error fetching market summary:', error);
            res.status(500).json({
                success: false,
                error: 'Failed to fetch market summary',
                message: error.message
            });
        }
    }
];

// Helper functions
function calculateMarketSentiment(marketData) {
    const allAssets = [...(marketData.stocks || []), ...(marketData.crypto || [])];
    
    if (allAssets.length === 0) return 'neutral';
    
    const positiveCount = allAssets.filter(asset => asset.change > 0).length;
    const negativeCount = allAssets.filter(asset => asset.change < 0).length;
    const positiveRatio = positiveCount / allAssets.length;
    
    if (positiveRatio > 0.7) return 'bullish';
    if (positiveRatio > 0.5) return 'slightly bullish';
    if (positiveRatio > 0.3) return 'neutral';
    if (positiveRatio > 0.1) return 'slightly bearish';
    return 'bearish';
}

function getTopGainers(marketData) {
    const allAssets = [...(marketData.stocks || []), ...(marketData.crypto || [])];
    
    return allAssets
        .filter(asset => asset.change > 0)
        .sort((a, b) => b.change - a.change)
        .slice(0, 5)
        .map(asset => ({
            symbol: asset.symbol || asset.id,
            name: asset.name,
            price: asset.price,
            change: asset.change,
            changePercent: asset.changePercent
        }));
}

function getTopLosers(marketData) {
    const allAssets = [...(marketData.stocks || []), ...(marketData.crypto || [])];
    
    return allAssets
        .filter(asset => asset.change < 0)
        .sort((a, b) => a.change - b.change)
        .slice(0, 5)
        .map(asset => ({
            symbol: asset.symbol || asset.id,
            name: asset.name,
            price: asset.price,
            change: asset.change,
            changePercent: asset.changePercent
        }));
}

function getMostActive(marketData) {
    const stocks = marketData.stocks || [];
    
    return stocks
        .filter(stock => stock.volume)
        .sort((a, b) => (b.volume || 0) - (a.volume || 0))
        .slice(0, 5)
        .map(stock => ({
            symbol: stock.symbol,
            name: stock.name,
            price: stock.price,
            volume: stock.volume,
            change: stock.change
        }));
}

module.exports = {
    getAllMarketData,
    getLiveMarketData,
    getMarketSummary
};