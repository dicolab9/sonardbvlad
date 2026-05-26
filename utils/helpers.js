/**
 * Funções auxiliares gerais
 */

class Helpers {
    /**
     * Formata data para string no formato ISO
     * @param {Date} date - Data a formatar
     */
    static formatDate(date = new Date()) {
        return date.toISOString();
    }
    
    /**
     * Formata data para string localizada
     * @param {Date} date - Data a formatar
     * @param {string} locale - Localidade (pt-BR, en-US)
     */
    static formatLocalDate(date = new Date(), locale = 'pt-BR') {
        return date.toLocaleDateString(locale);
    }
    
    /**
     * Formata data e hora
     * @param {Date} date - Data a formatar
     * @param {string} locale - Localidade
     */
    static formatDateTime(date = new Date(), locale = 'pt-BR') {
        return date.toLocaleString(locale);
    }
    
    /**
     * Gera um ID único (timestamp + random)
     */
    static generateUniqueId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    }
    
    /**
     * Gera um UUID v4
     */
    static generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }
    
    /**
     * Sleep/delay
     * @param {number} ms - Milissegundos
     */
    static sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    /**
     * Retorna uma mensagem baseada no score
     * @param {number} score - Score (0-100)
     */
    static getScoreMessage(score) {
        if (score >= 90) return 'Excelente! O banco de dados está exemplar.';
        if (score >= 80) return 'Muito bom! Poucas melhorias necessárias.';
        if (score >= 70) return 'Bom, mas há espaço para melhorias.';
        if (score >= 60) return 'Regular. Recomenda-se revisar as violações.';
        if (score >= 50) return 'Abaixo do esperado. Muitas violações encontradas.';
        return 'Crítico! É urgente realizar as correções sugeridas.';
    }
    
    /**
     * Retorna emoji baseado no score
     * @param {number} score - Score (0-100)
     */
    static getScoreEmoji(score) {
        if (score >= 90) return '🏆';
        if (score >= 80) return '🎯';
        if (score >= 70) return '👍';
        if (score >= 60) return '⚠️';
        if (score >= 50) return '🔴';
        return '💀';
    }
    
    /**
     * Formata bytes para tamanho legível
     * @param {number} bytes - Bytes
     */
    static formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    /**
     * Formata milissegundos para tempo legível
     * @param {number} ms - Milissegundos
     */
    static formatDuration(ms) {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);
        
        if (days > 0) return `${days}d ${hours % 24}h`;
        if (hours > 0) return `${hours}h ${minutes % 60}m`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    }
    
    /**
     * Deep clone de objeto
     * @param {object} obj - Objeto a clonar
     */
    static deepClone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }
    
    /**
     * Verifica se objeto está vazio
     * @param {object} obj - Objeto a verificar
     */
    static isEmpty(obj) {
        return Object.keys(obj).length === 0;
    }
    
    /**
     * Remove propriedades undefined/null de um objeto
     * @param {object} obj - Objeto a limpar
     */
    static cleanObject(obj) {
        const cleaned = {};
        Object.keys(obj).forEach(key => {
            if (obj[key] !== undefined && obj[key] !== null) {
                cleaned[key] = obj[key];
            }
        });
        return cleaned;
    }
    
    /**
     * Converte string para slug
     * @param {string} str - String a converter
     */
    static slugify(str) {
        return str
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^\w\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/--+/g, '-')
            .trim();
    }
    
    /**
     * Trunca string no tamanho máximo
     * @param {string} str - String a truncar
     * @param {number} maxLength - Tamanho máximo
     * @param {string} suffix - Sufixo (padrão: '...')
     */
    static truncate(str, maxLength = 100, suffix = '...') {
        if (!str || str.length <= maxLength) return str;
        return str.substring(0, maxLength - suffix.length) + suffix;
    }
    
    /**
     * Capitaliza primeira letra de cada palavra
     * @param {string} str - String a capitalizar
     */
    static capitalize(str) {
        if (!str) return '';
        return str
            .toLowerCase()
            .split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    }
    
    /**
     * Extrai nome da tabela a partir de CREATE TABLE
     * @param {string} sql - Comando SQL
     */
    static extractTableName(sql) {
        const match = sql.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)/i);
        return match ? match[1] : null;
    }
    
    /**
     * Extrai colunas de CREATE TABLE
     * @param {string} sql - Comando SQL
     */
    static extractColumns(sql) {
        const columns = [];
        const columnRegex = /(\w+)\s+(\w+(?:\([^)]+\))?)(?:\s+(?:NOT\s+NULL|NULL))?(?:\s+DEFAULT\s+[^,]+)?/gi;
        let match;
        
        while ((match = columnRegex.exec(sql)) !== null) {
            columns.push({
                name: match[1],
                type: match[2]
            });
        }
        
        return columns;
    }
    
    /**
     * Escapa caracteres especiais para HTML
     * @param {string} str - String a escapar
     */
    static escapeHtml(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
    
    /**
     * Desescapa caracteres HTML
     * @param {string} str - String a desescapar
     */
    static unescapeHtml(str) {
        if (!str) return '';
        return str
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'");
    }
}

module.exports = Helpers;