/**
 * Validação de dados e sanitização
 */

class Validators {
    /**
     * Valida se é um email válido
     * @param {string} email - Email a validar
     */
    static isValidEmail(email) {
        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        return emailRegex.test(email);
    }
    
    /**
     * Valida se é um CPF válido
     * @param {string} cpf - CPF a validar
     */
    static isValidCPF(cpf) {
        cpf = cpf.replace(/[^\d]/g, '');
        
        if (cpf.length !== 11) return false;
        if (/^(\d)\1{10}$/.test(cpf)) return false;
        
        let sum = 0;
        let remainder;
        
        for (let i = 1; i <= 9; i++) {
            sum += parseInt(cpf.substring(i - 1, i)) * (11 - i);
        }
        
        remainder = (sum * 10) % 11;
        if (remainder === 10 || remainder === 11) remainder = 0;
        if (remainder !== parseInt(cpf.substring(9, 10))) return false;
        
        sum = 0;
        for (let i = 1; i <= 10; i++) {
            sum += parseInt(cpf.substring(i - 1, i)) * (12 - i);
        }
        
        remainder = (sum * 10) % 11;
        if (remainder === 10 || remainder === 11) remainder = 0;
        if (remainder !== parseInt(cpf.substring(10, 11))) return false;
        
        return true;
    }
    
    /**
     * Valida se é um CNPJ válido
     * @param {string} cnpj - CNPJ a validar
     */
    static isValidCNPJ(cnpj) {
        cnpj = cnpj.replace(/[^\d]/g, '');
        
        if (cnpj.length !== 14) return false;
        if (/^(\d)\1{13}$/.test(cnpj)) return false;
        
        let length = cnpj.length - 2;
        let numbers = cnpj.substring(0, length);
        const digits = cnpj.substring(length);
        let sum = 0;
        let pos = length - 7;
        
        for (let i = length; i >= 1; i--) {
            sum += parseInt(numbers.charAt(length - i)) * pos--;
            if (pos < 2) pos = 9;
        }
        
        let result = sum % 11 < 2 ? 0 : 11 - (sum % 11);
        if (result !== parseInt(digits.charAt(0))) return false;
        
        length = length + 1;
        numbers = cnpj.substring(0, length);
        sum = 0;
        pos = length - 7;
        
        for (let i = length; i >= 1; i--) {
            sum += parseInt(numbers.charAt(length - i)) * pos--;
            if (pos < 2) pos = 9;
        }
        
        result = sum % 11 < 2 ? 0 : 11 - (sum % 11);
        if (result !== parseInt(digits.charAt(1))) return false;
        
        return true;
    }
    
    /**
     * Valida se é uma data válida
     * @param {string} date - Data a validar
     * @param {string} format - Formato da data (YYYY-MM-DD, DD/MM/YYYY)
     */
    static isValidDate(date, format = 'YYYY-MM-DD') {
        let year, month, day;
        
        if (format === 'YYYY-MM-DD') {
            [year, month, day] = date.split('-');
        } else if (format === 'DD/MM/YYYY') {
            [day, month, year] = date.split('/');
        } else {
            return false;
        }
        
        year = parseInt(year);
        month = parseInt(month);
        day = parseInt(day);
        
        if (isNaN(year) || isNaN(month) || isNaN(day)) return false;
        if (month < 1 || month > 12) return false;
        
        const daysInMonth = new Date(year, month, 0).getDate();
        if (day < 1 || day > daysInMonth) return false;
        
        return true;
    }
    
    /**
     * Valida se é um CEP válido
     * @param {string} cep - CEP a validar
     */
    static isValidCEP(cep) {
        const cepRegex = /^[0-9]{5}-?[0-9]{3}$/;
        return cepRegex.test(cep);
    }
    
    /**
     * Valida se é um telefone válido
     * @param {string} phone - Telefone a validar
     */
    static isValidPhone(phone) {
        const phoneRegex = /^\(?[1-9]{2}\)? ?(?:[2-8]|9[0-9])[0-9]{3}-?[0-9]{4}$/;
        return phoneRegex.test(phone);
    }
    
    /**
     * Sanitiza string (remove tags HTML, espaços extras)
     * @param {string} str - String a sanitizar
     */
    static sanitizeString(str) {
        if (!str) return '';
        return str
            .replace(/<[^>]*>/g, '') // Remove HTML tags
            .replace(/\s+/g, ' ') // Normaliza espaços
            .trim();
    }
    
    /**
     * Sanitiza para uso em SQL (escape básico)
     * @param {string} str - String a sanitizar
     */
    static sanitizeSQL(str) {
        if (!str) return '';
        return str
            .replace(/'/g, "''") // Escapa aspas simples
            .replace(/\\/g, '\\\\'); // Escapa backslashes
    }
    
    /**
     * Valida nome de tabela/coluna
     * @param {string} name - Nome a validar
     */
    static isValidIdentifier(name) {
        const identifierRegex = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
        return identifierRegex.test(name);
    }
    
    /**
     * Valida se a string é um UUID válido
     * @param {string} uuid - UUID a validar
     */
    static isValidUUID(uuid) {
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        return uuidRegex.test(uuid);
    }
    
    /**
     * Valida se é um número inteiro
     * @param {any} value - Valor a validar
     */
    static isInteger(value) {
        return Number.isInteger(Number(value)) && !isNaN(Number(value));
    }
    
    /**
     * Valida se é um número decimal
     * @param {any} value - Valor a validar
     */
    static isDecimal(value) {
        return !isNaN(Number(value)) && isFinite(value);
    }
    
    /**
     * Valida se está dentro de um range
     * @param {number} value - Valor a validar
     * @param {number} min - Valor mínimo
     * @param {number} max - Valor máximo
     */
    static isInRange(value, min, max) {
        const num = Number(value);
        return !isNaN(num) && num >= min && num <= max;
    }
    
    /**
     * Valida se a string tem comprimento entre min e max
     * @param {string} str - String a validar
     * @param {number} min - Comprimento mínimo
     * @param {number} max - Comprimento máximo
     */
    static hasValidLength(str, min, max) {
        const len = str ? str.length : 0;
        return len >= min && len <= max;
    }
}

module.exports = Validators;