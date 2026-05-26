const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const path = require('path');
require('dotenv').config();

// Import routes
const connectionRoutes = require('./routes/connectionRoutes');
const analysisRoutes = require('./routes/analysisRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// MIDDLEWARES DE SEGURANÇA E PERFORMANCE
// ============================================

// // Helmet para segurança de headers HTTP
// app.use(helmet({
//     contentSecurityPolicy: {
//         directives: {
//             defaultSrc: ["'self'"],
//             styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
//             scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.jsdelivr.net"],
//             fontSrc: ["'self'", "https://fonts.gstatic.com"],
//             imgSrc: ["'self'", "data:", "https:"],
//         },
//     },
// }));

// No arquivo app.js, localize a configuração do helmet e substitua por:

// // Helmet para segurança de headers HTTP (CSP CORRIGIDO)
// app.use(helmet({
//     contentSecurityPolicy: {
//         directives: {
//             defaultSrc: ["'self'"],
//             styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
//             scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"],
//             scriptSrcAttr: ["'unsafe-inline'"], // CORREÇÃO: permite event handlers inline
//             fontSrc: ["'self'", "https://fonts.gstatic.com"],
//             imgSrc: ["'self'", "data:", "https:", "blob:"],
//             connectSrc: ["'self'", "https://cdn.jsdelivr.net"], // CORREÇÃO: permite conexões com CDN
//             mediaSrc: ["'self'"],
//             objectSrc: ["'none'"],
//             childSrc: ["'self'"],
//             frameSrc: ["'self'"],
//             workerSrc: ["'self'"],
//             manifestSrc: ["'self'"]
//         },
//     },
//     crossOriginEmbedderPolicy: false, // CORREÇÃO: evita problemas com recursos externos
// }));

// Substituir a configuração do helmet por:
app.use(helmet({
    contentSecurityPolicy: false, // Desabilita CSP para desenvolvimento
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: false,
    originAgentCluster: false
}));

// Compression para respostas GZIP
app.use(compression());

// CORS configurado
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting para prevenir ataques de força bruta
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: { success: false, error: 'Muitas requisições, tente novamente mais tarde.' },
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api/', limiter);

// Session management
app.use(session({
    secret: process.env.SESSION_SECRET || 'sonar-db-analyzer-secret',
    resave: false,
    saveUninitialized: false,
    name: 'sonardb.sid',
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 horas
        sameSite: 'lax'
    }
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// ============================================
// ROTAS DA API
// ============================================

// Rotas de conexão
app.use('/api/connection', connectionRoutes);

// Rotas de análise
app.use('/api/analysis', analysisRoutes);

// Rotas de relatórios
app.use('/api/report', reportRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        status: 'online',
        timestamp: new Date(),
        version: '1.0.0',
        uptime: process.uptime()
    });
});

// Rota principal
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ============================================
// MIDDLEWARE DE ERROS
// ============================================

// 404 - Not Found
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: 'Not Found',
        message: `Rota ${req.method} ${req.url} não encontrada`
    });
});

// Error handler global
app.use((err, req, res, next) => {
    console.error('❌ Erro não tratado:', err.stack);
    
    const status = err.status || 500;
    const message = err.message || 'Erro interno do servidor';
    
    res.status(status).json({
        success: false,
        error: 'Internal Server Error',
        message: message,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// ============================================
// INICIALIZAÇÃO DO SERVIDOR
// ============================================

const server = app.listen(PORT, () => {
    console.log(`
    ╔═══════════════════════════════════════════════════════════╗
    ║                                                           ║
    ║      🎯 SonarDB Analyzer - Database Quality Gate         ║
    ║                                                           ║
    ╠═══════════════════════════════════════════════════════════╣
    ║                                                           ║
    ║   🚀 Server:        http://localhost:${PORT}               ║
    ║   📊 Status:        Online                                ║
    ║   🌍 Environment:   ${process.env.NODE_ENV || 'development'}                               ║
    ║   ⏱️  Started:       ${new Date().toLocaleString()}       ║
    ║                                                           ║
    ║   📚 Endpoints:                                           ║
    ║   • POST   /api/connection/test     - Test connection    ║
    ║   • POST   /api/connection/list     - List databases     ║
    ║   • POST   /api/analysis/analyze    - Full analysis      ║
    ║   • GET    /api/report/export       - Export report      ║
    ║   • GET    /api/health              - Health check       ║
    ║                                                           ║
    ║   🎨 Frontend:     http://localhost:${PORT}               ║
    ║                                                           ║
    ╚═══════════════════════════════════════════════════════════╝
    `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('🛑 Recebido SIGTERM, encerrando servidor...');
    server.close(() => {
        console.log('✅ Servidor encerrado com sucesso');
        process.exit(0);
    });
});

module.exports = app;

// const express = require('express');
// const cors = require('cors');
// const helmet = require('helmet');
// const compression = require('compression');
// const rateLimit = require('express-rate-limit');
// const session = require('express-session');
// require('dotenv').config();

// const connectionRoutes = require('./routes/connectionRoutes');
// const analysisRoutes = require('./routes/analysisRoutes');
// const reportRoutes = require('./routes/reportRoutes');

// const app = express();
// const PORT = process.env.PORT || 3000;

// // Middleware de segurança
// app.use(helmet());
// app.use(compression());
// app.use(cors({
//     origin: process.env.CORS_ORIGIN || '*',
//     credentials: true
// }));

// // Rate limiting
// const limiter = rateLimit({
//     windowMs: 15 * 60 * 1000, // 15 minutos
//     max: 100 // limite de 100 requisições
// });
// app.use('/api/', limiter);

// // Session
// app.use(session({
//     secret: process.env.SESSION_SECRET || 'sonar-db-analyzer-secret',
//     resave: false,
//     saveUninitialized: false,
//     cookie: {
//         secure: process.env.NODE_ENV === 'production',
//         httpOnly: true,
//         maxAge: 24 * 60 * 60 * 1000 // 24 horas
//     }
// }));

// // Body parsing
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));
// app.use(express.static('public'));

// // Rotas
// app.use('/api/connection', connectionRoutes);
// app.use('/api/analysis', analysisRoutes);
// app.use('/api/report', reportRoutes);

// // Rota principal
// app.get('/', (req, res) => {
//     res.sendFile(__dirname + '/public/index.html');
// });

// // Error handling middleware
// app.use((err, req, res, next) => {
//     console.error(err.stack);
//     res.status(500).json({
//         success: false,
//         error: 'Internal server error',
//         message: err.message
//     });
// });

// // Iniciar servidor
// app.listen(PORT, () => {
//     console.log(`
//     ╔═══════════════════════════════════════╗
//     ║   🎯 SonarDB Analyzer                 ║
//     ║   Database Quality Gate Tool          ║
//     ╠═══════════════════════════════════════╣
//     ║   Server running on:                  ║
//     ║   http://localhost:${PORT}              ║
//     ║                                       ║
//     ║   Ready to analyze databases!         ║
//     ╚═══════════════════════════════════════╝
//     `);
// });

// module.exports = app;