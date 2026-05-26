/**
 * SonarDB Analyzer - Análise e Visualização de Resultados
 * Renderização de normalização, ACID, segurança, performance, diagramas e correções
 */

// ============================================
// VARIÁVEIS GLOBAIS
// ============================================
let currentAnalysisData = null;
let currentDiagramType = 'mermaid';

// ============================================
// INICIALIZAÇÃO
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initializeAnalysisEvents();
});

/**
 * Inicializa eventos relacionados à análise
 */
function initializeAnalysisEvents() {
    // Eventos de diagramas
    document.querySelectorAll('.diagram-tab').forEach(tab => {
        tab.addEventListener('click', (e) => {
            const diagramType = tab.getAttribute('data-diagram');
            if (diagramType) {
                switchDiagramTab(diagramType);
            }
        });
    });
    
    // Eventos de cópia de script
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('copy-script')) {
            const scriptContent = e.target.previousElementSibling?.textContent;
            if (scriptContent) {
                copyToClipboard(scriptContent);
                showToast('Script copiado para a área de transferência', 'success');
            }
        }
    });
}

// ============================================
// RENDERIZAÇÃO DA ABA DE NORMALIZAÇÃO
// ============================================

/**
 * Renderiza a aba de normalização
 */
function renderNormalizationTab() {
    const container = document.getElementById('normalizationContent');
    if (!container || !AppState.analysis.data) return;
    
    const data = AppState.analysis.data;
    const normalization = data.normalization;
    
    if (!normalization || !normalization.forms) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📐</div>
                <h4>Dados de normalização não disponíveis</h4>
                <p>Realize uma nova análise para obter os dados</p>
            </div>
        `;
        return;
    }
    
    const forms = [
        { key: 'firstNormalForm', name: '1ª Forma Normal (1FN)', description: 'Atomicidade dos dados - Sem grupos repetitivos' },
        { key: 'secondNormalForm', name: '2ª Forma Normal (2FN)', description: 'Dependência total da chave primária' },
        { key: 'thirdNormalForm', name: '3ª Forma Normal (3FN)', description: 'Sem dependências transitivas' },
        { key: 'fourthNormalForm', name: '4ª Forma Normal (4FN)', description: 'Sem dependências multivaloradas' },
        { key: 'fifthNormalForm', name: '5ª Forma Normal (5FN)', description: 'Sem dependências de junção' },
        { key: 'sixthNormalForm', name: '6ª Forma Normal (6FN)', description: 'Dados temporais normalizados' },
        { key: 'seventhNormalForm', name: '7ª Forma Normal (7FN)', description: 'Otimização para OLAP' },
        { key: 'eighthNormalForm', name: '8ª Forma Normal (8FN)', description: 'Preparado para Big Data' }
    ];
    
    let html = `
        <div class="normalization-summary">
            <div class="summary-stats">
                <div class="stat">
                    <span class="stat-value">${normalization.score?.percentage || 0}%</span>
                    <span class="stat-label">Score Total</span>
                </div>
                <div class="stat">
                    <span class="stat-value">${Object.values(normalization.forms).filter(f => f.passed).length}/8</span>
                    <span class="stat-label">Formas Aprovadas</span>
                </div>
                <div class="stat">
                    <span class="stat-value">${Object.values(normalization.forms).reduce((sum, f) => sum + (f.violations?.length || 0), 0)}</span>
                    <span class="stat-label">Total de Violações</span>
                </div>
            </div>
        </div>
    `;
    
    forms.forEach(form => {
        const formData = normalization.forms[form.key];
        const passed = formData?.passed || false;
        const violations = formData?.violations || [];
        const score = formData?.score || 0;
        
        html += `
            <details class="norm-form-card" ${!passed ? 'open' : ''}>
                <summary>
                    <div class="summary-header">
                        <span class="form-name">${form.name}</span>
                        <div class="form-status">
                            ${passed ? '<span class="badge badge-success">✅ APROVADO</span>' : '<span class="badge badge-danger">❌ VIOLAÇÕES</span>'}
                            <span class="form-score">${score}/12.5</span>
                        </div>
                    </div>
                    <p class="form-description">${form.description}</p>
                </summary>
                <div class="norm-details">
        `;
        
        if (violations.length > 0) {
            html += `
                <h4>Violações Encontradas (${violations.length})</h4>
                <div class="violations-list">
            `;
            
            violations.forEach(violation => {
                html += `
                    <div class="violation-card">
                        <div class="violation-header">
                            <span class="violation-type">${violation.type || 'Violação'}</span>
                            <span class="violation-severity severity-${violation.severity?.toLowerCase()}">${violation.severity || 'MEDIUM'}</span>
                        </div>
                        <div class="violation-table">📋 Tabela: ${violation.table}</div>
                        <div class="violation-issue">${violation.issue}</div>
                        ${violation.columns ? `<div class="violation-columns">📝 Colunas: ${violation.columns.join(', ')}</div>` : ''}
                        ${violation.correction ? `
                            <details class="correction-details">
                                <summary>🔧 Ver Script de Correção</summary>
                                <pre class="correction-script">${escapeHtml(violation.correction)}</pre>
                                <button class="copy-script">📋 Copiar Script</button>
                            </details>
                        ` : ''}
                    </div>
                `;
            });
            
            html += `</div>`;
        } else if (passed) {
            html += `
                <div class="success-message">
                    <span>✅</span>
                    <p>Esta forma normal está completamente atendida. O banco de dados segue as boas práticas para ${form.name}.</p>
                </div>
            `;
        } else {
            html += `
                <div class="info-message">
                    <span>ℹ️</span>
                    <p>Nenhuma violação específica detectada, mas a verificação automática pode não ter identificado todos os casos.</p>
                </div>
            `;
        }
        
        html += `
                </div>
            </details>
        `;
    });
    
    container.innerHTML = html;
}

// ============================================
// RENDERIZAÇÃO DA ABA ACID
// ============================================

/**
 * Renderiza a aba de propriedades ACID
 */
function renderAcidTab() {
    const container = document.getElementById('acidContent');
    if (!container || !AppState.analysis.data) return;
    
    const data = AppState.analysis.data;
    const acid = data.acid;
    
    if (!acid || !acid.properties) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⚡</div>
                <h4>Dados ACID não disponíveis</h4>
                <p>Realize uma nova análise para obter os dados</p>
            </div>
        `;
        return;
    }
    
    const properties = [
        { key: 'atomicity', name: 'Atomicidade', icon: '🔬', description: 'Transações são executadas completamente ou não são executadas' },
        { key: 'consistency', name: 'Consistência', icon: '📊', description: 'Dados sempre em estado válido após transações' },
        { key: 'isolation', name: 'Isolamento', icon: '🔒', description: 'Transações concorrentes não interferem entre si' },
        { key: 'durability', name: 'Durabilidade', icon: '💾', description: 'Dados persistem mesmo após falhas' }
    ];
    
    let html = `
        <div class="acid-summary">
            <div class="acid-score">
                <div class="score-circle" style="background: conic-gradient(${getScoreColor(acid.score?.percentage || 0)} 0deg ${(acid.score?.percentage || 0) * 3.6}deg, #e2e8f0 ${(acid.score?.percentage || 0) * 3.6}deg 360deg)">
                    <div class="score-inner">
                        <span class="score-value">${acid.score?.percentage || 0}%</span>
                        <span class="score-label">ACID Score</span>
                    </div>
                </div>
            </div>
        </div>
        <div class="acid-grid">
    `;
    
    properties.forEach(prop => {
        const propData = acid.properties[prop.key];
        const passed = propData?.passed || false;
        
        html += `
            <div class="acid-card">
                <div class="acid-header">
                    <span class="acid-icon">${prop.icon}</span>
                    <span class="acid-title">${prop.name}</span>
                    <span class="acid-status">${passed ? '✅' : '⚠️'}</span>
                </div>
                <div class="acid-description">${prop.description}</div>
                <div class="acid-details">${propData?.details || 'Informações não disponíveis'}</div>
                ${propData?.recommendations && propData.recommendations.length > 0 ? `
                    <div class="acid-recommendations">
                        <strong>Recomendações:</strong>
                        <ul>
                            ${propData.recommendations.map(rec => `<li>${rec}</li>`).join('')}
                        </ul>
                    </div>
                ` : ''}
            </div>
        `;
    });
    
    html += `</div>`;
    
    container.innerHTML = html;
}

// ============================================
// RENDERIZAÇÃO DA ABA DE SEGURANÇA
// ============================================

/**
 * Renderiza a aba de segurança
 */
function renderSecurityTab() {
    const container = document.getElementById('securityContent');
    if (!container || !AppState.analysis.data) return;
    
    const data = AppState.analysis.data;
    const security = data.security;
    
    if (!security) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🔒</div>
                <h4>Dados de segurança não disponíveis</h4>
                <p>Realize uma nova análise para obter os dados</p>
            </div>
        `;
        return;
    }
    
    const securityScore = document.getElementById('securityScore');
    if (securityScore) {
        securityScore.textContent = `${security.score || 0}%`;
        securityScore.className = `badge ${(security.score || 0) >= 70 ? 'badge-success' : 'badge-warning'}`;
    }
    
    const items = [
        { key: 'sslConfigured', name: 'SSL/TLS', icon: '🔐', description: 'Conexões criptografadas' },
        { key: 'strongPasswords', name: 'Senhas Fortes', icon: '🔑', description: 'Hash de senhas implementado' },
        { key: 'auditLogs', name: 'Auditoria', icon: '📝', description: 'Logs de alterações' },
        { key: 'leastPrivilege', name: 'Privilégios Mínimos', icon: '👤', description: 'Separação de esquemas e permissões' },
        { key: 'encryption', name: 'Criptografia', icon: '🔒', description: 'Dados sensíveis criptografados' }
    ];
    
    let html = `
        <div class="security-summary">
            <div class="security-score">
                <div class="score-circle" style="background: conic-gradient(${getScoreColor(security.score || 0)} 0deg ${(security.score || 0) * 3.6}deg, #e2e8f0 ${(security.score || 0) * 3.6}deg 360deg)">
                    <div class="score-inner">
                        <span class="score-value">${security.score || 0}%</span>
                        <span class="score-label">Security Score</span>
                    </div>
                </div>
            </div>
        </div>
        <div class="security-grid">
    `;
    
    items.forEach(item => {
        const passed = security[item.key] || false;
        
        html += `
            <div class="security-item">
                <div class="security-header">
                    <span class="security-icon">${item.icon}</span>
                    <span class="security-name">${item.name}</span>
                    <span class="security-status">${passed ? '✅' : '❌'}</span>
                </div>
                <div class="security-description">${item.description}</div>
                <div class="security-status-text ${passed ? 'text-success' : 'text-danger'}">
                    ${passed ? 'Configurado corretamente' : 'Não configurado ou detectado'}
                </div>
            </div>
        `;
    });
    
    html += `</div>`;
    
    if (security.vulnerabilities && security.vulnerabilities.length > 0) {
        html += `
            <div class="vulnerabilities-section">
                <h4>⚠️ Vulnerabilidades Detectadas</h4>
                <div class="vulnerabilities-list">
                    ${security.vulnerabilities.map(vuln => `
                        <div class="vulnerability-item severity-${vuln.severity?.toLowerCase()}">
                            <strong>${vuln.title}</strong>
                            <p>${vuln.description}</p>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }
    
    if (security.recommendations && security.recommendations.length > 0) {
        html += `
            <div class="recommendations-section">
                <h4>💡 Recomendações de Segurança</h4>
                <ul>
                    ${security.recommendations.map(rec => `<li>${rec}</li>`).join('')}
                </ul>
            </div>
        `;
    }
    
    container.innerHTML = html;
}

// ============================================
// RENDERIZAÇÃO DA ABA DE PERFORMANCE
// ============================================

/**
 * Renderiza a aba de performance
 */
function renderPerformanceTab() {
    const container = document.getElementById('performanceContent');
    if (!container || !AppState.analysis.data) return;
    
    const data = AppState.analysis.data;
    const performance = data.performance;
    
    if (!performance) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🚀</div>
                <h4>Dados de performance não disponíveis</h4>
                <p>Realize uma nova análise para obter os dados</p>
            </div>
        `;
        return;
    }
    
    const perfScore = document.getElementById('performanceScore');
    if (perfScore) {
        perfScore.textContent = `${performance.score || 0}%`;
        perfScore.className = `badge ${(performance.score || 0) >= 70 ? 'badge-success' : 'badge-warning'}`;
    }
    
    const items = [
        { key: 'indexes', name: 'Índices', icon: '🔍', description: 'Índices para consultas otimizadas' },
        { key: 'partitioning', name: 'Particionamento', icon: '📂', description: 'Tabelas particionadas para grandes volumes' },
        { key: 'queryCache', name: 'Cache de Queries', icon: '⚡', description: 'Cache para consultas frequentes' },
        { key: 'connectionPool', name: 'Pool de Conexões', icon: '🔌', description: 'Gerenciamento eficiente de conexões' }
    ];
    
    let html = `
        <div class="performance-summary">
            <div class="performance-score">
                <div class="score-circle" style="background: conic-gradient(${getScoreColor(performance.score || 0)} 0deg ${(performance.score || 0) * 3.6}deg, #e2e8f0 ${(performance.score || 0) * 3.6}deg 360deg)">
                    <div class="score-inner">
                        <span class="score-value">${performance.score || 0}%</span>
                        <span class="score-label">Performance Score</span>
                    </div>
                </div>
            </div>
        </div>
        <div class="performance-grid">
    `;
    
    items.forEach(item => {
        const passed = performance[item.key] || false;
        
        html += `
            <div class="performance-item">
                <div class="performance-header">
                    <span class="performance-icon">${item.icon}</span>
                    <span class="performance-name">${item.name}</span>
                    <span class="performance-status">${passed ? '✅' : '⚠️'}</span>
                </div>
                <div class="performance-description">${item.description}</div>
                <div class="performance-status-text ${passed ? 'text-success' : 'text-warning'}">
                    ${passed ? 'Otimizado' : 'Necessita otimização'}
                </div>
            </div>
        `;
    });
    
    html += `</div>`;
    
    if (performance.recommendations && performance.recommendations.length > 0) {
        html += `
            <div class="recommendations-section">
                <h4>🚀 Recomendações de Performance</h4>
                <ul>
                    ${performance.recommendations.map(rec => `<li>${rec}</li>`).join('')}
                </ul>
            </div>
        `;
    }
    
    container.innerHTML = html;
}

// ============================================
// RENDERIZAÇÃO DA ABA DE DIAGRAMAS
// ============================================

/**
 * Renderiza a aba de diagramas
 */
function renderDiagramsTab() {
    const container = document.getElementById('diagramsContent');
    if (!container || !AppState.analysis.data) return;
    
    const data = AppState.analysis.data;
    const diagrams = data.diagrams;
    
    if (!diagrams) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📈</div>
                <h4>Diagramas não disponíveis</h4>
                <p>Realize uma nova análise para gerar os diagramas</p>
            </div>
        `;
        return;
    }
    
    // Renderizar o diagrama ativo
    renderCurrentDiagram(diagrams);
}

/**
 * Renderiza o diagrama atual baseado no tipo selecionado
 * @param {object} diagrams - Objeto com todos os diagramas
 */
function renderCurrentDiagram(diagrams) {
    const container = document.getElementById('diagramsContent');
    if (!container) return;
    
    let diagramContent = '';
    let diagramTitle = '';
    
    switch(currentDiagramType) {
        case 'mermaid':
            diagramContent = diagrams.mermaid || 'Diagrama Mermaid não disponível';
            diagramTitle = 'Diagrama Mermaid';
            break;
        case 'plantuml':
            diagramContent = diagrams.plantUml || 'Diagrama PlantUML não disponível';
            diagramTitle = 'Diagrama PlantUML';
            break;
        case 'mer':
            diagramContent = diagrams.mer || 'MER não disponível';
            diagramTitle = 'Modelo Entidade-Relacionamento (MER)';
            break;
        case 'der':
            diagramContent = diagrams.der || 'DER não disponível';
            diagramTitle = 'Diagrama Entidade-Relacionamento (DER)';
            break;
        default:
            diagramContent = diagrams.mermaid || 'Diagrama não disponível';
            diagramTitle = 'Diagrama Mermaid';
    }
    
    container.innerHTML = `
        <div class="diagram-container">
            <h4>${diagramTitle}</h4>
            ${currentDiagramType === 'mermaid' ? `
                <pre class="mermaid">
${diagramContent.replace(/```mermaid\n?/g, '').replace(/```\n?$/g, '')}
                </pre>
            ` : `
                <pre>${escapeHtml(diagramContent)}</pre>
            `}
        </div>
        ${diagrams.summary ? `
            <div class="diagram-summary">
                <h4>Estatísticas do Diagrama</h4>
                <div class="summary-stats">
                    <div class="stat">
                        <span class="stat-value">${diagrams.summary.entities || 0}</span>
                        <span class="stat-label">Entidades</span>
                    </div>
                    <div class="stat">
                        <span class="stat-value">${diagrams.summary.relationships || 0}</span>
                        <span class="stat-label">Relacionamentos</span>
                    </div>
                    <div class="stat">
                        <span class="stat-value">${diagrams.summary.attributes || 0}</span>
                        <span class="stat-label">Atributos</span>
                    </div>
                </div>
            </div>
        ` : ''}
    `;
    
    // Renderizar Mermaid se necessário
    if (currentDiagramType === 'mermaid') {
        setTimeout(() => {
            mermaid.contentLoaded();
        }, 100);
    }
}

/**
 * Alterna entre tipos de diagrama
 * @param {string} diagramType - Tipo do diagrama
 */
function switchDiagramTab(diagramType) {
    currentDiagramType = diagramType;
    
    // Atualizar abas
    document.querySelectorAll('.diagram-tab').forEach(tab => {
        const type = tab.getAttribute('data-diagram');
        if (type === diagramType) {
            tab.classList.add('active');
        } else {
            tab.classList.remove('active');
        }
    });
    
    // Re-renderizar diagrama
    if (AppState.analysis.data?.diagrams) {
        renderCurrentDiagram(AppState.analysis.data.diagrams);
    }
}

/**
 * Copia o diagrama atual para a área de transferência
 */
function copyCurrentDiagram() {
    const container = document.getElementById('diagramsContent');
    const pre = container?.querySelector('pre');
    
    if (pre) {
        const content = pre.textContent;
        copyToClipboard(content);
        showToast('Diagrama copiado para a área de transferência', 'success');
    } else {
        showToast('Nenhum diagrama para copiar', 'warning');
    }
}

/**
 * Baixa o diagrama atual como arquivo
 */
function downloadCurrentDiagram() {
    const container = document.getElementById('diagramsContent');
    const pre = container?.querySelector('pre');
    
    if (pre) {
        const content = pre.textContent;
        const extension = currentDiagramType === 'mermaid' ? 'mmd' : 
                         currentDiagramType === 'plantuml' ? 'puml' : 'txt';
        const filename = `diagram_${currentDiagramType}.${extension}`;
        
        downloadFile(content, filename);
        showToast('Diagrama baixado com sucesso', 'success');
    } else {
        showToast('Nenhum diagrama para baixar', 'warning');
    }
}

// ============================================
// RENDERIZAÇÃO DA ABA DE CORREÇÕES
// ============================================

/**
 * Renderiza a aba de correções
 */
function renderCorrectionsTab() {
    const container = document.getElementById('correctionsContent');
    if (!container || !AppState.analysis.data) return;
    
    const data = AppState.analysis.data;
    const corrections = data.corrections;
    
    if (!corrections || corrections.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🎉</div>
                <h4>Nenhuma correção necessária!</h4>
                <p>O banco de dados está em conformidade com todas as boas práticas</p>
            </div>
        `;
        return;
    }
    
    // Agrupar por categoria e prioridade
    const grouped = {
        CRITICAL: corrections.filter(c => c.severity === 'CRITICAL'),
        HIGH: corrections.filter(c => c.severity === 'HIGH'),
        MEDIUM: corrections.filter(c => c.severity === 'MEDIUM'),
        LOW: corrections.filter(c => c.severity === 'LOW')
    };
    
    let html = `
        <div class="corrections-summary">
            <div class="summary-stats">
                <div class="stat critical">
                    <span class="stat-value">${grouped.CRITICAL.length}</span>
                    <span class="stat-label">Críticas</span>
                </div>
                <div class="stat high">
                    <span class="stat-value">${grouped.HIGH.length}</span>
                    <span class="stat-label">Altas</span>
                </div>
                <div class="stat medium">
                    <span class="stat-value">${grouped.MEDIUM.length}</span>
                    <span class="stat-label">Médias</span>
                </div>
                <div class="stat low">
                    <span class="stat-value">${grouped.LOW.length}</span>
                    <span class="stat-label">Baixas</span>
                </div>
            </div>
        </div>
        <div class="corrections-list">
    `;
    
    // Renderizar críticas primeiro
    if (grouped.CRITICAL.length > 0) {
        html += `<h3 class="severity-critical">🔴 Correções Críticas (${grouped.CRITICAL.length})</h3>`;
        html += grouped.CRITICAL.map(correction => renderCorrectionCard(correction)).join('');
    }
    
    if (grouped.HIGH.length > 0) {
        html += `<h3 class="severity-high">🟠 Correções Altas (${grouped.HIGH.length})</h3>`;
        html += grouped.HIGH.map(correction => renderCorrectionCard(correction)).join('');
    }
    
    if (grouped.MEDIUM.length > 0) {
        html += `<h3 class="severity-medium">🟡 Correções Médias (${grouped.MEDIUM.length})</h3>`;
        html += grouped.MEDIUM.map(correction => renderCorrectionCard(correction)).join('');
    }
    
    if (grouped.LOW.length > 0) {
        html += `<h3 class="severity-low">🟢 Correções Baixas (${grouped.LOW.length})</h3>`;
        html += grouped.LOW.map(correction => renderCorrectionCard(correction)).join('');
    }
    
    html += `</div>`;
    
    container.innerHTML = html;
}

/**
 * Renderiza um card de correção
 * @param {object} correction - Objeto de correção
 * @returns {string} HTML do card
 */
function renderCorrectionCard(correction) {
    return `
        <div class="correction-card">
            <div class="correction-header" onclick="toggleCorrection(this)">
                <div class="correction-title">
                    <strong>[${correction.category || 'Geral'}]</strong> ${correction.title}
                </div>
                <div class="correction-severity severity-${correction.severity?.toLowerCase()}">${correction.severity || 'MEDIUM'}</div>
            </div>
            <div class="correction-body">
                <div class="correction-description">
                    <strong>Descrição:</strong> ${correction.description}
                </div>
                ${correction.table ? `<div class="correction-table"><strong>Tabela:</strong> ${correction.table}</div>` : ''}
                ${correction.script ? `
                    <div class="correction-script-container">
                        <strong>Script de Correção:</strong>
                        <pre class="correction-script">${escapeHtml(correction.script)}</pre>
                        <button class="copy-script">📋 Copiar Script</button>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
}

/**
 * Expande/recolhe card de correção
 * @param {HTMLElement} header - Elemento header clicado
 */
function toggleCorrection(header) {
    const body = header.nextElementSibling;
    if (body) {
        body.classList.toggle('open');
    }
}

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

/**
 * Copia texto para a área de transferência
 * @param {string} text - Texto a copiar
 */
function copyToClipboard(text) {
    navigator.clipboard.writeText(text).catch(err => {
        console.error('Erro ao copiar:', err);
        // Fallback
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
    });
}

/**
 * Baixa arquivo
 * @param {string} content - Conteúdo do arquivo
 * @param {string} filename - Nome do arquivo
 */
function downloadFile(content, filename) {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// Exportar funções globais
window.renderNormalizationTab = renderNormalizationTab;
window.renderAcidTab = renderAcidTab;
window.renderSecurityTab = renderSecurityTab;
window.renderPerformanceTab = renderPerformanceTab;
window.renderDiagramsTab = renderDiagramsTab;
window.renderCorrectionsTab = renderCorrectionsTab;
window.switchDiagramTab = switchDiagramTab;
window.copyCurrentDiagram = copyCurrentDiagram;
window.downloadCurrentDiagram = downloadCurrentDiagram;
window.toggleCorrection = toggleCorrection;
window.copyToClipboard = copyToClipboard;