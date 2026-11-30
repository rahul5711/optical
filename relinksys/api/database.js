
const mysql = require("mysql2");

// ==========================================
// COMMON POOL OPTIONS
// ==========================================

const poolOptions = {
    waitForConnections: true,
    connectionLimit: 10,
    maxIdle: 5,
    idleTimeout: 30000,
    queueLimit: 100
};

// ==========================================
// MAIN DATABASE POOL
// ==========================================

const pool = mysql.createPool({
    host: '103.180.121.103',
    user: 'relink_main',
    password: '&rH00va89',
    database: 'relinksys_optical_main',
    ...poolOptions
}).promise();

// ==========================================
// OLD DATABASE POOL
// ==========================================

const old_pool = mysql.createPool({
    host: '184.174.37.138',
    user: 'OTPG',
    password: 'Mehul@91303',
    database: 'OTPGPRODDEMO',
    ...poolOptions
}).promise();

// ==========================================
// EXPORT
// ==========================================

module.exports = {
    pool,
    old_pool
};
