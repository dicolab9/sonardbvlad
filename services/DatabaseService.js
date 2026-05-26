const DatabaseConfig = require('../config/database');

class DatabaseService {
    /**
     * Extrai metadados completos do banco de dados
     * @param {object} config - Configuração de conexão
     * @returns {object} Metadados (tabelas, colunas, relacionamentos)
     */
    static async extractMetadata(config) {
        let connection = null;
        
        try {
            console.log(`🔌 Conectando ao banco ${config.type}...`);
            connection = await DatabaseConfig.getConnection(config.type, config);
            
            const queries = DatabaseConfig.getQueries(config.type);
            const tables = [];
            
            // 1. Listar todas as tabelas
            console.log('📋 Listando tabelas...');
            let tableList;
            
            if (config.type === 'postgresql') {
                const result = await connection.query(queries.listTables);
                tableList = result.rows.map(row => row.table_name);
            } else if (config.type === 'mysql') {
                const [rows] = await connection.execute(queries.listTables, [config.database]);
                tableList = rows.map(row => row.table_name);
            } else if (config.type === 'sqlserver') {
                const result = await connection.request().query(queries.listTables);
                tableList = result.recordset.map(row => row.table_name);
            } else if (config.type === 'oracle') {
                const result = await connection.execute(queries.listTables);
                tableList = result.rows.map(row => row.TABLE_NAME);
            }
            
            console.log(`📊 Encontradas ${tableList.length} tabelas`);
            
            // 2. Para cada tabela, extrair metadados
            for (const tableName of tableList) {
                console.log(`  🔍 Analisando tabela: ${tableName}`);
                
                // Buscar colunas
                let columns = [];
                if (config.type === 'postgresql') {
                    const colResult = await connection.query(queries.getColumns, [tableName]);
                    columns = colResult.rows;
                } else if (config.type === 'mysql') {
                    const [rows] = await connection.execute(queries.getColumns, [config.database, tableName]);
                    columns = rows;
                } else if (config.type === 'sqlserver') {
                    const request = connection.request();
                    request.input('p0', tableName);
                    const result = await request.query(queries.getColumns);
                    columns = result.recordset;
                } else if (config.type === 'oracle') {
                    const result = await connection.execute(queries.getColumns, [tableName]);
                    columns = result.rows.map(row => ({
                        column_name: row.COLUMN_NAME,
                        data_type: row.DATA_TYPE,
                        is_nullable: row.NULLABLE === 'Y' ? 'YES' : 'NO',
                        column_default: row.DATA_DEFAULT
                    }));
                }
                
                // Buscar chaves primárias
                let primaryKeys = [];
                if (config.type === 'postgresql') {
                    const pkResult = await connection.query(queries.getPrimaryKeys, [tableName]);
                    primaryKeys = pkResult.rows.map(row => row.column_name);
                } else if (config.type === 'mysql') {
                    const [rows] = await connection.execute(queries.getPrimaryKeys, [config.database, tableName]);
                    primaryKeys = rows.map(row => row.column_name);
                } else if (config.type === 'sqlserver') {
                    const request = connection.request();
                    request.input('p0', tableName);
                    const result = await request.query(queries.getPrimaryKeys);
                    primaryKeys = result.recordset.map(row => row.column_name);
                } else if (config.type === 'oracle') {
                    const result = await connection.execute(queries.getPrimaryKeys, [tableName]);
                    primaryKeys = result.rows.map(row => row.COLUMN_NAME);
                }
                
                // Buscar chaves estrangeiras
                let foreignKeys = [];
                if (config.type === 'postgresql') {
                    const fkResult = await connection.query(queries.getForeignKeys, [tableName]);
                    foreignKeys = fkResult.rows;
                } else if (config.type === 'mysql') {
                    const [rows] = await connection.execute(queries.getForeignKeys, [config.database, tableName]);
                    foreignKeys = rows;
                } else if (config.type === 'sqlserver') {
                    const request = connection.request();
                    request.input('p0', tableName);
                    const result = await request.query(queries.getForeignKeys);
                    foreignKeys = result.recordset;
                } else if (config.type === 'oracle') {
                    const result = await connection.execute(queries.getForeignKeys, [tableName]);
                    foreignKeys = result.rows.map(row => ({
                        column_name: row.COLUMN_NAME,
                        foreign_table_name: row.FOREIGN_TABLE_NAME,
                        foreign_column_name: row.FOREIGN_COLUMN_NAME
                    }));
                }
                
                tables.push({
                    name: tableName,
                    columns: columns,
                    primaryKeys: primaryKeys,
                    foreignKeys: foreignKeys,
                    columnCount: columns.length,
                    hasPrimaryKey: primaryKeys.length > 0,
                    hasForeignKeys: foreignKeys.length > 0
                });
            }
            
            // 3. Estatísticas gerais
            const stats = {
                totalTables: tables.length,
                totalColumns: tables.reduce((sum, t) => sum + t.columnCount, 0),
                totalPrimaryKeys: tables.reduce((sum, t) => sum + (t.hasPrimaryKey ? 1 : 0), 0),
                totalForeignKeys: tables.reduce((sum, t) => sum + t.foreignKeys.length, 0),
                tablesWithoutPK: tables.filter(t => !t.hasPrimaryKey).map(t => t.name),
                tablesWithCompositePK: tables.filter(t => t.primaryKeys.length > 1).map(t => t.name)
            };
            
            console.log('✅ Metadados extraídos com sucesso!');
            console.log(`📊 Estatísticas: ${stats.totalTables} tabelas, ${stats.totalColumns} colunas, ${stats.totalForeignKeys} relacionamentos`);
            
            return {
                tables,
                stats,
                dbType: config.type,
                dbName: config.database,
                extractedAt: new Date()
            };
            
        } catch (error) {
            console.error('❌ Erro ao extrair metadados:', error);
            throw error;
        } finally {
            if (connection) {
                await DatabaseConfig.closeConnection(config.type, connection);
            }
        }
    }
    
    /**
     * Verifica questões de segurança do banco
     * @param {object} metadata - Metadados do banco
     * @param {object} config - Configuração de conexão
     */
    static async checkSecurity(metadata, config) {
        const security = {
            sslConfigured: config.ssl === 'true',
            strongPasswords: false,
            auditLogs: false,
            leastPrivilege: false,
            encryption: false,
            vulnerabilities: [],
            recommendations: []
        };
        
        // Verificar SSL
        if (!security.sslConfigured) {
            security.vulnerabilities.push({
                severity: 'HIGH',
                title: 'SSL/TLS não configurado',
                description: 'As conexões com o banco não estão criptografadas'
            });
            security.recommendations.push('Configure SSL/TLS para garantir comunicação segura');
        }
        
        // Verificar senhas fortes (verifica se há hash nas colunas)
        const hasPasswordHash = metadata.tables.some(table => 
            table.columns.some(col => 
                col.column_name.toLowerCase().includes('password') ||
                col.column_name.toLowerCase().includes('senha') ||
                col.column_name.toLowerCase().includes('hash')
            )
        );
        
        if (hasPasswordHash) {
            security.strongPasswords = true;
        } else {
            security.recommendations.push('Implemente hash de senhas (bcrypt, argon2) para segurança');
        }
        
        // Verificar auditoria (procura por colunas de timestamp)
        const hasAuditColumns = metadata.tables.some(table =>
            table.columns.some(col =>
                col.column_name === 'created_at' ||
                col.column_name === 'updated_at' ||
                col.column_name === 'created_by' ||
                col.column_name === 'updated_by'
            )
        );
        
        if (hasAuditColumns) {
            security.auditLogs = true;
        } else {
            security.recommendations.push('Adicione colunas de auditoria (created_at, updated_at, created_by, updated_by)');
        }
        
        // Verificar privilégios (estimativa baseada em schemas)
        const hasMultipleSchemas = metadata.tables.some(t => t.schema && t.schema !== 'public');
        if (hasMultipleSchemas) {
            security.leastPrivilege = true;
        } else {
            security.recommendations.push('Implemente esquemas separados e políticas de privilégios mínimos');
        }
        
        // Verificar criptografia
        const hasEncryptedColumns = metadata.tables.some(table =>
            table.columns.some(col =>
                col.data_type?.toLowerCase().includes('encrypt') ||
                col.column_name.toLowerCase().includes('crypto')
            )
        );
        
        security.encryption = hasEncryptedColumns;
        if (!hasEncryptedColumns) {
            security.recommendations.push('Considere criptografar dados sensíveis (PGP, AES)');
        }
        
        // Calcular score de segurança
        const score = (
            (security.sslConfigured ? 20 : 0) +
            (security.strongPasswords ? 20 : 0) +
            (security.auditLogs ? 20 : 0) +
            (security.leastPrivilege ? 20 : 0) +
            (security.encryption ? 20 : 0)
        );
        
        security.score = score;
        security.grade = this.getGrade(score);
        
        return security;
    }
    
    /**
     * Verifica performance do banco
     * @param {object} metadata - Metadados do banco
     * @param {object} config - Configuração de conexão
     */
    static async checkPerformance(metadata, config) {
        const performance = {
            indexes: false,
            partitioning: false,
            queryCache: false,
            connectionPool: true, // Por padrão, temos pool
            slowQueries: false,
            recommendations: []
        };
        
        // Verificar existência de índices (baseado em colunas que deveriam ter índice)
        const columnsNeedingIndex = [];
        for (const table of metadata.tables) {
            // Colunas que são chaves estrangeiras deveriam ter índice
            for (const fk of table.foreignKeys) {
                columnsNeedingIndex.push(`${table.name}.${fk.column_name}`);
            }
            // Colunas com nome 'email', 'cpf', 'documento' deveriam ter índice
            for (const col of table.columns) {
                if (col.column_name === 'email' || 
                    col.column_name === 'cpf' || 
                    col.column_name === 'documento') {
                    columnsNeedingIndex.push(`${table.name}.${col.column_name}`);
                }
            }
        }
        
        // Se há colunas que precisam de índice, provavelmente faltam índices
        if (columnsNeedingIndex.length > 0) {
            performance.indexes = false;
            performance.recommendations.push(`Criar índices para: ${columnsNeedingIndex.slice(0, 5).join(', ')}${columnsNeedingIndex.length > 5 ? '...' : ''}`);
        } else {
            performance.indexes = true;
        }
        
        // Verificar particionamento (baseado em nomes de tabelas)
        const hasPartitionedTables = metadata.tables.some(table => 
            table.name.includes('_2024') || 
            table.name.includes('_2023') ||
            table.name.includes('_history') ||
            table.name.includes('_archive')
        );
        
        performance.partitioning = hasPartitionedTables;
        if (!hasPartitionedTables && metadata.stats.totalTables > 10) {
            performance.recommendations.push('Considere particionar tabelas grandes para melhor performance');
        }
        
        // Verificar cache de queries
        performance.queryCache = false; // Por padrão, assumimos que não está configurado
        performance.recommendations.push('Configure query cache para consultas frequentes');
        
        // Calcular score de performance
        const score = (
            (performance.indexes ? 30 : 0) +
            (performance.partitioning ? 25 : 0) +
            (performance.queryCache ? 20 : 0) +
            (performance.connectionPool ? 25 : 0)
        );
        
        performance.score = score;
        performance.grade = this.getGrade(score);
        
        return performance;
    }
    
    /**
     * Obtém grade baseada no score
     * @param {number} score - Score (0-100)
     */
    static getGrade(score) {
        if (score >= 90) return 'A+';
        if (score >= 80) return 'A';
        if (score >= 70) return 'B+';
        if (score >= 60) return 'B';
        if (score >= 50) return 'C';
        if (score >= 40) return 'D';
        return 'F';
    }
}

module.exports = DatabaseService;