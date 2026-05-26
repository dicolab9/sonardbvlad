const DatabaseConfig = require('../config/database');
const ConnectionModel = require('../models/ConnectionModel');

class ConnectionController {
    constructor() {
        this.connectionModel = new ConnectionModel();
    }
    
    /**
     * Testa conexão com o banco de dados
     */
    async testConnection(req, res) {
        try {
            const { type, host, port, username, password, database, ssl } = req.body;
            
            // Validar configuração
            const config = { type, host, port, username, password, database, ssl };
            const validation = this.connectionModel.validateConnectionConfig(config);
            
            if (!validation.isValid) {
                return res.status(400).json({
                    success: false,
                    error: 'Configuração inválida',
                    details: validation.errors
                });
            }
            
            // Tentar conectar
            const startTime = Date.now();
            const connection = await DatabaseConfig.getConnection(type, config);
            const responseTime = Date.now() - startTime;
            
            // Fechar conexão
            await DatabaseConfig.closeConnection(type, connection);
            
            // Salvar configuração na sessão
            const savedConfig = this.connectionModel.saveConnectionConfig(req.session, config);
            
            res.json({
                success: true,
                message: 'Conexão estabelecida com sucesso!',
                responseTime: `${responseTime}ms`,
                config: {
                    type: savedConfig.type,
                    host: savedConfig.host,
                    port: savedConfig.port,
                    database: savedConfig.database,
                    user: savedConfig.username
                },
                timestamp: new Date()
            });
            
        } catch (error) {
            console.error('Erro no teste de conexão:', error);
            res.status(500).json({
                success: false,
                error: 'Falha na conexão',
                message: error.message,
                details: error.stack
            });
        }
    }
    
    /**
     * Lista bases de dados disponíveis
     */
    async listDatabases(req, res) {
        try {
            const config = this.connectionModel.getConnectionConfig(req.session);
            
            if (!config) {
                return res.status(400).json({
                    success: false,
                    error: 'Nenhuma conexão ativa',
                    message: 'Por favor, realize o teste de conexão primeiro'
                });
            }
            
            const connection = await DatabaseConfig.getConnection(config.type, config);
            const queries = DatabaseConfig.getQueries(config.type);
            
            let databases;
            if (config.type === 'postgresql') {
                const result = await connection.query(queries.listDatabases);
                databases = result.rows.map(row => row.datname);
            } else if (config.type === 'mysql') {
                const [rows] = await connection.execute(queries.listDatabases);
                databases = rows.map(row => row.Database);
            } else if (config.type === 'sqlserver') {
                const result = await connection.request().query(queries.listDatabases);
                databases = result.recordset.map(row => row.name);
            } else if (config.type === 'oracle') {
                const result = await connection.execute(queries.listDatabases);
                databases = result.rows.map(row => row.USERNAME);
            }
            
            await DatabaseConfig.closeConnection(config.type, connection);
            
            res.json({
                success: true,
                databases: databases || [],
                total: databases?.length || 0,
                currentDatabase: config.database
            });
            
        } catch (error) {
            console.error('Erro ao listar bases:', error);
            res.status(500).json({
                success: false,
                error: 'Falha ao listar bases',
                message: error.message
            });
        }
    }
    
    /**
     * Obtém informações da conexão atual
     */
    getConnectionInfo(req, res) {
        try {
            const config = this.connectionModel.getConnectionConfig(req.session);
            
            if (!config) {
                return res.status(404).json({
                    success: false,
                    error: 'Nenhuma conexão ativa'
                });
            }
            
            res.json({
                success: true,
                connection: {
                    type: config.type,
                    host: config.host,
                    port: config.port,
                    database: config.database,
                    user: config.username,
                    connectedAt: config.savedAt,
                    driver: this.connectionModel.getDriverName(config.type)
                }
            });
            
        } catch (error) {
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }
    
    /**
     * Desconecta (limpa sessão)
     */
    disconnect(req, res) {
        try {
            this.connectionModel.clearConnectionConfig(req.session);
            
            res.json({
                success: true,
                message: 'Desconectado com sucesso'
            });
            
        } catch (error) {
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }
}

module.exports = ConnectionController;