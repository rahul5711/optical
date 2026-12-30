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

