
const mysql = require("mysql2");
const connectMainDb = require("../database");

// ==========================================
// COMPANY DATABASE POOL CACHE
// ==========================================

// Maps DBKey to pool creation promise
const companyPoolCache = new Map();

// Maps actual database identity to pool creation promise
const uniqueCompanyPoolCache = new Map();

// Maps database identity to its DBKeys
const databaseDBKeyMap = new Map();

// ==========================================
// COMPANY DATABASE POOL OPTIONS
// ==========================================

const poolOptions = {
    waitForConnections: true,
    connectionLimit: 30,
    maxIdle: 5,
    idleTimeout: 30000,
    queueLimit: 100
};

// ==========================================
// CREATE COMPANY DATABASE POOL
// ==========================================

function createCompanyPool(config) {

    return mysql.createPool({
        host: config.host,
        port: Number(config?.port || 3306),
        user: config.user,
        password: config.password,
        database: config.database,
        ...poolOptions
    }).promise();

}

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
// DATABASE IDENTITY
// ==========================================

function getDatabaseIdentity(config) {

    return JSON.stringify([
        String(config.host).toLowerCase(),
        Number(config?.port || 3306),
        config.user,
        config.password,
        config.database
    ]);

}

// ==========================================
// GET OR CREATE COMPANY DATABASE POOL
// ==========================================

async function getCompanyPool(DBkey) {

    if (!DBkey) {
        throw new Error("DBKey is required");
    }

    const cacheKey = String(DBkey);

    // Return existing DBKey pool
    if (companyPoolCache.has(cacheKey)) {
        return companyPoolCache.get(cacheKey);
    }

    let databaseIdentity;

    // Create only one pool creation promise
    const poolPromise = (async () => {

        const config = await getDbConfig(DBkey);

        databaseIdentity = getDatabaseIdentity(config);

        // Reuse existing pool if database already exists
        if (uniqueCompanyPoolCache.has(databaseIdentity)) {

            databaseDBKeyMap
                .get(databaseIdentity)
                .add(cacheKey);

            console.log(
                `Company DB Pool Reused: DBKey: ${cacheKey}`
            );

            return uniqueCompanyPoolCache.get(databaseIdentity);
        }

        // Create new pool
        const newPoolPromise = Promise.resolve(
            createCompanyPool(config)
        );

        // Cache pool by database identity
        uniqueCompanyPoolCache.set(
            databaseIdentity,
            newPoolPromise
        );

        // Store DBKey for monitoring
        databaseDBKeyMap.set(
            databaseIdentity,
            new Set([cacheKey])
        );

        console.log(
            `Company DB Pool Created: DBKey: ${cacheKey}`
        );

        return newPoolPromise;

    })();

    // Cache immediately to prevent duplicate pool creation
    companyPoolCache.set(cacheKey, poolPromise);

    try {

        return await poolPromise;

    } catch (error) {

        // Remove failed DBKey cache
        if (companyPoolCache.get(cacheKey) === poolPromise) {
            companyPoolCache.delete(cacheKey);
        }

        // Remove failed database identity cache
        if (databaseIdentity) {

            const currentPool = uniqueCompanyPoolCache.get(
                databaseIdentity
            );

            if (currentPool) {

                uniqueCompanyPoolCache.delete(databaseIdentity);

                databaseDBKeyMap.delete(databaseIdentity);
            }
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

        // Fetch company DBKey from main database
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
                message: "Company not found"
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
        totalCompanyDBKeys: companyPoolCache.size,

        totalUniqueCompanyPools: uniqueCompanyPoolCache.size,

        DBKeys: Array.from(companyPoolCache.keys())
    };
}

// ==========================================
// GET CONNECTION STATISTICS
// ==========================================

function getPoolStats(pool) {

    const mysqlPool = pool.pool;

    if (
        !mysqlPool ||
        !mysqlPool._allConnections ||
        !mysqlPool._freeConnections ||
        !mysqlPool._connectionQueue
    ) {
        return {
            message: "Pool statistics unavailable"
        };
    }

    const total = mysqlPool._allConnections.length;
    const idle = mysqlPool._freeConnections.length;

    return {
        totalConnections: total,
        activeConnections: total - idle,
        idleConnections: idle,
        queuedRequests: mysqlPool._connectionQueue.length
    };
}

// ==========================================
// MONITOR ALL DATABASE POOLS
// ==========================================

async function monitorAllPools() {

    console.log(
        "\n========== MYSQL CONNECTION MONITOR =========="
    );

    console.log(
        "Time:",
        new Date().toLocaleString()
    );

    // ======================================
    // MAIN DATABASE
    // ======================================

    console.log("\nMAIN DATABASE");

    console.table(
        getPoolStats(connectMainDb.pool)
    );

    // ======================================
    // OLD DATABASE
    // ======================================

    // console.log("\nOLD DATABASE");
    // console.table(getPoolStats(connectMainDb.old_pool));

    // ======================================
    // COMPANY DATABASES
    // ======================================

    for (
        const [databaseIdentity, poolPromise]
        of uniqueCompanyPoolCache.entries()
    ) {

        try {

            const companyPool = await poolPromise;

            const DBKeys = Array.from(
                databaseDBKeyMap.get(databaseIdentity) || []
            );

            console.log(
                `\nCOMPANY DATABASE | DBKey: ${DBKeys.join(", ")}`
            );

            console.table(
                getPoolStats(companyPool)
            );

        } catch (error) {

            console.error(
                "Company DB Monitor Error:",
                error.message
            );
        }
    }

    // ======================================
    // POOL CACHE INFORMATION
    // ======================================

    console.log("\nPOOL CACHE INFORMATION");

    console.table({
        totalCompanyDBKeys: companyPoolCache.size,
        totalUniqueCompanyPools: uniqueCompanyPoolCache.size
    });

    console.log(
        "==============================================\n"
    );
}

// ==========================================
// CLOSE ALL COMPANY DATABASE POOLS
// Call only during application shutdown
// ==========================================

async function closeCompanyPools() {

    const poolPromises = Array.from(
        uniqueCompanyPoolCache.values()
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

    uniqueCompanyPoolCache.clear();

    databaseDBKeyMap.clear();

    console.log(
        "All company database pools closed"
    );
}

// ==========================================
// EXPORT
// ==========================================

module.exports = {
    db,
    dbByCompanyID,
    getPoolCacheInfo,
    monitorAllPools,
    closeCompanyPools
};
