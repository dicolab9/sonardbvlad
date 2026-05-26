const { Pool } = require('pg');
const mysql = require('mysql2/promise');
const sql = require('mssql');
const oracledb = require('oracledb');

// Configuração do Oracle
oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.fetchAsString = [oracledb.CLOB];

class DatabaseConfig {
    /**
     * Obtém conexão com o banco de dados baseado no tipo
     * @param {string} type - Tipo do banco (postgresql, mysql, sqlserver, oracle)
     * @param {object} config - Configurações de conexão
     * @returns {Promise<object>} Conexão ativa
     */
    static async getConnection(type, config) {
        let connection;
        
        try {
            switch(type) {
                case 'postgresql':
                    // CORREÇÃO: Configuração mais robusta para PostgreSQL
                    const pgConfig = {
                        host: config.host,
                        port: parseInt(config.port) || 5432,
                        user: config.username,
                        password: config.password,
                        database: config.database || 'postgres',
                        ssl: config.ssl === 'true' ? { rejectUnauthorized: false } : false,
                        max: 5,
                        idleTimeoutMillis: 30000,
                        connectionTimeoutMillis: 10000,
                        // CORREÇÃO: Adicionar parâmetros para evitar problemas de autenticação
                        keepAlive: true,
                        keepAliveInitialDelayMillis: 10000
                    };
                    
                    console.log(`🔌 Tentando conectar ao PostgreSQL: ${pgConfig.host}:${pgConfig.port} database=${pgConfig.database} user=${pgConfig.user}`);
                    
                    const pgPool = new Pool(pgConfig);
                    connection = await pgPool.connect();
                    
                    // Teste rápido para verificar conexão
                    await connection.query('SELECT 1 as connected');
                    
                    connection._pool = pgPool;
                    console.log('✅ Conexão PostgreSQL estabelecida com sucesso');
                    break;
                    
                case 'mysql':
                    const mysqlConfig = {
                        host: config.host,
                        port: parseInt(config.port) || 3306,
                        user: config.username,
                        password: config.password,
                        database: config.database,
                        ssl: config.ssl === 'true' ? { rejectUnauthorized: false } : null,
                        connectTimeout: 10000,
                        enableKeepAlive: true
                    };
                    
                    console.log(`🔌 Tentando conectar ao MySQL: ${mysqlConfig.host}:${mysqlConfig.port}`);
                    
                    connection = await mysql.createConnection(mysqlConfig);
                    await connection.query('SELECT 1');
                    
                    console.log('✅ Conexão MySQL estabelecida com sucesso');
                    break;
                    
                case 'sqlserver':
                    const sqlConfig = {
                        user: config.username,
                        password: config.password,
                        server: config.host,
                        port: parseInt(config.port) || 1433,
                        database: config.database,
                        options: {
                            encrypt: config.ssl === 'true',
                            trustServerCertificate: true,
                            enableArithAbort: true,
                            connectionTimeout: 30000,
                            requestTimeout: 30000
                        },
                        pool: {
                            max: 10,
                            min: 0,
                            idleTimeoutMillis: 30000
                        }
                    };
                    
                    console.log(`🔌 Tentando conectar ao SQL Server: ${sqlConfig.server}:${sqlConfig.port}`);
                    
                    await sql.connect(sqlConfig);
                    connection = sql;
                    await connection.query`SELECT 1`;
                    
                    console.log('✅ Conexão SQL Server estabelecida com sucesso');
                    break;
                    
                case 'oracle':
                    const oracleConfig = {
                        user: config.username,
                        password: config.password,
                        connectString: `${config.host}:${config.port || 1521}/${config.database}`,
                        poolAlias: 'default',
                        poolMin: 1,
                        poolMax: 5,
                        poolIncrement: 1,
                        connectTimeout: 10000
                    };
                    
                    console.log(`🔌 Tentando conectar ao Oracle: ${oracleConfig.connectString}`);
                    
                    connection = await oracledb.getConnection(oracleConfig);
                    await connection.execute('SELECT 1 FROM DUAL');
                    
                    console.log('✅ Conexão Oracle estabelecida com sucesso');
                    break;
                    
                default:
                    throw new Error(`Tipo de banco não suportado: ${type}`);
            }
            
            return connection;
            
        } catch (error) {
            console.error(`❌ Erro ao conectar em ${type}:`, error.message);
            
            // CORREÇÃO: Mensagens de erro mais amigáveis
            if (error.message.includes('autenticação') || error.message.includes('password')) {
                throw new Error(`Falha de autenticação. Verifique o usuário e senha do banco ${config.database}`);
            } else if (error.message.includes('ECONNREFUSED')) {
                throw new Error(`Servidor não encontrado em ${config.host}:${config.port}. Verifique se o serviço está rodando.`);
            } else if (error.message.includes('database') && error.message.includes('does not exist')) {
                throw new Error(`Banco de dados "${config.database}" não encontrado. Verifique o nome da base.`);
            } else {
                throw new Error(`Não foi possível conectar ao banco: ${error.message}`);
            }
        }
    }
    
    /**
     * Fecha conexão com o banco
     * @param {string} type - Tipo do banco
     * @param {object} connection - Conexão aberta
     */
    static async closeConnection(type, connection) {
        try {
            switch(type) {
                case 'postgresql':
                    if (connection && connection._pool) {
                        await connection.release();
                        await connection._pool.end();
                    } else if (connection && connection.release) {
                        await connection.release();
                    }
                    break;
                case 'mysql':
                    if (connection) await connection.end();
                    break;
                case 'sqlserver':
                    await sql.close();
                    break;
                case 'oracle':
                    if (connection) {
                        await connection.close();
                        try {
                            await oracledb.getPool().close();
                        } catch (e) {
                            // Pool já pode estar fechado
                        }
                    }
                    break;
            }
            console.log(`✅ Conexão ${type} fechada com sucesso`);
        } catch (error) {
            console.error('❌ Erro ao fechar conexão:', error.message);
        }
    }
    
    /**
     * Executa query com tratamento de erro
     * @param {string} type - Tipo do banco
     * @param {object} connection - Conexão
     * @param {string} query - Query SQL
     * @param {array} params - Parâmetros da query
     */
    static async executeQuery(type, connection, query, params = []) {
        try {
            switch(type) {
                case 'postgresql':
                    const result = await connection.query(query, params);
                    return result.rows;
                case 'mysql':
                    const [rows] = await connection.execute(query, params);
                    return rows;
                case 'sqlserver':
                    const request = connection.request();
                    params.forEach((param, index) => {
                        request.input(`p${index}`, param);
                    });
                    const resultSet = await request.query(query);
                    return resultSet.recordset;
                case 'oracle':
                    const oracleResult = await connection.execute(query, params, {
                        outFormat: oracledb.OUT_FORMAT_OBJECT
                    });
                    return oracleResult.rows;
                default:
                    throw new Error(`Tipo de banco não suportado: ${type}`);
            }
        } catch (error) {
            console.error('❌ Erro na query:', error.message);
            throw error;
        }
    }
    
    /**
     * Obtém queries específicas para cada banco
     * @param {string} type - Tipo do banco
     * @returns {object} Queries específicas
     */
    static getQueries(type) {
        const queries = {
            postgresql: {
                listDatabases: `SELECT datname FROM pg_database WHERE datistemplate = false ORDER BY datname`,
                listTables: `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`,
                getColumns: `SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position`,
                getPrimaryKeys: `SELECT kcu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_name = $1`,
                getForeignKeys: `SELECT kcu.column_name, ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = $1`
            },
            mysql: {
                listDatabases: `SHOW DATABASES`,
                listTables: `SELECT table_name FROM information_schema.tables WHERE table_schema = ? AND table_type = 'BASE TABLE' ORDER BY table_name`,
                getColumns: `SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = ? AND table_name = ? ORDER BY ordinal_position`,
                getPrimaryKeys: `SELECT column_name FROM information_schema.key_column_usage WHERE table_schema = ? AND table_name = ? AND constraint_name = 'PRIMARY'`,
                getForeignKeys: `SELECT column_name, referenced_table_name AS foreign_table_name, referenced_column_name AS foreign_column_name FROM information_schema.key_column_usage WHERE table_schema = ? AND table_name = ? AND referenced_table_name IS NOT NULL`
            },
            sqlserver: {
                listDatabases: `SELECT name FROM sys.databases WHERE database_id > 4 ORDER BY name`,
                listTables: `SELECT table_name FROM information_schema.tables WHERE table_type = 'BASE TABLE' ORDER BY table_name`,
                getColumns: `SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_name = @p0 ORDER BY ordinal_position`,
                getPrimaryKeys: `SELECT kcu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_name = @p0`,
                getForeignKeys: `SELECT kcu.column_name, ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = @p0`
            },
            oracle: {
                listDatabases: `SELECT username FROM all_users ORDER BY username`,
                listTables: `SELECT table_name FROM user_tables ORDER BY table_name`,
                getColumns: `SELECT column_name, data_type, nullable, data_default FROM user_tab_columns WHERE table_name = UPPER(:p0) ORDER BY column_id`,
                getPrimaryKeys: `SELECT column_name FROM user_cons_columns WHERE constraint_name IN (SELECT constraint_name FROM user_constraints WHERE constraint_type = 'P' AND table_name = UPPER(:p0))`,
                getForeignKeys: `SELECT a.column_name, c.table_name AS foreign_table_name, c.column_name AS foreign_column_name FROM user_cons_columns a JOIN user_constraints b ON a.constraint_name = b.constraint_name JOIN user_cons_columns c ON b.r_constraint_name = c.constraint_name WHERE b.constraint_type = 'R' AND b.table_name = UPPER(:p0)`
            }
        };
        
        return queries[type] || queries.postgresql;
    }
    
    /**
     * Testa se a conexão está ativa
     * @param {string} type - Tipo do banco
     * @param {object} connection - Conexão
     */
    static async testConnection(type, connection) {
        try {
            switch(type) {
                case 'postgresql':
                    await connection.query('SELECT 1');
                    break;
                case 'mysql':
                    await connection.query('SELECT 1');
                    break;
                case 'sqlserver':
                    await connection.query`SELECT 1`;
                    break;
                case 'oracle':
                    await connection.execute('SELECT 1 FROM DUAL');
                    break;
                default:
                    return false;
            }
            return true;
        } catch (error) {
            console.error('Erro no teste de conexão:', error.message);
            return false;
        }
    }
}

module.exports = DatabaseConfig;

// const { Pool } = require('pg');
// const mysql = require('mysql2/promise');
// const sql = require('mssql');
// const oracledb = require('oracledb');

// // Configuração do Oracle
// oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
// oracledb.fetchAsString = [oracledb.CLOB];

// class DatabaseConfig {
//     /**
//      * Obtém conexão com o banco de dados baseado no tipo
//      * @param {string} type - Tipo do banco (postgresql, mysql, sqlserver, oracle)
//      * @param {object} config - Configurações de conexão
//      * @returns {Promise<object>} Conexão ativa
//      */
//     static async getConnection(type, config) {
//         let connection;
        
//         try {
//             switch(type) {
//                 case 'postgresql':
//                     const pgPool = new Pool({
//                         host: config.host,
//                         port: parseInt(config.port),
//                         user: config.username,
//                         password: config.password,
//                         database: config.database || 'postgres',
//                         ssl: config.ssl === 'true' ? { rejectUnauthorized: false } : false,
//                         max: 5,
//                         idleTimeoutMillis: 30000,
//                         connectionTimeoutMillis: 10000
//                     });
//                     connection = await pgPool.connect();
//                     connection._pool = pgPool; // Guardar pool para fechar depois
//                     break;
                    
//                 case 'mysql':
//                     connection = await mysql.createConnection({
//                         host: config.host,
//                         port: parseInt(config.port),
//                         user: config.username,
//                         password: config.password,
//                         database: config.database,
//                         ssl: config.ssl === 'true' ? { rejectUnauthorized: false } : null,
//                         connectTimeout: 10000,
//                         enableKeepAlive: true
//                     });
//                     break;
                    
//                 case 'sqlserver':
//                     const sqlConfig = {
//                         user: config.username,
//                         password: config.password,
//                         server: config.host,
//                         port: parseInt(config.port),
//                         database: config.database,
//                         options: {
//                             encrypt: config.ssl === 'true',
//                             trustServerCertificate: true,
//                             enableArithAbort: true,
//                             connectionTimeout: 30000,
//                             requestTimeout: 30000
//                         },
//                         pool: {
//                             max: 10,
//                             min: 0,
//                             idleTimeoutMillis: 30000
//                         }
//                     };
//                     await sql.connect(sqlConfig);
//                     connection = sql;
//                     break;
                    
//                 case 'oracle':
//                     connection = await oracledb.getConnection({
//                         user: config.username,
//                         password: config.password,
//                         connectString: `${config.host}:${config.port}/${config.database}`,
//                         poolAlias: 'default',
//                         poolMin: 1,
//                         poolMax: 5,
//                         poolIncrement: 1,
//                         connectTimeout: 10000
//                     });
//                     break;
                    
//                 default:
//                     throw new Error(`Tipo de banco não suportado: ${type}`);
//             }
            
//             return connection;
            
//         } catch (error) {
//             console.error(`❌ Erro ao conectar em ${type}:`, error.message);
//             throw new Error(`Não foi possível conectar ao banco: ${error.message}`);
//         }
//     }
    
//     /**
//      * Fecha conexão com o banco
//      * @param {string} type - Tipo do banco
//      * @param {object} connection - Conexão aberta
//      */
//     static async closeConnection(type, connection) {
//         try {
//             switch(type) {
//                 case 'postgresql':
//                     if (connection && connection._pool) {
//                         await connection.release();
//                         await connection._pool.end();
//                     }
//                     break;
//                 case 'mysql':
//                     if (connection) await connection.end();
//                     break;
//                 case 'sqlserver':
//                     await sql.close();
//                     break;
//                 case 'oracle':
//                     if (connection) {
//                         await connection.close();
//                         await oracledb.getPool().close();
//                     }
//                     break;
//             }
//         } catch (error) {
//             console.error('❌ Erro ao fechar conexão:', error.message);
//         }
//     }
    
//     /**
//      * Executa query com tratamento de erro
//      * @param {string} type - Tipo do banco
//      * @param {object} connection - Conexão
//      * @param {string} query - Query SQL
//      * @param {array} params - Parâmetros da query
//      */
//     static async executeQuery(type, connection, query, params = []) {
//         try {
//             switch(type) {
//                 case 'postgresql':
//                     const result = await connection.query(query, params);
//                     return result.rows;
//                 case 'mysql':
//                     const [rows] = await connection.execute(query, params);
//                     return rows;
//                 case 'sqlserver':
//                     const request = connection.request();
//                     params.forEach((param, index) => {
//                         request.input(`p${index}`, param);
//                     });
//                     const resultSet = await request.query(query);
//                     return resultSet.recordset;
//                 case 'oracle':
//                     const oracleResult = await connection.execute(query, params, {
//                         outFormat: oracledb.OUT_FORMAT_OBJECT
//                     });
//                     return oracleResult.rows;
//                 default:
//                     throw new Error(`Tipo de banco não suportado: ${type}`);
//             }
//         } catch (error) {
//             console.error('❌ Erro na query:', error.message);
//             throw error;
//         }
//     }
    
//     /**
//      * Obtém queries específicas para cada banco
//      * @param {string} type - Tipo do banco
//      * @returns {object} Queries específicas
//      */
//     static getQueries(type) {
//         const queries = {
//             postgresql: {
//                 listDatabases: `SELECT datname FROM pg_database WHERE datistemplate = false ORDER BY datname`,
//                 listTables: `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`,
//                 getColumns: `SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_name = $1 ORDER BY ordinal_position`,
//                 getPrimaryKeys: `SELECT kcu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_name = $1`,
//                 getForeignKeys: `SELECT kcu.column_name, ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = $1`
//             },
//             mysql: {
//                 listDatabases: `SHOW DATABASES`,
//                 listTables: `SELECT table_name FROM information_schema.tables WHERE table_schema = ? AND table_type = 'BASE TABLE'`,
//                 getColumns: `SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_schema = ? AND table_name = ? ORDER BY ordinal_position`,
//                 getPrimaryKeys: `SELECT column_name FROM information_schema.key_column_usage WHERE table_schema = ? AND table_name = ? AND constraint_name = 'PRIMARY'`,
//                 getForeignKeys: `SELECT column_name, referenced_table_name AS foreign_table_name, referenced_column_name AS foreign_column_name FROM information_schema.key_column_usage WHERE table_schema = ? AND table_name = ? AND referenced_table_name IS NOT NULL`
//             },
//             sqlserver: {
//                 listDatabases: `SELECT name FROM sys.databases WHERE database_id > 4 ORDER BY name`,
//                 listTables: `SELECT table_name FROM information_schema.tables WHERE table_type = 'BASE TABLE'`,
//                 getColumns: `SELECT column_name, data_type, is_nullable, column_default FROM information_schema.columns WHERE table_name = @p0 ORDER BY ordinal_position`,
//                 getPrimaryKeys: `SELECT kcu.column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_name = @p0`,
//                 getForeignKeys: `SELECT kcu.column_name, ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_name = @p0`
//             },
//             oracle: {
//                 listDatabases: `SELECT username FROM all_users ORDER BY username`,
//                 listTables: `SELECT table_name FROM user_tables ORDER BY table_name`,
//                 getColumns: `SELECT column_name, data_type, nullable, data_default FROM user_tab_columns WHERE table_name = UPPER(:p0) ORDER BY column_id`,
//                 getPrimaryKeys: `SELECT column_name FROM user_cons_columns WHERE constraint_name IN (SELECT constraint_name FROM user_constraints WHERE constraint_type = 'P' AND table_name = UPPER(:p0))`,
//                 getForeignKeys: `SELECT a.column_name, c.table_name AS foreign_table_name, c.column_name AS foreign_column_name FROM user_cons_columns a JOIN user_constraints b ON a.constraint_name = b.constraint_name JOIN user_cons_columns c ON b.r_constraint_name = c.constraint_name WHERE b.constraint_type = 'R' AND b.table_name = UPPER(:p0)`
//             }
//         };
        
//         return queries[type] || queries.postgresql;
//     }
// }

// module.exports = DatabaseConfig;

// // const mysql = require('mysql2/promise');
// // const { Pool } = require('pg');
// // const sql = require('mssql');
// // const oracledb = require('oracledb');

// // class DatabaseConfig {
// //     static async getConnection(type, config) {
// //         switch(type) {
// //             case 'postgresql':
// //                 const pgPool = new Pool({
// //                     host: config.host,
// //                     port: parseInt(config.port),
// //                     user: config.username,
// //                     password: config.password,
// //                     database: config.database,
// //                     ssl: config.ssl === 'true'
// //                 });
// //                 return await pgPool.connect();
                
// //             case 'mysql':
// //                 return await mysql.createConnection({
// //                     host: config.host,
// //                     port: parseInt(config.port),
// //                     user: config.username,
// //                     password: config.password,
// //                     database: config.database,
// //                     ssl: config.ssl === 'true' ? {} : null
// //                 });
                
// //             case 'sqlserver':
// //                 await sql.connect({
// //                     user: config.username,
// //                     password: config.password,
// //                     server: config.host,
// //                     port: parseInt(config.port),
// //                     database: config.database,
// //                     options: {
// //                         encrypt: config.ssl === 'true',
// //                         trustServerCertificate: true
// //                     }
// //                 });
// //                 return sql;
                
// //             case 'oracle':
// //                 return await oracledb.getConnection({
// //                     user: config.username,
// //                     password: config.password,
// //                     connectString: `${config.host}:${config.port}/${config.database}`
// //                 });
                
// //             default:
// //                 throw new Error('Tipo de banco não suportado');
// //         }
// //     }
// // }

// // module.exports = DatabaseConfig;