class DiagramService {
    /**
     * Gera diagramas MER e DER
     * @param {array} tables - Lista de tabelas
     * @returns {object} Diagramas em diferentes formatos
     */
    static generate(tables) {
        if (!tables || tables.length === 0) {
            return {
                mer: '# Nenhuma tabela encontrada\n\nO banco de dados não contém tabelas para gerar o diagrama.',
                der: '```mermaid\nerDiagram\n    %% No tables found\n```',
                mermaid: '',
                plantUml: '',
                description: 'Nenhuma tabela disponível para diagramação'
            };
        }
        
        // Gerar diagrama Mermaid
        const mermaid = this.generateMermaid(tables);
        
        // Gerar PlantUML
        const plantUml = this.generatePlantUML(tables);
        
        // Gerar descrição textual
        const description = this.generateDescription(tables);
        
        // Gerar MER (Modelo Entidade-Relacionamento)
        const mer = this.generateMER(tables);
        
        // Gerar DER (Diagrama Entidade-Relacionamento) em texto
        const der = this.generateDER(tables);
        
        return {
            mermaid,
            plantUml,
            description,
            mer,
            der,
            summary: {
                entities: tables.length,
                relationships: this.countRelationships(tables),
                attributes: this.countAttributes(tables),
                composition: this.analyzeComposition(tables)
            }
        };
    }
    
    /**
     * Gera diagrama no formato Mermaid
     * @param {array} tables - Lista de tabelas
     */
    static generateMermaid(tables) {
        let diagram = '```mermaid\nerDiagram\n';
        
        // Adicionar entidades
        tables.forEach(table => {
            diagram += `\n    ${table.name} {\n`;
            
            // Adicionar atributos (limitado a 10 por tabela para não poluir)
            const displayColumns = table.columns.slice(0, 10);
            displayColumns.forEach(col => {
                const pkMarker = table.primaryKeys?.includes(col.column_name) ? ' PK' : '';
                const fkMarker = table.foreignKeys?.some(fk => fk.column_name === col.column_name) ? ' FK' : '';
                const dataType = this.getSimplifiedDataType(col.data_type);
                diagram += `        ${dataType} ${col.column_name}${pkMarker}${fkMarker}\n`;
            });
            
            if (table.columns.length > 10) {
                diagram += `        ... (+${table.columns.length - 10} atributos)\n`;
            }
            
            diagram += `    }\n`;
        });
        
        // Adicionar relacionamentos
        tables.forEach(table => {
            if (table.foreignKeys && table.foreignKeys.length > 0) {
                table.foreignKeys.forEach(fk => {
                    const cardinality = this.getCardinality(table, fk);
                    diagram += `    ${table.name} ${cardinality.from}--${cardinality.to} ${fk.foreign_table_name} : "${fk.column_name}"\n`;
                });
            }
        });
        
        diagram += '```\n';
        
        // Adicionar legenda
        diagram += '\n### Legenda\n';
        diagram += '- **PK**: Primary Key (Chave Primária)\n';
        diagram += '- **FK**: Foreign Key (Chave Estrangeira)\n';
        diagram += '- **||--o{**: Um para Muitos\n';
        diagram += '- **||--||**: Um para Um\n';
        diagram += '- **}o--o{**: Muitos para Muitos\n';
        
        return diagram;
    }
    
    /**
     * Gera diagrama no formato PlantUML
     * @param {array} tables - Lista de tabelas
     */
    static generatePlantUML(tables) {
        let diagram = '@startuml\n';
        diagram += '!theme plain\n';
        diagram += 'skinparam linetype ortho\n\n';
        
        // Configurações de estilo
        diagram += 'skinparam class {\n';
        diagram += '  BackgroundColor White\n';
        diagram += '  BorderColor Black\n';
        diagram += '  ArrowColor Blue\n';
        diagram += '}\n\n';
        
        // Adicionar entidades
        tables.forEach(table => {
            diagram += `class ${table.name} {\n`;
            
            // Adicionar atributos
            table.columns.forEach(col => {
                const isPK = table.primaryKeys?.includes(col.column_name);
                const isFK = table.foreignKeys?.some(fk => fk.column_name === col.column_name);
                let prefix = '';
                if (isPK) prefix = '{id} ';
                if (isFK) prefix = '{fk} ';
                diagram += `  ${prefix}${col.column_name} : ${this.getSimplifiedDataType(col.data_type)}\n`;
            });
            
            diagram += '}\n\n';
        });
        
        // Adicionar relacionamentos
        tables.forEach(table => {
            if (table.foreignKeys && table.foreignKeys.length > 0) {
                table.foreignKeys.forEach(fk => {
                    diagram += `${table.name} --> ${fk.foreign_table_name} : "${fk.column_name}"\n`;
                });
            }
        });
        
        diagram += '@enduml';
        
        return diagram;
    }
    
    /**
     * Gera descrição textual do diagrama
     * @param {array} tables - Lista de tabelas
     */
    static generateDescription(tables) {
        let description = '# Modelo Entidade-Relacionamento (MER)\n\n';
        
        description += `## Resumo\n`;
        description += `- **Total de Entidades:** ${tables.length}\n`;
        description += `- **Total de Relacionamentos:** ${this.countRelationships(tables)}\n`;
        description += `- **Total de Atributos:** ${this.countAttributes(tables)}\n\n`;
        
        description += `## Entidades\n\n`;
        
        tables.forEach(table => {
            description += `### 📌 ${table.name}\n\n`;
            description += `**Descrição:** ${this.generateEntityDescription(table)}\n\n`;
            
            description += `**Atributos:**\n`;
            description += `| Atributo | Tipo | Nulável | PK/FK | Descrição |\n`;
            description += `|----------|------|---------|-------|-----------|\n`;
            
                        table.columns.forEach(col => {
                const isPK = table.primaryKeys?.includes(col.column_name);
                const isFK = table.foreignKeys?.some(fk => fk.column_name === col.column_name);
                let pkFk = '';
                if (isPK) pkFk = '**PK**';
                if (isFK) pkFk += pkFk ? ' + **FK**' : '**FK**';
                
                description += `| ${col.column_name} | ${col.data_type || 'VARCHAR'} | ${col.is_nullable === 'YES' ? 'Sim' : 'Não'} | ${pkFk || '-'} | ${this.generateAttributeDescription(col)} |\n`;
            });
            
            description += `\n`;
            
            if (table.foreignKeys && table.foreignKeys.length > 0) {
                description += `**Relacionamentos:**\n`;
                table.foreignKeys.forEach(fk => {
                    description += `- ${table.name}.${fk.column_name} → ${fk.foreign_table_name}.${fk.foreign_column_name}\n`;
                });
                description += `\n`;
            }
        });
        
        description += `## Relacionamentos\n\n`;
        
        const relationships = this.extractRelationships(tables);
        relationships.forEach((rel, idx) => {
            description += `### ${idx + 1}. ${rel.fromTable} → ${rel.toTable}\n\n`;
            description += `- **Tipo:** ${rel.type}\n`;
            description += `- **Cardinalidade:** ${rel.cardinality}\n`;
            description += `- **Chave estrangeira:** ${rel.fkColumn}\n`;
            description += `- **Descrição:** ${rel.description}\n\n`;
        });
        
        return description;
    }
    
    /**
     * Gera MER (Modelo Entidade-Relacionamento) simplificado
     * @param {array} tables - Lista de tabelas
     */
    static generateMER(tables) {
        let mer = '# Modelo Entidade-Relacionamento (MER)\n\n';
        
        mer += '## Entidades e Atributos\n\n';
        
        tables.forEach(table => {
            mer += `### ${table.name.toUpperCase()}\n\n`;
            mer += `**Atributos:**\n`;
            
            table.columns.forEach(col => {
                const isPK = table.primaryKeys?.includes(col.column_name);
                const isFK = table.foreignKeys?.some(fk => fk.column_name === col.column_name);
                let marker = '';
                if (isPK) marker = ' (PK)';
                if (isFK) marker += marker ? ' (FK)' : ' (FK)';
                mer += `- ${col.column_name}${marker}: ${col.data_type || 'VARCHAR'}\n`;
            });
            
            mer += `\n`;
        });
        
        mer += '## Relacionamentos\n\n';
        
        const relationships = this.extractRelationships(tables);
        relationships.forEach(rel => {
            mer += `### ${rel.fromTable} —— ${rel.toTable}\n\n`;
            mer += `- **Cardinalidade:** ${rel.cardinality}\n`;
            mer += `- **Chave estrangeira:** ${rel.fkColumn}\n`;
            mer += `- **Obrigatoriedade:** ${rel.isOptional ? 'Opcional' : 'Obrigatório'}\n\n`;
        });
        
        return mer;
    }
    
    /**
     * Gera DER (Diagrama Entidade-Relacionamento) em formato texto
     * @param {array} tables - Lista de tabelas
     */
    static generateDER(tables) {
        let der = '# Diagrama Entidade-Relacionamento (DER)\n\n';
        
        der += '## Estrutura das Tabelas\n\n';
        
        tables.forEach(table => {
            der += `### Tabela: ${table.name}\n\n`;
            der += '```\n';
            der += `+${'─'.repeat(60)}+\n`;
            der += `| ${table.name.padEnd(58)} |\n`;
            der += `+${'─'.repeat(60)}+\n`;
            
            table.columns.forEach(col => {
                const isPK = table.primaryKeys?.includes(col.column_name);
                const isFK = table.foreignKeys?.some(fk => fk.column_name === col.column_name);
                let marker = '';
                if (isPK) marker = '🔑 ';
                if (isFK) marker = '🔗 ';
                if (isPK && isFK) marker = '🔑🔗 ';
                
                const colLine = `| ${marker}${col.column_name.padEnd(20)} : ${(col.data_type || 'VARCHAR').padEnd(20)} |`;
                der += `${colLine}\n`;
            });
            
            der += `+${'─'.repeat(60)}+\n\n`;
        });
        
        der += '## Relacionamentos\n\n';
        
        const relationships = this.extractRelationships(tables);
        relationships.forEach(rel => {
            der += `### ${rel.fromTable} → ${rel.toTable}\n\n`;
            der += '```\n';
            der += `${rel.fromTable} ${rel.cardinalityFrom}───${rel.cardinalityTo} ${rel.toTable}\n`;
            der += `    │                      │\n`;
            der += `    └── ${rel.fkColumn} ──────┘\n`;
            der += '```\n\n';
        });
        
        return der;
    }
    
    /**
     * Gera descrição da entidade baseada em seus atributos
     * @param {object} table - Tabela
     */
    static generateEntityDescription(table) {
        const hasId = table.columns.some(c => c.column_name === 'id');
        const hasName = table.columns.some(c => c.column_name.includes('nome'));
        const hasDate = table.columns.some(c => c.column_name.includes('data'));
        
        if (hasId && hasName) {
            return `Entidade que representa ${table.name.replace(/_/g, ' ')}. Contém identificador único e nome descritivo.`;
        } else if (hasId) {
            return `Entidade que representa ${table.name.replace(/_/g, ' ')}. Possui identificador único.`;
        } else {
            return `Entidade que armazena dados de ${table.name.replace(/_/g, ' ')}.`;
        }
    }
    
    /**
     * Gera descrição do atributo
     * @param {object} column - Coluna
     */
    static generateAttributeDescription(column) {
        const colName = column.column_name.toLowerCase();
        
        if (colName === 'id') return 'Identificador único do registro';
        if (colName === 'nome') return 'Nome descritivo da entidade';
        if (colName === 'email') return 'Endereço de email para contato';
        if (colName === 'cpf') return 'Cadastro de Pessoa Física (11 dígitos)';
        if (colName === 'cnpj') return 'Cadastro Nacional de Pessoa Jurídica (14 dígitos)';
        if (colName.includes('data')) return 'Data referente ao evento';
        if (colName.includes('valor')) return 'Valor monetário';
        if (colName.includes('ativo')) return 'Indicador de registro ativo/inativo';
        
        return `Atributo ${column.column_name} do tipo ${column.data_type || 'VARCHAR'}`;
    }
    
    /**
     * Obtém tipo de dado simplificado para diagrama
     * @param {string} dataType - Tipo de dado original
     */
    static getSimplifiedDataType(dataType) {
        if (!dataType) return 'VARCHAR';
        
        const type = dataType.toLowerCase();
        
        if (type.includes('int') || type.includes('serial')) return 'INTEGER';
        if (type.includes('varchar') || type.includes('text') || type.includes('char')) return 'STRING';
        if (type.includes('decimal') || type.includes('numeric') || type.includes('float')) return 'DECIMAL';
        if (type.includes('date') || type.includes('time') || type.includes('timestamp')) return 'DATE';
        if (type.includes('bool')) return 'BOOLEAN';
        if (type.includes('json')) return 'JSON';
        if (type.includes('uuid')) return 'UUID';
        
        return 'VARCHAR';
    }
    
    /**
     * Obtém cardinalidade do relacionamento
     * @param {object} table - Tabela
     * @param {object} fk - Chave estrangeira
     */
    static getCardinality(table, fk) {
        // Verificar se a chave estrangeira é única
        const isUnique = table.primaryKeys?.includes(fk.column_name) || 
                        table.columns.some(c => c.column_name === fk.column_name && c.is_unique);
        
        if (isUnique) {
            return { from: '||--||', to: '||--||', type: 'one-to-one' };
        } else {
            return { from: '||--o{', to: '}o--||', type: 'one-to-many' };
        }
    }
    
    /**
     * Conta total de relacionamentos
     * @param {array} tables - Lista de tabelas
     */
    static countRelationships(tables) {
        return tables.reduce((sum, table) => sum + (table.foreignKeys?.length || 0), 0);
    }
    
    /**
     * Conta total de atributos
     * @param {array} tables - Lista de tabelas
     */
    static countAttributes(tables) {
        return tables.reduce((sum, table) => sum + (table.columns?.length || 0), 0);
    }
    
    /**
     * Analisa composição do banco
     * @param {array} tables - Lista de tabelas
     */
    static analyzeComposition(tables) {
        const composition = {
            tablesWithPK: tables.filter(t => t.primaryKeys && t.primaryKeys.length > 0).length,
            tablesWithFK: tables.filter(t => t.foreignKeys && t.foreignKeys.length > 0).length,
            tablesWithCompositePK: tables.filter(t => t.primaryKeys && t.primaryKeys.length > 1).length,
            totalColumns: this.countAttributes(tables),
            avgColumnsPerTable: (this.countAttributes(tables) / tables.length).toFixed(1)
        };
        
        return composition;
    }
    
    /**
     * Extrai relacionamentos únicos
     * @param {array} tables - Lista de tabelas
     */
    static extractRelationships(tables) {
        const relationships = [];
        const seen = new Set();
        
        tables.forEach(table => {
            if (table.foreignKeys) {
                table.foreignKeys.forEach(fk => {
                    const key = `${table.name}->${fk.foreign_table_name}`;
                    if (!seen.has(key)) {
                        seen.add(key);
                        
                        // Determinar tipo de relacionamento
                        const isFromUnique = table.primaryKeys?.includes(fk.column_name);
                        const isToUnique = true; // Assumindo que FK aponta para PK
                        
                        let type = 'one-to-many';
                        let cardinality = '1:N';
                        
                        if (isFromUnique && isToUnique) {
                            type = 'one-to-one';
                            cardinality = '1:1';
                        } else if (!isFromUnique && !isToUnique) {
                            type = 'many-to-many';
                            cardinality = 'N:N';
                        }
                        
                        relationships.push({
                            fromTable: table.name,
                            toTable: fk.foreign_table_name,
                            fkColumn: fk.column_name,
                            fkReference: fk.foreign_column_name,
                            type: type,
                            cardinality: cardinality,
                            cardinalityFrom: isFromUnique ? '1' : 'N',
                            cardinalityTo: '1',
                            isOptional: table.columns.some(c => 
                                c.column_name === fk.column_name && c.is_nullable === 'YES'
                            ),
                            description: `${table.name} se relaciona com ${fk.foreign_table_name} através da chave ${fk.column_name}`
                        });
                    }
                });
            }
        });
        
        return relationships;
    }
    
    /**
     * Exporta diagrama como SVG (via Mermaid)
     * @param {array} tables - Lista de tabelas
     */
    static async exportAsSVG(tables) {
        const mermaid = this.generateMermaid(tables);
        // Nota: Para gerar SVG real, seria necessário usar puppeteer ou API do Mermaid
        // Esta é uma versão simplificada
        return {
            success: true,
            message: 'Para gerar SVG, utilize o formato Mermaid e renderize com a biblioteca mermaid.js',
            mermaid: mermaid
        };
    }
    
    /**
     * Gera código para visualização no frontend
     * @param {array} tables - Lista de tabelas
     */
    static generateFrontendCode(tables) {
        const mermaid = this.generateMermaid(tables);
        
        return `
<!-- Código para incorporar no frontend -->
<div class="diagram-container">
    <pre class="mermaid">
${mermaid.replace(/```mermaid\n/, '').replace(/```\n?$/, '')}
    </pre>
</div>

<script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
<script>
    mermaid.initialize({ 
        startOnLoad: true,
        theme: 'base',
        themeVariables: {
            'primaryColor': '#3b82f6',
            'primaryBorderColor': '#1e293b',
            'primaryTextColor': '#1e293b',
            'lineColor': '#64748b',
            'secondaryColor': '#f8fafc',
            'tertiaryColor': '#e2e8f0'
        }
    });
</script>
        `;
    }
    
    /**
     * Gera estatísticas do diagrama
     * @param {array} tables - Lista de tabelas
     */
    static generateStatistics(tables) {
        const relationships = this.extractRelationships(tables);
        
        const stats = {
            entities: tables.length,
            relationships: relationships.length,
            attributes: this.countAttributes(tables),
            density: (relationships.length / (tables.length * (tables.length - 1) || 1)).toFixed(3),
            connectivity: {
                isolated: tables.filter(t => !t.foreignKeys || t.foreignKeys.length === 0).length,
                connected: tables.filter(t => t.foreignKeys && t.foreignKeys.length > 0).length,
                highlyConnected: tables.filter(t => t.foreignKeys && t.foreignKeys.length > 2).length
            },
            relationshipTypes: {
                oneToOne: relationships.filter(r => r.type === 'one-to-one').length,
                oneToMany: relationships.filter(r => r.type === 'one-to-many').length,
                manyToMany: relationships.filter(r => r.type === 'many-to-many').length
            }
        };
        
        return stats;
    }
}

module.exports = DiagramService;