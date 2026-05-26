class ConnectionModel {
    constructor() {
        this.connections = new Map(); // Armazenar sessões de conexão
        this.activeConnections = new Set();
    }
    
    /**
     * Salva configuração de conexão na sessão
     * @param {object} session - Sessão do Express
     * @param {object} config - Configuração da conexão
     */
    saveConnectionConfig(session, config) {
        session.connectionConfig = {
            ...config,
            savedAt: new Date(),
            id: this.generateConnectionId()
        };
        return session.connectionConfig;
    }
    
    /**
     * Recupera configuração de conexão da sessão
     * @param {object} session - Sessão do Express
     */
    getConnectionConfig(session) {
        return session.connectionConfig || null;
    }
    
    /**
     * Limpa configuração de conexão da sessão
     * @param {object} session - Sessão do Express
     */
    clearConnectionConfig(session) {
        delete session.connectionConfig;
    }
    
    /**
     * Gera ID único para conexão
     */
    generateConnectionId() {
        return 'conn_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
    
    /**
     * Valida configuração de conexão
     * @param {object} config - Configuração a validar
     */
    validateConnectionConfig(config) {
        const errors = [];
        
        if (!config.type) errors.push('Tipo de SGDB é obrigatório');
        if (!config.host) errors.push('Host é obrigatório');
        if (!config.port) errors.push('Porta é obrigatória');
        if (!config.username) errors.push('Usuário é obrigatório');
        if (!config.database) errors.push('Database é obrigatório');
        
        // Validar porta
        const portNum = parseInt(config.port);
        if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
            errors.push('Porta inválida (1-65535)');
        }
        
        // Validar tipo de banco
        const validTypes = ['postgresql', 'mysql', 'sqlserver', 'oracle', 'auto'];
        if (!validTypes.includes(config.type)) {
            errors.push('Tipo de SGDB inválido');
        }
        
        return {
            isValid: errors.length === 0,
            errors
        };
    }
    
    /**
     * Mapeia tipo de banco para driver
     * @param {string} type - Tipo do banco
     */
    getDriverName(type) {
        const drivers = {
            postgresql: 'PostgreSQL Native Driver',
            mysql: 'MySQL Connector',
            sqlserver: 'MS SQL Server Driver',
            oracle: 'Oracle Node.js Driver',
            auto: 'Auto Detection'
        };
        return drivers[type] || 'Unknown';
    }
    
    /**
     * Obtém porta padrão para o tipo de banco
     * @param {string} type - Tipo do banco
     */
    getDefaultPort(type) {
        const ports = {
            postgresql: 5432,
            mysql: 3306,
            sqlserver: 1433,
            oracle: 1521
        };
        return ports[type] || 5432;
    }
}

module.exports = ConnectionModel;