/**
 * SonarDB Analyzer - Gráficos e Visualizações
 * Gauge charts, score breakdown, radar charts e visualizações de dados
 */

// ============================================
// VARIÁVEIS GLOBAIS DE GRÁFICOS
// ============================================
let gaugeChartInstance = null;
let scoreChartInstance = null;
let radarChartInstance = null;
let trendChartInstance = null;

// ============================================
// INICIALIZAÇÃO
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initializeCharts();
});

/**
 * Inicializa todos os gráficos
 */
function initializeCharts() {
    // Inicializar gráfico de gauge vazio
    initializeGaugeChart(0);
    
    // Inicializar gráfico de score vazio
    initializeScoreChart({});
}

// ============================================
// GRÁFICO DE GAUGE (QUALITY SCORE)
// ============================================

/**
 * Inicializa o gráfico de gauge
 * @param {number} score - Score inicial (0-100)
 */
function initializeGaugeChart(score) {
    const canvas = document.getElementById('gaugeChart');
    if (!canvas) return;
    
    // Destruir instância anterior se existir
    if (gaugeChartInstance) {
        gaugeChartInstance.destroy();
    }
    
    const ctx = canvas.getContext('2d');
    
    gaugeChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            datasets: [{
                data: [score, 100 - score],
                backgroundColor: [getScoreColor(score), '#e2e8f0'],
                borderWidth: 0,
                borderRadius: 10,
                spacing: 5,
                cutout: '70%'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                tooltip: { enabled: false },
                legend: { display: false }
            },
            events: []
        }
    });
}

/**
 * Atualiza o gráfico de gauge com novo score
 * @param {number} score - Novo score (0-100)
 */
function updateGaugeChart(score) {
    if (!gaugeChartInstance) {
        initializeGaugeChart(score);
        return;
    }
    
    gaugeChartInstance.data.datasets[0].data = [score, 100 - score];
    gaugeChartInstance.data.datasets[0].backgroundColor[0] = getScoreColor(score);
    gaugeChartInstance.update();
}

// ============================================
// GRÁFICO DE DISTRIBUIÇÃO DE SCORE
// ============================================

/**
 * Inicializa o gráfico de distribuição de score
 * @param {object} data - Dados da análise
 */
function initializeScoreChart(data) {
    const canvas = document.getElementById('scoreChart');
    if (!canvas) return;
    
    // Destruir instância anterior se existir
    if (scoreChartInstance) {
        scoreChartInstance.destroy();
    }
    
    const ctx = canvas.getContext('2d');
    
    // Dados padrão (vazios)
    const categories = ['Normalização', 'ACID', 'Segurança', 'Performance'];
    const scores = [0, 0, 0, 0];
    
    // Se temos dados, extrair scores reais
    if (data && data.normalization && data.acid && data.security && data.performance) {
        scores[0] = data.normalization.score?.percentage || 0;
        scores[1] = data.acid.score?.percentage || 0;
        scores[2] = data.security?.score || 0;
        scores[3] = data.performance?.score || 0;
    }
    
    scoreChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: categories,
            datasets: [{
                label: 'Score (%)',
                data: scores,
                backgroundColor: [
                    'rgba(59, 130, 246, 0.8)',
                    'rgba(16, 185, 129, 0.8)',
                    'rgba(245, 158, 11, 0.8)',
                    'rgba(139, 92, 246, 0.8)'
                ],
                borderColor: [
                    'rgb(59, 130, 246)',
                    'rgb(16, 185, 129)',
                    'rgb(245, 158, 11)',
                    'rgb(139, 92, 246)'
                ],
                borderWidth: 2,
                borderRadius: 8,
                barPercentage: 0.6,
                categoryPercentage: 0.8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Score: ${context.parsed.y}%`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    title: {
                        display: true,
                        text: 'Score (%)',
                        font: {
                            size: 12,
                            weight: 'bold'
                        }
                    },
                    grid: {
                        color: '#e2e8f0',
                        drawBorder: true
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: 'Categorias',
                        font: {
                            size: 12,
                            weight: 'bold'
                        }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

/**
 * Atualiza o gráfico de distribuição de score
 * @param {object} data - Dados da análise
 */
function updateScoreChart(data) {
    if (!scoreChartInstance) {
        initializeScoreChart(data);
        return;
    }
    
    if (data && data.normalization && data.acid && data.security && data.performance) {
        const scores = [
            data.normalization.score?.percentage || 0,
            data.acid.score?.percentage || 0,
            data.security?.score || 0,
            data.performance?.score || 0
        ];
        
        scoreChartInstance.data.datasets[0].data = scores;
        scoreChartInstance.update();
    }
}

// ============================================
// GRÁFICO RADAR (COMPARATIVO DE NORMALIZAÇÃO)
// ============================================

/**
 * Cria gráfico radar para normalização
 * @param {string} canvasId - ID do canvas
 * @param {object} normalizationData - Dados de normalização
 */
function createRadarChart(canvasId, normalizationData) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    
    // Destruir instância anterior se existir
    if (radarChartInstance) {
        radarChartInstance.destroy();
    }
    
    const ctx = canvas.getContext('2d');
    
    const forms = ['1FN', '2FN', '3FN', '4FN', '5FN', '6FN', '7FN', '8FN'];
    const scores = [];
    
    if (normalizationData && normalizationData.forms) {
        const formKeys = ['firstNormalForm', 'secondNormalForm', 'thirdNormalForm', 
                         'fourthNormalForm', 'fifthNormalForm', 'sixthNormalForm',
                         'seventhNormalForm', 'eighthNormalForm'];
        
        formKeys.forEach(key => {
            const form = normalizationData.forms[key];
            scores.push(form?.score || 0);
        });
    } else {
        // Dados padrão
        for (let i = 0; i < 8; i++) scores.push(0);
    }
    
    radarChartInstance = new Chart(ctx, {
        type: 'radar',
        data: {
            labels: forms,
            datasets: [{
                label: 'Score de Normalização',
                data: scores,
                backgroundColor: 'rgba(59, 130, 246, 0.2)',
                borderColor: 'rgb(59, 130, 246)',
                borderWidth: 2,
                pointBackgroundColor: 'rgb(59, 130, 246)',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: 'rgb(59, 130, 246)',
                pointRadius: 4,
                pointHoverRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                r: {
                    beginAtZero: true,
                    max: 12.5,
                    ticks: {
                        stepSize: 2.5,
                        backdropColor: 'transparent'
                    },
                    grid: {
                        color: '#e2e8f0'
                    },
                    angleLines: {
                        color: '#e2e8f0'
                    },
                    pointLabels: {
                        font: {
                            size: 11,
                            weight: 'bold'
                        }
                    }
                }
            },
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Score: ${context.raw}/12.5`;
                        }
                    }
                },
                legend: {
                    position: 'bottom',
                    labels: {
                        font: {
                            size: 12
                        }
                    }
                }
            }
        }
    });
}

// ============================================
// GRÁFICO DE LINHA (EVOLUÇÃO TEMPORAL)
// ============================================

/**
 * Cria gráfico de linha para evolução temporal
 * @param {string} canvasId - ID do canvas
 * @param {array} historyData - Dados históricos
 */
function createTrendChart(canvasId, historyData) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    
    // Destruir instância anterior se existir
    if (trendChartInstance) {
        trendChartInstance.destroy();
    }
    
    const ctx = canvas.getContext('2d');
    
    const dates = historyData.map(h => new Date(h.analyzedAt).toLocaleDateString('pt-BR'));
    const scores = historyData.map(h => h.overallScore?.score || 0);
    
    trendChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [{
                label: 'Score de Qualidade (%)',
                data: scores,
                borderColor: 'rgb(59, 130, 246)',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: 'rgb(59, 130, 246)',
                pointBorderColor: '#fff',
                pointRadius: 5,
                pointHoverRadius: 7,
                pointStyle: 'circle'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Score: ${context.parsed.y}%`;
                        }
                    }
                },
                legend: {
                    position: 'top',
                    labels: {
                        font: {
                            size: 12
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    title: {
                        display: true,
                        text: 'Score (%)',
                        font: {
                            size: 12,
                            weight: 'bold'
                        }
                    },
                    grid: {
                        color: '#e2e8f0'
                    }
                },
                x: {
                    title: {
                        display: true,
                        text: 'Data da Análise',
                        font: {
                            size: 12,
                            weight: 'bold'
                        }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// ============================================
// GRÁFICO DE DONUT (COMPOSIÇÃO DO BANCO)
// ============================================

/**
 * Cria gráfico de donut para composição do banco
 * @param {string} canvasId - ID do canvas
 * @param {object} summary - Resumo da análise
 */
function createCompositionDonut(canvasId, summary) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // Destruir instância anterior se existir
    if (window.compositionChart) {
        window.compositionChart.destroy();
    }
    
    const data = {
        labels: ['Tabelas com PK', 'Tabelas com FK', 'Tabelas Normalizadas', 'Tabelas com Issues'],
        datasets: [{
            data: [
                summary.tablesWithPK || 0,
                summary.tablesWithFK || 0,
                summary.normalizedTables || 0,
                summary.tablesWithIssues || 0
            ],
            backgroundColor: [
                '#10b981',
                '#3b82f6',
                '#8b5cf6',
                '#ef4444'
            ],
            borderWidth: 0,
            hoverOffset: 10
        }]
    };
    
    window.compositionChart = new Chart(ctx, {
        type: 'doughnut',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: true,
            cutout: '60%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        font: {
                            size: 11
                        },
                        usePointStyle: true,
                        boxWidth: 10
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

// ============================================
// GRÁFICO DE BARRAS HORIZONTAIS (VIOLAÇÕES POR TABELA)
// ============================================

/**
 * Cria gráfico de barras horizontais para violações por tabela
 * @param {string} canvasId - ID do canvas
 * @param {array} tables - Lista de tabelas com violações
 */
function createViolationsBarChart(canvasId, tables) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // Destruir instância anterior se existir
    if (window.violationsChart) {
        window.violationsChart.destroy();
    }
    
    // Limitar a 10 tabelas para não poluir
    const topTables = tables.slice(0, 10);
    const tableNames = topTables.map(t => t.name);
    const violationCounts = topTables.map(t => t.violationCount || 0);
    
    window.violationsChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: tableNames,
            datasets: [{
                label: 'Número de Violações',
                data: violationCounts,
                backgroundColor: 'rgba(239, 68, 68, 0.7)',
                borderColor: 'rgb(239, 68, 68)',
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            indexAxis: 'y',
            plugins: {
                legend: {
                    position: 'top'
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Violações: ${context.parsed.x}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Número de Violações',
                        font: {
                            size: 11
                        }
                    },
                    grid: {
                        color: '#e2e8f0'
                    },
                    ticks: {
                        stepSize: 1
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: 'Tabelas',
                        font: {
                            size: 11
                        }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// ============================================
// GRÁFICO DE PIZZA (TIPOS DE VIOLAÇÃO)
// ============================================

/**
 * Cria gráfico de pizza para tipos de violação
 * @param {string} canvasId - ID do canvas
 * @param {array} violations - Lista de violações
 */
function createViolationTypePie(canvasId, violations) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    // Contar tipos de violação
    const typeCount = {};
    violations.forEach(v => {
        const type = v.type || 'Desconhecido';
        typeCount[type] = (typeCount[type] || 0) + 1;
    });
    
    const labels = Object.keys(typeCount);
    const counts = Object.values(typeCount);
    const colors = [
        '#ef4444', '#f59e0b', '#10b981', '#3b82f6', 
        '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'
    ];
    
    // Destruir instância anterior se existir
    if (window.pieChart) {
        window.pieChart.destroy();
    }
    
    window.pieChart = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: labels,
            datasets: [{
                data: counts,
                backgroundColor: colors.slice(0, labels.length),
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        font: {
                            size: 10
                        },
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

// ============================================
// FUNÇÕES AUXILIARES PARA GRÁFICOS
// ============================================

/**
 * Obtém cor baseada no score para gráficos
 * @param {number} score - Score (0-100)
 * @returns {string} Cor em formato HSL ou HEX
 */
function getChartColor(score, alpha = 1) {
    if (score >= 80) return `rgba(16, 185, 129, ${alpha})`;
    if (score >= 60) return `rgba(59, 130, 246, ${alpha})`;
    if (score >= 40) return `rgba(245, 158, 11, ${alpha})`;
    return `rgba(239, 68, 68, ${alpha})`;
}

/**
 * Gradiente para gráficos baseado no score
 * @param {CanvasRenderingContext2D} ctx - Contexto do canvas
 * @param {number} score - Score
 * @returns {CanvasGradient} Gradiente
 */
function getGradient(ctx, score) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    
    if (score >= 80) {
        gradient.addColorStop(0, 'rgba(16, 185, 129, 0.8)');
        gradient.addColorStop(1, 'rgba(16, 185, 129, 0.2)');
    } else if (score >= 60) {
        gradient.addColorStop(0, 'rgba(59, 130, 246, 0.8)');
        gradient.addColorStop(1, 'rgba(59, 130, 246, 0.2)');
    } else if (score >= 40) {
        gradient.addColorStop(0, 'rgba(245, 158, 11, 0.8)');
        gradient.addColorStop(1, 'rgba(245, 158, 11, 0.2)');
    } else {
        gradient.addColorStop(0, 'rgba(239, 68, 68, 0.8)');
        gradient.addColorStop(1, 'rgba(239, 68, 68, 0.2)');
    }
    
    return gradient;
}

/**
 * Anima um gráfico de contagem
 * @param {HTMLElement} element - Elemento a animar
 * @param {number} targetValue - Valor alvo
 * @param {number} duration - Duração da animação (ms)
 */
function animateCount(element, targetValue, duration = 1000) {
    if (!element) return;
    
    const startValue = 0;
    const increment = targetValue / (duration / 16);
    let currentValue = startValue;
    
    const timer = setInterval(() => {
        currentValue += increment;
        if (currentValue >= targetValue) {
            element.textContent = targetValue;
            clearInterval(timer);
        } else {
            element.textContent = Math.floor(currentValue);
        }
    }, 16);
}

/**
 * Exporta gráfico como imagem
 * @param {string} canvasId - ID do canvas
 * @param {string} filename - Nome do arquivo
 */
function exportChartAsImage(canvasId, filename = 'chart.png') {
    const canvas = document.getElementById(canvasId);
    if (!canvas) {
        showToast('Canvas não encontrado', 'error');
        return;
    }
    
    try {
        const link = document.createElement('a');
        link.download = filename;
        link.href = canvas.toDataURL('image/png');
        link.click();
        showToast('Gráfico exportado com sucesso!', 'success');
    } catch (error) {
        console.error('Erro ao exportar gráfico:', error);
        showToast('Erro ao exportar gráfico', 'error');
    }
}

/**
 * Configura tema dos gráficos baseado no tema da aplicação
 * @param {string} theme - Tema ('light' ou 'dark')
 */
function setChartsTheme(theme) {
    const isDark = theme === 'dark';
    const textColor = isDark ? '#f8fafc' : '#1e293b';
    const gridColor = isDark ? '#334155' : '#e2e8f0';
    
    // Atualizar configurações globais do Chart.js
    Chart.defaults.color = textColor;
    Chart.defaults.borderColor = gridColor;
    
    // Re-renderizar gráficos existentes
    if (gaugeChartInstance) gaugeChartInstance.update();
    if (scoreChartInstance) scoreChartInstance.update();
    if (radarChartInstance) radarChartInstance.update();
    if (trendChartInstance) trendChartInstance.update();
}

// ============================================
// FUNÇÕES DE INICIALIZAÇÃO DE GRÁFICOS NO DASHBOARD
// ============================================

/**
 * Inicializa todos os gráficos do dashboard
 * @param {object} data - Dados da análise
 */
function initDashboardCharts(data) {
    if (!data) return;
    
    // Atualizar gauge com score geral
    if (data.overallScore) {
        updateGaugeChart(parseFloat(data.overallScore.score));
    }
    
    // Atualizar gráfico de distribuição
    updateScoreChart(data);
    
    // Criar gráfico radar de normalização (se existir o canvas)
    const radarCanvas = document.getElementById('radarChart');
    if (radarCanvas && data.normalization) {
        createRadarChart('radarChart', data.normalization);
    }
    
    // Criar gráfico de composição (se existir o canvas)
    const donutCanvas = document.getElementById('compositionChart');
    if (donutCanvas && data.summary) {
        createCompositionDonut('compositionChart', data.summary);
    }
    
    // Criar gráfico de violações (se existir o canvas e houver correções)
    const barCanvas = document.getElementById('violationsChart');
    if (barCanvas && data.corrections && data.corrections.length > 0) {
        // Agrupar violações por tabela
        const tableViolations = {};
        data.corrections.forEach(c => {
            if (c.table) {
                tableViolations[c.table] = (tableViolations[c.table] || 0) + 1;
            }
        });
        
        const tables = Object.entries(tableViolations).map(([name, count]) => ({
            name, violationCount: count
        }));
        
        if (tables.length > 0) {
            createViolationsBarChart('violationsChart', tables);
        }
    }
}

// Exportar funções globais
window.initializeGaugeChart = initializeGaugeChart;
window.updateGaugeChart = updateGaugeChart;
window.initializeScoreChart = initializeScoreChart;
window.updateScoreChart = updateScoreChart;
window.createRadarChart = createRadarChart;
window.createTrendChart = createTrendChart;
window.createCompositionDonut = createCompositionDonut;
window.createViolationsBarChart = createViolationsBarChart;
window.createViolationTypePie = createViolationTypePie;
window.initDashboardCharts = initDashboardCharts;
window.exportChartAsImage = exportChartAsImage;
window.setChartsTheme = setChartsTheme;
window.getChartColor = getChartColor;
window.animateCount = animateCount;