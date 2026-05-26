class NormalizationModel {
    constructor() {
        this.forms = [
            { name: '1FN', key: 'firstNormalForm', description: 'Primeira Forma Normal - Atomicidade dos dados', weight: 12.5 },
            { name: '2FN', key: 'secondNormalForm', description: 'Segunda Forma Normal - Dependência total', weight: 12.5 },
            { name: '3FN', key: 'thirdNormalForm', description: 'Terceira Forma Normal - Sem dependência transitiva', weight: 12.5 },
            { name: '4FN', key: 'fourthNormalForm', description: 'Quarta Forma Normal - Sem dependência multivalorada', weight: 12.5 },
            { name: '5FN', key: 'fifthNormalForm', description: 'Quinta Forma Normal - Sem dependência de junção', weight: 12.5 },
            { name: '6FN', key: 'sixthNormalForm', description: 'Sexta Forma Normal - Dados temporais', weight: 12.5 },
            { name: '7FN', key: 'seventhNormalForm', description: 'Sétima Forma Normal - OLAP otimizado', weight: 12.5 },
            { name: '8FN', key: 'eighthNormalForm', description: 'Oitava Forma Normal - Big Data ready', weight: 12.5 }
        ];
    }
    
    /**
     * Cria estrutura de resultados para normalização
     */
    createResultStructure() {
        const result = {};
        this.forms.forEach(form => {
            result[form.key] = {
                passed: true,
                violations: [],
                score: 0,
                description: form.description
            };
        });
        return result;
    }
    
    /**
     * Calcula score da normalização
     * @param {object} results - Resultados da análise
     */
    calculateScore(results) {
        let totalScore = 0;
        
        this.forms.forEach(form => {
            if (results[form.key]?.passed) {
                results[form.key].score = form.weight;
                totalScore += form.weight;
            } else {
                results[form.key].score = 0;
            }
        });
        
        return {
            score: totalScore,
            maxScore: 100,
            percentage: (totalScore / 100) * 100
        };
    }
    
/**
 * Gera script de correção para violação de 1FN
 * @param {object} violation - Violação identificada
 * @returns {string} Script de correção
 */
generateCorrectionScript1FN(violation) {
    // CORREÇÃO: Verificar se violation existe e tem as propriedades necessárias
    if (!violation) {
        return `-- Script de correção para 1FN não disponível\n-- Violação não especificada`;
    }
    
    const table = violation.table || 'tabela_desconhecida';
    const columns = violation.columns || [];
    
    // CORREÇÃO: Verificar se columns é um array
    if (!Array.isArray(columns) || columns.length === 0) {
        return `-- Correção para violação de 1FN na tabela ${table}
-- Possíveis grupos repetitivos identificados
-- Revise a estrutura para identificar colunas com padrões repetitivos (ex: telefone1, telefone2, email1, email2)

-- Exemplo de correção:
-- CREATE TABLE ${table}_valores (
--     ${table}_id INTEGER REFERENCES ${table}(id),
--     valor VARCHAR(255) NOT NULL,
--     tipo VARCHAR(50),
--     PRIMARY KEY (${table}_id, valor)
-- );
-- 
-- ALTER TABLE ${table} DROP COLUMN coluna_repetitiva;`;
    }
    
    const baseName = columns[0]?.replace(/[0-9]+$/, '') || 'valores';
    const newTableName = `${table}_${baseName}s`;
    
    return `
-- CORREÇÃO PARA VIOLAÇÃO DE 1FN
-- Problema: Grupos repetitivos na tabela ${table}
-- Colunas problemáticas: ${columns.join(', ')}

-- 1. Criar tabela para armazenar os valores repetidos
CREATE TABLE ${newTableName} (
    ${table}_id INTEGER REFERENCES ${table}(id) ON DELETE CASCADE,
    valor VARCHAR(255) NOT NULL,
    tipo VARCHAR(50) DEFAULT 'PRINCIPAL',
    PRIMARY KEY (${table}_id, valor)
);

-- 2. Migrar dados das colunas repetitivas (se houver dados)
${columns.map((col, idx) => `
INSERT INTO ${newTableName} (${table}_id, valor, tipo)
SELECT id, ${col}, ${idx === 0 ? "'PRINCIPAL'" : "'SECUNDARIO'"}
FROM ${table}
WHERE ${col} IS NOT NULL;`).join('\n')}

-- 3. Remover colunas repetitivas
ALTER TABLE ${table} DROP COLUMN ${columns.join(', DROP COLUMN ')};

-- 4. Criar índice para performance
CREATE INDEX idx_${newTableName}_${table}_id ON ${newTableName}(${table}_id);

-- 5. Comentários
COMMENT ON TABLE ${newTableName} IS 'Tabela normalizada para 1FN - Armazena ${baseName}s';
    `;
}
    
    /**
 * Gera script de correção para violação de 2FN
 * @param {object} violation - Violação identificada
 * @returns {string} Script de correção
 */
generateCorrectionScript2FN(violation) {
    // CORREÇÃO: Verificar se violation existe e tem as propriedades necessárias
    if (!violation) {
        return `-- Script de correção para 2FN não disponível\n-- Violação não especificada`;
    }
    
    const table = violation.table || 'tabela_desconhecida';
    const primaryKeys = violation.primaryKeys || [];
    const partialDependencies = violation.columns || violation.partialDependencies || [];
    
    // CORREÇÃO: Verificar arrays
    if (!Array.isArray(primaryKeys) || primaryKeys.length === 0) {
        return `-- Correção para violação de 2FN na tabela ${table}
-- A tabela possui chave composta, mas não foi possível identificar as dependências parciais
-- Revise a estrutura e identifique quais atributos dependem apenas de parte da chave

-- Exemplo de correção:
-- CREATE TABLE ${table}_entidade (
--     ${primaryKeys[1] || 'sub_id'} INTEGER PRIMARY KEY,
--     -- atributos que dependem da sub-chave aqui
-- );
-- 
-- ALTER TABLE ${table} DROP COLUMN atributo_dependente;
-- ALTER TABLE ${table} ADD FOREIGN KEY (${primaryKeys[1]}) REFERENCES ${table}_entidade(${primaryKeys[1]});`;
    }
    
    const fkColumn = primaryKeys[1] || 'sub_id';
    const newTableName = `${table}_${partialDependencies[0]?.split('_')[0] || 'detalhe'}`;
    
    return `
-- CORREÇÃO PARA VIOLAÇÃO DE 2FN
-- Problema: Dependência parcial na tabela ${table}
-- Chave composta: ${primaryKeys.join(', ')}
-- Dependências parciais: ${partialDependencies.join(', ')}

-- 1. Criar tabela para a entidade que tem dependência parcial
CREATE TABLE ${newTableName} (
    ${fkColumn} INTEGER PRIMARY KEY,
    ${partialDependencies.join(', ')}
);

-- 2. Migrar dados distintos (se houver dados)
INSERT INTO ${newTableName} (${fkColumn}, ${partialDependencies.join(', ')})
SELECT DISTINCT ${fkColumn}, ${partialDependencies.join(', ')}
FROM ${table}
WHERE ${fkColumn} IS NOT NULL;

-- 3. Remover colunas com dependência parcial da tabela original
ALTER TABLE ${table} DROP COLUMN ${partialDependencies.join(', DROP COLUMN ')};

-- 4. Adicionar chave estrangeira
ALTER TABLE ${table}
ADD CONSTRAINT fk_${table}_${fkColumn} 
FOREIGN KEY (${fkColumn}) 
REFERENCES ${newTableName}(${fkColumn});

-- 5. Criar índices para otimização
CREATE INDEX idx_${table}_${fkColumn} ON ${table}(${fkColumn});
    `;
}
    
    /**
 * Gera script de correção para violação de 3FN
 * @param {object} violation - Violação identificada
 * @returns {string} Script de correção
 */
generateCorrectionScript3FN(violation) {
    // CORREÇÃO: Verificar se violation existe e tem as propriedades necessárias
    if (!violation) {
        return `-- Script de correção para 3FN não disponível\n-- Violação não especificada`;
    }
    
    const table = violation.table || 'tabela_desconhecida';
    const transitiveAttributes = violation.columns || violation.transitiveAttributes || [];
    const referencedTable = violation.referencedTable || table + '_detalhe';
    
    // CORREÇÃO: Verificar se transitiveAttributes é um array
    if (!Array.isArray(transitiveAttributes) || transitiveAttributes.length === 0) {
        return `-- Correção para violação de 3FN na tabela ${table}
-- Nenhum atributo transitivo específico identificado
-- Revise a estrutura da tabela para identificar dependências transitivas

-- Exemplo de correção:
-- 1. Identifique atributos que dependem de outros atributos não-chave
-- 2. Crie uma tabela separada para esses atributos
-- 3. Adicione uma chave estrangeira na tabela original

-- CREATE TABLE ${referencedTable} (
--     id SERIAL PRIMARY KEY,
--     -- atributos transitivos aqui
-- );
-- 
-- ALTER TABLE ${table} ADD COLUMN ${referencedTable}_id INTEGER;
-- ALTER TABLE ${table} ADD FOREIGN KEY (${referencedTable}_id) REFERENCES ${referencedTable}(id);
-- ALTER TABLE ${table} DROP COLUMN atributo_transitivo;`;
    }
    
    return `
-- CORREÇÃO PARA VIOLAÇÃO DE 3FN
-- Problema: Dependência transitiva na tabela ${table}
-- Atributos transitivos: ${transitiveAttributes.join(', ')}

-- 1. Criar tabela para os atributos transitivos
CREATE TABLE ${referencedTable} (
    id SERIAL PRIMARY KEY,
    ${transitiveAttributes.join(', ')}
);

-- 2. Adicionar chave estrangeira na tabela original
ALTER TABLE ${table} ADD COLUMN ${referencedTable}_id INTEGER;

-- 3. Migrar dados (se houver dados existentes)
INSERT INTO ${referencedTable} (${transitiveAttributes.join(', ')})
SELECT DISTINCT ${transitiveAttributes.join(', ')} FROM ${table}
WHERE ${transitiveAttributes[0]} IS NOT NULL;

UPDATE ${table} t
SET ${referencedTable}_id = d.id
FROM ${referencedTable} d
WHERE t.${transitiveAttributes[0]} = d.${transitiveAttributes[0]};

-- 4. Remover colunas transitivas
ALTER TABLE ${table} DROP COLUMN ${transitiveAttributes.join(', DROP COLUMN ')};

-- 5. Adicionar constraint de chave estrangeira
ALTER TABLE ${table}
ADD CONSTRAINT fk_${table}_${referencedTable}
FOREIGN KEY (${referencedTable}_id)
REFERENCES ${referencedTable}(id);

-- 6. Criar índice para performance
CREATE INDEX idx_${table}_${referencedTable}_id ON ${table}(${referencedTable}_id);
    `;
}
    
    /**
     * Gera relatório detalhado da normalização
     * @param {object} results - Resultados da análise
     */
    generateReport(results) {
        const report = {
            summary: {
                overall: this.calculateScore(results),
                forms: []
            },
            details: [],
            recommendations: []
        };
        
        this.forms.forEach(form => {
            const formResult = results[form.key];
            report.summary.forms.push({
                name: form.name,
                passed: formResult?.passed || false,
                score: formResult?.score || 0,
                violations: formResult?.violations?.length || 0
            });
            
            if (formResult?.violations && formResult.violations.length > 0) {
                report.details.push({
                    form: form.name,
                    violations: formResult.violations
                });
                
                report.recommendations.push({
                    form: form.name,
                    recommendation: `Corrigir violações de ${form.name}`,
                    priority: this.getPriority(form.name),
                    actions: formResult.violations.map(v => v.issue)
                });
            }
        });
        
        return report;
    }
    
    getPriority(formName) {
        const priorities = {
            '1FN': 'HIGH',
            '2FN': 'HIGH',
            '3FN': 'MEDIUM',
            '4FN': 'MEDIUM',
            '5FN': 'LOW',
            '6FN': 'LOW',
            '7FN': 'LOW',
            '8FN': 'LOW'
        };
        return priorities[formName] || 'MEDIUM';
    }
}

module.exports = NormalizationModel;