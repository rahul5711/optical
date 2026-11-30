
const mysql = require("mysql2");
const connectMainDb = require("../database");
const chalk = require("chalk");

const connected = chalk.bold.cyan;

// ==========================================
// COMPANY DATABASE POOL CACHE
// ==========================================

// One reusable pool per DBKey
const companyPoolCache = new Map();

// ==========================================
// POOL CONFIGURATION
// ==========================================

const poolOptions = {
    waitForConnections: true,
    connectionLimit: 10,
    maxIdle: 5,
    idleTimeout: 30000,
    queueLimit: 100
};

// ==========================================
// CREATE COMPANY DATABASE POOL
// ==========================================

const createCompanyPool = (config) => {

    return mysql.createPool({
        host: config.host,
        port: Number(config.port || 3306),
        user: config.user,
        password: config.password,
        database: config.database,
        ...poolOptions
    }).promise();

};

// ==========================================
// GET DATABASE CONFIGURATION BY DBKEY
// ==========================================

async function getDbConfig(DBkey) {

    const [fetchDbConfig] = await connectMainDb.pool.execute(
        `SELECT
            \`host\`,
            \`user\`,
            \`password\`,
            \`database\`
         FROM dbconfiguration
         WHERE DBkey = ?
         LIMIT 1`,
        [DBkey]
    );

    if (!fetchDbConfig.length) {
        throw new Error("DB Config not found");
    }

    const config = fetchDbConfig[0];

    if (
        !config.host ||
        !config.user ||
        !config.password ||
        !config.database
    ) {
        throw new Error(
            `Incomplete database configuration for DBKey: ${DBkey}`
        );
    }

    return config;
}

// ==========================================
// GET OR CREATE COMPANY DATABASE POOL
// ==========================================

async function getCompanyPool(DBkey) {

    if (!DBkey) {
        throw new Error("DBKey is required");
    }

    const cacheKey = String(DBkey);

    // Return existing pool or pending creation promise
    if (companyPoolCache.has(cacheKey)) {
        return companyPoolCache.get(cacheKey);
    }

    // Create only one pool for this DBKey
    const poolPromise = (async () => {

        const config = await getDbConfig(DBkey);

        const companyPool = createCompanyPool(config);

        console.log(
            connected(`Company DB Pool Created: ${cacheKey}`)
        );

        return companyPool;

    })();

    // Cache promise immediately to prevent duplicate pools
    companyPoolCache.set(cacheKey, poolPromise);

    try {

        return await poolPromise;

    } catch (error) {

        // Remove failed pool creation from cache
        if (companyPoolCache.get(cacheKey) === poolPromise) {
            companyPoolCache.delete(cacheKey);
        }

        throw error;
    }
}

// ==========================================
// GET DATABASE BY DBKEY
// ==========================================

async function db(DBkey) {

    try {

        return await getCompanyPool(DBkey);

    } catch (error) {

        console.error(
            "DB Connection Error:",
            error.message
        );

        return {
            success: false,
            message: error.message || "DB Config not found"
        };
    }
}

// ==========================================
// GET DATABASE BY COMPANY ID
// ==========================================

async function dbByCompanyID(CompanyID) {

    try {

        if (
            CompanyID === undefined ||
            CompanyID === null ||
            CompanyID === ""
        ) {
            return {
                success: false,
                message: "CompanyID is required"
            };
        }

        // Fetch company DBKey using main pool
        const [fetchDBKey] = await connectMainDb.pool.execute(
            `SELECT ID, DBKey
             FROM company
             WHERE ID = ?
             LIMIT 1`,
            [CompanyID]
        );

        if (!fetchDBKey.length) {
            return {
                success: false,
                message: "DBKey not found"
            };
        }

        const DBkey = fetchDBKey[0].DBKey;

        if (!DBkey) {
            return {
                success: false,
                message: "DBKey not found"
            };
        }

        // Get cached company database pool
        return await getCompanyPool(DBkey);

    } catch (error) {

        console.error(
            "dbByCompanyID Error:",
            error.message
        );

        return {
            success: false,
            message: error.message || "DB Config not found"
        };
    }
}

// ==========================================
// GET POOL CACHE INFORMATION
// ==========================================

function getPoolCacheInfo() {

    return {
        totalCompanyPools: companyPoolCache.size,
        DBKeys: Array.from(companyPoolCache.keys())
    };
}

// ==========================================
// CLOSE ALL COMPANY DATABASE POOLS
// ==========================================

async function closeCompanyPools() {

    const poolPromises = Array.from(
        companyPoolCache.values()
    );

    const results = await Promise.allSettled(
        poolPromises.map(async (poolPromise) => {

            const companyPool = await poolPromise;

            await companyPool.end();

        })
    );

    results.forEach((result) => {

        if (result.status === "rejected") {
            console.error(
                "Error closing company pool:",
                result.reason.message
            );
        }

    });

    companyPoolCache.clear();

    console.log("All company database pools closed");
}

// ==========================================
// EXPORT
// ==========================================




// ==========================================
// MYSQL CONNECTION MONITOR
// ==========================================

function monitorAllPools() {

    console.log("\n========== MYSQL CONNECTION MONITOR ==========");
    console.log("Time:", new Date().toLocaleString());

    // Monitor main database
    const mainPool = connectMainDb.pool.pool;

    console.log("\nMAIN DATABASE");

    console.table({
        totalConnections: mainPool._allConnections.length,
        activeConnections:
            mainPool._allConnections.length - mainPool._freeConnections.length,
        idleConnections: mainPool._freeConnections.length,
        queuedRequests: mainPool._connectionQueue.length
    });

    // Monitor company databases
    for (const [DBkey, poolPromise] of companyPoolCache.entries()) {

        poolPromise.then((companyPool) => {

            const mysqlPool = companyPool.pool;

            console.log(`\nCOMPANY DATABASE: ${DBkey}`);

            console.table({
                totalConnections: mysqlPool._allConnections.length,
                activeConnections:
                    mysqlPool._allConnections.length - mysqlPool._freeConnections.length,
                idleConnections: mysqlPool._freeConnections.length,
                queuedRequests: mysqlPool._connectionQueue.length
            });

        }).catch((error) => {
            console.error(`Monitor error (${DBkey}):`, error.message);
        });

    }

    console.log("==============================================\n");
}


module.exports = {
    db,
    dbByCompanyID,
    getPoolCacheInfo,
    closeCompanyPools,
    monitorAllPools
};
