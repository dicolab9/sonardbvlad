class ReportController {
    /**
     * Exporta relatório em JSON
     */
    exportJSON(req, res) {
        try {
            const analysis = req.session.analysisResults;
            
            if (!analysis) {
                return res.status(404).json({
                    success: false,
                    error: 'Nenhuma análise encontrada'
                });
            }
            
            const report = {
                metadata: {
                    generatedAt: new Date(),
                    tool: 'SonarDB Analyzer',
                    version: '1.0.0',
                    database: analysis.metadata
                },
                summary: analysis.summary,
                analysis: {
                    normalization: analysis.normalization.report,
                    acid: analysis.acid.report,
                    security: analysis.security,
                    performance: analysis.performance
                },
                corrections: analysis.corrections,
                diagrams: analysis.diagrams
            };
            
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Content-Disposition', `attachment; filename=sonardb-report-${Date.now()}.json`);
            res.json(report);
            
        } catch (error) {
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }
    
    /**
     * Exporta relatório em HTML
     */
    exportHTML(req, res) {
        try {
            const analysis = req.session.analysisResults;
            
            if (!analysis) {
                return res.status(404).send(`
                    <html><body>
                        <h1>Erro</h1>
                        <p>Nenhuma análise encontrada. Por favor, realize uma análise primeiro.</p>
                    </body></html>
                `);
            }
            
            const html = this.generateHTMLReport(analysis);
            
            res.setHeader('Content-Type', 'text/html');
            res.setHeader('Content-Disposition', `attachment; filename=sonardb-report-${Date.now()}.html`);
            res.send(html);
            
        } catch (error) {
            res.status(500).send(`
                <html><body>
                    <h1>Erro ao gerar relatório</h1>
                    <p>${error.message}</p>
                </body></html>
            `);
        }
    }
    
    /**
     * Gera relatório em HTML
     */
    generateHTMLReport(analysis) {
        const score = analysis.overallScore;
        const scoreColor = score.color;
        const scoreValue = score.score;
        const scoreGrade = score.grade;
        
        return `<!DOCTYPE html>
        <html lang="pt-br">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>SonarDB Analyzer - Relatório de Qualidade</title>
            <style>
                * {
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                }
                
                body {
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                    background: #f5f7fa;
                    color: #1e293b;
                    padding: 40px;
                }
                
                .container {
                    max-width: 1200px;
                    margin: 0 auto;
                    background: white;
                    border-radius: 16px;
                    box-shadow: 0 20px 60px rgba(0,0,0,0.1);
                    overflow: hidden;
                }
                
                .header {
                    background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
                    color: white;
                    padding: 40px;
                    text-align: center;
                }
                
                .header h1 {
                    font-size: 32px;
                    margin-bottom: 10px;
                }
                
                .header p {
                    opacity: 0.8;
                }
                
                .score-section {
                    text-align: center;
                    padding: 40px;
                    background: #f8fafc;
                }
                
                .score-circle {
                    width: 200px;
                    height: 200px;
                    border-radius: 50%;
                    background: conic-gradient(${scoreColor} 0deg ${scoreValue * 3.6}deg, #e2e8f0 ${scoreValue * 3.6}deg 360deg);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    margin: 0 auto 20px;
                    position: relative;
                }
                
                .score-inner {
                    width: 160px;
                    height: 160px;
                    border-radius: 50%;
                    background: white;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                }
                
                .score-value {
                    font-size: 48px;
                    font-weight: 700;
                    color: ${scoreColor};
                }
                
                .score-grade {
                    font-size: 24px;
                    font-weight: 600;
                    color: #64748b;
                }
                
                .metrics-grid {
                    display: grid;
                    grid-template-columns: repeat(4, 1fr);
                    gap: 20px;
                    padding: 40px;
                    background: white;
                }
                
                .metric-card {
                    text-align: center;
                    padding: 20px;
                    background: #f8fafc;
                    border-radius: 12px;
                }
                
                .metric-value {
                    font-size: 32px;
                    font-weight: 700;
                    color: #0f172a;
                }
                
                .metric-label {
                    font-size: 14px;
                    color: #64748b;
                    margin-top: 8px;
                }
                
                .section {
                    padding: 40px;
                    border-top: 1px solid #e2e8f0;
                }
                
                .section h2 {
                    font-size: 24px;
                    margin-bottom: 20px;
                    color: #0f172a;
                }
                
                .correction-item {
                    background: #f8fafc;
                    border-left: 4px solid;
                    padding: 20px;
                    margin-bottom: 20px;
                    border-radius: 8px;
                }
                
                .correction-critical { border-left-color: #dc3545; background: #fef2f2; }
                .correction-high { border-left-color: #fd7e14; background: #fff4e6; }
                .correction-medium { border-left-color: #ffc107; background: #fffbeb; }
                .correction-low { border-left-color: #10b981; background: #ecfdf5; }
                
                .correction-title {
                    font-weight: 600;
                    font-size: 18px;
                    margin-bottom: 10px;
                }
                
                .correction-script {
                    background: #1e293b;
                    color: #e2e8f0;
                    padding: 15px;
                    border-radius: 8px;
                    font-family: 'Courier New', monospace;
                    font-size: 12px;
                    overflow-x: auto;
                    margin-top: 15px;
                }
                
                .badge {
                    display: inline-block;
                    padding: 4px 12px;
                    border-radius: 20px;
                    font-size: 12px;
                    font-weight: 600;
                }
                
                .badge-pass { background: #d1fae5; color: #065f46; }
                .badge-fail { background: #fee2e2; color: #991b1b; }
                .badge-warning { background: #fef3c7; color: #92400e; }
                
                table {
                    width: 100%;
                    border-collapse: collapse;
                }
                
                th, td {
                    padding: 12px;
                    text-align: left;
                    border-bottom: 1px solid #e2e8f0;
                }
                
                th {
                    background: #f8fafc;
                    font-weight: 600;
                }
                
                .footer {
                    text-align: center;
                    padding: 20px;
                    background: #f8fafc;
                    color: #64748b;
                    font-size: 12px;
                }
                
                @media (max-width: 768px) {
                    body { padding: 20px; }
                    .metrics-grid { grid-template-columns: repeat(2, 1fr); }
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>🎯 SonarDB Analyzer</h1>
                    <p>Relatório de Qualidade de Banco de Dados</p>
                </div>
                
                <div class="score-section">
                    <div class="score-circle">
                        <div class="score-inner">
                            <div class="score-value">${scoreValue}</div>
                            <div class="score-grade">Grade ${scoreGrade}</div>
                        </div>
                    </div>
                    <p>Quality Gate Status: ${scoreValue >= 70 ? '✅ APROVADO' : '❌ REPROVADO'}</p>
                </div>
                
                <div class="metrics-grid">
                    <div class="metric-card">
                        <div class="metric-value">${analysis.summary.totalTables}</div>
                        <div class="metric-label">Tabelas</div>
                    </div>
                    <div class="metric-card">
                        <div class="metric-value">${analysis.summary.totalColumns}</div>
                        <div class="metric-label">Colunas</div>
                    </div>
                    <div class="metric-card">
                        <div class="metric-value">${analysis.summary.totalRelations}</div>
                        <div class="metric-label">Relacionamentos</div>
                    </div>
                    <div class="metric-card">
                        <div class="metric-value">${analysis.summary.totalIssues}</div>
                        <div class="metric-label">Problemas</div>
                    </div>
                </div>
                
                <div class="section">
                    <h2>📊 Resumo da Normalização</h2>
                    <table>
                        <thead>
                            <tr><th>Forma Normal</th><th>Status</th><th>Score</th><th>Violacões</th></tr>
                        </thead>
                        <tbody>
                            ${Object.entries(analysis.normalization.forms).map(([key, form]) => `
                            <tr>
                                <td><strong>${key.toUpperCase()}</strong></td>
                                <td><span class="badge ${form.passed ? 'badge-pass' : 'badge-fail'}">${form.passed ? 'APROVADO' : 'REPROVADO'}</span></td>
                                <td>${form.score || 0}/12.5</td>
                                <td>${form.violations?.length || 0}</td>
                            </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div class="section">
                    <h2>⚡ Propriedades ACID</h2>
                    <table>
                        <thead>
                            <tr><th>Propriedade</th><th>Status</th><th>Detalhes</th></tr>
                        </thead>
                        <tbody>
                            ${Object.entries(analysis.acid.properties).map(([key, prop]) => `
                            <tr>
                                <td><strong>${key.charAt(0).toUpperCase() + key.slice(1)}</strong></td>
                                <td><span class="badge ${prop.passed ? 'badge-pass' : 'badge-warning'}">${prop.passed ? 'CONFORME' : 'ATENÇÃO'}</span></td>
                                <td>${prop.details || '-'}</td>
                            </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div class="section">
                    <h2>🛠️ Correções Recomendadas</h2>
                    ${analysis.corrections.map(correction => `
                    <div class="correction-item correction-${correction.severity.toLowerCase()}">
                        <div class="correction-title">
                            [${correction.category}] ${correction.title}
                            <span style="float: right;" class="badge badge-${correction.severity === 'CRITICAL' ? 'fail' : 'warning'}">${correction.severity}</span>
                        </div>
                        <p>${correction.description}</p>
                        ${correction.script ? `<div class="correction-script"><pre>${correction.script}</pre></div>` : ''}
                    </div>
                    `).join('')}
                </div>
                
                <div class="footer">
                    <p>Gerado por SonarDB Analyzer v1.0.0 em ${new Date(analysis.analyzedAt).toLocaleString()}</p>
                    <p>Tempo de análise: ${analysis.analysisTime}</p>
                </div>
            </div>
        </body>
        </html>`;
    }
}

module.exports = ReportController;