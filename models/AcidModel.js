class AcidModel {
    constructor() {
        this.properties = [
            { name: 'Atomicidade', key: 'atomicity', description: 'Transações são executadas completamente ou não são executadas' },
            { name: 'Consistência', key: 'consistency', description: 'Dados sempre em estado válido após transações' },
            { name: 'Isolamento', key: 'isolation', description: 'Transações concorrentes não interferem entre si' },
            { name: 'Durabilidade', key: 'durability', description: 'Dados persistem mesmo após falhas' }
        ];
    }
    
    /**
     * Cria estrutura de resultados para ACID
     */
    createResultStructure() {
        const result = {};
        this.properties.forEach(prop => {
            result[prop.key] = {
                passed: false,
                details: '',
                severity: 'MEDIUM',
                recommendations: []
            };
        });
        return result;
    }
    
    /**
     * Calcula score ACID
     * @param {object} results - Resultados da análise
     */
    calculateScore(results) {
        let totalScore = 0;
        
        this.properties.forEach(prop => {
            if (results[prop.key]?.passed) {
                totalScore += 25;
            }
        });
        
        return {
            score: totalScore,
            maxScore: 100,
            percentage: totalScore
        };
    }
    
    /**
     * Gera script de correção para consistência
     */
    generateConsistencyScript() {
        return `
-- CORREÇÃO PARA CONSISTÊNCIA DE DADOS

-- 1. Adicionar chaves primárias onde faltam
DO $$
DECLARE
    rec RECORD;
BEGIN
    FOR rec IN 
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
        AND table_name NOT IN (
            SELECT table_name 
            FROM information_schema.table_constraints 
            WHERE constraint_type = 'PRIMARY KEY'
        )
    LOOP
        EXECUTE format('ALTER TABLE %I ADD COLUMN id SERIAL PRIMARY KEY', rec.table_name);
    END LOOP;
END $$;

-- 2. Adicionar constraints NOT NULL em colunas importantes
ALTER TABLE clientes ALTER COLUMN nome SET NOT NULL;
ALTER TABLE clientes ALTER COLUMN email SET NOT NULL;

-- 3. Adicionar CHECK constraints
ALTER TABLE produtos ADD CONSTRAINT preco_positivo CHECK (preco > 0);
ALTER TABLE estoque ADD CONSTRAINT estoque_nao_negativo CHECK (quantidade >= 0);

-- 4. Adicionar chaves estrangeiras
ALTER TABLE pedidos 
ADD CONSTRAINT fk_pedidos_clientes 
FOREIGN KEY (cliente_id) REFERENCES clientes(id);

-- 5. Criar sequências para IDs automáticos
CREATE SEQUENCE IF NOT EXISTS global_seq START 1000;
        `;
    }
    
    /**
     * Gera script de correção para isolamento
     */
    generateIsolationScript(dbType) {
        const scripts = {
            postgresql: `
-- CONFIGURAÇÃO DE ISOLAMENTO PARA POSTGRESQL

-- 1. Verificar nível atual
SHOW transaction_isolation;

-- 2. Configurar nível padrão (recomendado: READ COMMITTED)
ALTER DATABASE current_database() SET default_transaction_isolation TO 'read committed';

-- 3. Para transações específicas
BEGIN;
SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;
-- suas operações aqui
COMMIT;

-- 4. Configurar timeout para locks
SET lock_timeout = '5s';
SET statement_timeout = '30s';

-- 5. Monitorar locks ativos
SELECT * FROM pg_locks WHERE NOT granted;
            `,
            mysql: `
-- CONFIGURAÇÃO DE ISOLAMENTO PARA MYSQL

-- 1. Verificar nível atual
SELECT @@transaction_isolation;

-- 2. Configurar nível global
SET GLOBAL transaction_isolation = 'READ-COMMITTED';

-- 3. Para sessão atual
SET SESSION transaction_isolation = 'REPEATABLE-READ';

-- 4. Configurar timeout
SET GLOBAL innodb_lock_wait_timeout = 30;

-- 5. Monitorar transações
SELECT * FROM information_schema.innodb_trx;
            `
        };
        
        return scripts[dbType] || scripts.postgresql;
    }
    
    /**
     * Gera script de correção para atomicidade
     */
    generateAtomicityScript() {
        return `
-- CORREÇÃO PARA ATOMICIDADE

-- 1. Envolver operações relacionadas em transações
BEGIN;

-- Operação 1
UPDATE contas SET saldo = saldo - 100 WHERE id = 1;

-- Operação 2
UPDATE contas SET saldo = saldo + 100 WHERE id = 2;

-- Verificar consistência
IF (SELECT saldo FROM contas WHERE id = 1) >= 0 THEN
    COMMIT;
ELSE
    ROLLBACK;
    RAISE EXCEPTION 'Saldo insuficiente';
END IF;

-- 2. Usar SAVEPOINT para transações complexas
BEGIN;
INSERT INTO pedidos (cliente_id, data) VALUES (1, NOW());
SAVEPOINT pedido_criado;

INSERT INTO itens_pedido (pedido_id, produto_id, quantidade) 
VALUES (currval('pedidos_id_seq'), 1, 2);

-- Se algo der errado
ROLLBACK TO pedido_criado;

COMMIT;
        `;
    }
    
    /**
     * Gera relatório ACID
     * @param {object} results - Resultados da análise
     */
    generateReport(results) {
        const report = {
            summary: {
                overall: this.calculateScore(results),
                properties: []
            },
            details: [],
            fixes: []
        };
        
        this.properties.forEach(prop => {
            const propResult = results[prop.key];
            report.summary.properties.push({
                name: prop.name,
                passed: propResult?.passed || false,
                details: propResult?.details || 'Não verificado'
            });
            
            if (!propResult?.passed) {
                report.fixes.push({
                    property: prop.name,
                    script: this.getFixScript(prop.key),
                    recommendations: propResult?.recommendations || []
                });
            }
        });
        
        return report;
    }
    
    getFixScript(property) {
        const scripts = {
            atomicity: this.generateAtomicityScript(),
            consistency: this.generateConsistencyScript(),
            isolation: this.generateIsolationScript('postgresql'),
            durability: `-- BACKUP E RECUPERAÇÃO
-- 1. Configurar backup automático
-- 2. Habilitar WAL (Write-Ahead Logging)
-- 3. Configurar replicação`
        };
        return scripts[property] || 'Script de correção não disponível';
    }
}

module.exports = AcidModel;