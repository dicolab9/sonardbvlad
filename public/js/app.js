/**
 * SonarDB Analyzer - Aplicação Principal
 * Gerenciamento de estado, navegação e eventos globais
 */

// ============================================
// ESTADO GLOBAL DA APLICAÇÃO
// ============================================
const AppState = {
    // Estado da conexão
    connection: {
        isConnected: false,
        config: null,
        databases: [],
        selectedDatabase: null
    },
    
    // Estado da análise
    analysis: {
        hasAnalysis: false,
        data: null,
        timestamp: null
    },
    
    // Estado da UI
    ui: {
        activeTab: 'dashboard',
        isLoading: false,
        theme: 'light'
    },
    
    // Configurações
    settings: {
        autoRefresh: false,
        refreshInterval: 30000,
        notifications: true
    }
};

// ============================================
// INICIALIZAÇÃO
// ============================================
// Modificar o DOMContentLoaded para incluir a inicialização da navegação
document.addEventListener('DOMContentLoaded', () => {
    console.log('🚀 SonarDB Analyzer iniciado');
    
    // Inicializar componentes
    initializeMermaid();
    initializeEventListeners();
    initializeNavigation(); // NOVA FUNÇÃO
    loadSavedSettings();
    checkExistingAnalysis();
    
    // Atualizar UI
    updateUIBasedOnState();
});

/**
 * Inicializa o Mermaid para diagramas
 */
function initializeMermaid() {
    mermaid.initialize({
        startOnLoad: false,
        theme: 'base',
        themeVariables: {
            'primaryColor': '#3b82f6',
            'primaryBorderColor': '#1e293b',
            'primaryTextColor': '#1e293b',
            'lineColor': '#64748b',
            'secondaryColor': '#f8fafc',
            'tertiaryColor': '#e2e8f0',
            'fontFamily': 'Inter, sans-serif'
        },
        securityLevel: 'loose',
        flowchart: {
            useMaxWidth: true,
            htmlLabels: true,
            curve: 'basis'
        }
    });
}

/**
 * Inicializa todos os event listeners
 */
function initializeEventListeners() {
    // Navegação entre abas - CORRIGIDO
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tabName = item.getAttribute('data-tab');
            if (tabName) {
                console.log(`📌 Clique no menu: ${tabName}`);
                switchTab(tabName);
            }
        });
    });
    
    // Botão de análise
    const analyzeBtn = document.getElementById('analyzeBtn');
    if (analyzeBtn) {
        analyzeBtn.addEventListener('click', () => {
            if (AppState.connection.selectedDatabase) {
                startAnalysis();
            } else {
                showToast('Selecione uma base de dados primeiro', 'warning');
                switchTab('connection');
            }
        });
    }
    
    // Botão de exportação
    const exportBtn = document.getElementById('exportBtn');
    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            exportReport();
        });
    }
    
    // Botões de diagrama
    const copyDiagramBtn = document.getElementById('copyDiagramBtn');
    if (copyDiagramBtn) {
        copyDiagramBtn.addEventListener('click', copyCurrentDiagram);
    }
    
    const downloadDiagramBtn = document.getElementById('downloadDiagramBtn');
    if (downloadDiagramBtn) {
        downloadDiagramBtn.addEventListener('click', downloadCurrentDiagram);
    }
    
    // Botões de normalização expandir/recolher
    const expandAllNorm = document.getElementById('expandAllNorm');
    if (expandAllNorm) {
        expandAllNorm.addEventListener('click', expandAllNormalizationDetails);
    }
    
    const collapseAllNorm = document.getElementById('collapseAllNorm');
    if (collapseAllNorm) {
        collapseAllNorm.addEventListener('click', collapseAllNormalizationDetails);
    }
    
    // Botões de exportação de relatórios
    document.querySelectorAll('.export-format').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const card = e.target.closest('.report-card');
            const format = card?.getAttribute('data-format');
            if (format) {
                exportReportFormat(format);
            }
        });
    });
    
    // Fechar toast
    const toastClose = document.querySelector('.toast-close');
    if (toastClose) {
        toastClose.addEventListener('click', () => {
            hideToast();
        });
    }
    
    // Refresh dashboard
    const refreshDashboard = document.getElementById('refreshDashboard');
    if (refreshDashboard) {
        refreshDashboard.addEventListener('click', () => {
            if (AppState.analysis.hasAnalysis) {
                renderDashboard();
                showToast('Dashboard atualizado', 'success');
            }
        });
    }
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        // Ctrl + Enter: Analisar
        if (e.ctrlKey && e.key === 'Enter') {
            e.preventDefault();
            if (AppState.connection.selectedDatabase) {
                startAnalysis();
            }
        }
        
        // Ctrl + E: Exportar
        if (e.ctrlKey && e.key === 'e') {
            e.preventDefault();
            exportReport();
        }
        
        // Esc: Fechar loading overlay
        if (e.key === 'Escape') {
            hideLoading();
        }
    });
}

/**
 * Alterna entre abas
 * @param {string} tabName - Nome da aba
 */
function switchTab(tabName) {
    console.log(`🔄 Alternando para aba: ${tabName}`);
    
    // Atualizar estado
    AppState.ui.activeTab = tabName;
    
    // Atualizar navegação - remover active de todos e adicionar no clicado
    document.querySelectorAll('.nav-item').forEach(item => {
        const itemTab = item.getAttribute('data-tab');
        if (itemTab === tabName) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });
    
    // Esconder TODOS os tab-panes
    document.querySelectorAll('.tab-pane').forEach(pane => {
        pane.classList.remove('active');
        pane.style.display = 'none';
    });
    
    // Mostrar apenas o tab-pane selecionado
    const activePane = document.getElementById(`${tabName}-tab`);
    if (activePane) {
        activePane.classList.add('active');
        activePane.style.display = 'block';
        console.log(`✅ Aba ${tabName} ativada`);
    } else {
        console.warn(`⚠️ Aba ${tabName} não encontrada`);
    }
    
    // Renderizar conteúdo específico da aba se houver análise
    if (AppState.analysis.hasAnalysis) {
        renderTabContent(tabName);
    }
    
    // Salvar aba ativa
    localStorage.setItem('activeTab', tabName);
}

/**
 * Renderiza conteúdo específico da aba
 * @param {string} tabName - Nome da aba
 */
function renderTabContent(tabName) {
    if (!AppState.analysis.hasAnalysis) return;
    
    console.log(`📊 Renderizando conteúdo da aba: ${tabName}`);
    
    switch(tabName) {
        case 'dashboard':
            if (typeof renderDashboard === 'function') {
                renderDashboard();
            }
            break;
        case 'normalization':
            if (typeof renderNormalizationTab === 'function') {
                renderNormalizationTab();
            }
            break;
        case 'acid':
            if (typeof renderAcidTab === 'function') {
                renderAcidTab();
            }
            break;
        case 'security':
            if (typeof renderSecurityTab === 'function') {
                renderSecurityTab();
            }
            break;
        case 'performance':
            if (typeof renderPerformanceTab === 'function') {
                renderPerformanceTab();
            }
            break;
        case 'diagrams':
            if (typeof renderDiagramsTab === 'function') {
                renderDiagramsTab();
            }
            break;
        case 'corrections':
            if (typeof renderCorrectionsTab === 'function') {
                renderCorrectionsTab();
            }
            break;
        default:
            console.log(`ℹ️ Nenhum renderizador específico para aba: ${tabName}`);
    }
}

/**
 * Inicializa a navegação entre abas
 */
function initializeNavigation() {
    console.log('🚀 Inicializando navegação...');
    
    // Garantir que todos os tab-panes comecem escondidos exceto o ativo
    document.querySelectorAll('.tab-pane').forEach(pane => {
        pane.style.display = 'none';
        pane.classList.remove('active');
    });
    
    // Recuperar aba salva ou usar dashboard como padrão
    const savedTab = localStorage.getItem('activeTab') || 'dashboard';
    
    // Verificar se a aba salva existe no menu
    const validTabs = ['dashboard', 'connection', 'normalization', 'acid', 'security', 'performance', 'diagrams', 'corrections', 'reports', 'sql-upload'];
    const activeTab = validTabs.includes(savedTab) ? savedTab : 'dashboard';
    
    // Ativar a aba correta
    const activeNav = document.querySelector(`.nav-item[data-tab="${activeTab}"]`);
    if (activeNav) {
        activeNav.classList.add('active');
    }
    
    // Mostrar apenas o tab-pane ativo
    const activePane = document.getElementById(`${activeTab}-tab`);
    if (activePane) {
        activePane.style.display = 'block';
        activePane.classList.add('active');
    }
    
    AppState.ui.activeTab = activeTab;
    console.log(`✅ Navegação inicializada com aba: ${activeTab}`);
}

/**
 * Atualiza UI baseada no estado da aplicação
 */
function updateUIBasedOnState() {
    console.log('🔄 Atualizando UI baseada no estado:', AppState);
    
    // Atualizar badges de navegação
    updateNavigationBadges();
    
    // Atualizar status de conexão
    updateConnectionStatusUI();
    
    // CORREÇÃO: Atualizar botão de análise
    const analyzeBtn = document.getElementById('analyzeBtn');
    if (analyzeBtn) {
        // Habilitar se tem base selecionada E está conectado
        const shouldEnable = AppState.connection.selectedDatabase !== null && 
                            AppState.connection.selectedDatabase !== undefined &&
                            AppState.connection.isConnected === true;
        
        analyzeBtn.disabled = !shouldEnable;
        console.log(`Botão de análise: ${analyzeBtn.disabled ? 'DESABILITADO' : 'HABILITADO'}`);
        console.log(`  - selectedDatabase: ${AppState.connection.selectedDatabase}`);
        console.log(`  - isConnected: ${AppState.connection.isConnected}`);
    }
    
    // Atualizar botão de exportação
    const exportBtn = document.getElementById('exportBtn');
    if (exportBtn) {
        exportBtn.style.display = AppState.analysis.hasAnalysis ? 'flex' : 'none';
    }
    
    // Atualizar última análise
    if (AppState.analysis.hasAnalysis && AppState.analysis.timestamp) {
        const lastAnalysis = document.getElementById('lastAnalysis');
        const lastAnalysisDate = document.getElementById('lastAnalysisDate');
        if (lastAnalysis && lastAnalysisDate) {
            lastAnalysis.style.display = 'flex';
            lastAnalysisDate.textContent = formatDate(AppState.analysis.timestamp);
        }
    }
}

/**
 * Atualiza badges de navegação com indicadores
 */
function updateNavigationBadges() {
    if (!AppState.analysis.hasAnalysis || !AppState.analysis.data) return;
    
    const data = AppState.analysis.data;
    
    // Badge de normalização
    const normBadge = document.getElementById('normBadge');
    if (normBadge && data.normalization?.score) {
        const normScore = data.normalization.score.percentage;
        normBadge.textContent = `${Math.round(normScore)}%`;
        normBadge.style.background = getScoreColor(normScore);
    }
    
    // Badge de ACID
    const acidBadge = document.getElementById('acidBadge');
    if (acidBadge && data.acid?.score) {
        acidBadge.textContent = `${data.acid.score.percentage}%`;
        acidBadge.style.background = getScoreColor(data.acid.score.percentage);
    }
    
    // Badge de segurança
    const securityBadge = document.getElementById('securityBadge');
    if (securityBadge && data.security?.score) {
        securityBadge.textContent = `${data.security.score}%`;
        securityBadge.style.background = getScoreColor(data.security.score);
    }
    
    // Badge de performance
    const performanceBadge = document.getElementById('performanceBadge');
    if (performanceBadge && data.performance?.score) {
        performanceBadge.textContent = `${data.performance.score}%`;
        performanceBadge.style.background = getScoreColor(data.performance.score);
    }
    
    // Badge de correções
    const correctionsBadge = document.getElementById('correctionsBadge');
    if (correctionsBadge && data.corrections) {
        const criticalCount = data.corrections.filter(c => c.severity === 'CRITICAL').length;
        correctionsBadge.textContent = criticalCount;
        correctionsBadge.style.background = criticalCount > 0 ? '#ef4444' : '#10b981';
    }
    
    // Badge do dashboard
    const dashboardBadge = document.getElementById('dashboardBadge');
    if (dashboardBadge && data.overallScore) {
        dashboardBadge.textContent = `${data.overallScore.score}%`;
        dashboardBadge.style.background = getScoreColor(data.overallScore.score);
    }
}

/**
 * Atualiza UI do status de conexão
 */
function updateConnectionStatusUI() {
    const statusElement = document.getElementById('connectionStatus');
    if (!statusElement) return;
    
    const indicator = statusElement.querySelector('.status-indicator');
    const text = statusElement.querySelector('span:last-child');
    
    if (AppState.connection.isConnected && AppState.connection.selectedDatabase) {
        indicator.className = 'status-indicator online';
        text.textContent = `Conectado: ${AppState.connection.selectedDatabase}`;
    } else if (AppState.connection.isConnected) {
        indicator.className = 'status-indicator online';
        text.textContent = 'Conectado (selecione uma base)';
    } else {
        indicator.className = 'status-indicator offline';
        text.textContent = 'Desconectado';
    }
}

/**
 * Verifica se existe análise salva
 */
async function checkExistingAnalysis() {
    try {
        showLoading('Verificando análise existente...');
        
        const response = await fetch('/api/analysis/result');
        const result = await response.json();
        
        if (result.success && result.analysis) {
            AppState.analysis.hasAnalysis = true;
            AppState.analysis.data = result.analysis;
            AppState.analysis.timestamp = result.analysis.analyzedAt;
            
            updateUIBasedOnState();
            renderDashboard();
            
            showToast('Análise anterior carregada', 'info');
        }
        
        hideLoading();
    } catch (error) {
        console.error('Erro ao verificar análise existente:', error);
        hideLoading();
    }
}

/**
 * Carrega configurações salvas
 */
function loadSavedSettings() {
    // Carregar tema
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
        AppState.ui.theme = savedTheme;
        applyTheme(savedTheme);
    }
    
    // Carregar aba ativa
    const activeTab = localStorage.getItem('activeTab');
    if (activeTab && activeTab !== AppState.ui.activeTab) {
        switchTab(activeTab);
    }
    
    // Carregar configurações de conexão salvas
    const savedConnection = localStorage.getItem('connectionConfig');
    if (savedConnection) {
        try {
            const config = JSON.parse(savedConnection);
            document.getElementById('dbType').value = config.type || 'postgresql';
            document.getElementById('host').value = config.host || 'localhost';
            document.getElementById('port').value = config.port || '5432';
            document.getElementById('username').value = config.username || 'postgres';
            document.getElementById('database').value = config.database || 'postgres';
            document.getElementById('ssl').value = config.ssl || 'false';
        } catch (e) {
            console.error('Erro ao carregar configurações salvas:', e);
        }
    }
}

/**
 * Aplica tema à aplicação
 * @param {string} theme - Tema ('light' ou 'dark')
 */
function applyTheme(theme) {
    if (theme === 'dark') {
        document.body.classList.add('dark-theme');
    } else {
        document.body.classList.remove('dark-theme');
    }
}

// ============================================
// FUNÇÕES DE ANÁLISE
// ============================================

/**
 * Inicia a análise do banco de dados
 */
async function startAnalysis() {
    if (!AppState.connection.config) {
        showToast('Configure a conexão primeiro', 'warning');
        switchTab('connection');
        return;
    }
    
    const config = {
        ...AppState.connection.config,
        database: AppState.connection.selectedDatabase
    };
    
    showLoading('Analisando banco de dados...');
    
    try {
        const response = await fetch('/api/analysis/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });
        
        const result = await response.json();
        
        if (result.success) {
            AppState.analysis.hasAnalysis = true;
            AppState.analysis.data = result.analysis;
            AppState.analysis.timestamp = new Date();
            
            updateUIBasedOnState();
            renderDashboard();
            
            showToast('Análise concluída com sucesso!', 'success');
            
            // Atualizar badges
            updateNavigationBadges();
        } else {
            throw new Error(result.message || 'Erro na análise');
        }
    } catch (error) {
        console.error('Erro na análise:', error);
        showToast(`Erro na análise: ${error.message}`, 'error');
    } finally {
        hideLoading();
    }
}

// ============================================
// FUNÇÕES DE RENDERIZAÇÃO
// ============================================

/**
 * Renderiza o dashboard principal
 */
function renderDashboard() {
    if (!AppState.analysis.hasAnalysis || !AppState.analysis.data) return;
    
    const data = AppState.analysis.data;
    
    // Atualizar métricas
    updateMetrics(data.summary);
    
    // Atualizar score
    updateQualityScore(data.overallScore);
    
    // Atualizar progresso de normalização
    updateNormalizationProgress(data.normalization);
    
    // Atualizar lista de problemas
    updateIssuesList(data.corrections);
    
    // Atualizar gráfico de score
    if (typeof updateScoreChart === 'function') {
        updateScoreChart(data);
    }
}

/**
 * Atualiza métricas do dashboard
 * @param {object} summary - Resumo da análise
 */
function updateMetrics(summary) {
    const elements = {
        totalTables: document.getElementById('totalTables'),
        totalColumns: document.getElementById('totalColumns'),
        totalRelations: document.getElementById('totalRelations'),
        totalIssues: document.getElementById('totalIssues')
    };
    
    if (elements.totalTables) elements.totalTables.textContent = summary.totalTables || 0;
    if (elements.totalColumns) elements.totalColumns.textContent = summary.totalColumns || 0;
    if (elements.totalRelations) elements.totalRelations.textContent = summary.totalRelations || 0;
    if (elements.totalIssues) elements.totalIssues.textContent = summary.totalIssues || 0;
    
    // Atualizar badge de issues
    const issuesCount = document.getElementById('issuesCount');
    if (issuesCount) {
        issuesCount.textContent = summary.totalIssues || 0;
        issuesCount.className = `badge ${summary.totalIssues > 0 ? 'badge-warning' : 'badge-success'}`;
    }
}

/**
 * Atualiza score de qualidade
 * @param {object} score - Score da análise
 */
function updateQualityScore(score) {
    const scoreValue = document.getElementById('qualityScore');
    const scoreGrade = document.getElementById('qualityGrade');
    const qualityMessage = document.getElementById('qualityMessage');
    
    if (scoreValue) scoreValue.textContent = score.score;
    if (scoreGrade) scoreGrade.textContent = score.grade;
    
    if (qualityMessage) {
        const message = getScoreMessage(parseFloat(score.score));
        qualityMessage.textContent = message;
    }
    
    // Atualizar gráfico de gauge
    if (typeof updateGaugeChart === 'function') {
        updateGaugeChart(parseFloat(score.score));
    }
}

/**
 * Atualiza progresso da normalização
 * @param {object} normalization - Dados de normalização
 */
function updateNormalizationProgress(normalization) {
    const forms = ['1FN', '2FN', '3FN', '4FN', '5FN', '6FN', '7FN', '8FN'];
    
    forms.forEach(form => {
        const formKey = form === '1FN' ? 'firstNormalForm' :
                       form === '2FN' ? 'secondNormalForm' :
                       form === '3FN' ? 'thirdNormalForm' :
                       form === '4FN' ? 'fourthNormalForm' :
                       form === '5FN' ? 'fifthNormalForm' :
                       form === '6FN' ? 'sixthNormalForm' :
                       form === '7FN' ? 'seventhNormalForm' : 'eighthNormalForm';
        
        const formData = normalization.forms?.[formKey];
        const progressBar = document.querySelector(`.progress-bar-fill[data-form="${form}"]`);
        const statusElement = document.getElementById(`status-${form}`);
        
        if (progressBar) {
            const width = formData?.score || 0;
            progressBar.style.width = `${width}%`;
            progressBar.textContent = `${width}%`;
            
            // Cor baseada no status
            if (formData?.passed) {
                progressBar.style.background = 'linear-gradient(90deg, #10b981, #34d399)';
            } else if (formData?.violations?.length > 0) {
                progressBar.style.background = 'linear-gradient(90deg, #f59e0b, #fbbf24)';
            } else {
                progressBar.style.background = 'linear-gradient(90deg, #ef4444, #f87171)';
            }
        }
        
        if (statusElement) {
            if (formData?.passed) {
                statusElement.textContent = '✅';
                statusElement.className = 'progress-status status-pass';
            } else if (formData?.violations?.length > 0) {
                statusElement.textContent = '⚠️';
                statusElement.className = 'progress-status status-warning';
            } else {
                statusElement.textContent = '❌';
                statusElement.className = 'progress-status status-fail';
            }
        }
    });
    
    // Atualizar score total de normalização
    const normTotalScore = document.getElementById('normTotalScore');
    if (normTotalScore && normalization.score) {
        normTotalScore.textContent = `${Math.round(normalization.score.percentage)}%`;
    }
}

/**
 * Atualiza lista de problemas
 * @param {array} corrections - Lista de correções
 */
function updateIssuesList(corrections) {
    const issuesList = document.getElementById('issuesList');
    if (!issuesList) return;
    
    if (!corrections || corrections.length === 0) {
        issuesList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">🎉</div>
                <h4>Nenhum problema encontrado!</h4>
                <p>O banco de dados está em conformidade com as boas práticas</p>
            </div>
        `;
        return;
    }
    
    // Pegar apenas os 5 problemas mais críticos
    const topIssues = [...corrections]
        .sort((a, b) => {
            const priority = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
            return priority[b.severity] - priority[a.severity];
        })
        .slice(0, 5);
    
    issuesList.innerHTML = topIssues.map(issue => `
        <div class="issue-item issue-${issue.severity.toLowerCase()}" onclick="switchTab('corrections')">
            <div class="issue-title">${issue.title}</div>
            <div class="issue-description">${issue.description.substring(0, 100)}${issue.description.length > 100 ? '...' : ''}</div>
            ${issue.table ? `<div class="issue-table">Tabela: ${issue.table}</div>` : ''}
        </div>
    `).join('');
    
    if (corrections.length > 5) {
        issuesList.innerHTML += `
            <div class="issue-item" onclick="switchTab('corrections')" style="text-align: center; background: var(--light);">
                <div class="issue-title">+ ${corrections.length - 5} outros problemas</div>
                <div class="issue-description">Clique para ver todos</div>
            </div>
        `;
    }
}

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

/**
 * Mostra toast de notificação
 * @param {string} message - Mensagem
 * @param {string} type - Tipo (success, error, warning, info)
 */
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    
    const iconMap = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };
    
    const icon = toast.querySelector('.toast-icon');
    const msgElement = toast.querySelector('.toast-message');
    
    if (icon) icon.textContent = iconMap[type] || 'ℹ️';
    if (msgElement) msgElement.textContent = message;
    
    toast.className = `toast toast-${type}`;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 5000);
}

/**
 * Esconde o toast
 */
function hideToast() {
    const toast = document.getElementById('toast');
    if (toast) {
        toast.classList.remove('show');
    }
}

/**
 * Mostra overlay de loading
 * @param {string} message - Mensagem de loading
 */
function showLoading(message = 'Carregando...') {
    const overlay = document.getElementById('loadingOverlay');
    const textElement = overlay?.querySelector('.loading-text');
    
    if (overlay) {
        if (textElement) textElement.textContent = message;
        overlay.style.display = 'flex';
        AppState.ui.isLoading = true;
    }
}

/**
 * Esconde overlay de loading
 */
function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.style.display = 'none';
        AppState.ui.isLoading = false;
    }
}

/**
 * Formata data para exibição
 * @param {Date|string} date - Data a formatar
 * @returns {string} Data formatada
 */
function formatDate(date) {
    if (!date) return '--/--/----';
    
    const d = new Date(date);
    return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

/**
 * Retorna cor baseada no score
 * @param {number} score - Score (0-100)
 * @returns {string} Cor em hexadecimal
 */
function getScoreColor(score) {
    if (score >= 80) return '#10b981';
    if (score >= 60) return '#3b82f6';
    if (score >= 40) return '#f59e0b';
    return '#ef4444';
}

/**
 * Retorna mensagem baseada no score
 * @param {number} score - Score (0-100)
 * @returns {string} Mensagem
 */
function getScoreMessage(score) {
    if (score >= 90) return '🏆 Excelente! O banco de dados está exemplar.';
    if (score >= 80) return '🎯 Muito bom! Poucas melhorias necessárias.';
    if (score >= 70) return '👍 Bom, mas há espaço para melhorias.';
    if (score >= 60) return '⚠️ Regular. Recomenda-se revisar as violações.';
    if (score >= 50) return '🔴 Abaixo do esperado. Muitas violações encontradas.';
    return '💀 Crítico! É urgente realizar as correções sugeridas.';
}

/**
 * Exporta relatório completo
 */
async function exportReport() {
    if (!AppState.analysis.hasAnalysis) {
        showToast('Nenhuma análise disponível para exportar', 'warning');
        return;
    }
    
    showLoading('Gerando relatório...');
    
    try {
        // Abrir em nova aba para download
        window.open('/api/report/html', '_blank');
        showToast('Relatório gerado com sucesso', 'success');
    } catch (error) {
        console.error('Erro ao exportar:', error);
        showToast('Erro ao gerar relatório', 'error');
    } finally {
        hideLoading();
    }
}

/**
 * Exporta em formato específico
 * @param {string} format - Formato (json, html, pdf, markdown)
 */
async function exportReportFormat(format) {
    if (!AppState.analysis.hasAnalysis) {
        showToast('Nenhuma análise disponível', 'warning');
        return;
    }
    
    const urls = {
        json: '/api/report/json',
        html: '/api/report/html',
        pdf: '/api/report/pdf',
        markdown: '/api/report/markdown'
    };
    
    const url = urls[format];
    if (!url) return;
    
    showLoading(`Gerando relatório ${format.toUpperCase()}...`);
    
    try {
        window.open(url, '_blank');
        showToast(`Relatório ${format.toUpperCase()} gerado`, 'success');
    } catch (error) {
        console.error('Erro ao exportar:', error);
        showToast('Erro ao gerar relatório', 'error');
    } finally {
        hideLoading();
    }
}

/**
 * Expande todos os detalhes de normalização
 */
function expandAllNormalizationDetails() {
    document.querySelectorAll('.norm-form-card .correction-body').forEach(body => {
        body.classList.add('open');
    });
}

/**
 * Recolhe todos os detalhes de normalização
 */
function collapseAllNormalizationDetails() {
    document.querySelectorAll('.norm-form-card .correction-body').forEach(body => {
        body.classList.remove('open');
    });
}

// Exportar funções globais
window.switchTab = switchTab;
window.showToast = showToast;
window.startAnalysis = startAnalysis;
window.renderDashboard = renderDashboard;
window.expandAllNormalizationDetails = expandAllNormalizationDetails;
window.collapseAllNormalizationDetails = collapseAllNormalizationDetails;