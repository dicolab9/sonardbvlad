class AnalysisModel {
    constructor() {
        this.analysisResults = null;
        this.analysisDate = null;
    }
    
    /**
     * Armazena resultados da análise
     * @param {object} session - Sessão do Express
     * @param {object} results - Resultados da análise
     */
    storeAnalysis(session, results) {
        session.analysisResults = {
            ...results,
            analyzedAt: new Date(),
            id: this.generateAnalysisId()
        };
        this.analysisResults = session.analysisResults;
        this.analysisDate = new Date();
        return session.analysisResults;
    }
    
    /**
     * Recupera resultados da análise
     * @param {object} session - Sessão do Express
     */
    getAnalysis(session) {
        return session.analysisResults || null;
    }
    
    /**
     * Gera ID único para análise
     */
    generateAnalysisId() {
        return 'analysis_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }
    
    /**
     * Calcula score geral da análise
     * @param {object} results - Resultados da análise
     */
    calculateOverallScore(results) {
        let totalScore = 0;
        let maxScore = 0;
        
        // Normalização (40%)
        if (results.normalization) {
            const normScore = this.calculateNormalizationScore(results.normalization);
            totalScore += normScore * 0.4;
            maxScore += 40;
        }
        
        // ACID (25%)
        if (results.acid) {
            const acidScore = this.calculateAcidScore(results.acid);
            totalScore += acidScore * 0.25;
            maxScore += 25;
        }
        
        // Segurança (20%)
        if (results.security) {
            const securityScore = this.calculateSecurityScore(results.security);
            totalScore += securityScore * 0.2;
            maxScore += 20;
        }
        
        // Performance (15%)
        if (results.performance) {
            const perfScore = this.calculatePerformanceScore(results.performance);
            totalScore += perfScore * 0.15;
            maxScore += 15;
        }
        
        const finalScore = maxScore > 0 ? (totalScore / maxScore * 100) : 0;
        
        return {
            score: finalScore.toFixed(1),
            grade: this.getGrade(finalScore),
            color: this.getColor(finalScore),
            passed: finalScore >= 70
        };
    }
    
    calculateNormalizationScore(normalization) {
        const forms = ['firstNormalForm', 'secondNormalForm', 'thirdNormalForm', 
                       'fourthNormalForm', 'fifthNormalForm', 'sixthNormalForm',
                       'seventhNormalForm', 'eighthNormalForm'];
        let score = 0;
        
        forms.forEach(form => {
            if (normalization[form]?.passed) {
                score += 12.5;
            }
        });
        
        return score;
    }
    
    calculateAcidScore(acid) {
        let score = 0;
        if (acid.atomicity?.passed) score += 25;
        if (acid.consistency?.passed) score += 25;
        if (acid.isolation?.passed) score += 25;
        if (acid.durability?.passed) score += 25;
        return score;
    }
    
    calculateSecurityScore(security) {
        let score = 0;
        if (security.sslConfigured) score += 20;
        if (security.strongPasswords) score += 20;
        if (security.auditLogs) score += 20;
        if (security.leastPrivilege) score += 20;
        if (security.encryption) score += 20;
        return score;
    }
    
    calculatePerformanceScore(performance) {
        let score = 0;
        if (performance.indexes) score += 30;
        if (performance.partitioning) score += 25;
        if (performance.queryCache) score += 20;
        if (performance.connectionPool) score += 25;
        return score;
    }
    
    getGrade(score) {
        if (score >= 90) return 'A+';
        if (score >= 80) return 'A';
        if (score >= 70) return 'B+';
        if (score >= 60) return 'B';
        if (score >= 50) return 'C';
        if (score >= 40) return 'D';
        if (score >= 30) return 'E';
        return 'F';
    }
    
    getColor(score) {
        if (score >= 80) return '#28a745';
        if (score >= 60) return '#ffc107';
        if (score >= 40) return '#fd7e14';
        return '#dc3545';
    }
    
    /**
     * Gera resumo da análise
     * @param {object} results - Resultados da análise
     */
    generateSummary(results) {
        const totalTables = results.tables?.length || 0;
        const totalColumns = results.tables?.reduce((sum, t) => sum + (t.columns?.length || 0), 0) || 0;
        const totalRelations = results.tables?.reduce((sum, t) => sum + (t.foreignKeys?.length || 0), 0) || 0;
        
        const issues = this.countIssues(results);
        const score = this.calculateOverallScore(results);
        
        return {
            totalTables,
            totalColumns,
            totalRelations,
            totalIssues: issues.total,
            criticalIssues: issues.critical,
            highIssues: issues.high,
            mediumIssues: issues.medium,
            lowIssues: issues.low,
            overallScore: score,
            analyzedAt: new Date()
        };
    }
    
    countIssues(results) {
        let critical = 0, high = 0, medium = 0, low = 0;
        
        // Contar problemas de normalização
        if (results.normalization) {
            Object.values(results.normalization).forEach(form => {
                if (form?.violations) {
                    form.violations.forEach(v => {
                        if (v.severity === 'CRITICAL') critical++;
                        else if (v.severity === 'HIGH') high++;
                        else if (v.severity === 'MEDIUM') medium++;
                        else low++;
                    });
                }
            });
        }
        
        // Contar problemas ACID
        if (results.acid) {
            Object.values(results.acid).forEach(prop => {
                if (prop && !prop.passed) {
                    if (prop.severity === 'CRITICAL') critical++;
                    else if (prop.severity === 'HIGH') high++;
                    else medium++;
                }
            });
        }
        
        return { total: critical + high + medium + low, critical, high, medium, low };
    }
}

module.exports = AnalysisModel;

// class AnalysisModel {
//     constructor(tables, metadata) {
//         this.tables = tables;
//         this.metadata = metadata;
//         this.normalizationResults = null;
//         this.acidResults = null;
//         this.securityResults = null;
//         this.performanceResults = null;
//     }

//     generateOverallScore() {
//         let totalScore = 0;
//         let maxScore = 0;
        
//         // Normalização (40%)
//         if (this.normalizationResults) {
//             const normScore = this.calculateNormalizationScore();
//             totalScore += normScore * 0.4;
//             maxScore += 40;
//         }
        
//         // ACID (25%)
//         if (this.acidResults) {
//             const acidScore = this.calculateAcidScore();
//             totalScore += acidScore * 0.25;
//             maxScore += 25;
//         }
        
//         // Segurança (20%)
//         if (this.securityResults) {
//             const securityScore = this.calculateSecurityScore();
//             totalScore += securityScore * 0.2;
//             maxScore += 20;
//         }
        
//         // Performance (15%)
//         if (this.performanceResults) {
//             const perfScore = this.calculatePerformanceScore();
//             totalScore += perfScore * 0.15;
//             maxScore += 15;
//         }
        
//         return {
//             score: (totalScore / maxScore * 100).toFixed(1),
//             grade: this.getGrade(totalScore / maxScore * 100),
//             color: this.getColor(totalScore / maxScore * 100)
//         };
//     }

//     calculateNormalizationScore() {
//         const forms = ['1FN', '2FN', '3FN', '4FN', '5FN', '6FN', '7FN', '8FN'];
//         let score = 0;
        
//         forms.forEach(form => {
//             if (this.normalizationResults[form]?.passed) {
//                 score += 12.5;
//             }
//         });
        
//         return score;
//     }

//     calculateAcidScore() {
//         let score = 0;
//         if (this.acidResults.atomicity.passed) score += 25;
//         if (this.acidResults.consistency.passed) score += 25;
//         if (this.acidResults.isolation.passed) score += 25;
//         if (this.acidResults.durability.passed) score += 25;
//         return score;
//     }

//     calculateSecurityScore() {
//         let score = 0;
//         if (this.securityResults.sslConfigured) score += 20;
//         if (this.securityResults.hasStrongPasswords) score += 20;
//         if (this.securityResults.hasAuditLogs) score += 20;
//         if (this.securityResults.leastPrivilege) score += 20;
//         if (this.securityResults.encryptionEnabled) score += 20;
//         return score;
//     }

//     calculatePerformanceScore() {
//         let score = 0;
//         if (this.performanceResults.hasIndexes) score += 30;
//         if (this.performanceResults.hasPartitioning) score += 25;
//         if (this.performanceResults.hasQueryCache) score += 20;
//         if (this.performanceResults.hasConnectionPool) score += 25;
//         return score;
//     }

//     getGrade(score) {
//         if (score >= 90) return 'A+';
//         if (score >= 80) return 'A';
//         if (score >= 70) return 'B+';
//         if (score >= 60) return 'B';
//         if (score >= 50) return 'C';
//         if (score >= 40) return 'D';
//         return 'F';
//     }

//     getColor(score) {
//         if (score >= 80) return '#28a745';
//         if (score >= 60) return '#ffc107';
//         if (score >= 40) return '#fd7e14';
//         return '#dc3545';
//     }
// }

// module.exports = AnalysisModel;