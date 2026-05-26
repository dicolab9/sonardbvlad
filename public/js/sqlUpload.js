/**
 * SonarDB Analyzer - Upload e Análise de Arquivos SQL
 */

// ============================================
// VARIÁVEIS
// ============================================
let currentSqlContent = null;
let currentSqlFileName = null;

// ============================================
// INICIALIZAÇÃO
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initializeSqlUpload();
});

function initializeSqlUpload() {
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('sqlFileInput');
    const selectBtn = document.getElementById('selectSqlFileBtn');
    const analyzeBtn = document.getElementById('analyzeSqlBtn');
    const clearBtn = document.getElementById('clearSqlBtn');
    
    if (selectBtn) {
        selectBtn.addEventListener('click', () => {
            fileInput?.click();
        });
    }
    
    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            if (e.target.files && e.target.files[0]) {
                handleFile(e.target.files[0]);
            }
        });
    }
    
    if (uploadArea) {
        // Drag and drop
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('drag-over');
        });
        
        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('drag-over');
        });
        
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('drag-over');
            
            const file = e.dataTransfer.files[0];
            if (file && (file.name.endsWith('.sql') || file.name.endsWith('.txt'))) {
                handleFile(file);
            } else {
                showToast('Por favor, selecione um arquivo .sql ou .txt', 'error');
            }
        });
        
        uploadArea.addEventListener('click', () => {
            fileInput?.click();
        });
    }
    
    if (analyzeBtn) {
        analyzeBtn.addEventListener('click', analyzeSqlFile);
    }
    
    if (clearBtn) {
        clearBtn.addEventListener('click', clearSqlPreview);
    }
}

/**
 * Processa o arquivo selecionado
 * @param {File} file - Arquivo SQL
 */
function handleFile(file) {
    if (!file.name.endsWith('.sql') && !file.name.endsWith('.txt')) {
        showToast('Por favor, selecione um arquivo .sql ou .txt', 'error');
        return;
    }
    
    const reader = new FileReader();
    
    reader.onload = (e) => {
        currentSqlContent = e.target.result;
        currentSqlFileName = file.name;
        
        displaySqlPreview(file, currentSqlContent);
        showToast(`Arquivo "${file.name}" carregado com sucesso!`, 'success');
    };
    
    reader.onerror = () => {
        showToast('Erro ao ler o arquivo', 'error');
    };
    
    reader.readAsText(file, 'UTF-8');
}

/**
 * Exibe prévia do arquivo SQL
 * @param {File} file - Arquivo
 * @param {string} content - Conteúdo do arquivo
 */
function displaySqlPreview(file, content) {
    const uploadArea = document.getElementById('uploadArea');
    const sqlPreview = document.getElementById('sqlPreview');
    const fileNameSpan = document.getElementById('sqlFileName');
    const fileSizeSpan = document.getElementById('sqlFileSize');
    const tablesCountSpan = document.getElementById('sqlTablesCount');
    const previewContent = document.getElementById('sqlPreviewContent');
    
    if (uploadArea) uploadArea.style.display = 'none';
    if (sqlPreview) sqlPreview.style.display = 'block';
    
    if (fileNameSpan) fileNameSpan.textContent = file.name;
    if (fileSizeSpan) fileSizeSpan.textContent = formatFileSize(file.size);
    
    // Contar tabelas no arquivo
    const tableCount = (content.match(/CREATE\s+TABLE/i) || []).length;
    if (tablesCountSpan) {
        tablesCountSpan.textContent = `${tableCount} tabela(s) encontrada(s)`;
        tablesCountSpan.style.color = tableCount > 0 ? '#10b981' : '#ef4444';
    }
    
    // Exibir prévia (primeiros 2000 caracteres)
    const preview = content.length > 2000 ? content.substring(0, 2000) + '\n... (conteúdo truncado)' : content;
    if (previewContent) previewContent.textContent = preview;
}

/**
 * Limpa a prévia do SQL
 */
function clearSqlPreview() {
    currentSqlContent = null;
    currentSqlFileName = null;
    
    const uploadArea = document.getElementById('uploadArea');
    const sqlPreview = document.getElementById('sqlPreview');
    const fileInput = document.getElementById('sqlFileInput');
    
    if (uploadArea) uploadArea.style.display = 'block';
    if (sqlPreview) sqlPreview.style.display = 'none';
    if (fileInput) fileInput.value = '';
}

/**
 * Analisa o arquivo SQL enviado
 */
async function analyzeSqlFile() {
    if (!currentSqlContent) {
        showToast('Nenhum arquivo SQL carregado', 'warning');
        return;
    }

    const dbType = document.getElementById('sqlDbType')?.value || 'auto';
    
    showLoading('Analisando estrutura do SQL...');
    
    try {
        const response = await fetch('/api/analysis/upload-sql', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                sqlContent: currentSqlContent,
                fileName: currentSqlFileName,
                dbType: dbType  // Adicionar tipo do banco
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            // Atualizar estado global
            if (typeof AppState !== 'undefined') {
                AppState.analysis.hasAnalysis = true;
                AppState.analysis.data = result.analysis;
                AppState.analysis.timestamp = new Date();
                AppState.connection.isConnected = false; // Não é uma conexão real
                AppState.connection.selectedDatabase = 'SQL File Import';
            }
            
            // Atualizar UI
            if (typeof updateUIBasedOnState === 'function') {
                updateUIBasedOnState();
            }
            
            if (typeof renderDashboard === 'function') {
                renderDashboard();
            }
            
            if (typeof updateNavigationBadges === 'function') {
                updateNavigationBadges();
            }
            
            // Mudar para aba de dashboard
            if (typeof switchTab === 'function') {
                switchTab('dashboard');
            }
            
            showToast(`✅ Análise concluída! ${result.analysis.metadata.totalTables} tabelas encontradas.`, 'success');
        } else {
            throw new Error(result.message || 'Erro na análise');
        }
    } catch (error) {
        console.error('Erro na análise do SQL:', error);
        showToast(`Erro: ${error.message}`, 'error');
    } finally {
        hideLoading();
    }
}

/**
 * Formata tamanho do arquivo
 * @param {number} bytes - Tamanho em bytes
 * @returns {string} Tamanho formatado
 */
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}