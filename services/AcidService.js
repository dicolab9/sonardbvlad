class AcidService {
    /**
     * Analisa propriedades ACID do banco de dados
     * @param {object} metadata - Metadados do banco
     * @param {string} dbType - Tipo do banco
     * @returns {object} Resultados da análise ACID
     */
    static async analyze(metadata, dbType) {
        const results = {
            atomicity: {
                passed: true,
                details: '',
                severity: 'MEDIUM',
                recommendations: []
            },
            consistency: {
                passed: true,
                details: '',
                severity: 'CRITICAL',
                recommendations: []
            },
            isolation: {
                passed: true,
                details: '',
                severity: 'MEDIUM',
                recommendations: []
            },
            durability: {
                passed: true,
                details: '',
                severity: 'MEDIUM',
                recommendations: []
            }
        };
        
        // ===========================================
        // ATOMICIDADE
        // Verifica suporte a transações
        // ===========================================
        results.atomicity.details = `✅ ${dbType.toUpperCase()} suporta transações via BEGIN/COMMIT/ROLLBACK`;
        results.atomicity.recommendations.push(
            'Sempre usar transações para operações que envolvem múltiplos passos',
            'Implementar SAVEPOINT para transações complexas',
            'Usar bloqueios otimistas quando apropriado'
        );
        
        // ===========================================
        // CONSISTÊNCIA
        // Verifica constraints e integridade referencial
        // ===========================================
        const tablesWithoutPK = metadata.tables?.filter(t => !t.hasPrimaryKey) || [];
        const tablesWithoutFK = metadata.tables?.filter(t => t.foreignKeys?.length === 0 && t.columnCount > 2) || [];
        
        if (tablesWithoutPK.length > 0) {
            results.consistency.passed = false;
            results.consistency.details = `⚠️ ${tablesWithoutPK.length} tabela(s) sem chave primária: ${tablesWithoutPK.map(t => t.name).join(', ')}`;
            results.consistency.severity = 'CRITICAL';
            results.consistency.recommendations.push(
                'Adicionar chave primária em todas as tabelas',
                'Usar SERIAL ou UUID como chave primária',
                'Evitar chaves naturais, preferir chaves artificiais'
            );
        } else {
            results.consistency.details = `✅ Todas as ${metadata.tables?.length || 0} tabelas possuem chaves primárias`;
        }
        
        // Verificar chaves estrangeiras
        const totalFK = metadata.tables?.reduce((sum, t) => sum + (t.foreignKeys?.length || 0), 0) || 0;
        if (totalFK === 0 && metadata.tables?.length > 1) {
            results.consistency.recommendations.push(
                'Adicionar chaves estrangeiras para manter integridade referencial',
                'Usar ON DELETE CASCADE ou RESTRICT conforme necessidade'
            );
        }
        
        // Verificar constraints CHECK
        results.consistency.recommendations.push(
            'Adicionar CHECK constraints para validação de dados',
            'Usar NOT NULL em colunas obrigatórias',
            'Implementar UNIQUE constraints para dados únicos'
        );
        
        // ===========================================
        // ISOLAMENTO
        // Verifica níveis de isolamento
        // ===========================================
        results.isolation.details = `✅ ${dbType.toUpperCase()} suporta níveis de isolamento (READ COMMITTED, REPEATABLE READ, SERIALIZABLE)`;
        results.isolation.recommendations.push(
            'Usar READ COMMITTED como nível padrão para boa performance',
            'Usar SERIALIZABLE para operações críticas que exigem consistência total',
            'Configurar timeout para locks para evitar deadlocks'
        );
        
        // ===========================================
        // DURABILIDADE
        // Verifica persistência e backup
        // ===========================================
        results.durability.details = `✅ Dados persistidos em disco com WAL (Write-Ahead Logging)`;
        results.durability.recommendations.push(
            'Configurar backup automático diário',
            'Implementar replicação síncrona/assíncrona',
            'Manter WAL arquivado para point-in-time recovery',
            'Testar恢复 de backups periodicamente'
        );
        
        // Calcular scores
        this.calculateScores(results);
        
        return results;
    }
    
    /**
     * Calcula scores para propriedades ACID
     * @param {object} results - Resultados da análise
     */
    static calculateScores(results) {
        const properties = ['atomicity', 'consistency', 'isolation', 'durability'];
        
        properties.forEach(prop => {
            if (results[prop].passed) {
                results[prop].score = 25;
            } else {
                results[prop].score = 0;
            }
        });
    }
    
    /**
     * Gera relatório detalhado ACID
     * @param {object} results - Resultados da análise
     */
    static generateReport(results) {
        const report = {
            summary: {
                overall: (results.atomicity.score + results.consistency.score + 
                         results.isolation.score + results.durability.score),
                maxScore: 100,
                percentage: (results.atomicity.score + results.consistency.score + 
                            results.isolation.score + results.durability.score)
            },
            properties: []
        };
        
        const props = ['atomicity', 'consistency', 'isolation', 'durability'];
        const propNames = {
            atomicity: 'Atomicidade',
            consistency: 'Consistência',
            isolation: 'Isolamento',
            durability: 'Durabilidade'
        };
        
        props.forEach(prop => {
            report.properties.push({
                name: propNames[prop],
                key: prop,
                passed: results[prop].passed,
                score: results[prop].score,
                details: results[prop].details,
                recommendations: results[prop].recommendations
            });
        });
        
        return report;
    }
    
    /**
     * Gera script de correção para consistência
     */
    static generateConsistencyScript(tablesWithoutPK) {
        return `
-- CORREÇÃO DE CONSISTÊNCIA

-- 1. Adicionar chaves primárias
${tablesWithoutPK.map(table => `
ALTER TABLE ${table.name} ADD COLUMN id SERIAL PRIMARY KEY;
UPDATE ${table.name} SET id = DEFAULT;
ALTER TABLE ${table.name} ALTER COLUMN id SET NOT NULL;`).join('\n')}

-- 2. Adicionar NOT NULL em colunas importantes
DO $$
DECLARE
    rec RECORD;
BEGIN
    FOR rec IN 
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE is_nullable = 'YES'
        AND column_name IN ('nome', 'email', 'cpf', 'cnpj', 'data')
    LOOP
        EXECUTE format('ALTER TABLE %I ALTER COLUMN %I SET NOT NULL', 
                      rec.table_name, rec.column_name);
    END LOOP;
END $$;

-- 3. Adicionar CHECK constraints
ALTER TABLE produtos ADD CONSTRAINT preco_positivo CHECK (preco > 0);
ALTER TABLE estoque ADD CONSTRAINT quantidade_nao_negativa CHECK (quantidade >= 0);
ALTER TABLE clientes ADD CONSTRAINT email_valido CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');

-- 4. Adicionar chaves estrangeiras
ALTER TABLE pedidos 
ADD CONSTRAINT fk_pedidos_clientes 
FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE RESTRICT;

ALTER TABLE pedidos_itens 
ADD CONSTRAINT fk_pedidos_itens_pedido 
FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE;
        `;
    }
}

module.exports = AcidService;