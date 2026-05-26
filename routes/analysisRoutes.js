const express = require('express');
const router = express.Router();
const AnalysisController = require('../controllers/AnalysisController');

const analysisController = new AnalysisController();

/**
 * @route   POST /api/analysis/analyze
 * @desc    Realiza análise completa do banco de dados
 * @access  Public
 * @body    { type, host, port, username, password, database, ssl } (opcional se já conectado)
 */
router.post('/analyze', async (req, res) => {
    try {
        // Verificar se há configuração na sessão ou no body
        const hasSessionConfig = req.session.connectionConfig;
        const hasBodyConfig = req.body.type && req.body.host;
        
        if (!hasSessionConfig && !hasBodyConfig) {
            return res.status(400).json({
                success: false,
                error: 'Configuração não fornecida',
                message: 'Por favor, configure a conexão primeiro ou forneça as credenciais no corpo da requisição'
            });
        }
        
        // Se veio configuração no body, salva na sessão
        if (hasBodyConfig && !hasSessionConfig) {
            const ConnectionModel = require('../models/ConnectionModel');
            const connectionModel = new ConnectionModel();
            connectionModel.saveConnectionConfig(req.session, req.body);
        }
        
        await analysisController.analyzeDatabase(req, res);
    } catch (error) {
        console.error('Erro na rota /analyze:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   GET /api/analysis/result
 * @desc    Obtém o resultado da última análise
 * @access  Public
 */
router.get('/result', async (req, res) => {
    try {
        await analysisController.getAnalysis(req, res);
    } catch (error) {
        console.error('Erro na rota /result:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   POST /api/analysis/normalization
 * @desc    Analisa apenas a normalização (1FN-8FN)
 * @access  Public
 * @body    { tables } (opcional) ou usa a última análise
 */
router.post('/normalization', async (req, res) => {
    try {
        const NormalizationService = require('../services/NormalizationService');
        let tables = req.body.tables;
        
        // Se não forneceu tabelas, tenta pegar da última análise
        if (!tables && req.session.analysisResults) {
            tables = req.session.analysisResults.tables;
        }
        
        if (!tables || tables.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Nenhuma tabela fornecida',
                message: 'Forneça as tabelas para análise ou realize uma análise completa primeiro'
            });
        }
        
        const results = await NormalizationService.analyze(tables);
        
        res.json({
            success: true,
            normalization: results,
            summary: {
                totalTables: tables.length,
                violations: Object.values(results).reduce((sum, form) => sum + (form.violations?.length || 0), 0)
            }
        });
    } catch (error) {
        console.error('Erro na rota /normalization:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   POST /api/analysis/acid
 * @desc    Analisa apenas as propriedades ACID
 * @access  Public
 * @body    { tables, dbType } (opcional) ou usa a última análise
 */
router.post('/acid', async (req, res) => {
    try {
        const AcidService = require('../services/AcidService');
        let metadata = req.body.metadata;
        let dbType = req.body.dbType;
        
        // Se não forneceu, tenta pegar da última análise
        if ((!metadata || !dbType) && req.session.analysisResults) {
            metadata = {
                tables: req.session.analysisResults.tables,
                constraints: req.session.analysisResults.metadata
            };
            dbType = req.session.analysisResults.metadata?.type || req.session.connectionConfig?.type;
        }
        
        if (!metadata || !dbType) {
            return res.status(400).json({
                success: false,
                error: 'Dados insuficientes',
                message: 'Forneça os metadados e tipo do banco ou realize uma análise completa primeiro'
            });
        }
        
        const results = await AcidService.analyze(metadata, dbType);
        
        res.json({
            success: true,
            acid: results,
            summary: {
                passed: Object.values(results).filter(p => p.passed).length,
                total: Object.keys(results).length
            }
        });
    } catch (error) {
        console.error('Erro na rota /acid:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   POST /api/analysis/diagram
 * @desc    Gera diagrama MER/DER
 * @access  Public
 * @body    { tables } (opcional) ou usa a última análise
 */
router.post('/diagram', async (req, res) => {
    try {
        const DiagramService = require('../services/DiagramService');
        let tables = req.body.tables;
        
        // Se não forneceu tabelas, tenta pegar da última análise
        if (!tables && req.session.analysisResults) {
            tables = req.session.analysisResults.tables;
        }
        
        if (!tables || tables.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Nenhuma tabela fornecida',
                message: 'Forneça as tabelas para gerar o diagrama ou realize uma análise completa primeiro'
            });
        }
        
        const diagrams = DiagramService.generate(tables);
        
        res.json({
            success: true,
            diagrams: diagrams,
            summary: {
                entities: tables.length,
                relationships: tables.reduce((sum, t) => sum + (t.foreignKeys?.length || 0), 0),
                attributes: tables.reduce((sum, t) => sum + (t.columns?.length || 0), 0)
            }
        });
    } catch (error) {
        console.error('Erro na rota /diagram:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   POST /api/analysis/corrections
 * @desc    Gera apenas os scripts de correção
 * @access  Public
 * @body    { violations } (opcional) ou usa a última análise
 */
router.post('/corrections', async (req, res) => {
    try {
        const AnalysisController = require('../controllers/AnalysisController');
        const tempController = new AnalysisController();
        
        let normalization = req.body.normalization;
        let acid = req.body.acid;
        let security = req.body.security;
        let performance = req.body.performance;
        
        // Se não forneceu, tenta pegar da última análise
        if ((!normalization || !acid) && req.session.analysisResults) {
            normalization = req.session.analysisResults.normalization?.forms;
            acid = req.session.analysisResults.acid?.properties;
            security = req.session.analysisResults.security;
            performance = req.session.analysisResults.performance;
        }
        
        if (!normalization && !acid) {
            return res.status(400).json({
                success: false,
                error: 'Dados insuficientes',
                message: 'Forneça as violações ou realize uma análise completa primeiro'
            });
        }
        
        const corrections = tempController.collectCorrections(normalization, acid, security, performance);
        
        res.json({
            success: true,
            corrections: corrections,
            summary: {
                total: corrections.length,
                bySeverity: {
                    critical: corrections.filter(c => c.severity === 'CRITICAL').length,
                    high: corrections.filter(c => c.severity === 'HIGH').length,
                    medium: corrections.filter(c => c.severity === 'MEDIUM').length,
                    low: corrections.filter(c => c.severity === 'LOW').length
                }
            }
        });
    } catch (error) {
        console.error('Erro na rota /corrections:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   DELETE /api/analysis/clear
 * @desc    Limpa o resultado da análise da sessão
 * @access  Public
 */
router.delete('/clear', (req, res) => {
    try {
        delete req.session.analysisResults;
        
        res.json({
            success: true,
            message: 'Análise removida da sessão com sucesso'
        });
    } catch (error) {
        console.error('Erro na rota /clear:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   GET /api/analysis/status
 * @desc    Verifica se há análise disponível
 * @access  Public
 */
router.get('/status', (req, res) => {
    try {
        const hasAnalysis = !!req.session.analysisResults;
        const analysisDate = req.session.analysisResults?.analyzedAt || null;
        
        res.json({
            success: true,
            hasAnalysis: hasAnalysis,
            analyzedAt: analysisDate,
            message: hasAnalysis ? 'Análise disponível' : 'Nenhuma análise encontrada'
        });
    } catch (error) {
        console.error('Erro na rota /status:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/*nova rota para importar sql */
/**
 * @route   POST /api/analysis/upload-sql
 * @desc    Analisa arquivo SQL enviado
 * @access  Public
 * @body    { sqlContent: "CREATE TABLE..." }
 */
router.post('/upload-sql', async (req, res) => {
    try {
        const { sqlContent } = req.body;
        
        if (!sqlContent) {
            return res.status(400).json({
                success: false,
                error: 'Nenhum conteúdo SQL fornecido'
            });
        }
        
        // Extrair estrutura do SQL
        const tables = parseSQLStructure(sqlContent);
        
        if (tables.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Nenhuma tabela encontrada no arquivo SQL',
                message: 'Verifique se o arquivo contém instruções CREATE TABLE'
            });
        }
        
        // Criar metadados a partir do SQL
        const metadata = {
            tables: tables,
            stats: {
                totalTables: tables.length,
                totalColumns: tables.reduce((sum, t) => sum + t.columns.length, 0),
                totalPrimaryKeys: tables.filter(t => t.primaryKeys && t.primaryKeys.length > 0).length,
                totalForeignKeys: tables.reduce((sum, t) => sum + (t.foreignKeys?.length || 0), 0)
            },
            source: 'sql_file',
            fileName: req.body.fileName || 'unknown.sql',
            analyzedAt: new Date()
        };
        
        // Realizar análises
        const NormalizationService = require('../services/NormalizationService');
        const AcidService = require('../services/AcidService');
        const DiagramService = require('../services/DiagramService');
        
        const normalizationResults = await NormalizationService.analyze(tables);
        const acidResults = await AcidService.analyze(metadata, 'postgresql'); // Assume PostgreSQL como padrão
        const diagrams = DiagramService.generate(tables);
        
        // Gerar correções
        const corrections = generateCorrectionsFromSQL(normalizationResults, tables);
        
        // Calcular scores
        const overallScore = calculateOverallScore(normalizationResults, acidResults);
        
        const analysisResult = {
            metadata: {
                database: 'SQL File Import',
                type: 'sql_file',
                source: metadata.fileName,
                totalTables: metadata.stats.totalTables,
                totalColumns: metadata.stats.totalColumns,
                totalRelations: metadata.stats.totalForeignKeys
            },
            normalization: {
                forms: normalizationResults,
                score: calculateNormalizationScore(normalizationResults),
                report: { summary: { forms: [] } }
            },
            acid: acidResults,
            security: {
                score: 50,
                grade: 'C',
                sslConfigured: false,
                strongPasswords: false,
                auditLogs: false,
                leastPrivilege: false,
                encryption: false,
                recommendations: ['Análise de segurança limitada para arquivo SQL']
            },
            performance: {
                score: 50,
                indexes: false,
                partitioning: false,
                queryCache: false,
                connectionPool: false,
                recommendations: ['Análise de performance limitada para arquivo SQL']
            },
            diagrams: diagrams,
            corrections: corrections,
            tables: tables,
            overallScore: overallScore,
            summary: {
                totalTables: metadata.stats.totalTables,
                totalColumns: metadata.stats.totalColumns,
                totalRelations: metadata.stats.totalForeignKeys,
                totalIssues: corrections.length,
                criticalIssues: corrections.filter(c => c.severity === 'CRITICAL').length,
                highIssues: corrections.filter(c => c.severity === 'HIGH').length
            },
            analyzedAt: new Date(),
            source: 'sql_file'
        };
        
        res.json({
            success: true,
            analysis: analysisResult,
            message: `Arquivo SQL analisado com sucesso! Encontradas ${tables.length} tabelas.`
        });
        
    } catch (error) {
        console.error('Erro na análise do SQL:', error);
        res.status(500).json({
            success: false,
            error: 'Erro ao analisar arquivo SQL',
            message: error.message
        });
    }
});

/**
 * Parseia estrutura SQL para extrair tabelas
 */
// function parseSQLStructure(sqlContent) {
//     const tables = [];
    
//     // Regex para encontrar CREATE TABLE
//     const createTableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)\s*\(([^;]+)\)/gi;
//     let match;
    
//     while ((match = createTableRegex.exec(sqlContent)) !== null) {
//         const tableName = match[1];
//         const columnsDef = match[2];
        
//         // Extrair colunas
//         const columns = [];
//         const primaryKeys = [];
//         const foreignKeys = [];
        
//         // Regex para colunas
//         const columnRegex = /(\w+)\s+(\w+(?:\([^)]+\))?)(?:\s+(?:NOT\s+NULL))?(?:\s+DEFAULT\s+[^,]+)?(?:\s+PRIMARY\s+KEY)?/gi;
//         let colMatch;
        
//         while ((colMatch = columnRegex.exec(columnsDef)) !== null) {
//             const columnName = colMatch[1];
//             const dataType = colMatch[2];
            
//             columns.push({
//                 column_name: columnName,
//                 data_type: dataType,
//                 is_nullable: 'YES',
//                 column_default: null
//             });
            
//             // Verificar se é PRIMARY KEY inline
//             if (columnsDef.match(new RegExp(`${columnName}\\s+\\w+\\s+PRIMARY\\s+KEY`, 'i'))) {
//                 primaryKeys.push(columnName);
//             }
//         }
        
//         // Extrair PRIMARY KEY constraint
//         const pkConstraintRegex = /PRIMARY\s+KEY\s*\(([^)]+)\)/i;
//         const pkMatch = pkConstraintRegex.exec(columnsDef);
//         if (pkMatch) {
//             const pkColumns = pkMatch[1].split(',').map(c => c.trim());
//             pkColumns.forEach(pk => primaryKeys.push(pk));
//         }
        
//         // Extrair FOREIGN KEY constraints
//         const fkRegex = /FOREIGN\s+KEY\s*\((\w+)\)\s*REFERENCES\s*(\w+)\s*\((\w+)\)/gi;
//         let fkMatch;
//         while ((fkMatch = fkRegex.exec(columnsDef)) !== null) {
//             foreignKeys.push({
//                 column_name: fkMatch[1],
//                 foreign_table_name: fkMatch[2],
//                 foreign_column_name: fkMatch[3]
//             });
//         }
        
//         tables.push({
//             name: tableName,
//             columns: columns,
//             primaryKeys: [...new Set(primaryKeys)], // Remove duplicatas
//             foreignKeys: foreignKeys,
//             columnCount: columns.length,
//             hasPrimaryKey: primaryKeys.length > 0,
//             hasForeignKeys: foreignKeys.length > 0
//         });
//     }
    
//     return tables;
// }

/**
 * Parseia estrutura SQL para extrair tabelas com suporte a múltiplos bancos
 * @param {string} sqlContent - Conteúdo do arquivo SQL
 * @param {string} dbType - Tipo do banco (mysql, postgresql, sqlserver, oracle)
 */
function parseSQLStructure(sqlContent, dbType = 'auto') {
    const tables = [];
    
    // Detectar tipo do banco se for 'auto'
    const detectedType = detectDatabaseType(sqlContent);
    const actualType = dbType === 'auto' ? detectedType : dbType;
    
    console.log(`📊 Detectando tipo de banco: ${actualType}`);
    
    // Regex para encontrar CREATE TABLE (mais flexível)
    const createTableRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:`?(\w+)`?)\s*\(([^;]+)\)/gi;
    let match;
    
    while ((match = createTableRegex.exec(sqlContent)) !== null) {
        const tableName = match[1];
        const columnsDef = match[2];
        
        console.log(`📋 Processando tabela: ${tableName}`);
        
        // Extrair colunas e constraints
        const columns = [];
        const primaryKeys = [];
        const foreignKeys = [];
        
        // Dividir definições (respeitando parênteses internos)
        const definitions = splitDefinitions(columnsDef);
        
        for (const def of definitions) {
            const trimmedDef = def.trim();
            
            // Verificar se é PRIMARY KEY constraint
            if (trimmedDef.toUpperCase().startsWith('PRIMARY KEY')) {
                const pkMatch = trimmedDef.match(/PRIMARY\s+KEY\s*\(([^)]+)\)/i);
                if (pkMatch) {
                    const pkColumns = pkMatch[1].split(',').map(c => c.trim().replace(/`/g, ''));
                    pkColumns.forEach(pk => primaryKeys.push(pk));
                }
                continue;
            }
            
            // Verificar se é FOREIGN KEY constraint
            if (trimmedDef.toUpperCase().startsWith('FOREIGN KEY')) {
                const fkMatch = trimmedDef.match(/FOREIGN\s+KEY\s*\((\w+)\)\s*REFERENCES\s*(\w+)\s*\((\w+)\)/i);
                if (fkMatch) {
                    foreignKeys.push({
                        column_name: fkMatch[1],
                        foreign_table_name: fkMatch[2],
                        foreign_column_name: fkMatch[3]
                    });
                }
                continue;
            }
            
            // Verificar se é UNIQUE constraint
            if (trimmedDef.toUpperCase().startsWith('UNIQUE')) {
                // Pular por enquanto
                continue;
            }
            
            // É uma definição de coluna
            const columnDef = parseColumnDefinition(trimmedDef, actualType);
            if (columnDef) {
                columns.push(columnDef);
                
                // Verificar PRIMARY KEY inline (MySQL: `id INT PRIMARY KEY`)
                if (trimmedDef.toUpperCase().includes('PRIMARY KEY')) {
                    primaryKeys.push(columnDef.column_name);
                }
            }
        }
        
        tables.push({
            name: tableName,
            columns: columns,
            primaryKeys: [...new Set(primaryKeys)],
            foreignKeys: foreignKeys,
            columnCount: columns.length,
            hasPrimaryKey: primaryKeys.length > 0,
            hasForeignKeys: foreignKeys.length > 0,
            dbType: actualType
        });
    }
    
    return tables;
}

/**
 * Detecta o tipo do banco baseado no conteúdo SQL
 * @param {string} sqlContent - Conteúdo SQL
 * @returns {string} Tipo do banco
 */
function detectDatabaseType(sqlContent) {
    const content = sqlContent.toUpperCase();
    
    // MySQL
    if (content.includes('AUTO_INCREMENT') ||
        content.includes('ENGINE=INNODB') ||
        content.includes('`') && content.includes('AUTO_INCREMENT')) {
        return 'mysql';
    }
    
    // PostgreSQL
    if (content.includes('SERIAL') ||
        content.includes('BIGSERIAL') ||
        content.includes('RETURNING') ||
        content.includes('NOW()')) {
        return 'postgresql';
    }
    
    // SQL Server
    if (content.includes('IDENTITY(1,1)') ||
        content.includes('TOP ') ||
        content.includes('GO') ||
        content.includes('NVARCHAR')) {
        return 'sqlserver';
    }
    
    // Oracle
    if (content.includes('NUMBER') && content.includes('VARCHAR2') ||
        content.includes('SEQUENCE') ||
        content.includes('SYSDATE')) {
        return 'oracle';
    }
    
    // Padrão: PostgreSQL
    return 'postgresql';
}

/**
 * Divide as definições do CREATE TABLE respeitando parênteses
 * @param {string} columnsDef - Definição das colunas
 * @returns {array} Lista de definições
 */
function splitDefinitions(columnsDef) {
    const definitions = [];
    let current = '';
    let parenCount = 0;
    
    for (let i = 0; i < columnsDef.length; i++) {
        const char = columnsDef[i];
        
        if (char === '(') {
            parenCount++;
            current += char;
        } else if (char === ')') {
            parenCount--;
            current += char;
        } else if (char === ',' && parenCount === 0) {
            definitions.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    
    if (current.trim()) {
        definitions.push(current);
    }
    
    return definitions;
}

/**
 * Analisa definição de coluna
 * @param {string} definition - Definição da coluna
 * @param {string} dbType - Tipo do banco
 * @returns {object} Objeto da coluna
 */
function parseColumnDefinition(definition, dbType) {
    // Remover backticks e aspas
    let cleanDef = definition.replace(/`/g, '').replace(/"/g, '');
    
    // Extrair nome da coluna
    const columnMatch = cleanDef.match(/^(\w+)\s+/);
    if (!columnMatch) return null;
    
    const columnName = columnMatch[1];
    
    // Extrair tipo de dados
    let typeMatch = cleanDef.match(/\w+\s+(\w+(?:\([^)]+\))?)\s*/i);
    let dataType = typeMatch ? typeMatch[1] : 'VARCHAR';
    
    // Normalizar tipo de dados
    dataType = normalizeDataType(dataType, dbType);
    
    // Verificar NULLABLE
    const isNullable = !cleanDef.toUpperCase().includes('NOT NULL');
    
    // Verificar DEFAULT
    let defaultValue = null;
    const defaultMatch = cleanDef.match(/DEFAULT\s+([^,\s]+)/i);
    if (defaultMatch) {
        defaultValue = defaultMatch[1];
    }
    
    // Verificar se é chave primária inline
    const isPrimaryKey = cleanDef.toUpperCase().includes('PRIMARY KEY');
    
    // Verificar se é AUTO_INCREMENT/IDENTITY/SERIAL
    const isAutoIncrement = 
        cleanDef.toUpperCase().includes('AUTO_INCREMENT') ||
        cleanDef.toUpperCase().includes('SERIAL') ||
        cleanDef.toUpperCase().includes('IDENTITY');
    
    return {
        column_name: columnName,
        data_type: dataType,
        is_nullable: isNullable ? 'YES' : 'NO',
        column_default: defaultValue,
        is_primary_key: isPrimaryKey,
        is_auto_increment: isAutoIncrement
    };
}

/**
 * Normaliza tipo de dados
 * @param {string} dataType - Tipo original
 * @param {string} dbType - Tipo do banco
 * @returns {string} Tipo normalizado
 */
function normalizeDataType(dataType, dbType) {
    const upperType = dataType.toUpperCase();
    
    // Mapeamento para tipo genérico
    if (upperType.includes('INT') || upperType === 'SERIAL' || upperType === 'BIGSERIAL') {
        return 'INTEGER';
    }
    if (upperType.includes('VARCHAR') || upperType === 'TEXT' || upperType === 'CHAR') {
        return 'VARCHAR';
    }
    if (upperType.includes('DECIMAL') || upperType.includes('NUMERIC') || upperType === 'FLOAT') {
        return 'DECIMAL';
    }
    if (upperType.includes('DATE') || upperType.includes('TIME') || upperType.includes('TIMESTAMP')) {
        return 'DATETIME';
    }
    if (upperType === 'BOOLEAN' || upperType === 'BOOL') {
        return 'BOOLEAN';
    }
    
    return dataType;
}

/**
 * Gera script de correção específico para o tipo de banco
 * @param {string} tableName - Nome da tabela
 * @param {string} dbType - Tipo do banco
 * @returns {string} Script de correção
 */
function generatePrimaryKeyScript(tableName, dbType) {
    switch(dbType) {
        case 'mysql':
            return `-- Adicionar chave primária na tabela ${tableName} (MySQL)
ALTER TABLE \`${tableName}\` ADD COLUMN id INT PRIMARY KEY AUTO_INCREMENT FIRST;`;
            
        case 'postgresql':
            return `-- Adicionar chave primária na tabela ${tableName} (PostgreSQL)
ALTER TABLE "${tableName}" ADD COLUMN id SERIAL PRIMARY KEY;`;
            
        case 'sqlserver':
            return `-- Adicionar chave primária na tabela ${tableName} (SQL Server)
ALTER TABLE [${tableName}] ADD id INT IDENTITY(1,1) PRIMARY KEY;`;
            
        case 'oracle':
            return `-- Adicionar chave primária na tabela ${tableName} (Oracle)
ALTER TABLE "${tableName}" ADD (
    id NUMBER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY
);`;
            
        default:
            return `-- Adicionar chave primária na tabela ${tableName}
ALTER TABLE ${tableName} ADD COLUMN id SERIAL PRIMARY KEY;`;
    }
}

/**
 * Gera correções a partir da análise SQL
 */
function generateCorrectionsFromSQL(normalizationResults, tables) {
    const corrections = [];
    
    Object.keys(normalizationResults).forEach(formKey => {
        const form = normalizationResults[formKey];
        if (form.violations && form.violations.length > 0) {
            form.violations.forEach(violation => {
                corrections.push({
                    category: 'Normalization',
                    form: formKey.toUpperCase(),
                    title: `Violação de ${formKey.toUpperCase()}`,
                    description: violation.issue,
                    table: violation.table,
                    severity: getSeverityFromForm(formKey),
                    script: violation.correction || generateGenericCorrection(violation),
                    priority: getPriorityFromForm(formKey)
                });
            });
        }
    });
    
    // Verificar tabelas sem chave primária
    tables.forEach(table => {
        if (!table.hasPrimaryKey) {
            corrections.push({
                category: 'Integrity',
                title: 'Tabela sem Chave Primária',
                description: `A tabela "${table.name}" não possui chave primária definida`,
                table: table.name,
                severity: 'CRITICAL',
                script: `-- Adicionar chave primária na tabela ${table.name}\nALTER TABLE ${table.name} ADD COLUMN id SERIAL PRIMARY KEY;`,
                priority: 1
            });
        }
    });
    
    return corrections.sort((a, b) => a.priority - b.priority);
}

function getSeverityFromForm(formKey) {
    const severities = {
        firstNormalForm: 'HIGH',
        secondNormalForm: 'HIGH',
        thirdNormalForm: 'MEDIUM',
        fourthNormalForm: 'MEDIUM',
        fifthNormalForm: 'LOW',
        sixthNormalForm: 'LOW',
        seventhNormalForm: 'LOW',
        eighthNormalForm: 'LOW'
    };
    return severities[formKey] || 'MEDIUM';
}

function getPriorityFromForm(formKey) {
    const priorities = {
        firstNormalForm: 1,
        secondNormalForm: 1,
        thirdNormalForm: 2,
        fourthNormalForm: 2,
        fifthNormalForm: 3,
        sixthNormalForm: 3,
        seventhNormalForm: 4,
        eighthNormalForm: 4
    };
    return priorities[formKey] || 3;
}

function generateGenericCorrection(violation) {
    return `-- Correção para ${violation.issue}\n-- Revise a estrutura da tabela ${violation.table}\n-- Consulte a documentação para detalhes`;
}

function calculateNormalizationScore(normalization) {
    let score = 0;
    const forms = ['firstNormalForm', 'secondNormalForm', 'thirdNormalForm', 
                   'fourthNormalForm', 'fifthNormalForm', 'sixthNormalForm',
                   'seventhNormalForm', 'eighthNormalForm'];
    
    forms.forEach(form => {
        if (normalization[form]?.passed) {
            score += 12.5;
        }
    });
    
    return { percentage: score, maxScore: 100 };
}

function calculateOverallScore(normalization, acid) {
    const normScore = calculateNormalizationScore(normalization);
    const acidScore = { percentage: 70 }; // Score padrão para SQL
    
    const total = (normScore.percentage * 0.4) + (acidScore.percentage * 0.25) + (50 * 0.2) + (50 * 0.15);
    
    return {
        score: total.toFixed(1),
        grade: getGrade(total),
        color: getColor(total)
    };
}

function getGrade(score) {
    if (score >= 90) return 'A+';
    if (score >= 80) return 'A';
    if (score >= 70) return 'B+';
    if (score >= 60) return 'B';
    if (score >= 50) return 'C';
    if (score >= 40) return 'D';
    return 'F';
}

function getColor(score) {
    if (score >= 80) return '#28a745';
    if (score >= 60) return '#ffc107';
    if (score >= 40) return '#fd7e14';
    return '#dc3545';
}

module.exports = router;