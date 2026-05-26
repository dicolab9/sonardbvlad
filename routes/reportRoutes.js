const express = require('express');
const router = express.Router();
const ReportController = require('../controllers/ReportController');

const reportController = new ReportController();

/**
 * @route   GET /api/report/json
 * @desc    Exporta relatório em formato JSON
 * @access  Public
 */
router.get('/json', async (req, res) => {
    try {
        await reportController.exportJSON(req, res);
    } catch (error) {
        console.error('Erro na rota /json:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   GET /api/report/html
 * @desc    Exporta relatório em formato HTML
 * @access  Public
 */
router.get('/html', async (req, res) => {
    try {
        await reportController.exportHTML(req, res);
    } catch (error) {
        console.error('Erro na rota /html:', error);
        res.status(500).send(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Erro no Relatório</title>
                <style>
                    body { font-family: Arial, sans-serif; padding: 40px; text-align: center; }
                    .error { color: #dc3545; font-size: 24px; margin-bottom: 20px; }
                    .message { color: #666; margin-bottom: 20px; }
                </style>
            </head>
            <body>
                <div class="error">❌ Erro ao gerar relatório</div>
                <div class="message">${error.message}</div>
                <a href="/">Voltar para o início</a>
            </body>
            </html>
        `);
    }
});

/**
 * @route   GET /api/report/pdf
 * @desc    Exporta relatório em formato PDF (via HTML to PDF)
 * @access  Public
 */
router.get('/pdf', async (req, res) => {
    try {
        // Primeiro gera o HTML
        const analysis = req.session.analysisResults;
        
        if (!analysis) {
            return res.status(404).send(`
                <!DOCTYPE html>
                <html>
                <head><title>Erro</title></head>
                <body>
                    <h1>Erro</h1>
                    <p>Nenhuma análise encontrada. Por favor, realize uma análise primeiro.</p>
                    <a href="/">Voltar para o início</a>
                </body>
                </html>
            `);
        }
        
        const html = reportController.generateHTMLReport(analysis);
        
        // Configurar headers para download
        res.setHeader('Content-Type', 'text/html');
        res.setHeader('Content-Disposition', `attachment; filename=sonardb-report-${Date.now()}.html`);
        res.send(html);
        
        // Nota: Para gerar PDF real, seria necessário usar puppeteer ou similar
        // Esta é uma versão simplificada que gera HTML
    } catch (error) {
        console.error('Erro na rota /pdf:', error);
        res.status(500).send(`
            <!DOCTYPE html>
            <html>
            <head><title>Erro</title></head>
            <body>
                <h1>❌ Erro ao gerar relatório</h1>
                <p>${error.message}</p>
                <a href="/">Voltar para o início</a>
            </body>
            </html>
        `);
    }
});

/**
 * @route   GET /api/report/summary
 * @desc    Retorna apenas o resumo do relatório
 * @access  Public
 */
router.get('/summary', (req, res) => {
    try {
        const analysis = req.session.analysisResults;
        
        if (!analysis) {
            return res.status(404).json({
                success: false,
                error: 'Nenhuma análise encontrada',
                message: 'Por favor, realize uma análise primeiro'
            });
        }
        
        res.json({
            success: true,
            summary: analysis.summary,
            overallScore: analysis.overallScore,
            metadata: analysis.metadata,
            analyzedAt: analysis.analyzedAt
        });
    } catch (error) {
        console.error('Erro na rota /summary:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   GET /api/report/compare
 * @desc    Compara duas análises (última com uma anterior)
 * @access  Public
 */
router.get('/compare', (req, res) => {
    try {
        const current = req.session.analysisResults;
        const previous = req.session.previousAnalysisResults;
        
        if (!current) {
            return res.status(404).json({
                success: false,
                error: 'Nenhuma análise atual encontrada',
                message: 'Por favor, realize uma análise primeiro'
            });
        }
        
        if (!previous) {
            return res.json({
                success: true,
                hasComparison: false,
                message: 'Apenas uma análise disponível. Realize outra análise para comparar.',
                current: current.summary
            });
        }
        
        const comparison = {
            score: {
                current: current.overallScore.score,
                previous: previous.overallScore.score,
                difference: (current.overallScore.score - previous.overallScore.score).toFixed(1)
            },
            issues: {
                current: current.summary.totalIssues,
                previous: previous.summary.totalIssues,
                difference: current.summary.totalIssues - previous.summary.totalIssues
            },
            tables: {
                current: current.summary.totalTables,
                previous: previous.summary.totalTables
            },
            improved: current.overallScore.score > previous.overallScore.score,
            analyzedAt: {
                current: current.analyzedAt,
                previous: previous.analyzedAt
            }
        };
        
        res.json({
            success: true,
            hasComparison: true,
            comparison: comparison,
            recommendation: comparison.improved ? 
                '✅ O banco de dados melhorou! Continue as boas práticas.' :
                '⚠️ A qualidade do banco de dados piorou. Revise as correções sugeridas.'
        });
    } catch (error) {
        console.error('Erro na rota /compare:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   POST /api/report/save
 * @desc    Salva a análise atual como referência
 * @access  Public
 */
router.post('/save', (req, res) => {
    try {
        const current = req.session.analysisResults;
        
        if (!current) {
            return res.status(404).json({
                success: false,
                error: 'Nenhuma análise encontrada',
                message: 'Por favor, realize uma análise primeiro'
            });
        }
        
        // Salvar como análise anterior para comparação futura
        req.session.previousAnalysisResults = { ...current };
        
        res.json({
            success: true,
            message: 'Análise salva como referência para comparação',
            savedAt: new Date(),
            score: current.overallScore
        });
    } catch (error) {
        console.error('Erro na rota /save:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   GET /api/report/history
 * @desc    Retorna histórico de análises (simplificado)
 * @access  Public
 */
router.get('/history', (req, res) => {
    try {
        const current = req.session.analysisResults;
        const previous = req.session.previousAnalysisResults;
        
        const history = [];
        
        if (previous) {
            history.push({
                analyzedAt: previous.analyzedAt,
                score: previous.overallScore,
                summary: previous.summary
            });
        }
        
        if (current) {
            history.push({
                analyzedAt: current.analyzedAt,
                score: current.overallScore,
                summary: current.summary,
                current: true
            });
        }
        
        res.json({
            success: true,
            totalAnalyses: history.length,
            history: history.reverse(), // Mais recente primeiro
            recommendation: history.length >= 2 ? 
                'Duas análises disponíveis. Use /compare para ver detalhes.' :
                'Realize mais análises para acompanhar a evolução.'
        });
    } catch (error) {
        console.error('Erro na rota /history:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

/**
 * @route   DELETE /api/report/clear-history
 * @desc    Limpa histórico de análises
 * @access  Public
 */
router.delete('/clear-history', (req, res) => {
    try {
        delete req.session.previousAnalysisResults;
        
        res.json({
            success: true,
            message: 'Histórico de análises removido com sucesso'
        });
    } catch (error) {
        console.error('Erro na rota /clear-history:', error);
        res.status(500).json({
            success: false,
            error: 'Erro interno do servidor',
            message: error.message
        });
    }
});

module.exports = router;