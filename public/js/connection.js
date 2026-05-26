/**
 * SonarDB Analyzer - Gerenciamento de Conexão
 * Conexão com bancos de dados, teste, listagem e seleção
 */

// ============================================
// VARIÁVEIS DE CONEXÃO
// ============================================
let currentConnectionConfig = null;
let availableDatabases = [];
let selectedDatabaseName = null;

// ============================================
// INICIALIZAÇÃO DOS EVENTOS DE CONEXÃO
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    initializeConnectionEvents();
    loadSavedConnectionConfig();
});

/**
 * Inicializa todos os eventos relacionados à conexão
 */
function initializeConnectionEvents() {
    // Botão de teste de conexão
    const testBtn = document.getElementById('testConnectionBtn');
    if (testBtn) {
        testBtn.addEventListener('click', testConnection);
    }
    
    // Botão de listar bases
    const listBtn = document.getElementById('listDatabasesBtn');
    if (listBtn) {
        listBtn.addEventListener('click', listDatabases);
    }
    
    // Botão de desconectar
    const disconnectBtn = document.getElementById('disconnectBtn');
    if (disconnectBtn) {
        disconnectBtn.addEventListener('click', disconnectDatabase);
    }
    
    // Botão de toggle de senha
    const togglePasswordBtn = document.querySelector('.btn-toggle-password');
    if (togglePasswordBtn) {
        togglePasswordBtn.addEventListener('click', togglePasswordVisibility);
    }
    
    // Auto-update de porta quando muda o tipo de banco
    const dbTypeSelect = document.getElementById('dbType');
    if (dbTypeSelect) {
        dbTypeSelect.addEventListener('change', () => {
            updateDefaultPort();
            saveConnectionConfigToLocal();
        });
    }
    
    // Salvar configurações quando campos mudam
    const connectionInputs = ['host', 'port', 'username', 'database', 'ssl'];
    connectionInputs.forEach(id => {
        const input = document.getElementById(id);
        if (input) {
            input.addEventListener('change', saveConnectionConfigToLocal);
            input.addEventListener('input', saveConnectionConfigToLocal);
        }
    });
    
    const passwordInput = document.getElementById('password');
    if (passwordInput) {
        passwordInput.addEventListener('change', saveConnectionConfigToLocal);
    }
}

/**
 * Testa a conexão com o banco de dados
 */
async function testConnection() {
    // Obter configurações do formulário
    const config = getConnectionConfig();
    
    // Validar campos obrigatórios
    const validation = validateConnectionConfig(config);
    if (!validation.isValid) {
        showToast(validation.errors.join(', '), 'error');
        return;
    }
    
    // Mostrar loading
    showLoading('Testando conexão...');
    
    try {
        const response = await fetch('/api/connection/test', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(config)
        });
        
        const result = await response.json();
        
        if (result.success) {
            // Salvar configuração
            currentConnectionConfig = config;
            AppState.connection.isConnected = true;
            AppState.connection.config = config;
            
            // Atualizar UI
            updateConnectionStatusUI();
            
            // Habilitar botão de listar bases
            const listBtn = document.getElementById('listDatabasesBtn');
            if (listBtn) listBtn.disabled = false;
            
            // Mostrar informações da conexão
            displayConnectionInfo(result);
            
            showToast(`✅ Conexão estabelecida! (${result.responseTime})`, 'success');
            
            // Salvar configuração
            saveConnectionConfigToLocal();
        } else {
            showToast(`❌ Falha na conexão: ${result.message}`, 'error');
            updateConnectionStatusUI(false);
        }
    } catch (error) {
        console.error('Erro no teste de conexão:', error);
        showToast(`Erro: ${error.message}`, 'error');
        updateConnectionStatusUI(false);
    } finally {
        hideLoading();
    }
}

/**
 * Lista todas as bases de dados disponíveis
 */
async function listDatabases() {
    if (!currentConnectionConfig && !AppState.connection.config) {
        showToast('Teste a conexão primeiro', 'warning');
        return;
    }
    
    const config = currentConnectionConfig || AppState.connection.config;
    
    showLoading('Listando bases de dados...');
    
    try {
        const response = await fetch('/api/connection/list', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(config)
        });
        
        const result = await response.json();
        
        if (result.success && result.databases) {
            availableDatabases = result.databases;
            displayDatabasesList(result.databases, result.currentDatabase);
            
            // Mostrar card de bases
            const databasesCard = document.getElementById('databasesCard');
            if (databasesCard) {
                databasesCard.style.display = 'block';
            }
            
            const databasesCount = document.getElementById('databasesCount');
            if (databasesCount) {
                databasesCount.textContent = result.databases.length;
            }
            
            showToast(`✅ ${result.databases.length} bases encontradas`, 'success');
        } else {
            showToast(`Erro: ${result.message}`, 'error');
        }
    } catch (error) {
        console.error('Erro ao listar bases:', error);
        showToast(`Erro: ${error.message}`, 'error');
    } finally {
        hideLoading();
    }
}

/**
 * Exibe a lista de bases de dados
 * @param {array} databases - Lista de bases
 * @param {string} currentDatabase - Base atual
 */
function displayDatabasesList(databases, currentDatabase) {
    const databasesList = document.getElementById('databasesList');
    if (!databasesList) return;
    
    if (!databases || databases.length === 0) {
        databasesList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📭</div>
                <h4>Nenhuma base encontrada</h4>
                <p>Verifique as permissões do usuário</p>
            </div>
        `;
        return;
    }
    
    databasesList.innerHTML = databases.map(db => `
        <div class="database-item ${selectedDatabaseName === db ? 'selected' : ''}" 
             onclick="selectDatabase('${db.replace(/'/g, "\\'")}')">
            <span class="db-icon">🗄️</span>
            <span class="db-name">${escapeHtml(db)}</span>
            ${currentDatabase === db ? '<span class="db-badge">atual</span>' : ''}
            ${selectedDatabaseName === db ? '<span class="db-badge selected">selecionada</span>' : ''}
        </div>
    `).join('');
}

// /**
//  * Seleciona uma base de dados
//  * @param {string} dbName - Nome da base selecionada
//  */
// function selectDatabase(dbName) {
//     selectedDatabaseName = dbName;
//     AppState.connection.selectedDatabase = dbName;
    
//     // Atualizar UI da lista
//     document.querySelectorAll('.database-item').forEach(item => {
//         const dbItemName = item.querySelector('.db-name')?.textContent;
//         if (dbItemName === dbName) {
//             item.classList.add('selected');
//             // Adicionar badge de selecionado
//             const existingBadge = item.querySelector('.db-badge.selected');
//             if (!existingBadge) {
//                 const badge = document.createElement('span');
//                 badge.className = 'db-badge selected';
//                 badge.textContent = 'selecionada';
//                 item.appendChild(badge);
//             }
//         } else {
//             item.classList.remove('selected');
//             const badge = item.querySelector('.db-badge.selected');
//             if (badge) badge.remove();
//         }
//     });
    
//     // Atualizar configuração de conexão com a base selecionada
//     if (currentConnectionConfig) {
//         currentConnectionConfig.database = dbName;
//         AppState.connection.config = currentConnectionConfig;
//     }
    
//     // Atualizar status de conexão
//     updateConnectionStatusUI();
    
//     // Habilitar botão de análise
//     const analyzeBtn = document.getElementById('analyzeBtn');
//     if (analyzeBtn) {
//         analyzeBtn.disabled = false;
//     }
    
//     showToast(`Base "${dbName}" selecionada. Clique em "Analisar Banco" para continuar.`, 'success');
    
//     // Salvar seleção
//     localStorage.setItem('selectedDatabase', dbName);
// }

/**
 * Seleciona uma base de dados
 * @param {string} dbName - Nome da base selecionada
 */
function selectDatabase(dbName) {
    console.log(`📌 Selecionando base: ${dbName}`);
    
    selectedDatabaseName = dbName;
    
    // CORREÇÃO: Atualizar AppState corretamente
    if (typeof AppState !== 'undefined' && AppState.connection) {
        AppState.connection.selectedDatabase = dbName;
        AppState.connection.isConnected = true;
        
        // Atualizar configuração com a base selecionada
        if (currentConnectionConfig) {
            currentConnectionConfig.database = dbName;
            AppState.connection.config = currentConnectionConfig;
        }
    }
    
    // Atualizar UI da lista
    document.querySelectorAll('.database-item').forEach(item => {
        const dbItemName = item.querySelector('.db-name')?.textContent;
        if (dbItemName === dbName) {
            item.classList.add('selected');
            // Adicionar badge de selecionado
            let badge = item.querySelector('.db-badge.selected');
            if (!badge) {
                // Remover badges existentes
                const oldBadges = item.querySelectorAll('.db-badge');
                oldBadges.forEach(b => b.remove());
                
                badge = document.createElement('span');
                badge.className = 'db-badge selected';
                badge.textContent = '✓ selecionada';
                item.appendChild(badge);
            }
        } else {
            item.classList.remove('selected');
            const badge = item.querySelector('.db-badge.selected');
            if (badge) badge.remove();
        }
    });
    
    // CORREÇÃO: Habilitar botão de análise
    const analyzeBtn = document.getElementById('analyzeBtn');
    if (analyzeBtn) {
        analyzeBtn.disabled = false;
        console.log('✅ Botão de análise habilitado');
    }
    
    // CORREÇÃO: Atualizar UI de conexão
    const statusElement = document.getElementById('connectionStatus');
    if (statusElement) {
        const indicator = statusElement.querySelector('.status-indicator');
        const text = statusElement.querySelector('span:last-child');
        if (indicator) indicator.className = 'status-indicator online';
        if (text) text.textContent = `Conectado: ${dbName}`;
    }
    
    // CORREÇÃO: Mostrar disconnect button
    const disconnectBtn = document.getElementById('disconnectBtn');
    if (disconnectBtn) disconnectBtn.style.display = 'flex';
    
    // Mostrar informações da conexão atualizada
    if (currentConnectionConfig) {
        displayConnectionInfo({
            config: {
                ...currentConnectionConfig,
                database: dbName
            }
        });
    }
    
    showToast(`✅ Base "${dbName}" selecionada! Clique em "Analisar Banco" para continuar.`, 'success');
    
    // Salvar seleção
    localStorage.setItem('selectedDatabase', dbName);
    localStorage.setItem('connectionConfig', JSON.stringify({
        type: currentConnectionConfig?.type,
        host: currentConnectionConfig?.host,
        port: currentConnectionConfig?.port,
        username: currentConnectionConfig?.username,
        database: dbName,
        ssl: currentConnectionConfig?.ssl
    }));
}

/**
 * Desconecta do banco de dados
 */
async function disconnectDatabase() {
    try {
        const response = await fetch('/api/connection/disconnect', {
            method: 'POST'
        });
        
        const result = await response.json();
        
        if (result.success) {
            // Resetar estado
            currentConnectionConfig = null;
            selectedDatabaseName = null;
            availableDatabases = [];
            
            AppState.connection.isConnected = false;
            AppState.connection.config = null;
            AppState.connection.selectedDatabase = null;
            
            // Resetar UI
            updateConnectionStatusUI();
            
            const listBtn = document.getElementById('listDatabasesBtn');
            if (listBtn) listBtn.disabled = true;
            
            const analyzeBtn = document.getElementById('analyzeBtn');
            if (analyzeBtn) analyzeBtn.disabled = true;
            
            const databasesCard = document.getElementById('databasesCard');
            if (databasesCard) databasesCard.style.display = 'none';
            
            const connectionInfoCard = document.getElementById('connectionInfoCard');
            if (connectionInfoCard) connectionInfoCard.style.display = 'none';
            
            // Limpar lista de bases
            const databasesList = document.getElementById('databasesList');
            if (databasesList) {
                databasesList.innerHTML = '<div class="loading">Clique em "Listar Bases" para ver as bases disponíveis</div>';
            }
            
            showToast('Desconectado com sucesso', 'info');
            
            // Limpar localStorage
            localStorage.removeItem('selectedDatabase');
        } else {
            showToast(`Erro ao desconectar: ${result.message}`, 'error');
        }
    } catch (error) {
        console.error('Erro ao desconectar:', error);
        showToast(`Erro: ${error.message}`, 'error');
    }
}

/**
 * Exibe informações da conexão
 * @param {object} connectionInfo - Informações da conexão
 */
function displayConnectionInfo(connectionInfo) {
    const connectionInfoCard = document.getElementById('connectionInfoCard');
    const connectionInfoDiv = document.getElementById('connectionInfo');
    
    if (!connectionInfoCard || !connectionInfoDiv) return;
    
    const info = connectionInfo.config || connectionInfo;
    
    connectionInfoDiv.innerHTML = `
        <div class="info-row">
            <span class="info-label">Tipo:</span>
            <span class="info-value">${info.type || 'PostgreSQL'}</span>
        </div>
        <div class="info-row">
            <span class="info-label">Host:</span>
            <span class="info-value">${info.host || 'localhost'}:${info.port || '5432'}</span>
        </div>
        <div class="info-row">
            <span class="info-label">Usuário:</span>
            <span class="info-value">${info.username || info.user || 'postgres'}</span>
        </div>
        <div class="info-row">
            <span class="info-label">Database:</span>
            <span class="info-value">${info.database || 'postgres'}</span>
        </div>
        <div class="info-row">
            <span class="info-label">SSL:</span>
            <span class="info-value">${info.ssl === 'true' ? '✅ Ativado' : '❌ Desativado'}</span>
        </div>
        ${connectionInfo.responseTime ? `
        <div class="info-row">
            <span class="info-label">Resposta:</span>
            <span class="info-value">${connectionInfo.responseTime}</span>
        </div>
        ` : ''}
        ${connectionInfo.timestamp ? `
        <div class="info-row">
            <span class="info-label">Conectado em:</span>
            <span class="info-value">${new Date(connectionInfo.timestamp).toLocaleString()}</span>
        </div>
        ` : ''}
    `;
    
    connectionInfoCard.style.display = 'block';
}

/**
 * Obtém configuração de conexão do formulário
 * @returns {object} Configuração de conexão
 */
function getConnectionConfig() {
    return {
        type: document.getElementById('dbType')?.value || 'postgresql',
        host: document.getElementById('host')?.value || 'localhost',
        port: document.getElementById('port')?.value || '5432',
        username: document.getElementById('username')?.value || 'postgres',
        password: document.getElementById('password')?.value || '',
        database: document.getElementById('database')?.value || 'postgres',
        ssl: document.getElementById('ssl')?.value || 'false',
        timeout: document.getElementById('timeout')?.value || '10000'
    };
}

/**
 * Valida configuração de conexão
 * @param {object} config - Configuração a validar
 * @returns {object} Resultado da validação
 */
function validateConnectionConfig(config) {
    const errors = [];
    
    if (!config.type) errors.push('Tipo de SGDB é obrigatório');
    if (!config.host) errors.push('Host é obrigatório');
    if (!config.port) errors.push('Porta é obrigatória');
    if (!config.username) errors.push('Usuário é obrigatório');
    if (!config.database) errors.push('Base/Database é obrigatória');
    
    // Validar porta
    const portNum = parseInt(config.port);
    if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
        errors.push('Porta inválida (1-65535)');
    }
    
    // Validar tipo de banco
    const validTypes = ['postgresql', 'mysql', 'sqlserver', 'oracle', 'auto'];
    if (!validTypes.includes(config.type)) {
        errors.push('Tipo de SGDB inválido');
    }
    
    return {
        isValid: errors.length === 0,
        errors: errors
    };
}

/**
 * Atualiza a porta padrão baseada no tipo de banco
 */
function updateDefaultPort() {
    const dbType = document.getElementById('dbType')?.value;
    const portInput = document.getElementById('port');
    
    if (!portInput) return;
    
    const defaultPorts = {
        postgresql: 5432,
        mysql: 3306,
        sqlserver: 1433,
        oracle: 1521,
        auto: 5432
    };
    
    const currentValue = portInput.value;
    const defaultValue = defaultPorts[dbType] || 5432;
    
    // Se o valor atual é o padrão antigo ou está vazio, atualiza
    if (!currentValue || currentValue === '5432' || currentValue === '3306' || 
        currentValue === '1433' || currentValue === '1521') {
        portInput.value = defaultValue;
    }
}

/**
 * Alterna visibilidade da senha
 */
function togglePasswordVisibility() {
    const passwordInput = document.getElementById('password');
    const button = document.querySelector('.btn-toggle-password');
    
    if (!passwordInput || !button) return;
    
    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        button.textContent = '🔒';
    } else {
        passwordInput.type = 'password';
        button.textContent = '👁️';
    }
}

/**
 * Salva configuração de conexão no localStorage
 */
function saveConnectionConfigToLocal() {
    const config = getConnectionConfig();
    // Não salvar senha em texto plano no localStorage
    const configToSave = { ...config };
    delete configToSave.password;
    
    localStorage.setItem('connectionConfig', JSON.stringify(configToSave));
}

/**
 * Carrega configuração de conexão salva
 */
function loadSavedConnectionConfig() {
    const savedConfig = localStorage.getItem('connectionConfig');
    if (savedConfig) {
        try {
            const config = JSON.parse(savedConfig);
            
            const dbType = document.getElementById('dbType');
            const host = document.getElementById('host');
            const port = document.getElementById('port');
            const username = document.getElementById('username');
            const database = document.getElementById('database');
            const ssl = document.getElementById('ssl');
            
            if (dbType && config.type) dbType.value = config.type;
            if (host && config.host) host.value = config.host;
            if (port && config.port) port.value = config.port;
            if (username && config.username) username.value = config.username;
            if (database && config.database) database.value = config.database;
            if (ssl && config.ssl) ssl.value = config.ssl;
            
            // Atualizar porta padrão
            updateDefaultPort();
        } catch (e) {
            console.error('Erro ao carregar configuração salva:', e);
        }
    }
    
    // Carregar última base selecionada
    const savedDatabase = localStorage.getItem('selectedDatabase');
    if (savedDatabase) {
        selectedDatabaseName = savedDatabase;
        AppState.connection.selectedDatabase = savedDatabase;
    }
}

/**
 * Atualiza UI do status de conexão
 * @param {boolean} isConnected - Status da conexão
 */
function updateConnectionStatusUI(isConnected = null) {
    const statusElement = document.getElementById('connectionStatus');
    if (!statusElement) return;
    
    const actualStatus = isConnected !== null ? isConnected : AppState.connection.isConnected;
    const indicator = statusElement.querySelector('.status-indicator');
    const text = statusElement.querySelector('span:last-child');
    const disconnectBtn = document.getElementById('disconnectBtn');
    
    if (actualStatus && selectedDatabaseName) {
        indicator.className = 'status-indicator online';
        text.textContent = `Conectado: ${selectedDatabaseName}`;
        if (disconnectBtn) disconnectBtn.style.display = 'flex';
    } else if (actualStatus) {
        indicator.className = 'status-indicator online';
        text.textContent = 'Conectado (selecione uma base)';
        if (disconnectBtn) disconnectBtn.style.display = 'flex';
    } else {
        indicator.className = 'status-indicator offline';
        text.textContent = 'Desconectado';
        if (disconnectBtn) disconnectBtn.style.display = 'none';
    }
}

/**
 * Conecta diretamente a uma base (após seleção)
 * @param {string} dbName - Nome da base
 */
async function connectToDatabase(dbName) {
    if (!currentConnectionConfig && !AppState.connection.config) {
        showToast('Teste a conexão primeiro', 'warning');
        return;
    }
    
    const config = { ...(currentConnectionConfig || AppState.connection.config) };
    config.database = dbName;
    
    showLoading(`Conectando a ${dbName}...`);
    
    try {
        const response = await fetch('/api/connection/test', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(config)
        });
        
        const result = await response.json();
        
        if (result.success) {
            selectDatabase(dbName);
            showToast(`✅ Conectado a ${dbName} com sucesso!`, 'success');
        } else {
            showToast(`❌ Falha ao conectar: ${result.message}`, 'error');
        }
    } catch (error) {
        console.error('Erro ao conectar:', error);
        showToast(`Erro: ${error.message}`, 'error');
    } finally {
        hideLoading();
    }
}

/**
 * Escapa caracteres HTML para prevenir XSS
 * @param {string} str - String a escapar
 * @returns {string} String escapada
 */
function escapeHtml(str) {
    if (!str) return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Obtém o nome do driver baseado no tipo
 * @param {string} type - Tipo do banco
 * @returns {string} Nome do driver
 */
function getDriverName(type) {
    const drivers = {
        postgresql: 'PostgreSQL Native Driver',
        mysql: 'MySQL Connector',
        sqlserver: 'MS SQL Server Driver',
        oracle: 'Oracle Node.js Driver',
        auto: 'Auto Detection'
    };
    return drivers[type] || 'Unknown';
}

/**
 * Obtém a string de conexão exemplo
 * @param {object} config - Configuração de conexão
 * @returns {string} String de conexão exemplo
 */
function getConnectionString(config) {
    switch(config.type) {
        case 'postgresql':
            return `postgresql://${config.username}@${config.host}:${config.port}/${config.database}`;
        case 'mysql':
            return `mysql://${config.username}@${config.host}:${config.port}/${config.database}`;
        case 'sqlserver':
            return `mssql://${config.username}@${config.host}:${config.port}/${config.database}`;
        case 'oracle':
            return `oracle://${config.username}@${config.host}:${config.port}/${config.database}`;
        default:
            return `${config.type}://${config.username}@${config.host}:${config.port}/${config.database}`;
    }
}

// Exportar funções globais
window.testConnection = testConnection;
window.listDatabases = listDatabases;
window.selectDatabase = selectDatabase;
window.disconnectDatabase = disconnectDatabase;
window.connectToDatabase = connectToDatabase;
window.togglePasswordVisibility = togglePasswordVisibility;
window.getConnectionConfig = getConnectionConfig;
window.escapeHtml = escapeHtml;