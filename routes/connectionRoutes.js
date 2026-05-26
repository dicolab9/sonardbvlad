const express = require('express');
const router = express.Router();
const ConnectionController = require('../controllers/ConnectionController');

const connectionController = new ConnectionController();

/**
 * @route   POST /api/connection/test
 * @desc    Testa conexão com o banco de dados
 * @access  Public
 * @body    { type, host, port, username, password, database, ssl }
 */
router.post('/test', async (req, res) => {
    try {
        await connectionController.testConnection(req, res);
    } catch (error) {
        console.error('Erro na rota /test:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   POST /api/connection/list
 * @desc    Lista todas as bases de dados disponíveis
 * @access  Public (requer conexão ativa na sessão)
 * @body    { type, host, port, username, password, ssl } (opcional se já configurado)
 */
router.post('/list', async (req, res) => {
    try {
        // Se o corpo da requisição contém configurações, atualiza a sessão
        if (req.body.type && req.body.host) {
            const ConnectionModel = require('../models/ConnectionModel');
            const connectionModel = new ConnectionModel();
            connectionModel.saveConnectionConfig(req.session, req.body);
        }
        
        await connectionController.listDatabases(req, res);
    } catch (error) {
        console.error('Erro na rota /list:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   GET /api/connection/info
 * @desc    Obtém informações da conexão atual
 * @access  Public
 */
router.get('/info', async (req, res) => {
    try {
        await connectionController.getConnectionInfo(req, res);
    } catch (error) {
        console.error('Erro na rota /info:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   POST /api/connection/disconnect
 * @desc    Desconecta (limpa a sessão)
 * @access  Public
 */
router.post('/disconnect', async (req, res) => {
    try {
        await connectionController.disconnect(req, res);
    } catch (error) {
        console.error('Erro na rota /disconnect:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   POST /api/connection/validate
 * @desc    Valida configuração sem testar conexão
 * @access  Public
 * @body    { type, host, port, username, database }
 */
router.post('/validate', (req, res) => {
    try {
        const ConnectionModel = require('../models/ConnectionModel');
        const connectionModel = new ConnectionModel();
        
        const validation = connectionModel.validateConnectionConfig(req.body);
        
        res.json({
            success: validation.isValid,
            errors: validation.errors,
            message: validation.isValid ? 'Configuração válida' : 'Configuração inválida'
        });
    } catch (error) {
        console.error('Erro na rota /validate:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   GET /api/connection/drivers
 * @desc    Lista drivers disponíveis
 * @access  Public
 */
router.get('/drivers', (req, res) => {
    try {
        const drivers = [
            { type: 'postgresql', name: 'PostgreSQL', defaultPort: 5432, description: 'PostgreSQL Native Driver' },
            { type: 'mysql', name: 'MySQL', defaultPort: 3306, description: 'MySQL Connector' },
            { type: 'sqlserver', name: 'SQL Server', defaultPort: 1433, description: 'MS SQL Server Driver' },
            { type: 'oracle', name: 'Oracle', defaultPort: 1521, description: 'Oracle Node.js Driver' }
        ];
        
        res.json({
            success: true,
            drivers: drivers,
            defaultDriver: process.env.DEFAULT_DB_TYPE || 'postgresql'
        });
    } catch (error) {
        console.error('Erro na rota /drivers:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   POST /api/connection/save
 * @desc    Salva configuração na sessão
 * @access  Public
 * @body    { type, host, port, username, database, ssl }
 */
router.post('/save', (req, res) => {
    try {
        const ConnectionModel = require('../models/ConnectionModel');
        const connectionModel = new ConnectionModel();
        
        const validation = connectionModel.validateConnectionConfig(req.body);
        
        if (!validation.isValid) {
            return res.status(400).json({
                success: false,
                error: 'Configuração inválida',
                details: validation.errors
            });
        }
        
        const savedConfig = connectionModel.saveConnectionConfig(req.session, req.body);
        
        res.json({
            success: true,
            message: 'Configuração salva com sucesso',
            config: {
                type: savedConfig.type,
                host: savedConfig.host,
                port: savedConfig.port,
                database: savedConfig.database,
                user: savedConfig.username,
                savedAt: savedConfig.savedAt
            }
        });
    } catch (error) {
        console.error('Erro na rota /save:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

module.exports = router;