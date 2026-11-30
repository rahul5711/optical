
require("dotenv").config();

const mysql = require("mysql2");

// ==========================================
// COMMON POOL OPTIONS
// ==========================================

const mainPoolOptions = {
    waitForConnections: true,
    connectionLimit: 20,
    maxIdle: 5,
    idleTimeout: 30000,
    queueLimit: 100
};

const oldPoolOptions = {
    waitForConnections: true,
    connectionLimit: 10,
    maxIdle: 3,
    idleTimeout: 30000,
    queueLimit: 50
};

// ==========================================
// MAIN DATABASE POOL
// ==========================================

const pool = mysql.createPool({
    host: '103.180.121.103',
    user: 'relink_main',
    password: '&rH00va89',
    database: 'relinksys_optical_main',
    port: Number(process.env.MAIN_DB_PORT || 3306),
    ...mainPoolOptions
}).promise();

// ==========================================
// OLD DATABASE POOL
// ==========================================

const old_pool = mysql.createPool({
    host: '184.174.37.138',
    user: 'OTPG',
    password: 'Mehul@91303',
    database: 'OTPGPRODDEMO',
    port: Number(process.env.OLD_DB_PORT || 3306),
    ...oldPoolOptions
}).promise();

// ==========================================
// CLOSE DATABASE POOLS
// Call only during application shutdown
// ==========================================

async function closePools() {
    const results = await Promise.allSettled([
        pool.end(),
        old_pool.end()
    ]);

    results.forEach((result, index) => {
        if (result.status === "rejected") {
            console.error(
                `Error closing ${index === 0 ? "main" : "old"} database pool:`,
                result.reason.message
            );
        }
    });

    console.log("Main and old database pools closed");
}

// ==========================================
// EXPORT
// ==========================================

module.exports = {
    pool,
    old_pool,
    closePools
};
