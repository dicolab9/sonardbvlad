const DatabaseConfig = require('../config/database');
const AnalysisModel = require('../models/AnalysisModel');
const NormalizationModel = require('../models/NormalizationModel');
const AcidModel = require('../models/AcidModel');
const DatabaseService = require('../services/DatabaseService');
const NormalizationService = require('../services/NormalizationService');
const AcidService = require('../services/AcidService');
const DiagramService = require('../services/DiagramService');

class AnalysisController {
    constructor() {
        this.analysisModel = new AnalysisModel();
        this.normalizationModel = new NormalizationModel();
        this.acidModel = new AcidModel();
    }
    
    /**
     * Realiza análise completa do banco de dados
     */
    async analyzeDatabase(req, res) {
        const startTime = Date.now();
        
        try {
            const config = req.body;
            const sessionConfig = req.session.connectionConfig;
            
            // Usar configuração da sessão ou do body
            const connectionConfig = config.type ? config : sessionConfig;
            
            if (!connectionConfig) {
                return res.status(400).json({
                    success: false,
                    error: 'Nenhuma configuração de conexão fornecida',
                    message: 'Por favor, configure a conexão primeiro'
                });
            }
            
            // 1. Extrair metadados do banco
            console.log('📊 Extraindo metadados do banco...');
            const metadata = await DatabaseService.extractMetadata(connectionConfig);
            
            if (!metadata.tables || metadata.tables.length === 0) {
                return res.status(404).json({
                    success: false,
                    error: 'Nenhuma tabela encontrada',
                    message: 'O banco de dados não contém tabelas ou o usuário não tem permissão'
                });
            }
            
            // 2. Analisar normalização (1FN a 8FN)
            console.log('📐 Analisando normalização...');
            const normalizationResults = await NormalizationService.analyze(metadata.tables);
            const normalizationScore = this.normalizationModel.calculateScore(normalizationResults);
            
            // 3. Analisar ACID
            console.log('⚡ Analisando propriedades ACID...');
            const acidResults = await AcidService.analyze(metadata, connectionConfig.type);
            const acidScore = this.acidModel.calculateScore(acidResults);
            
            // 4. Analisar segurança
            console.log('🔒 Analisando segurança...');
            const securityResults = await DatabaseService.checkSecurity(metadata, connectionConfig);
            
            // 5. Analisar performance
            console.log('🚀 Analisando performance...');
            const performanceResults = await DatabaseService.checkPerformance(metadata, connectionConfig);
            
            // 6. Gerar diagramas
            console.log('📈 Gerando diagramas...');
            const diagrams = DiagramService.generate(metadata.tables);
            
            // 7. Coletar todas as correções
            console.log('🛠️ Gerando scripts de correção...');
            const corrections = this.collectCorrections(normalizationResults, acidResults, securityResults, performanceResults);
            
            // 8. Montar resultado completo
            const analysisResult = {
                metadata: {
                    database: connectionConfig.database,
                    type: connectionConfig.type,
                    host: connectionConfig.host,
                    totalTables: metadata.tables.length,
                    totalColumns: metadata.tables.reduce((sum, t) => sum + (t.columns?.length || 0), 0),
                    totalRelations: metadata.tables.reduce((sum, t) => sum + (t.foreignKeys?.length || 0), 0)
                },
                normalization: {
                    forms: normalizationResults,
                    score: normalizationScore,
                    report: this.normalizationModel.generateReport(normalizationResults)
                },
                acid: {
                    properties: acidResults,
                    score: acidScore,
                    report: this.acidModel.generateReport(acidResults)
                },
                security: securityResults,
                performance: performanceResults,
                diagrams: diagrams,
                corrections: corrections,
                tables: metadata.tables,
                analysisTime: `${Date.now() - startTime}ms`,
                analyzedAt: new Date()
            };
            
            // Calcular score geral
            const overallScore = this.analysisModel.calculateOverallScore(analysisResult);
            analysisResult.overallScore = overallScore;
            analysisResult.summary = this.analysisModel.generateSummary(analysisResult);
            
            // Salvar na sessão
            this.analysisModel.storeAnalysis(req.session, analysisResult);
            
            console.log(`✅ Análise concluída em ${analysisResult.analysisTime}`);
            
            res.json({
                success: true,
                analysis: analysisResult
            });
            
        } catch (error) {
            console.error('❌ Erro na análise:', error);
            res.status(500).json({
                success: false,
                error: 'Falha na análise',
                message: error.message,
                stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
            });
        }
    }
    
    /**
     * Coleta todos os scripts de correção
     */
    collectCorrections(normalization, acid, security, performance) {
        const corrections = [];
        if (normalization) {
        // Correções de normalização
        Object.keys(normalization).forEach(formKey => {
            const form = normalization[formKey];
            if (form && form.violations && Array.isArray(form.violations) && form.violations.length > 0) {
                form.violations.forEach(violation => {
                    corrections.push({
                        category: 'Normalization',
                        form: formKey.toUpperCase(),
                        title: `Violação de ${formKey.toUpperCase()}`,
                        description: violation.issue || 'Violação de normalização identificada',
                        table: violation.table || 'desconhecida',
                        severity: this.getSeverity(formKey),
                        script: this.getNormalizationScript(formKey, violation),
                        priority: this.getPriority(formKey)
                    });
                });
            }
        });
    }
        
        // Correções ACID
        if (acid && acid.consistency && !acid.consistency.passed) {
            corrections.push({
                category: 'ACID',
                form: 'Consistency',
                title: 'Falta de consistência referencial',
                description: acid.consistency.details,
                severity: 'CRITICAL',
                script: this.acidModel.generateConsistencyScript(),
                priority: 1
            });
        }
        
        if (acid.isolation && !acid.isolation.passed) {
            corrections.push({
                category: 'ACID',
                form: 'Isolation',
                title: 'Isolamento inadequado',
                description: 'Configure níveis de isolamento apropriados',
                severity: 'HIGH',
                script: this.acidModel.generateIsolationScript('postgresql'),
                priority: 2
            });
        }
        
        // Correções de segurança
        if (!security.sslConfigured) {
            corrections.push({
                category: 'Security',
                title: 'SSL/TLS não configurado',
                description: 'Conexões não estão criptografadas',
                severity: 'HIGH',
                script: this.generateSSLScript(),
                priority: 2
            });
        }
        
        if (!security.auditLogs) {
            corrections.push({
                category: 'Security',
                title: 'Auditoria desabilitada',
                description: 'Não há registro de alterações',
                severity: 'MEDIUM',
                script: this.generateAuditScript(),
                priority: 3
            });
        }
        
        // Correções de performance
        if (!performance.indexes) {
            corrections.push({
                category: 'Performance',
                title: 'Falta de índices',
                description: 'Consultas podem estar lentas',
                severity: 'MEDIUM',
                script: this.generateIndexScript(),
                priority: 3
            });
        }
        
        return corrections.sort((a, b) => a.priority - b.priority);
    }
    
    getSeverity(formKey) {
        const severities = {
            'firstNormalForm': 'HIGH',
            'secondNormalForm': 'HIGH',
            'thirdNormalForm': 'MEDIUM',
            'fourthNormalForm': 'MEDIUM',
            'fifthNormalForm': 'LOW',
            'sixthNormalForm': 'LOW',
            'seventhNormalForm': 'LOW',
            'eighthNormalForm': 'LOW'
        };
        return severities[formKey] || 'MEDIUM';
    }
    
    getPriority(formKey) {
        const priorities = {
            'firstNormalForm': 1,
            'secondNormalForm': 1,
            'thirdNormalForm': 2,
            'fourthNormalForm': 2,
            'fifthNormalForm': 3,
            'sixthNormalForm': 3,
            'seventhNormalForm': 4,
            'eighthNormalForm': 4
        };
        return priorities[formKey] || 3;
    }
    
    getNormalizationScript(formKey, violation) {
        // CORREÇÃO: Verificar se violation existe
    if (!violation) {
        return `-- Script de correção para ${formKey} não disponível`;
    }
        try {
        if (formKey === 'firstNormalForm') {
            return this.normalizationModel.generateCorrectionScript1FN(violation);
        } else if (formKey === 'secondNormalForm') {
            return this.normalizationModel.generateCorrectionScript2FN(violation);
        } else if (formKey === 'thirdNormalForm') {
            return this.normalizationModel.generateCorrectionScript3FN(violation);
        }
        return `-- Script de correção para ${formKey} não implementado automaticamente\n-- Consulte a documentação para mais detalhes`;
    } catch (error) {
        console.error(`Erro ao gerar script para ${formKey}:`, error);
        return `-- Erro ao gerar script de correção para ${formKey}\n-- Por favor, verifique a estrutura da tabela manualmente`;
    }
    }
    
    generateSSLScript() {
        return `-- HABILITAR SSL/TLS NO POSTGRESQL

-- 1. Gerar certificado SSL
openssl req -new -text -nodes -subj "/CN=localhost" -out server.req
openssl rsa -in privkey.pem -out server.key
openssl req -x509 -in server.req -text -key server.key -out server.crt

-- 2. Mover certificados para diretório do PostgreSQL
sudo cp server.crt /etc/postgresql/*/main/
sudo cp server.key /etc/postgresql/*/main/
sudo chmod 600 /etc/postgresql/*/main/server.key
sudo chown postgres:postgres /etc/postgresql/*/main/server.*

-- 3. Configurar postgresql.conf
echo "ssl = on" >> /etc/postgresql/*/main/postgresql.conf
echo "ssl_cert_file = 'server.crt'" >> /etc/postgresql/*/main/postgresql.conf
echo "ssl_key_file = 'server.key'" >> /etc/postgresql/*/main/postgresql.conf

-- 4. Configurar pg_hba.conf
echo "hostssl all all 0.0.0.0/0 md5" >> /etc/postgresql/*/main/pg_hba.conf

-- 5. Reiniciar PostgreSQL
sudo systemctl restart postgresql`;
    }
    
    generateAuditScript() {
        return `-- IMPLEMENTAR AUDITORIA

-- 1. Criar schema para auditoria
CREATE SCHEMA IF NOT EXISTS audit;

-- 2. Criar tabela de log
CREATE TABLE audit.log_auditoria (
    log_id BIGSERIAL PRIMARY KEY,
    schema_name TEXT,
    table_name TEXT,
    operation TEXT,
    old_data JSONB,
    new_data JSONB,
    user_name TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Criar função de auditoria
CREATE OR REPLACE FUNCTION audit.audit_trigger_function()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO audit.log_auditoria (
        schema_name,
        table_name,
        operation,
        old_data,
        new_data,
        user_name
    ) VALUES (
        TG_TABLE_SCHEMA,
        TG_TABLE_NAME,
        TG_OP,
        CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN row_to_json(OLD) ELSE NULL END,
        CASE WHEN TG_OP IN ('UPDATE', 'INSERT') THEN row_to_json(NEW) ELSE NULL END,
        current_user
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 4. Aplicar trigger a uma tabela específica
CREATE TRIGGER trg_audit_clientes
    AFTER INSERT OR UPDATE OR DELETE ON clientes
    FOR EACH ROW
    EXECUTE FUNCTION audit.audit_trigger_function();`;
    }
    
    generateIndexScript() {
        return `-- OTIMIZAR COM ÍNDICES

-- 1. Índices para chaves estrangeiras
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pedidos_cliente_id ON pedidos(cliente_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pedidos_itens_pedido_id ON pedidos_itens(pedido_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pedidos_itens_produto_id ON pedidos_itens(produto_id);

-- 2. Índices compostos para consultas frequentes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pedidos_cliente_status ON pedidos(cliente_id, status);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pedidos_data_status ON pedidos(data_pedido, status);

-- 3. Índices parciais
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_pedidos_ativos ON pedidos(data_pedido) 
    WHERE status NOT IN ('ENTREGUE', 'CANCELADO');

-- 4. Índices para busca textual
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_produtos_nome_trgm ON produtos 
    USING gin (nome gin_trgm_ops);

-- 5. Analisar tabelas para atualizar estatísticas
ANALYZE VERBOSE;`;
    }
    
    /**
     * Obtém resultado da análise salva
     */
    getAnalysis(req, res) {
        try {
            const analysis = this.analysisModel.getAnalysis(req.session);
            
            if (!analysis) {
                return res.status(404).json({
                    success: false,
                    error: 'Nenhuma análise encontrada',
                    message: 'Por favor, realize uma análise primeiro'
                });
            }
            
            res.json({
                success: true,
                analysis
            });
            
        } catch (error) {
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }
}

module.exports = AnalysisController;

// const DatabaseService = require('../services/DatabaseService');
// const NormalizationService = require('../services/NormalizationService');
// const AcidService = require('../services/AcidService');
// const DiagramService = require('../services/DiagramService');
// const AnalysisModel = require('../models/AnalysisModel');

// class AnalysisController {
//     async analyzeDatabase(req, res) {
//         try {
//             const { type, host, port, username, password, database, ssl } = req.body;
            
//             // 1. Conectar e extrair metadados
//             const metadata = await DatabaseService.extractMetadata({
//                 type, host, port, username, password, database, ssl
//             });
            
//             // 2. Analisar normalização (1FN a 8FN)
//             const normalizationService = new NormalizationService();
//             const normalizationResults = await normalizationService.analyze(metadata.tables);
            
//             // 3. Analisar ACID
//             const acidService = new AcidService();
//             const acidResults = await acidService.analyze(metadata, type);
            
//             // 4. Analisar segurança
//             const securityResults = await DatabaseService.checkSecurity(metadata);
            
//             // 5. Analisar performance
//             const performanceResults = await DatabaseService.checkPerformance(metadata);
            
//             // 6. Gerar diagramas MER/DER
//             const diagrams = DiagramService.generate(metadata.tables);
            
//             // 7. Gerar sugestões de correção
//             const corrections = this.generateCorrections(normalizationResults, acidResults, securityResults);
            
//             // 8. Calcular score geral
//             const analysisModel = new AnalysisModel(metadata.tables, metadata);
//             analysisModel.normalizationResults = normalizationResults;
//             analysisModel.acidResults = acidResults;
//             analysisModel.securityResults = securityResults;
//             analysisModel.performanceResults = performanceResults;
            
//             const overallScore = analysisModel.generateOverallScore();
            
//             // 9. Montar resposta completa
//             const report = {
//                 summary: {
//                     totalTables: metadata.tables.length,
//                     totalColumns: metadata.tables.reduce((sum, t) => sum + t.columns.length, 0),
//                     totalRelations: metadata.tables.reduce((sum, t) => sum + (t.foreignKeys?.length || 0), 0),
//                     overallScore: overallScore,
//                     analyzedAt: new Date()
//                 },
//                 normalization: normalizationResults,
//                 acid: acidResults,
//                 security: securityResults,
//                 performance: performanceResults,
//                 diagrams: diagrams,
//                 corrections: corrections,
//                 recommendations: this.generateRecommendations(normalizationResults, acidResults)
//             };
            
//             res.json({ success: true, report });
//         } catch (error) {
//             res.status(500).json({ success: false, error: error.message });
//         }
//     }

//     generateCorrections(normalization, acid, security) {
//         const corrections = [];
        
//         // Correções de normalização
//         if (!normalization['1FN']?.passed) {
//             corrections.push({
//                 type: 'Normalization',
//                 level: '1FN',
//                 title: 'Eliminar grupos repetitivos',
//                 description: 'Mova grupos repetitivos para tabelas separadas',
//                 script: normalization['1FN']?.correctionScript,
//                 priority: 'HIGH'
//             });
//         }
        
//         if (!normalization['2FN']?.passed) {
//             corrections.push({
//                 type: 'Normalization',
//                 level: '2FN',
//                 title: 'Remover dependências parciais',
//                 description: 'Divida tabelas com chaves compostas',
//                 script: normalization['2FN']?.correctionScript,
//                 priority: 'HIGH'
//             });
//         }
        
//         if (!normalization['3FN']?.passed) {
//             corrections.push({
//                 type: 'Normalization',
//                 level: '3FN',
//                 title: 'Eliminar dependências transitivas',
//                 description: 'Crie tabelas separadas para atributos transitivos',
//                 script: normalization['3FN']?.correctionScript,
//                 priority: 'MEDIUM'
//             });
//         }
        
//         // Correções ACID
//         if (!acid.consistency.passed) {
//             corrections.push({
//                 type: 'ACID',
//                 level: 'Consistency',
//                 title: 'Adicionar constraints de integridade',
//                 description: acid.consistency.details,
//                 script: this.generateConstraintScript(),
//                 priority: 'CRITICAL'
//             });
//         }
        
//         // Correções de segurança
//         if (!security.sslConfigured) {
//             corrections.push({
//                 type: 'Security',
//                 level: 'SSL/TLS',
//                 title: 'Habilitar SSL/TLS',
//                 description: 'Configure SSL para conexões seguras',
//                 script: this.generateSSLScript(),
//                 priority: 'HIGH'
//             });
//         }
        
//         return corrections;
//     }

//     generateRecommendations(normalization, acid) {
//         const recommendations = [];
        
//         // Recomendações de boas práticas
//         if (normalization['3FN']?.passed && !normalization['4FN']?.passed) {
//             recommendations.push({
//                 category: 'Advanced Normalization',
//                 title: 'Considere 4FN para dependências multivaloradas',
//                 impact: 'Elimina redundâncias em relacionamentos muitos-para-muitos'
//             });
//         }
        
//         if (normalization['6FN']?.passed) {
//             recommendations.push({
//                 category: 'Temporal Data',
//                 title: 'Implementar auditoria temporal',
//                 impact: 'Mantenha histórico completo de alterações'
//             });
//         }
        
//         return recommendations;
//     }

//     generateConstraintScript() {
//         return `-- Adicionar chaves primárias onde faltam
// ALTER TABLE tabela_sem_pk ADD COLUMN id SERIAL PRIMARY KEY;

// -- Adicionar NOT NULL em colunas importantes
// ALTER TABLE tabela ALTER COLUMN coluna SET NOT NULL;

// -- Adicionar CHECK constraints
// ALTER TABLE tabela ADD CONSTRAINT check_valor CHECK (valor > 0);`;
//     }

//     generateSSLScript() {
//         return `-- PostgreSQL SSL Configuration
// -- 1. Generate certificates
// openssl req -new -text -nodes -subj "/CN=localhost" -out server.req
// openssl rsa -in privkey.pem -out server.key
// openssl req -x509 -in server.req -text -key server.key -out server.crt

// -- 2. Configure postgresql.conf
// ssl = on
// ssl_cert_file = 'server.crt'
// ssl_key_file = 'server.key'

// -- 3. Restart PostgreSQL
// sudo systemctl restart postgresql`;
//     }
// }

// module.exports = AnalysisController;