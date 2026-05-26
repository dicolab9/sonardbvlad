class NormalizationService {
    /**
     * Analisa normalização do banco de 1FN a 8FN
     * @param {array} tables - Lista de tabelas do banco
     * @returns {object} Resultados da análise
     */
    static async analyze(tables) {
        const results = {
            firstNormalForm: { passed: true, violations: [], score: 0, description: 'Primeira Forma Normal - Atomicidade dos dados' },
            secondNormalForm: { passed: true, violations: [], score: 0, description: 'Segunda Forma Normal - Dependência total da chave' },
            thirdNormalForm: { passed: true, violations: [], score: 0, description: 'Terceira Forma Normal - Sem dependências transitivas' },
            fourthNormalForm: { passed: true, violations: [], score: 0, description: 'Quarta Forma Normal - Sem dependências multivaloradas' },
            fifthNormalForm: { passed: true, violations: [], score: 0, description: 'Quinta Forma Normal - Sem dependências de junção' },
            sixthNormalForm: { passed: true, violations: [], score: 0, description: 'Sexta Forma Normal - Dados temporais normalizados' },
            seventhNormalForm: { passed: true, violations: [], score: 0, description: 'Sétima Forma Normal - OLAP otimizado' },
            eighthNormalForm: { passed: true, violations: [], score: 0, description: 'Oitava Forma Normal - Big Data ready' }
        };
        
        for (const table of tables) {
            // ===========================================
            // 1FN - Primeira Forma Normal
            // ===========================================
            const repetitiveColumns = [];
            const multivalueColumns = [];
            
            for (const col of table.columns) {
                const colName = col.column_name?.toLowerCase() || '';
                
                if (colName.match(/_\d+$/) || colName.match(/^col\d+$/)) {
                    repetitiveColumns.push(col.column_name);
                }
                
                if (col.data_type?.toLowerCase().includes('array') ||
                    col.data_type?.toLowerCase().includes('json') ||
                    (col.data_type?.toLowerCase() === 'text' && colName.includes('lista'))) {
                    multivalueColumns.push(col.column_name);
                }
            }
            
            if (repetitiveColumns.length > 0) {
                results.firstNormalForm.passed = false;
                results.firstNormalForm.violations.push({
                    table: table.name,
                    type: 'REPETITIVE_GROUPS',
                    issue: `Grupos repetitivos encontrados: ${repetitiveColumns.join(', ')}`,
                    columns: repetitiveColumns,
                    severity: 'HIGH',
                    correction: NormalizationService.generate1FNCorrection(table.name, repetitiveColumns)
                });
            }
            
            if (multivalueColumns.length > 0) {
                results.firstNormalForm.passed = false;
                results.firstNormalForm.violations.push({
                    table: table.name,
                    type: 'MULTIVALUE_COLUMNS',
                    issue: `Colunas com valores multivalorados: ${multivalueColumns.join(', ')}`,
                    columns: multivalueColumns,
                    severity: 'HIGH',
                    correction: NormalizationService.generateMultivalueCorrection(table.name, multivalueColumns)
                });
            }
            
            // ===========================================
            // 2FN - Segunda Forma Normal
            // ===========================================
            if (table.primaryKeys && table.primaryKeys.length > 1) {
                const partialDependencies = [];
                
                for (const col of table.columns) {
                    if (!table.primaryKeys.includes(col.column_name)) {
                        if (col.column_name.includes('_nome') ||
                            col.column_name.includes('_descricao') ||
                            col.column_name.includes('_data')) {
                            partialDependencies.push(col.column_name);
                        }
                    }
                }
                
                if (partialDependencies.length > 0) {
                    results.secondNormalForm.passed = false;
                    results.secondNormalForm.violations.push({
                        table: table.name,
                        type: 'PARTIAL_DEPENDENCY',
                        issue: `Dependência parcial em chave composta (${table.primaryKeys.join(', ')})`,
                        columns: partialDependencies,
                        primaryKeys: table.primaryKeys,
                        severity: 'HIGH',
                        correction: NormalizationService.generate2FNCorrection(table.name, table.primaryKeys, partialDependencies)
                    });
                }
            }
            
            // ===========================================
            // 3FN - Terceira Forma Normal
            // ===========================================
            const transitiveAttributes = [];
            
            for (const col of table.columns) {
                const colName = col.column_name?.toLowerCase() || '';
                
                if ((colName.includes('_nome') || colName.includes('_descricao') || colName.includes('_endereco')) &&
                    !table.primaryKeys?.includes(col.column_name) &&
                    !table.foreignKeys?.some(fk => fk.column_name === col.column_name)) {
                    transitiveAttributes.push(col.column_name);
                }
            }
            
            if (transitiveAttributes.length > 0) {
                results.thirdNormalForm.passed = false;
                results.thirdNormalForm.violations.push({
                    table: table.name,
                    type: 'TRANSITIVE_DEPENDENCY',
                    issue: `Possível dependência transitiva nos atributos: ${transitiveAttributes.join(', ')}`,
                    columns: transitiveAttributes,
                    severity: 'MEDIUM',
                    correction: NormalizationService.generate3FNCorrection(table.name, transitiveAttributes)
                });
            }
            
            // ===========================================
            // 4FN - Quarta Forma Normal
            // ===========================================
            const multivalueDependencies = [];
            const columnGroups = {};
            
            for (const col of table.columns) {
                const colName = col.column_name?.toLowerCase() || '';
                
                if (colName.includes('habilidade') ||
                    colName.includes('idioma') ||
                    colName.includes('telefone') ||
                    colName.includes('email')) {
                    const baseName = colName.replace(/_[0-9]+$/, '');
                    if (!columnGroups[baseName]) columnGroups[baseName] = [];
                    columnGroups[baseName].push(col.column_name);
                }
            }
            
            for (const [group, columns] of Object.entries(columnGroups)) {
                if (columns.length > 1) {
                    multivalueDependencies.push({ group, columns });
                }
            }
            
            if (multivalueDependencies.length > 0) {
                results.fourthNormalForm.passed = false;
                results.fourthNormalForm.violations.push({
                    table: table.name,
                    type: 'MULTIVALUED_DEPENDENCY',
                    issue: `Possíveis dependências multivaloradas em: ${multivalueDependencies.map(d => d.group).join(', ')}`,
                    dependencies: multivalueDependencies,
                    severity: 'MEDIUM',
                    correction: NormalizationService.generate4FNCorrection(table.name, multivalueDependencies)
                });
            }
            
            // ===========================================
            // 5FN - Quinta Forma Normal
            // ===========================================
            if (table.foreignKeys && table.foreignKeys.length >= 2) {
                results.fifthNormalForm.passed = false;
                results.fifthNormalForm.violations.push({
                    table: table.name,
                    type: 'JOIN_DEPENDENCY',
                    issue: `Tabela com múltiplas chaves estrangeiras (${table.foreignKeys.length}) pode ter dependência de junção`,
                    foreignKeys: table.foreignKeys,
                    severity: 'LOW',
                    correction: NormalizationService.generate5FNCorrection(table.name, table.foreignKeys)
                });
            }
            
            // ===========================================
            // 6FN - Sexta Forma Normal
            // ===========================================
            const temporalColumns = table.columns.filter(col =>
                col.column_name?.toLowerCase().includes('_inicio') ||
                col.column_name?.toLowerCase().includes('_fim') ||
                col.column_name?.toLowerCase().includes('_history') ||
                col.column_name?.toLowerCase().includes('_versao')
            );
            
            if (temporalColumns.length > 0 && !table.name.includes('_history') && !table.name.includes('_temporal')) {
                results.sixthNormalForm.passed = false;
                results.sixthNormalForm.violations.push({
                    table: table.name,
                    type: 'TEMPORAL_DATA',
                    issue: `Dados temporais identificados mas não normalizados para 6FN`,
                    columns: temporalColumns.map(c => c.column_name),
                    severity: 'LOW',
                    correction: NormalizationService.generate6FNCorrection(table.name, temporalColumns)
                });
            }
            
            // ===========================================
            // 7FN - Sétima Forma Normal
            // ===========================================
            const hasAggregations = table.columns.some(col =>
                col.column_name?.toLowerCase().includes('total') ||
                col.column_name?.toLowerCase().includes('sum') ||
                col.column_name?.toLowerCase().includes('avg') ||
                col.column_name?.toLowerCase().includes('count')
            );
            
            if (hasAggregations && !table.name.includes('_dim') && !table.name.includes('_fact')) {
                results.seventhNormalForm.passed = false;
                results.seventhNormalForm.violations.push({
                    table: table.name,
                    type: 'OLAP_READINESS',
                    issue: `Tabela com campos agregados, ideal para modelagem estrela (7FN)`,
                    severity: 'LOW',
                    correction: NormalizationService.generate7FNCorrection(table.name)
                });
            }
            
            // ===========================================
            // 8FN - Oitava Forma Normal
            // ===========================================
            const hasLargeText = table.columns.some(col =>
                col.data_type?.toLowerCase().includes('text') ||
                col.data_type?.toLowerCase().includes('clob')
            );
            
            const hasManyColumns = table.columns.length > 20;
            
            if ((hasLargeText || hasManyColumns) && !table.name.includes('_metadata') && !table.name.includes('_attributes')) {
                results.eighthNormalForm.passed = false;
                results.eighthNormalForm.violations.push({
                    table: table.name,
                    type: 'BIG_DATA_READINESS',
                    issue: hasManyColumns ? `Tabela com muitas colunas (${table.columns.length})` : 'Tabela com campos grandes não otimizados',
                    severity: 'LOW',
                    correction: NormalizationService.generate8FNCorrection(table.name)
                });
            }
        }
        
        NormalizationService.calculateScores(results);
        return results;
    }
    
    static calculateScores(results) {
        const forms = ['firstNormalForm', 'secondNormalForm', 'thirdNormalForm', 
                       'fourthNormalForm', 'fifthNormalForm', 'sixthNormalForm',
                       'seventhNormalForm', 'eighthNormalForm'];
        
        forms.forEach(form => {
            if (results[form].passed) {
                results[form].score = 12.5;
            } else {
                results[form].score = 0;
                results[form].violationCount = results[form].violations.length;
            }
        });
    }
    
    static generate1FNCorrection(tableName, repetitiveColumns) {
        if (!tableName || !repetitiveColumns || repetitiveColumns.length === 0) {
            return '-- Correção para 1FN não disponível';
        }
        
        const baseName = repetitiveColumns[0].replace(/[0-9]+$/, '');
        const newTableName = `${tableName}_${baseName}s`;
        
        return `-- CORREÇÃO PARA VIOLAÇÃO DE 1FN
-- Problema: Grupos repetitivos na tabela ${tableName}
-- Colunas problemáticas: ${repetitiveColumns.join(', ')}

CREATE TABLE ${newTableName} (
    ${tableName}_id INTEGER REFERENCES ${tableName}(id) ON DELETE CASCADE,
    valor VARCHAR(255) NOT NULL,
    tipo VARCHAR(50) DEFAULT 'PRINCIPAL',
    PRIMARY KEY (${tableName}_id, valor)
);

${repetitiveColumns.map((col, idx) => `
INSERT INTO ${newTableName} (${tableName}_id, valor, tipo)
SELECT id, ${col}, ${idx === 0 ? "'PRINCIPAL'" : "'SECUNDARIO'"}
FROM ${tableName}
WHERE ${col} IS NOT NULL;
`).join('\n')}

ALTER TABLE ${tableName} DROP COLUMN ${repetitiveColumns.join(', DROP COLUMN ')};
CREATE INDEX idx_${newTableName}_${tableName}_id ON ${newTableName}(${tableName}_id);`;
    }
    
    static generateMultivalueCorrection(tableName, multivalueColumns) {
        if (!tableName || !multivalueColumns || multivalueColumns.length === 0) {
            return '-- Correção para valores multivalorados não disponível';
        }
        
        return `-- CORREÇÃO PARA VALORES MULTIVALORADOS
-- Problema: Colunas com listas/arrays na tabela ${tableName}
-- Colunas problemáticas: ${multivalueColumns.join(', ')}

${multivalueColumns.map(col => `
CREATE TABLE ${tableName}_${col} (
    ${tableName}_id INTEGER REFERENCES ${tableName}(id) ON DELETE CASCADE,
    valor VARCHAR(255) NOT NULL,
    ordem INTEGER DEFAULT 0,
    PRIMARY KEY (${tableName}_id, valor)
);

ALTER TABLE ${tableName} DROP COLUMN ${col};
`).join('\n')}`;
    }
    
    static generate2FNCorrection(tableName, primaryKeys, partialDependencies) {
        if (!tableName || !primaryKeys || primaryKeys.length < 2 || !partialDependencies || partialDependencies.length === 0) {
            return `-- Correção para 2FN não disponível para tabela ${tableName || 'desconhecida'}`;
        }
        
        const dependentEntity = partialDependencies[0]?.split('_')[0] || 'detalhe';
        const newTableName = `${tableName}_${dependentEntity}`;
        const fkColumn = primaryKeys[1];
        
        return `-- CORREÇÃO PARA VIOLAÇÃO DE 2FN
-- Problema: Dependência parcial na tabela ${tableName}
-- Chave composta: ${primaryKeys.join(', ')}
-- Dependências parciais: ${partialDependencies.join(', ')}

CREATE TABLE ${newTableName} (
    ${fkColumn} INTEGER PRIMARY KEY,
    ${partialDependencies.join(', ')}
);

INSERT INTO ${newTableName} (${fkColumn}, ${partialDependencies.join(', ')})
SELECT DISTINCT ${fkColumn}, ${partialDependencies.join(', ')}
FROM ${tableName};

ALTER TABLE ${tableName} DROP COLUMN ${partialDependencies.join(', DROP COLUMN ')};

ALTER TABLE ${tableName}
ADD CONSTRAINT fk_${tableName}_${newTableName}
FOREIGN KEY (${fkColumn})
REFERENCES ${newTableName}(${fkColumn});

CREATE INDEX idx_${tableName}_${fkColumn} ON ${tableName}(${fkColumn});`;
    }
    
    static generate3FNCorrection(tableName, transitiveAttributes) {
        if (!tableName) {
            return '-- Correção para 3FN não disponível: nome da tabela não especificado';
        }
        
        if (!transitiveAttributes || !Array.isArray(transitiveAttributes) || transitiveAttributes.length === 0) {
            return `-- Correção para violação de 3FN na tabela ${tableName}
-- Nenhum atributo transitivo específico identificado
-- Revise a estrutura da tabela para identificar dependências transitivas

CREATE TABLE ${tableName}_detalhe (
    id SERIAL PRIMARY KEY
);

ALTER TABLE ${tableName} ADD COLUMN ${tableName}_detalhe_id INTEGER;
ALTER TABLE ${tableName} ADD FOREIGN KEY (${tableName}_detalhe_id) REFERENCES ${tableName}_detalhe(id);`;
        }
        
        const newTableName = `${tableName}_detalhe`;
        const fkColumn = `${tableName}_id`;
        
        return `-- CORREÇÃO PARA VIOLAÇÃO DE 3FN
-- Problema: Dependência transitiva na tabela ${tableName}
-- Atributos transitivos: ${transitiveAttributes.join(', ')}

CREATE TABLE ${newTableName} (
    id SERIAL PRIMARY KEY,
    ${transitiveAttributes.join(', ')}
);

ALTER TABLE ${tableName} ADD COLUMN ${fkColumn} INTEGER;

INSERT INTO ${newTableName} (${transitiveAttributes.join(', ')})
SELECT DISTINCT ${transitiveAttributes.join(', ')} FROM ${tableName}
WHERE ${transitiveAttributes[0]} IS NOT NULL;

UPDATE ${tableName} t
SET ${fkColumn} = d.id
FROM ${newTableName} d
WHERE t.${transitiveAttributes[0]} = d.${transitiveAttributes[0]};

ALTER TABLE ${tableName} DROP COLUMN ${transitiveAttributes.join(', DROP COLUMN ')};

ALTER TABLE ${tableName}
ADD CONSTRAINT fk_${tableName}_${newTableName}
FOREIGN KEY (${fkColumn})
REFERENCES ${newTableName}(id);

CREATE INDEX idx_${tableName}_${newTableName} ON ${tableName}(${fkColumn});`;
    }
    
    static generate4FNCorrection(tableName, multivalueDependencies) {
        if (!tableName || !multivalueDependencies || multivalueDependencies.length === 0) {
            return '-- Correção para 4FN não disponível';
        }
        
        return `-- CORREÇÃO PARA VIOLAÇÃO DE 4FN
-- Problema: Dependências multivaloradas na tabela ${tableName}

${multivalueDependencies.map(dep => `
CREATE TABLE ${tableName}_${dep.group} (
    ${tableName}_id INTEGER REFERENCES ${tableName}(id) ON DELETE CASCADE,
    ${dep.group} VARCHAR(255) NOT NULL,
    PRIMARY KEY (${tableName}_id, ${dep.group})
);

INSERT INTO ${tableName}_${dep.group} (${tableName}_id, ${dep.group})
SELECT id, ${dep.columns[0]} FROM ${tableName} WHERE ${dep.columns[0]} IS NOT NULL;

ALTER TABLE ${tableName} DROP COLUMN ${dep.columns.join(', DROP COLUMN ')};
`).join('\n')}`;
    }
    
    static generate5FNCorrection(tableName, foreignKeys) {
        return `-- CORREÇÃO PARA VIOLAÇÃO DE 5FN
-- Problema: Possível dependência de junção na tabela ${tableName}

-- Recomendação: Revisar o modelo de dados e aplicar decomposição
-- se houver dependências de junção não triviais

-- Tabela original: ${tableName}(${foreignKeys?.map(fk => fk.column_name).join(', ') || '...'}, outros_atributos)`;
    }
    
    static generate6FNCorrection(tableName, temporalColumns) {
        if (!tableName) {
            return '-- Correção para 6FN não disponível';
        }
        
        const columns = temporalColumns?.map(c => c.column_name).join(', ') || '';
        
        return `-- CORREÇÃO PARA VIOLAÇÃO DE 6FN (DADOS TEMPORAIS)
-- Problema: Dados temporais não normalizados na tabela ${tableName}

CREATE TABLE ${tableName}_history (
    id SERIAL PRIMARY KEY,
    ${tableName}_id INTEGER REFERENCES ${tableName}(id),
    ${temporalColumns?.map(col => `${col.column_name} ${col.data_type || 'VARCHAR'}`).join(', ') || 'detalhe VARCHAR(255)'},
    valid_from TIMESTAMP NOT NULL,
    valid_to TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE ${tableName} DROP COLUMN IF EXISTS ${columns};
CREATE INDEX idx_${tableName}_history_dates ON ${tableName}_history(valid_from, valid_to);`;
    }
    
    static generate7FNCorrection(tableName) {
        if (!tableName) {
            return '-- Correção para 7FN não disponível';
        }
        
        return `-- CORREÇÃO PARA 7FN (MODELAGEM OLAP)
-- Problema: Tabela com dados agregados, ideal para modelo estrela

CREATE TABLE fato_${tableName} (
    ${tableName}_id BIGSERIAL PRIMARY KEY,
    tempo_id INTEGER REFERENCES dim_tempo(tempo_id),
    quantidade INTEGER,
    valor DECIMAL(12,2)
);

CREATE TABLE dim_tempo (
    tempo_id SERIAL PRIMARY KEY,
    data DATE,
    ano INTEGER,
    mes INTEGER
);

CREATE INDEX idx_fato_tempo ON fato_${tableName}(tempo_id);`;
    }
    
    static generate8FNCorrection(tableName) {
        if (!tableName) {
            return '-- Correção para 8FN não disponível';
        }
        
        return `-- CORREÇÃO PARA 8FN (BIG DATA READY)
-- Problema: Tabela precisa de otimização para Big Data

ALTER TABLE ${tableName} ADD COLUMN shard_key INTEGER;
ALTER TABLE ${tableName} ADD COLUMN metadata JSONB;

CREATE INDEX idx_${tableName}_shard ON ${tableName}(shard_key);
CREATE INDEX idx_${tableName}_metadata ON ${tableName} USING GIN (metadata);`;
    }
}

module.exports = NormalizationService;

// class NormalizationService {
//     /**
//      * Analisa normalização do banco de 1FN a 8FN
//      * @param {array} tables - Lista de tabelas do banco
//      * @returns {object} Resultados da análise
//      */
//     static async analyze(tables) {
//         const results = {
//             firstNormalForm: { passed: true, violations: [], score: 0, description: 'Primeira Forma Normal - Atomicidade dos dados' },
//             secondNormalForm: { passed: true, violations: [], score: 0, description: 'Segunda Forma Normal - Dependência total da chave' },
//             thirdNormalForm: { passed: true, violations: [], score: 0, description: 'Terceira Forma Normal - Sem dependências transitivas' },
//             fourthNormalForm: { passed: true, violations: [], score: 0, description: 'Quarta Forma Normal - Sem dependências multivaloradas' },
//             fifthNormalForm: { passed: true, violations: [], score: 0, description: 'Quinta Forma Normal - Sem dependências de junção' },
//             sixthNormalForm: { passed: true, violations: [], score: 0, description: 'Sexta Forma Normal - Dados temporais normalizados' },
//             seventhNormalForm: { passed: true, violations: [], score: 0, description: 'Sétima Forma Normal - OLAP otimizado' },
//             eighthNormalForm: { passed: true, violations: [], score: 0, description: 'Oitava Forma Normal - Big Data ready' }
//         };
        
//         for (const table of tables) {
//             // ===========================================
//             // 1FN - Primeira Forma Normal
//             // Verifica grupos repetitivos e valores não atômicos
//             // ===========================================
//             const repetitiveColumns = [];
//             const multivalueColumns = [];
            
//             for (const col of table.columns) {
//                 const colName = col.column_name.toLowerCase();
                
//                 // Grupos repetitivos: telefone1, telefone2, email1, email2, etc
//                 if (colName.match(/_\d+$/) || colName.match(/^col\d+$/)) {
//                     repetitiveColumns.push(col.column_name);
//                 }
                
//                 // Valores multivalorados: arrays, JSON, TEXT com listas
//                 if (col.data_type?.toLowerCase().includes('array') ||
//                     col.data_type?.toLowerCase().includes('json') ||
//                     (col.data_type?.toLowerCase() === 'text' && colName.includes('lista'))) {
//                     multivalueColumns.push(col.column_name);
//                 }
//             }
            
//             if (repetitiveColumns.length > 0) {
//                 results.firstNormalForm.passed = false;
//                 results.firstNormalForm.violations.push({
//                     table: table.name,
//                     type: 'REPETITIVE_GROUPS',
//                     issue: `Grupos repetitivos encontrados: ${repetitiveColumns.join(', ')}`,
//                     columns: repetitiveColumns,
//                     severity: 'HIGH',
//                     correction: this.generate1FNCorrection(table.name, repetitiveColumns)
//                 });
//             }
            
//             if (multivalueColumns.length > 0) {
//                 results.firstNormalForm.passed = false;
//                 results.firstNormalForm.violations.push({
//                     table: table.name,
//                     type: 'MULTIVALUE_COLUMNS',
//                     issue: `Colunas com valores multivalorados: ${multivalueColumns.join(', ')}`,
//                     columns: multivalueColumns,
//                     severity: 'HIGH',
//                     correction: this.generateMultivalueCorrection(table.name, multivalueColumns)
//                 });
//             }
            
//             // ===========================================
//             // 2FN - Segunda Forma Normal
//             // Verifica dependência parcial em chaves compostas
//             // ===========================================
//             if (table.primaryKeys && table.primaryKeys.length > 1) {
//                 const partialDependencies = [];
                
//                 for (const col of table.columns) {
//                     if (!table.primaryKeys.includes(col.column_name)) {
//                         // Colunas que dependem parcialmente (ex: produto_nome depende de produto_id)
//                         if (col.column_name.includes('_nome') ||
//                             col.column_name.includes('_descricao') ||
//                             col.column_name.includes('_data')) {
//                             partialDependencies.push(col.column_name);
//                         }
//                     }
//                 }
                
//                 if (partialDependencies.length > 0) {
//                     results.secondNormalForm.passed = false;
//                     results.secondNormalForm.violations.push({
//                         table: table.name,
//                         type: 'PARTIAL_DEPENDENCY',
//                         issue: `Dependência parcial em chave composta (${table.primaryKeys.join(', ')})`,
//                         columns: partialDependencies,
//                         primaryKeys: table.primaryKeys,
//                         severity: 'HIGH',
//                         correction: this.generate2FNCorrection(table.name, table.primaryKeys, partialDependencies)
//                     });
//                 }
//             }
            
//             // ===========================================
//             // 3FN - Terceira Forma Normal
//             // Verifica dependências transitivas
//             // ===========================================
//             const transitiveAttributes = [];
            
//             for (const col of table.columns) {
//                 const colName = col.column_name.toLowerCase();
                
//                 // Verificar atributos que indicam dependência transitiva
//                 if ((colName.includes('_nome') || colName.includes('_descricao') || colName.includes('_endereco')) &&
//                     !table.primaryKeys.includes(col.column_name) &&
//                     !table.foreignKeys.some(fk => fk.column_name === col.column_name)) {
//                     transitiveAttributes.push(col.column_name);
//                 }
//             }
            
//             if (transitiveAttributes.length > 0) {
//                 results.thirdNormalForm.passed = false;
//                 results.thirdNormalForm.violations.push({
//                     table: table.name,
//                     type: 'TRANSITIVE_DEPENDENCY',
//                     issue: `Possível dependência transitiva nos atributos: ${transitiveAttributes.join(', ')}`,
//                     columns: transitiveAttributes,
//                     severity: 'MEDIUM',
//                     correction: this.generate3FNCorrection(table.name, transitiveAttributes)
//                 });
//             }
            
//             // ===========================================
//             // 4FN - Quarta Forma Normal
//             // Verifica dependências multivaloradas
//             // ===========================================
//             const multivalueDependencies = [];
//             const columnGroups = {};
            
//             for (const col of table.columns) {
//                 const colName = col.column_name.toLowerCase();
                
//                 // Identificar possíveis dependências multivaloradas
//                 if (colName.includes('habilidade') ||
//                     colName.includes('idioma') ||
//                     colName.includes('telefone') ||
//                     colName.includes('email')) {
//                     const baseName = colName.replace(/_[0-9]+$/, '');
//                     if (!columnGroups[baseName]) columnGroups[baseName] = [];
//                     columnGroups[baseName].push(col.column_name);
//                 }
//             }
            
//             for (const [group, columns] of Object.entries(columnGroups)) {
//                 if (columns.length > 1) {
//                     multivalueDependencies.push({ group, columns });
//                 }
//             }
            
//             if (multivalueDependencies.length > 0) {
//                 results.fourthNormalForm.passed = false;
//                 results.fourthNormalForm.violations.push({
//                     table: table.name,
//                     type: 'MULTIVALUED_DEPENDENCY',
//                     issue: `Possíveis dependências multivaloradas em: ${multivalueDependencies.map(d => d.group).join(', ')}`,
//                     dependencies: multivalueDependencies,
//                     severity: 'MEDIUM',
//                     correction: this.generate4FNCorrection(table.name, multivalueDependencies)
//                 });
//             }
            
//             // ===========================================
//             // 5FN - Quinta Forma Normal
//             // Verifica dependências de junção
//             // ===========================================
//             if (table.foreignKeys && table.foreignKeys.length >= 2) {
//                 results.fifthNormalForm.passed = false;
//                 results.fifthNormalForm.violations.push({
//                     table: table.name,
//                     type: 'JOIN_DEPENDENCY',
//                     issue: `Tabela com múltiplas chaves estrangeiras (${table.foreignKeys.length}) pode ter dependência de junção`,
//                     foreignKeys: table.foreignKeys,
//                     severity: 'LOW',
//                     correction: this.generate5FNCorrection(table.name, table.foreignKeys)
//                 });
//             }
            
//             // ===========================================
//             // 6FN - Sexta Forma Normal
//             // Verifica dados temporais
//             // ===========================================
//             const temporalColumns = table.columns.filter(col =>
//                 col.column_name.toLowerCase().includes('_inicio') ||
//                 col.column_name.toLowerCase().includes('_fim') ||
//                 col.column_name.toLowerCase().includes('_history') ||
//                 col.column_name.toLowerCase().includes('_versao')
//             );
            
//             if (temporalColumns.length > 0 && !table.name.includes('_history') && !table.name.includes('_temporal')) {
//                 results.sixthNormalForm.passed = false;
//                 results.sixthNormalForm.violations.push({
//                     table: table.name,
//                     type: 'TEMPORAL_DATA',
//                     issue: `Dados temporais identificados mas não normalizados para 6FN`,
//                     columns: temporalColumns.map(c => c.column_name),
//                     severity: 'LOW',
//                     correction: this.generate6FNCorrection(table.name, temporalColumns)
//                 });
//             }
            
//             // ===========================================
//             // 7FN - Sétima Forma Normal
//             // Verifica OLAP readiness
//             // ===========================================
//             const hasAggregations = table.columns.some(col =>
//                 col.column_name.toLowerCase().includes('total') ||
//                 col.column_name.toLowerCase().includes('sum') ||
//                 col.column_name.toLowerCase().includes('avg') ||
//                 col.column_name.toLowerCase().includes('count')
//             );
            
//             if (hasAggregations && !table.name.includes('_dim') && !table.name.includes('_fact')) {
//                 results.seventhNormalForm.passed = false;
//                 results.seventhNormalForm.violations.push({
//                     table: table.name,
//                     type: 'OLAP_READINESS',
//                     issue: `Tabela com campos agregados, ideal para modelagem estrela (7FN)`,
//                     severity: 'LOW',
//                     correction: this.generate7FNCorrection(table.name)
//                 });
//             }
            
//             // ===========================================
//             // 8FN - Oitava Forma Normal
//             // Verifica Big Data readiness
//             // ===========================================
//             const hasLargeText = table.columns.some(col =>
//                 col.data_type?.toLowerCase().includes('text') ||
//                 col.data_type?.toLowerCase().includes('clob')
//             );
            
//             const hasManyColumns = table.columns.length > 20;
            
//             if ((hasLargeText || hasManyColumns) && !table.name.includes('_metadata') && !table.name.includes('_attributes')) {
//                 results.eighthNormalForm.passed = false;
//                 results.eighthNormalForm.violations.push({
//                     table: table.name,
//                     type: 'BIG_DATA_READINESS',
//                     issue: hasManyColumns ? `Tabela com muitas colunas (${table.columns.length})` : 'Tabela com campos grandes não otimizados',
//                     severity: 'LOW',
//                     correction: this.generate8FNCorrection(table.name)
//                 });
//             }
//         }
        
//         // Calcular scores
//         this.calculateScores(results);
        
//         return results;
//     }
    
//     /**
//      * Calcula scores para cada forma normal
//      * @param {object} results - Resultados da análise
//      */
//     static calculateScores(results) {
//         const forms = ['firstNormalForm', 'secondNormalForm', 'thirdNormalForm', 
//                        'fourthNormalForm', 'fifthNormalForm', 'sixthNormalForm',
//                        'seventhNormalForm', 'eighthNormalForm'];
        
//         forms.forEach(form => {
//             if (results[form].passed) {
//                 results[form].score = 12.5;
//             } else {
//                 results[form].score = 0;
//                 // Adicionar informação de quantas violações
//                 results[form].violationCount = results[form].violations.length;
//             }
//         });
//     }
    
//     /**
//      * Gera script de correção para 1FN (grupos repetitivos)
//      */
//     static generate1FNCorrection(tableName, repetitiveColumns) {
//         const baseName = repetitiveColumns[0].replace(/[0-9]+$/, '');
//         const newTableName = `${tableName}_${baseName}s`;
        
//         return `
// -- CORREÇÃO PARA VIOLAÇÃO DE 1FN
// -- Problema: Grupos repetitivos na tabela ${tableName}
// -- Colunas problemáticas: ${repetitiveColumns.join(', ')}

// -- 1. Criar tabela para armazenar os valores repetidos
// CREATE TABLE ${newTableName} (
//     ${tableName}_id INTEGER REFERENCES ${tableName}(id) ON DELETE CASCADE,
//     valor VARCHAR(255) NOT NULL,
//     tipo VARCHAR(50) DEFAULT 'PRINCIPAL',
//     PRIMARY KEY (${tableName}_id, valor)
// );

// -- 2. Migrar dados das colunas repetitivas
// ${repetitiveColumns.map((col, idx) => `
// INSERT INTO ${newTableName} (${tableName}_id, valor, tipo)
// SELECT id, ${col}, ${idx === 0 ? "'PRINCIPAL'" : "'SECUNDARIO'"}
// FROM ${tableName}
// WHERE ${col} IS NOT NULL;`).join('\n')}

// -- 3. Remover colunas repetitivas
// ALTER TABLE ${tableName} DROP COLUMN ${repetitiveColumns.join(', DROP COLUMN ')};

// -- 4. Criar índice para performance
// CREATE INDEX idx_${newTableName}_${tableName}_id ON ${newTableName}(${tableName}_id);

// -- 5. Comentários
// COMMENT ON TABLE ${newTableName} IS 'Tabela normalizada para 1FN - Armazena ${baseName}s';
// COMMENT ON COLUMN ${newTableName}.valor IS 'Valor do ${baseName} (ex: telefone, email)';
// COMMENT ON COLUMN ${newTableName}.tipo IS 'Tipo: PRINCIPAL, SECUNDARIO, COMERCIAL, etc';
//         `;
//     }
    
//     /**
//      * Gera script de correção para colunas multivaloradas
//      */
//     static generateMultivalueCorrection(tableName, multivalueColumns) {
//         return `
// -- CORREÇÃO PARA VALORES MULTIVALORADOS
// -- Problema: Colunas com listas/arrays na tabela ${tableName}
// -- Colunas problemáticas: ${multivalueColumns.join(', ')}

// -- Criar tabela auxiliar para cada coluna multivalorada
// ${multivalueColumns.map(col => `
// -- Para coluna: ${col}
// CREATE TABLE ${tableName}_${col} (
//     ${tableName}_id INTEGER REFERENCES ${tableName}(id) ON DELETE CASCADE,
//     valor VARCHAR(255) NOT NULL,
//     ordem INTEGER DEFAULT 0,
//     PRIMARY KEY (${tableName}_id, valor)
// );

// -- Exemplo de migração (ajustar conforme formato dos dados)
// -- INSERT INTO ${tableName}_${col} (${tableName}_id, valor)
// -- SELECT id, unnest(string_to_array(${col}, ',')) FROM ${tableName};

// -- Remover coluna original
// ALTER TABLE ${tableName} DROP COLUMN ${col};
// `).join('\n')}
//         `;
//     }
    
//     /**
//      * Gera script de correção para 2FN
//      */
//     static generate2FNCorrection(tableName, primaryKeys, partialDependencies) {
//         const dependentEntity = partialDependencies[0]?.split('_')[0] || 'detalhe';
//         const newTableName = `${tableName}_${dependentEntity}`;
//         const fkColumn = primaryKeys[1];
        
//         return `
// -- CORREÇÃO PARA VIOLAÇÃO DE 2FN
// -- Problema: Dependência parcial na tabela ${tableName}
// -- Chave composta: ${primaryKeys.join(', ')}
// -- Dependências parciais: ${partialDependencies.join(', ')}

// -- 1. Criar tabela para entidade com dependência parcial
// CREATE TABLE ${newTableName} (
//     ${fkColumn} INTEGER PRIMARY KEY,
//     ${partialDependencies.join(', ')}
// );

// -- 2. Migrar dados distintos
// INSERT INTO ${newTableName} (${fkColumn}, ${partialDependencies.join(', ')})
// SELECT DISTINCT ${fkColumn}, ${partialDependencies.join(', ')}
// FROM ${tableName};

// -- 3. Remover colunas com dependência parcial da tabela original
// ALTER TABLE ${tableName} DROP COLUMN ${partialDependencies.join(', DROP COLUMN ')};

// -- 4. Adicionar chave estrangeira
// ALTER TABLE ${tableName}
// ADD CONSTRAINT fk_${tableName}_${newTableName}
// FOREIGN KEY (${fkColumn})
// REFERENCES ${newTableName}(${fkColumn});

// -- 5. Criar índice
// CREATE INDEX idx_${tableName}_${fkColumn} ON ${tableName}(${fkColumn});
//         `;
//     }
    
//     /**
//      * Gera script de correção para 3FN
//      */
//     static generate3FNCorrection(tableName, transitiveAttributes) {
//         const newTableName = `${tableName}_detalhe`;
//         const fkColumn = `${tableName}_id`;
        
//         return `
// -- CORREÇÃO PARA VIOLAÇÃO DE 3FN
// -- Problema: Dependência transitiva na tabela ${tableName}
// -- Atributos transitivos: ${transitiveAttributes.join(', ')}

// -- 1. Criar tabela para atributos transitivos
// CREATE TABLE ${newTableName} (
//     id SERIAL PRIMARY KEY,
//     ${transitiveAttributes.join(', ')}
// );

// -- 2. Adicionar chave estrangeira na tabela original
// ALTER TABLE ${tableName} ADD COLUMN ${fkColumn} INTEGER;

// -- 3. Migrar dados
// INSERT INTO ${newTableName} (${transitiveAttributes.join(', ')})
// SELECT DISTINCT ${transitiveAttributes.join(', ')} FROM ${tableName};

// UPDATE ${tableName} t
// SET ${fkColumn} = d.id
// FROM ${newTableName} d
// WHERE t.${transitiveAttributes[0]} = d.${transitiveAttributes[0]};

// -- 4. Remover colunas transitivas
// ALTER TABLE ${tableName} DROP COLUMN ${transitiveAttributes.join(', DROP COLUMN ')};

// -- 5. Adicionar constraint de chave estrangeira
// ALTER TABLE ${tableName}
// ADD CONSTRAINT fk_${tableName}_${newTableName}
// FOREIGN KEY (${fkColumn})
// REFERENCES ${newTableName}(id);
//         `;
//     }
    
//     /**
//      * Gera script de correção para 4FN
//      */
//     static generate4FNCorrection(tableName, multivalueDependencies) {
//         return `
// -- CORREÇÃO PARA VIOLAÇÃO DE 4FN
// -- Problema: Dependências multivaloradas na tabela ${tableName}

// ${multivalueDependencies.map(dep => `
// -- Separar dependência para: ${dep.group}
// CREATE TABLE ${tableName}_${dep.group} (
//     ${tableName}_id INTEGER REFERENCES ${tableName}(id) ON DELETE CASCADE,
//     ${dep.group} VARCHAR(255) NOT NULL,
//     PRIMARY KEY (${tableName}_id, ${dep.group})
// );

// -- Migrar dados
// INSERT INTO ${tableName}_${dep.group} (${tableName}_id, ${dep.group})
// SELECT id, ${dep.columns[0]} FROM ${tableName} WHERE ${dep.columns[0]} IS NOT NULL;

// -- Remover colunas originais
// ALTER TABLE ${tableName} DROP COLUMN ${dep.columns.join(', DROP COLUMN ')};
// `).join('\n')}
//         `;
//     }
    
//     /**
//      * Gera script de correção para 5FN
//      */
//     static generate5FNCorrection(tableName, foreignKeys) {
//         return `
// -- CORREÇÃO PARA VIOLAÇÃO DE 5FN
// -- Problema: Possível dependência de junção na tabela ${tableName}

// -- Analisar se a tabela pode ser decomposta sem perda de informação
// -- Exemplo de decomposição para 5FN:

// -- Tabela original: ${tableName}(${foreignKeys.map(fk => fk.column_name).join(', ')}, outros_atributos)

// -- Possível decomposição:
// -- CREATE TABLE ${tableName}_rel1 AS SELECT DISTINCT col1, col2 FROM ${tableName};
// -- CREATE TABLE ${tableName}_rel2 AS SELECT DISTINCT col2, col3 FROM ${tableName};

// -- Verificar se a junção recupera os dados originais
// -- Se sim, a decomposição é válida para 5FN

// -- Recomendação: Revisar o modelo de dados e aplicar decomposição
// -- se houver dependências de junção não triviais
//         `;
//     }
    
//     /**
//      * Gera script de correção para 6FN
//      */
//     static generate6FNCorrection(tableName, temporalColumns) {
//         return `
// -- CORREÇÃO PARA VIOLAÇÃO DE 6FN (DADOS TEMPORAIS)
// -- Problema: Dados temporais não normalizados na tabela ${tableName}

// -- 1. Criar tabela de histórico
// CREATE TABLE ${tableName}_history (
//     id SERIAL PRIMARY KEY,
//     ${tableName}_id INTEGER REFERENCES ${tableName}(id),
//     ${temporalColumns.map(col => `${col.column_name} ${col.data_type || 'VARCHAR'}`).join(', ')},
//     valid_from TIMESTAMP NOT NULL,
//     valid_to TIMESTAMP,
//     created_by VARCHAR(100),
//     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
// );

// -- 2. Migrar dados históricos
// INSERT INTO ${tableName}_history (${tableName}_id, ${temporalColumns.map(c => c.column_name).join(', ')}, valid_from)
// SELECT id, ${temporalColumns.map(c => c.column_name).join(', ')}, ${temporalColumns[0]?.column_name || 'CURRENT_TIMESTAMP'}
// FROM ${tableName}
// WHERE ${temporalColumns[0]?.column_name} IS NOT NULL;

// -- 3. Remover colunas temporais da tabela principal
// ALTER TABLE ${tableName} DROP COLUMN ${temporalColumns.map(c => c.column_name).join(', DROP COLUMN ')};

// -- 4. Adicionar versão atual na tabela principal
// ALTER TABLE ${tableName} ADD COLUMN current_version_id INTEGER REFERENCES ${tableName}_history(id);

// -- 5. Criar índice para consultas temporais
// CREATE INDEX idx_${tableName}_history_dates ON ${tableName}_history(valid_from, valid_to);
//         `;
//     }
    
//     /**
//      * Gera script de correção para 7FN
//      */
//     static generate7FNCorrection(tableName) {
//         return `
// -- CORREÇÃO PARA 7FN (MODELAGEM OLAP)
// -- Problema: Tabela com dados agregados, ideal para modelo estrela

// -- Sugestão de modelo estrela (Star Schema) para 7FN:

// -- Tabela Fato (eventos/medidas)
// CREATE TABLE fato_${tableName} (
//     ${tableName}_id BIGSERIAL PRIMARY KEY,
//     -- Dimensões (chaves estrangeiras)
//     tempo_id INTEGER REFERENCES dim_tempo(tempo_id),
//     produto_id INTEGER REFERENCES dim_produto(produto_id),
//     cliente_id INTEGER REFERENCES dim_cliente(cliente_id),
//     -- Medidas
//     quantidade INTEGER,
//     valor DECIMAL(12,2)
// );

// -- Tabelas Dimensão
// CREATE TABLE dim_tempo (
//     tempo_id SERIAL PRIMARY KEY,
//     data DATE,
//     ano INTEGER,
//     mes INTEGER,
//     trimestre INTEGER,
//     dia_semana VARCHAR(20)
// );

// CREATE TABLE dim_produto (
//     produto_id SERIAL PRIMARY KEY,
//     nome VARCHAR(200),
//     categoria VARCHAR(100),
//     preco DECIMAL(10,2)
// );

// CREATE TABLE dim_cliente (
//     cliente_id SERIAL PRIMARY KEY,
//     nome VARCHAR(100),
//     cidade VARCHAR(100),
//     estado VARCHAR(2)
// );

// -- Criar índices para performance OLAP
// CREATE INDEX idx_fato_tempo ON fato_${tableName}(tempo_id);
// CREATE INDEX idx_fato_produto ON fato_${tableName}(produto_id);
//         `;
//     }
    
//     /**
//      * Gera script de correção para 8FN
//      */
//     static generate8FNCorrection(tableName) {
//         return `
// -- CORREÇÃO PARA 8FN (BIG DATA READY)
// -- Problema: Tabela precisa de otimização para Big Data

// -- 1. Particionamento por chave de distribuição
// ALTER TABLE ${tableName} ADD COLUMN shard_key INTEGER;

// -- 2. Criar partições (exemplo por região)
// CREATE TABLE ${tableName}_br PARTITION OF ${tableName} FOR VALUES IN ('BR');
// CREATE TABLE ${tableName}_us PARTITION OF ${tableName} FOR VALUES IN ('US');
// CREATE TABLE ${tableName}_eu PARTITION OF ${tableName} FOR VALUES IN ('EU');

// -- 3. Otimizar para consultas distribuídas
// CREATE INDEX idx_${tableName}_shard ON ${tableName}(shard_key);

// -- 4. Usar JSONB para dados semiestruturados
// ALTER TABLE ${tableName} ADD COLUMN metadata JSONB;

// -- 5. Criar índice GIN para JSONB
// CREATE INDEX idx_${tableName}_metadata ON ${tableName} USING GIN (metadata);

// -- 6. Configurar compressão para colunas grandes
// ALTER TABLE ${tableName} SET (toast.compression = lz4);

// -- 7. Particionamento por tempo para dados históricos
// CREATE TABLE ${tableName}_2024 PARTITION OF ${tableName}
// FOR VALUES FROM ('2024-01-01') TO ('2025-01-01');
//         `;
//     }
// }

// module.exports = NormalizationService;