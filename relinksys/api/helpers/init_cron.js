// const cron = require('node-cron');
// const pass_init = require('./generate_password')
// const chalk = require('chalk');
// const connected = chalk.bold.cyan;
// const mysql2 = require('../database')
// const dbConfig = require('./db_config');

// var moment = require("moment");

// const cronConnect = async () => {
//     cron.schedule('0 0 * * *', async () => {
//         // This function will run at 12:00 AM (midnight) every day
//         // Add your code logic here

//         // every second 0 * * * * *
//         // Job executed at 2 AM 0 2 * * *
//         // Job executed at 12 AM 0 0 * * *

//         // 0 2 * * * every day 2 AM
//         // * * * * * every second a3eae9babea3b8f8cef8c2f0383c313ccdb26d11
//         let connection;
//         let DB;
//         try {
//             console.log('This function will run at 12:00 AM (midnight) every day');
//             let date = moment(new Date()).format("YYYY-MM-DD")
//             let back_date = moment(date).subtract(1, 'days').format("YYYY-MM-DD");
//             DB = await mysql2.pool.getConnection();

//             let today1stAprail = moment().format("MM-DD");

//             // const [company] = await DB.query(`select ID, Name from company where Status = 1`)
//             const [company] = await DB.query(`select ID, Name from company`)
//             let result = []
//             if (company) {
//                 result = JSON.parse(JSON.stringify(company))
//             }

//             if (result) {
//                 for (let data of result) {
//                     // const db = await dbConfig.dbByCompanyID(data.ID);
//                     const db = await dbConnection(data.ID);
//                     if (db.success === false) {
//                         return res.status(200).json(db);
//                     }
//                     connection = await db.getConnection();
//                     const [fetch] = await connection.query(`select * from creport where Date = '${date}' and CompanyID = ${data.ID}`)
//                     const [fetch_back_date] = await connection.query(`select * from creport where Date = '${back_date}' and CompanyID = ${data.ID} and ShopID = 0`)

//                     if (today1stAprail === "04-01") {
//                         console.log("Today is April 1");
//                         const [reSetInvoiceSeries] = await connection.query(`update invoice set Retail = 1, WholeSale = 1, Service = 1, invoice.Order = 1 where CompanyID = ${data.ID}`);

//                     }

//                     if (!fetch.length && fetch_back_date.length) {
//                         const [save] = await connection.query(`insert into creport(Date, CompanyID, ShopID, OpeningStock, AddPurchase, AddPreOrderPurchase, DeletePurchase, AddSale, DeleteSale, AddPreOrderSale, DeletePreOrderSale, AddManualSale, DeleteManualSale, OtherDeleteStock, InitiateTransfer, CancelTransfer, AcceptTransfer, ClosingStock, AmtOpeningStock, AmtAddPurchase, AmtAddPreOrderPurchase, AmtDeletePurchase, AmtAddSale, AmtDeleteSale, AmtAddPreOrderSale, AmtDeletePreOrderSale, AmtAddManualSale, AmtDeleteManualSale, AmtOtherDeleteStock, AmtInitiateTransfer, AmtCancelTransfer, AmtAcceptTransfer, AmtClosingStock)values('${date}', ${data.ID},0,${fetch_back_date[0].ClosingStock},0,0,0,0,0,0,0,0,0,0,0,0,0,${fetch_back_date[0].ClosingStock},'${fetch_back_date[0].AmtClosingStock}',0,0,0,0,0,0,0,0,0,0,0,0,0,'${fetch_back_date[0].AmtClosingStock}')`);

//                         console.log(connected(`CompanyID : - ${data.ID}, Name:- ${data.Name} Created SuccessFully !!!!`));
//                     }

//                     const [fetchShop] = await connection.query(`select ID, Name from shop where Status = 1 and CompanyID = ${data.ID}`)

//                     if (fetchShop.length) {

//                         for (let item of fetchShop) {

//                             const [fetchShopWise] = await connection.query(`select * from creport where Date = '${date}' and CompanyID = ${data.ID} and ShopID = ${item.ID}`)

//                             const [fetchShopWise_back_date] = await connection.query(`select * from creport where Date = '${back_date}' and CompanyID = ${data.ID} and ShopID = ${item.ID}`)


//                             if (!fetchShopWise.length && fetchShopWise_back_date.length) {

//                                 const [save] = await connection.query(`insert into creport(Date, CompanyID, ShopID, OpeningStock, AddPurchase, AddPreOrderPurchase, DeletePurchase, AddSale, DeleteSale, AddPreOrderSale, DeletePreOrderSale, AddManualSale, DeleteManualSale, OtherDeleteStock, InitiateTransfer, CancelTransfer, AcceptTransfer, ClosingStock, AmtOpeningStock, AmtAddPurchase, AmtAddPreOrderPurchase, AmtDeletePurchase, AmtAddSale, AmtDeleteSale, AmtAddPreOrderSale, AmtDeletePreOrderSale, AmtAddManualSale, AmtDeleteManualSale, AmtOtherDeleteStock, AmtInitiateTransfer, AmtCancelTransfer, AmtAcceptTransfer, AmtClosingStock)values('${date}', ${data.ID},${item.ID},${fetchShopWise_back_date[0].ClosingStock},0,0,0,0,0,0,0,0,0,0,0,0,0,${fetchShopWise_back_date[0].ClosingStock},'${fetchShopWise_back_date[0].AmtClosingStock}',0,0,0,0,0,0,0,0,0,0,0,0,0,'${fetchShopWise_back_date[0].AmtClosingStock}')`);

//                                 console.log(connected(`CompanyID : - ${data.ID}, CompanyName:- ${data.Name}, ShopID :- ${item.ID}, ShopName:- ${item.Name} Created SuccessFully !!!!`));
//                             }

//                         }

//                     }


//                 }
//             }

//             console.log(connected(`Data all updated !!!`));

//         } catch (error) {
//             console.log(error)
//         } finally {
//             if (DB) {
//                 try {
//                     DB.release();
//                     console.log("✅ MySQL pool connection released");
//                 } catch (releaseErr) {
//                     console.error("⚠️ Error releasing MySQL pool connection:", releaseErr);
//                 }
//             }
//             if (connection) {
//                 try {
//                     connection.release();
//                     console.log("✅ Company DB connection released");
//                 } catch (releaseErr) {
//                     console.error("⚠️ Error releasing company DB connection:", releaseErr);
//                 }
//             }
//         }
//     })
// }

// const manuallyCronConnect = async () => {
//     let connection;
//     let DB;
//     try {
//         let date = moment(new Date()).format("YYYY-MM-DD")
//         let back_date = moment(date).subtract(1, 'days').format("YYYY-MM-DD");
//         DB = await mysql2.pool.getConnection();
//         let today1stAprail = moment().format("MM-DD");

//         // const [company] = await DB.query(`select ID, Name from company where Status = 1`)
//         const [company] = await DB.query(`select ID, Name from company`)
//         let result = []
//         if (company) {
//             result = JSON.parse(JSON.stringify(company))
//         }

//         if (result) {
//             for (let data of result) {
//                 // const db = await dbConfig.dbByCompanyID(data.ID);
//                 const db = await dbConnection(data.ID);
//                 if (db.success === false) {
//                     return res.status(200).json(db);
//                 }
//                 connection = await db.getConnection();
//                 const [fetch] = await connection.query(`select * from creport where Date = '${date}' and CompanyID = ${data.ID}`)
//                 const [fetch_back_date] = await connection.query(`select * from creport where Date = '${back_date}' and CompanyID = ${data.ID} and ShopID = 0`)

//                 if (today1stAprail === "04-01") {
//                     console.log("Today is April 1");
//                     const [reSetInvoiceSeries] = await connection.query(`update invoice set Retail = 1, WholeSale = 1, Service = 1, invoice.Order = 1 where CompanyID = ${data.ID}`);

//                 }

//                 if (!fetch.length && fetch_back_date.length) {
//                     const [save] = await connection.query(`insert into creport(Date, CompanyID, ShopID, OpeningStock, AddPurchase, AddPreOrderPurchase, DeletePurchase, AddSale, DeleteSale, AddPreOrderSale, DeletePreOrderSale, AddManualSale, DeleteManualSale, OtherDeleteStock, InitiateTransfer, CancelTransfer, AcceptTransfer, ClosingStock, AmtOpeningStock, AmtAddPurchase, AmtAddPreOrderPurchase, AmtDeletePurchase, AmtAddSale, AmtDeleteSale, AmtAddPreOrderSale, AmtDeletePreOrderSale, AmtAddManualSale, AmtDeleteManualSale, AmtOtherDeleteStock, AmtInitiateTransfer, AmtCancelTransfer, AmtAcceptTransfer, AmtClosingStock)values('${date}', ${data.ID},0,${fetch_back_date[0].ClosingStock},0,0,0,0,0,0,0,0,0,0,0,0,0,${fetch_back_date[0].ClosingStock},'${fetch_back_date[0].AmtClosingStock}',0,0,0,0,0,0,0,0,0,0,0,0,0,'${fetch_back_date[0].AmtClosingStock}')`);

//                     console.log(connected(`CompanyID : - ${data.ID}, Name:- ${data.Name} Created SuccessFully !!!!`));
//                 }

//                 const [fetchShop] = await connection.query(`select ID, Name from shop where Status = 1 and CompanyID = ${data.ID}`)

//                 if (fetchShop.length) {

//                     for (let item of fetchShop) {

//                         const [fetchShopWise] = await connection.query(`select * from creport where Date = '${date}' and CompanyID = ${data.ID} and ShopID = ${item.ID}`)

//                         const [fetchShopWise_back_date] = await connection.query(`select * from creport where Date = '${back_date}' and CompanyID = ${data.ID} and ShopID = ${item.ID}`)


//                         if (!fetchShopWise.length && fetchShopWise_back_date.length) {

//                             const [save] = await connection.query(`insert into creport(Date, CompanyID, ShopID, OpeningStock, AddPurchase, AddPreOrderPurchase, DeletePurchase, AddSale, DeleteSale, AddPreOrderSale, DeletePreOrderSale, AddManualSale, DeleteManualSale, OtherDeleteStock, InitiateTransfer, CancelTransfer, AcceptTransfer, ClosingStock, AmtOpeningStock, AmtAddPurchase, AmtAddPreOrderPurchase, AmtDeletePurchase, AmtAddSale, AmtDeleteSale, AmtAddPreOrderSale, AmtDeletePreOrderSale, AmtAddManualSale, AmtDeleteManualSale, AmtOtherDeleteStock, AmtInitiateTransfer, AmtCancelTransfer, AmtAcceptTransfer, AmtClosingStock)values('${date}', ${data.ID},${item.ID},${fetchShopWise_back_date[0].ClosingStock},0,0,0,0,0,0,0,0,0,0,0,0,0,${fetchShopWise_back_date[0].ClosingStock},'${fetchShopWise_back_date[0].AmtClosingStock}',0,0,0,0,0,0,0,0,0,0,0,0,0,'${fetchShopWise_back_date[0].AmtClosingStock}')`);

//                             console.log(connected(`CompanyID : - ${data.ID}, CompanyName:- ${data.Name}, ShopID :- ${item.ID}, ShopName:- ${item.Name} Created SuccessFully !!!!`));
//                         }

//                     }

//                 }


//             }
//         }

//         console.log(connected(`Data all updated !!!`));

//         return { success: true, message: "Cron is update." }

//     } catch (error) {
//         console.log(error)
//     } finally {
//         if (DB) {
//             try {
//                 DB.release();
//                 console.log("✅ MySQL pool connection released");
//             } catch (releaseErr) {
//                 console.error("⚠️ Error releasing MySQL pool connection:", releaseErr);
//             }
//         }
//         if (connection) {
//             try {
//                 connection.release();
//                 console.log("✅ Company DB connection released");
//             } catch (releaseErr) {
//                 console.error("⚠️ Error releasing company DB connection:", releaseErr);
//             }
//         }
//     }
// }


// module.exports = {
//     cronConnect,
//     manuallyCronConnect
// }


// let dbCache = {}; // Cache for storing database instances

// async function dbConnection(CompanyID) {
//     // Check if the database instance is already cached
//     if (dbCache[CompanyID]) {
//         return dbCache[CompanyID];
//     }

//     // Fetch database connection
//     const db = await dbConfig.dbByCompanyID(CompanyID);

//     if (db.success === false) {
//         return db;
//     }
//     // Store in cache
//     dbCache[CompanyID] = db;
//     return db;
// }





// const cron = require("node-cron");
// const chalk = require("chalk");
// const moment = require("moment");

// const mysql2 = require("../database");
// const dbConfig = require("./db_config");

// const connected = chalk.bold.cyan;

// let cronTask = null;


// // Get company database pool
// async function dbConnection(CompanyID) {
//     return await dbConfig.dbByCompanyID(CompanyID);
// }


// // Create daily report using previous day's closing stock
// async function createReport(
//     connection,
//     date,
//     CompanyID,
//     ShopID,
//     previousReport
// ) {
//     const stock = previousReport.ClosingStock || 0;
//     const amount = previousReport.AmtClosingStock || 0;

//     const query = `
//         INSERT INTO creport (
//             Date, CompanyID, ShopID,
//             OpeningStock, AddPurchase, AddPreOrderPurchase,
//             DeletePurchase, AddSale, DeleteSale,
//             AddPreOrderSale, DeletePreOrderSale,
//             AddManualSale, DeleteManualSale,
//             OtherDeleteStock, InitiateTransfer,
//             CancelTransfer, AcceptTransfer,
//             ClosingStock,
//             AmtOpeningStock, AmtAddPurchase,
//             AmtAddPreOrderPurchase, AmtDeletePurchase,
//             AmtAddSale, AmtDeleteSale,
//             AmtAddPreOrderSale, AmtDeletePreOrderSale,
//             AmtAddManualSale, AmtDeleteManualSale,
//             AmtOtherDeleteStock, AmtInitiateTransfer,
//             AmtCancelTransfer, AmtAcceptTransfer,
//             AmtClosingStock
//         )
//         VALUES (
//             ?, ?, ?,
//             ?, 0, 0,
//             0, 0, 0,
//             0, 0,
//             0, 0,
//             0, 0,
//             0, 0,
//             ?,
//             ?, 0,
//             0, 0,
//             0, 0,
//             0, 0,
//             0, 0,
//             0, 0,
//             0, 0,
//             ?
//         )
//     `;

//     await connection.query(query, [
//         date,
//         CompanyID,
//         ShopID,
//         stock,
//         stock,
//         amount,
//         amount
//     ]);
// }


// // Process one company
// async function processCompany(data, date, back_date, today1stAprail) {

//     let connection;

//     try {
//         const db = await dbConnection(data.ID);

//         if (!db || db.success === false) {
//             console.error(
//                 `DB Config Error CompanyID ${data.ID}:`,
//                 db?.message
//             );
//             return;
//         }

//         // Acquire connection from cached company pool
//         connection = await db.getConnection();

//         console.log(
//             connected(`Processing CompanyID: ${data.ID}, Name: ${data.Name}`)
//         );

//         // Check today's company report
//         const [fetch] = await connection.query(
//             `SELECT ID FROM creport
//              WHERE Date = ? AND CompanyID = ? AND ShopID = 0
//              LIMIT 1`,
//             [date, data.ID]
//         );

//         // Fetch previous day's company report
//         const [fetchBackDate] = await connection.query(
//             `SELECT ClosingStock, AmtClosingStock
//              FROM creport
//              WHERE Date = ? AND CompanyID = ? AND ShopID = 0
//              LIMIT 1`,
//             [back_date, data.ID]
//         );

//         // Reset invoice series on April 1
//         if (today1stAprail === "04-01") {

//             await connection.query(
//                 `UPDATE invoice
//                  SET Retail = 1,
//                      WholeSale = 1,
//                      Service = 1,
//                      \`Order\` = 1
//                  WHERE CompanyID = ?`,
//                 [data.ID]
//             );

//             console.log(
//                 `Invoice series reset for CompanyID: ${data.ID}`
//             );
//         }

//         // Create company-wise report
//         if (!fetch.length && fetchBackDate.length) {

//             await createReport(
//                 connection,
//                 date,
//                 data.ID,
//                 0,
//                 fetchBackDate[0]
//             );

//             console.log(
//                 connected(
//                     `CompanyID: ${data.ID}, Name: ${data.Name} Report Created`
//                 )
//             );
//         }

//         // Fetch active shops
//         const [fetchShop] = await connection.query(
//             `SELECT ID, Name
//              FROM shop
//              WHERE Status = 1 AND CompanyID = ?`,
//             [data.ID]
//         );

//         // Process shop-wise reports
//         for (const item of fetchShop) {

//             const [fetchShopWise] = await connection.query(
//                 `SELECT ID
//                  FROM creport
//                  WHERE Date = ? AND CompanyID = ? AND ShopID = ?
//                  LIMIT 1`,
//                 [date, data.ID, item.ID]
//             );

//             const [fetchShopBackDate] = await connection.query(
//                 `SELECT ClosingStock, AmtClosingStock
//                  FROM creport
//                  WHERE Date = ? AND CompanyID = ? AND ShopID = ?
//                  LIMIT 1`,
//                 [back_date, data.ID, item.ID]
//             );

//             if (!fetchShopWise.length && fetchShopBackDate.length) {

//                 await createReport(
//                     connection,
//                     date,
//                     data.ID,
//                     item.ID,
//                     fetchShopBackDate[0]
//                 );

//                 console.log(
//                     connected(
//                         `CompanyID: ${data.ID}, ShopID: ${item.ID}, ShopName: ${item.Name} Report Created`
//                     )
//                 );
//             }
//         }

//     } catch (error) {

//         console.error(
//             `Company Processing Error: CompanyID ${data.ID}`,
//             error
//         );

//     } finally {

//         // Release connection for EVERY company
//         if (connection) {
//             connection.release();
//             connection = null;
//         }
//     }
// }


// // Main cron processing function
// async function runDailyReport() {

//     let DB;

//     try {

//         const date = moment().format("YYYY-MM-DD");
//         const back_date = moment()
//             .subtract(1, "days")
//             .format("YYYY-MM-DD");

//         const today1stAprail = moment().format("MM-DD");

//         console.log(
//             connected(`Daily Cron Started: ${date}`)
//         );

//         // Main DB: use pool.query, no manual getConnection needed
//         const [company] = await mysql2.pool.query(
//             `SELECT ID, Name FROM company`
//         );

//         console.log(`Total Companies: ${company.length}`);

//         // Process companies sequentially
//         for (const data of company) {

//             await processCompany(
//                 data,
//                 date,
//                 back_date,
//                 today1stAprail
//             );
//         }

//         console.log(
//             connected("All Company Reports Updated Successfully!")
//         );

//         return {
//             success: true,
//             message: "Cron updated successfully"
//         };

//     } catch (error) {

//         console.error("Daily Cron Error:", error);

//         return {
//             success: false,
//             message: error.message
//         };
//     }
// }


// // Scheduled cron
// const cronConnect = async () => {

//     if (cronTask) {
//         console.log("Daily cron already scheduled");
//         return;
//     }

//     cronTask = cron.schedule(
//         "0 0 * * *",
//         async () => {

//             console.log(
//                 "Daily cron started at midnight"
//             );

//             await runDailyReport();
//         },
//         {
//             scheduled: true,
//             timezone: "Asia/Kolkata"
//         }
//     );

//     console.log(
//         connected("Daily cron scheduled at 12:00 AM IST")
//     );
// };


// // Manual cron
// const manuallyCronConnect = async () => {

//     console.log("Manual Daily Cron Started");

//     return await runDailyReport();
// };


// module.exports = {
//     cronConnect,
//     manuallyCronConnect
// };






const cron = require("node-cron");
const chalk = require("chalk");
const moment = require("moment");

const mysql2 = require("../database");
const dbConfig = require("./db_config");

const connected = chalk.bold.cyan;

let cronTask = null;
let isCronRunning = false;


// Get company database pool
async function dbConnection(CompanyID) {
    return await dbConfig.dbByCompanyID(CompanyID);
}


// Create daily report using previous day's closing stock
async function createReport(
    connection,
    date,
    CompanyID,
    ShopID,
    previousReport
) {
    const stock = previousReport.ClosingStock || 0;
    const amount = previousReport.AmtClosingStock || 0;

    // Check again immediately before insertion
    const [existingReport] = await connection.query(
        `SELECT ID
         FROM creport
         WHERE Date = ? AND CompanyID = ? AND ShopID = ?
         LIMIT 1`,
        [date, CompanyID, ShopID]
    );

    if (existingReport.length > 0) {
        console.log(
            `Report already exists: CompanyID ${CompanyID}, ShopID ${ShopID}`
        );
        return;
    }

    const query = `
        INSERT INTO creport (
            Date, CompanyID, ShopID,
            OpeningStock, AddPurchase, AddPreOrderPurchase,
            DeletePurchase, AddSale, DeleteSale,
            AddPreOrderSale, DeletePreOrderSale,
            AddManualSale, DeleteManualSale,
            OtherDeleteStock, InitiateTransfer,
            CancelTransfer, AcceptTransfer,
            ClosingStock,
            AmtOpeningStock, AmtAddPurchase,
            AmtAddPreOrderPurchase, AmtDeletePurchase,
            AmtAddSale, AmtDeleteSale,
            AmtAddPreOrderSale, AmtDeletePreOrderSale,
            AmtAddManualSale, AmtDeleteManualSale,
            AmtOtherDeleteStock, AmtInitiateTransfer,
            AmtCancelTransfer, AmtAcceptTransfer,
            AmtClosingStock
        )
        VALUES (
            ?, ?, ?,
            ?, 0, 0,
            0, 0, 0,
            0, 0,
            0, 0,
            0, 0,
            0, 0,
            ?,
            ?, 0,
            0, 0,
            0, 0,
            0, 0,
            0, 0,
            0, 0,
            0, 0,
            ?
        )
    `;

    await connection.query(query, [
        date,
        CompanyID,
        ShopID,
        stock,
        stock,
        amount,
        amount
    ]);
}


// Process one company
async function processCompany(data, date, back_date, today1stAprail) {

    let connection;

    try {
        const db = await dbConnection(data.ID);

        if (!db || db.success === false) {
            console.error(
                `DB Config Error CompanyID ${data.ID}:`,
                db?.message
            );
            return;
        }

        connection = await db.getConnection();

        console.log(
            connected(`Processing CompanyID: ${data.ID}, Name: ${data.Name}`)
        );

        // Reset invoice series on April 1
        if (today1stAprail === "04-01") {

            await connection.query(
                `UPDATE invoice
                 SET Retail = 1,
                     WholeSale = 1,
                     Service = 1,
                     \`Order\` = 1
                 WHERE CompanyID = ?`,
                [data.ID]
            );

            console.log(
                `Invoice series reset for CompanyID: ${data.ID}`
            );
        }

        // Check today's company report
        const [fetch] = await connection.query(
            `SELECT ID
             FROM creport
             WHERE Date = ? AND CompanyID = ? AND ShopID = 0
             LIMIT 1`,
            [date, data.ID]
        );

        // Fetch previous day's company report
        const [fetchBackDate] = await connection.query(
            `SELECT ClosingStock, AmtClosingStock
             FROM creport
             WHERE Date = ? AND CompanyID = ? AND ShopID = 0
             LIMIT 1`,
            [back_date, data.ID]
        );

        // Create company-wise report
        if (!fetch.length && fetchBackDate.length) {

            await createReport(
                connection,
                date,
                data.ID,
                0,
                fetchBackDate[0]
            );

            console.log(
                connected(
                    `CompanyID: ${data.ID}, Name: ${data.Name} Report Created`
                )
            );
        }

        // Fetch active shops
        const [fetchShop] = await connection.query(
            `SELECT ID, Name
             FROM shop
             WHERE Status = 1 AND CompanyID = ?`,
            [data.ID]
        );

        // Process shop-wise reports
        for (const item of fetchShop) {

            const [fetchShopWise] = await connection.query(
                `SELECT ID
                 FROM creport
                 WHERE Date = ? AND CompanyID = ? AND ShopID = ?
                 LIMIT 1`,
                [date, data.ID, item.ID]
            );

            const [fetchShopBackDate] = await connection.query(
                `SELECT ClosingStock, AmtClosingStock
                 FROM creport
                 WHERE Date = ? AND CompanyID = ? AND ShopID = ?
                 LIMIT 1`,
                [back_date, data.ID, item.ID]
            );

            if (!fetchShopWise.length && fetchShopBackDate.length) {

                await createReport(
                    connection,
                    date,
                    data.ID,
                    item.ID,
                    fetchShopBackDate[0]
                );

                console.log(
                    connected(
                        `CompanyID: ${data.ID}, ShopID: ${item.ID}, ShopName: ${item.Name} Report Created`
                    )
                );
            }
        }

    } catch (error) {

        console.error(
            `Company Processing Error: CompanyID ${data.ID}`,
            error
        );

    } finally {

        if (connection) {
            connection.release();
            connection = null;
        }
    }
}


// Main cron processing function
async function runDailyReport() {

    // Prevent duplicate manual/scheduled execution
    if (isCronRunning) {

        console.log(
            "Daily cron is already running. Second execution skipped."
        );

        return {
            success: false,
            message: "Daily cron is already running"
        };
    }

    isCronRunning = true;
    let connection;

    try {

        const today = moment().utcOffset(330);

        const date = today.format("YYYY-MM-DD");

        const back_date = today.clone()
            .subtract(1, "days")
            .format("YYYY-MM-DD");

        const today1stAprail = today.format("MM-DD");

        console.log(
            connected(`Daily Cron Started: ${date}`)
        );

        connection = await mysql2.pool.getConnection();

        const [company] = await connection.query(
            `SELECT ID, Name FROM company`
        );

        console.log(`Total Companies: ${company.length}`);

        // Process companies sequentially
        for (const data of company) {

            await processCompany(
                data,
                date,
                back_date,
                today1stAprail
            );
        }

        console.log(
            connected("All Company Reports Updated Successfully!")
        );

        return {
            success: true,
            message: "Cron updated successfully"
        };

    } catch (error) {

        console.error("Daily Cron Error:", error);

        return {
            success: false,
            message: error.message
        };

    } finally {

        isCronRunning = false;

        if (connection) {
            connection.release();
        }

        console.log("Daily cron execution finished");
    }
}


// Scheduled cron
const cronConnect = async () => {

    if (cronTask) {
        console.log("Daily cron already scheduled");
        return;
    }

    cronTask = cron.schedule(
        "0 0 * * *",
        async () => {

            console.log("Daily cron started at midnight");

            await runDailyReport();
        },
        {
            scheduled: true,
            timezone: "Asia/Kolkata"
        }
    );

    console.log(
        connected("Daily cron scheduled at 12:00 AM IST")
    );
};


// Manual cron
const manuallyCronConnect = async () => {

    console.log("Manual Daily Cron Requested");

    return await runDailyReport();
};


module.exports = {
    cronConnect,
    manuallyCronConnect
};

