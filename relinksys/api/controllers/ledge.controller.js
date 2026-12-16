const createError = require('http-errors')
const mysql = require('../newdb')
const chalk = require('chalk');
const connected = chalk.bold.cyan;
const _ = require("lodash")
let ejs = require("ejs");
let path = require("path");
let pdf = require("html-pdf");
var TinyURL = require('tinyurl');
var moment = require("moment");
const clientConfig = require("../helpers/constants");
const mysql2 = require('../database');
const dbConfig = require('../helpers/db_config');
const puppeteer = require('puppeteer');
const { log } = require('winston');
const { json } = require('express');


function formatBillMasterIDs(fetchInvoice) {
    // Extract BillMasterID values
    var billMasterIDs = fetchInvoice.map(function (item) {
        return item.BillMasterID;
    });

    // Format output
    var output = '(' + billMasterIDs.join(', ') + ')';

    return output;
}

module.exports = {
    getSupplierLedgeReport: async (req, res, next) => {
        let connection;
        let browser;
        try {
            let response = {
                success: true, message: "",
                OpeningBalance: 0,
                InvoicedAmount: 0,
                AmountPaid: 0,
                BalanceDue: 0,
                data: [],
                CompanyDetails: null,
                SupplierDetails: null,
                FromDate: null,
                ToDate: null,
            }
            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;
            // const db = await dbConfig.dbByCompanyID(CompanyID);
            const db = req.db;
            if (db.success === false) {
                return res.status(200).json(db);
            }
            connection = await db.getConnection();
            const {
                FromDate,
                ToDate,
                SupplierID
            } = req.body

            if (SupplierID === null || SupplierID === undefined || SupplierID == 0 || SupplierID === "") return res.send({ message: "Invalid SupplierID Data" })
            if (FromDate === null || FromDate === undefined || FromDate == 0 || FromDate === "") return res.send({ message: "Invalid Query Data" })
            if (ToDate === null || ToDate === undefined || ToDate == 0 || ToDate === "") return res.send({ message: "Invalid Query Data" })

            let dateParams = ``
            let datePaymentParams = ``
            let dateParamsForOpening = ``
            var fromDate = moment(FromDate).subtract(1, 'days').format('YYYY-MM-DD');

            if (FromDate && ToDate) {
                dateParams = ` and DATE_FORMAT(purchasemasternew.PurchaseDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                datePaymentParams = ` and DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                dateParamsForOpening = ` and DATE_FORMAT(purchasemasternew.PurchaseDate,"%Y-%m-%d") between '2023-01-01' and '${fromDate}'`
            }


            let [fetchCompany] = await connection.query(`select * from company where Status = 1 and ID = ${CompanyID}`)

            if (!fetchCompany.length) {
                return res.send({ message: "Invalid CompanyID Data, Data not found !!!" })
            }

            response.CompanyDetails = fetchCompany[0]

            let [fetchSupplier] = await connection.query(`select * from supplier where Status = 1 and CompanyID = ${CompanyID} and ID = ${SupplierID}`)

            if (!fetchSupplier.length) {
                return res.send({ message: "Invalid SupplierID Data, Data not found !!!" })
            }

            response.SupplierDetails = fetchSupplier[0]

            let [fetchInvoiceForOpening] = await connection.query(`select SUM(DueAmount) as OpeningBalance from purchasemasternew where Status = 1 and CompanyID = ${CompanyID} and SupplierID = ${SupplierID}  ${dateParamsForOpening}`) // and Quantity != 0

            if (fetchInvoiceForOpening.length) {
                response.OpeningBalance = Number(fetchInvoiceForOpening[0].OpeningBalance)
            }

            let [fetchInvoice] = await connection.query(`select ID as BillMasterID from purchasemasternew where Status = 1 and CompanyID = ${CompanyID} and SupplierID = ${SupplierID}  ${dateParams}`) // and Quantity != 0

            // if (!fetchInvoice.length) {
            //     return res.send({ message: "Purchase Invoice not found !!!" })
            // }

            let balance = 0;
            let InvoicedAmount = 0;
            let AmountPaid = 0;
            let payment = [];
            var output = formatBillMasterIDs(fetchInvoice)
            if (fetchInvoice.length && output) {


                [payment] = await connection.query(`select paymentmaster.PaymentReferenceNo, paymentmaster.PayableAmount, paymentmaster.PaymentMode, paymentdetail.Amount as PaidAmount, paymentmaster.PaidAmount as AppliedPayment, paymentdetail.BillID as InvoiceNo, 0 as InvoiceAmount,DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") as PaymentDate from paymentmaster LEFT JOIN paymentdetail ON paymentdetail.PaymentMasterID = paymentmaster.ID where paymentdetail.BillMasterID IN ${output} and paymentdetail.PaymentType IN('Vendor' , 'Vendor Credit')  and paymentdetail.BillMasterID !=  0 ` + ` and paymentmaster.CompanyID = ${CompanyID} and paymentmaster.CustomerID = ${SupplierID} ${datePaymentParams}`)


                if (payment) {
                    for (let item of payment) {
                        if (item.PaymentMode === "Payment Initiated") {
                            item.Transactions = 'Invoice'
                            item.Description = `${item.InvoiceNo}`
                            item.remark = ``
                            item.InvoiceAmount = Number(item.PayableAmount)
                            balance = Number(balance) + Number(item.InvoiceAmount);
                            InvoicedAmount = Number(InvoicedAmount) + Number(item.InvoiceAmount);
                            item.balance = balance;
                        } else if (item.PaymentMode !== "Payment Initiated") {
                            if (item.PaymentType === 'Supplier' && item.PayableAmount == 0) {
                                e.PaymentMode = 'Vendor Credit'
                            }
                            item.PayableAmount = 0
                            item.Transactions = 'Payment Recieved'
                            // item.Description = `${item.PaidAmount} ${item.PaymentMode} For Payment Of - ${item.InvoiceNo}`
                            item.Description = `( ${item.AppliedPayment} ${item.PaymentMode} ), Adjust ${item.PaidAmount} From Invoice-${item.InvoiceNo}`;

                            item.remark = `${item.PaymentReferenceNo}`
                            balance = Number(balance) - Number(item.PaidAmount);
                            item.balance = balance;
                            AmountPaid = Number(AmountPaid) + Number(item.PaidAmount);
                        }

                        delete item.PayableAmount
                        delete item.PaymentReferenceNo

                        console.log(item);

                    }
                }

            }

            response.data = payment
            response.FromDate = req.body.FromDate
            response.ToDate = req.body.ToDate
            response.InvoicedAmount = InvoicedAmount;
            response.AmountPaid = AmountPaid;
            response.BalanceDue = Number(response.OpeningBalance) + Number(InvoicedAmount) - Number(AmountPaid);
            response.message = "data fetch successfully"
            // return res.send(response)

            // Generate PDF
            const printdata = response;
            const Details = printdata.SupplierDetails;
            const paymentList = printdata.data;
            const From = moment(printdata.FromDate).format('DD-MM-YYYY')
            const To = moment(printdata.ToDate).format('DD-MM-YYYY')

            printdata.From = From
            printdata.To = To
            printdata.Details = Details;
            printdata.paymentList = paymentList;

            var formatName = "ladger.ejs";
            var file = "supplier" + "_" + "ladger" + ".pdf";
            var fileName = "uploads/" + file;

             const html = await ejs.renderFile(
                            path.join(appRoot, './views/', formatName),
                            { data: printdata }
                        );
            
                        browser = await puppeteer.launch({
                            headless: 'new',
                            args: [
                                '--no-sandbox',
                                '--disable-setuid-sandbox',
                                '--disable-dev-shm-usage',
                                '--disable-gpu'
                            ]
                        });
            
                        const page = await browser.newPage();
            
                        await page.setContent(html, {
                            waitUntil: 'networkidle0',
                            timeout: 600000
                        });
            
                        await page.pdf({
                            path: fileName,
                            format: 'A4',
                            landscape: false,
                            printBackground: true,
                            displayHeaderFooter: false
                        });
            
                        return res.json(file);
            
                    } catch (err) {
            
                        return next(err);
            
                    } finally {
            
                        if (browser) {
                            await browser.close().catch(console.error);
                        }
            
                        if (connection) {
                            connection.release();
                        }
                    }
            
                },
    
    getCustomerLedgeReport: async (req, res, next) => {
        let connection;
        let browser;
        try {
            let response = {
                success: true, message: "",
                AvlCustomerCreditBalance: 0,
                AvlManualCustomerCreditBalance: 0,
                OpeningBalance: 0,
                InvoicedAmount: 0,
                AmountPaid: 0,
                BalanceDue: 0,
                data: [],
                CompanyDetails: null,
                CustomerDetails: null,
                FromDate: null,
                ToDate: null,
            }
            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;
            // const db = await dbConfig.dbByCompanyID(CompanyID);
            const db = req.db;
            if (db.success === false) {
                return res.status(200).json(db);
            }
            connection = await db.getConnection();
            const {
                FromDate,
                ToDate,
                CustomerID
            } = req.body

            if (CustomerID === null || CustomerID === undefined || CustomerID == 0 || CustomerID === "") return res.send({ message: "Invalid CustomerID Data" })
            if (FromDate === null || FromDate === undefined || FromDate == 0 || FromDate === "") return res.send({ message: "Invalid Query Data" })
            if (ToDate === null || ToDate === undefined || ToDate == 0 || ToDate === "") return res.send({ message: "Invalid Query Data" })


            let dateParams = ``
            let datePaymentParams = ``
            let dateParamsForOpening = ``
            var fromDate = moment(FromDate).subtract(1, 'days').format('YYYY-MM-DD');

            if (FromDate && ToDate) {
                dateParams = ` and DATE_FORMAT(billmaster.BillDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                datePaymentParams = ` and DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                dateParamsForOpening = ` and DATE_FORMAT(billmaster.BillDate,"%Y-%m-%d") between '2023-01-01' and '${fromDate}'`
            }


            let [fetchCompany] = await connection.query(`select * from company where Status = 1 and ID = ${CompanyID}`)

            if (!fetchCompany.length) {
                return res.send({ message: "Invalid CompanyID Data, Data not found !!!" })
            }

            response.CompanyDetails = fetchCompany[0]

            let [fetchCustomer] = await connection.query(`select * from customer where Status = 1 and CompanyID = ${CompanyID} and ID = ${CustomerID}`)

            if (!fetchCustomer.length) {
                return res.send({ message: "Invalid CustomerID Data, Data not found !!!" })
            }

            response.CustomerDetails = fetchCustomer[0]

            if (fetchCustomer.length && fetchCompany.length) {

                let creditCreditAmount = 0
                let creditDebitAmount = 0
                let creditManualCreditAmount = 0
                let creditManualDebitAmount = 0

                const [credit] = await connection.query(`select SUM(paymentdetail.Amount) as CreditAmount from paymentdetail where CompanyID = ${CompanyID} and PaymentType = 'Customer Credit' and Credit = 'Credit' and CustomerID = ${CustomerID}`);
                const [debit] = await connection.query(`select SUM(paymentdetail.Amount) as CreditAmount from paymentdetail where CompanyID = ${CompanyID} and PaymentType = 'Customer Credit' and Credit = 'Debit' and CustomerID = ${CustomerID}`);

                if (credit[0].CreditAmount !== null) {
                    creditCreditAmount = credit[0].CreditAmount
                }
                if (debit[0].CreditAmount !== null) {
                    creditDebitAmount = debit[0].CreditAmount
                }

                // Manual

                const [creditMaual] = await connection.query(`select SUM(paymentdetail.Amount) as CreditAmount from paymentdetail where CompanyID = ${CompanyID} and PaymentType = 'Manual Customer Credit' and Credit = 'Credit' and CustomerID = ${CustomerID}`);
                const [debitMaual] = await connection.query(`select SUM(paymentdetail.Amount) as CreditAmount from paymentdetail where CompanyID = ${CompanyID} and PaymentType = 'Manual Customer Credit' and Credit = 'Debit' and CustomerID = ${CustomerID}`);

                if (creditMaual[0].CreditAmount !== null) {
                    creditManualCreditAmount = creditMaual[0].CreditAmount
                }
                if (debitMaual[0].CreditAmount !== null) {
                    creditManualDebitAmount = debitMaual[0].CreditAmount
                }


                response.AvlCustomerCreditBalance = creditDebitAmount - creditCreditAmount || 0
                response.AvlManualCustomerCreditBalance = creditManualDebitAmount - creditManualCreditAmount || 0

            }

            let [fetchInvoiceForOpening] = await connection.query(`select SUM(DueAmount) as OpeningBalance from billmaster where Status = 1 and CompanyID = ${CompanyID} and CustomerID = ${CustomerID}  ${dateParamsForOpening}`) //and Quantity != 0

            if (fetchInvoiceForOpening.length) {
                response.OpeningBalance = Number(fetchInvoiceForOpening[0].OpeningBalance)
            }

            let [fetchInvoice] = await connection.query(`select ID as BillMasterID from billmaster where Status = 1 and TotalAmount > 0 and CompanyID = ${CompanyID} and CustomerID = ${CustomerID}  ${dateParams}`) //and Quantity != 0

            // if (!fetchInvoice.length) {
            //     return res.send({ message: "Bill Invoice not found !!!" })
            // }

            let balance = 0;
            let previousBalance = 0;
            let InvoicedAmount = 0
            let AmountPaid = 0
            let payment = []
            var output = formatBillMasterIDs(fetchInvoice)
            if (fetchInvoice.length && output) {
                [payment] = await connection.query(`select paymentmaster.PaymentReferenceNo, paymentmaster.PayableAmount, paymentmaster.PaymentMode, paymentmaster.PaidAmount as AppliedPayment, paymentdetail.Amount as PaidAmount, paymentdetail.DueAmount as DueAmount, paymentdetail.BillID as InvoiceNo, 0 as InvoiceAmount,DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") as PaymentDate, paymentdetail.Credit from paymentmaster LEFT JOIN paymentdetail ON paymentdetail.PaymentMasterID = paymentmaster.ID where paymentdetail.BillMasterID IN ${output} and paymentdetail.PaymentType IN('Customer' , 'Customer Credit', 'Manual Customer Credit') and paymentdetail.BillMasterID !=  0 ` + ` and paymentmaster.CompanyID = ${CompanyID} and paymentmaster.CustomerID = ${CustomerID} ${datePaymentParams}`)



                if (payment) {
                    for (let item of payment) {
                        // Start with previous balance
                        item.balance = previousBalance;
                        if (item.PaymentMode === "Payment Initiated") {
                            item.Transactions = 'Invoice';
                            item.Description = `${item.InvoiceNo}`;
                            item.remark = ``;
                            item.InvoiceAmount = item.DueAmount;

                            // Add due amount to balance (Invoice increases balance)
                            item.balance += item.DueAmount;
                            InvoicedAmount += item.DueAmount;
                        } else {
                            item.Transactions = item.Credit === 'Debit' ? `Add ${item.PaymentMode}` : 'Payment Received';
                            //item.Description = `${item.PaidAmount} ${item.PaymentMode} For Payment Of - ${item.InvoiceNo}`;
                            if (item.Credit === 'Credit') {
                                item.Description = `( ${item.AppliedPayment} ${item.PaymentMode} ), Adjust ${item.PaidAmount} From Invoice-${item.InvoiceNo}`;
                            } else {
                                item.Description = `${item.PaidAmount} ${item.PaymentMode} For Payment Of - ${item.InvoiceNo}`;
                            }


                            item.remark = `${item.PaymentReferenceNo}`;

                            if (item.Credit === 'Credit') {
                                // Credit → Payment received → reduce balance
                                item.balance -= item.PaidAmount;
                                AmountPaid += item.PaidAmount;
                            } else {
                                // Debit → Payment sent → increase balance
                                item.balance += item.PaidAmount;
                                AmountPaid -= item.PaidAmount;
                            }
                        }

                        console.log(item);


                        // Update previous balance for next iteration
                        previousBalance = item.balance;

                        if (item.Credit === 'Debit') {
                            item.balance = 0
                        }

                        delete item.PayableAmount;
                        delete item.PaymentReferenceNo;

                    }

                    console.log("Total Invoiced:", InvoicedAmount);
                    console.log("Total Paid:", AmountPaid);
                }
            }

            response.FromDate = req.body.FromDate
            response.ToDate = req.body.ToDate
            response.data = payment
            response.InvoicedAmount = InvoicedAmount;
            response.AmountPaid = AmountPaid;
            response.BalanceDue = Number(response.OpeningBalance) + Number(response.InvoicedAmount) - Number(response.AmountPaid);
            response.message = "data fetch successfully"


            // console.log(response);


            // return res.send(response)

            // Generate PDF
            const printdata = response;
            const Details = printdata.CustomerDetails;
            const paymentList = printdata.data;
            const From = moment(printdata.FromDate).format('DD-MM-YYYY')
            const To = moment(printdata.ToDate).format('DD-MM-YYYY')

            printdata.From = From
            printdata.To = To
            printdata.Details = Details;
            printdata.paymentList = paymentList;

            var formatName = "ladger.ejs";
            var file = "customer" + "_" + "ladger" + ".pdf";
            var fileName = "uploads/" + file;

            const html = await ejs.renderFile(
                            path.join(appRoot, './views/', formatName),
                            { data: printdata }
                        );
            
                        browser = await puppeteer.launch({
                            headless: 'new',
                            args: [
                                '--no-sandbox',
                                '--disable-setuid-sandbox',
                                '--disable-dev-shm-usage',
                                '--disable-gpu'
                            ]
                        });
            
                        const page = await browser.newPage();
            
                        await page.setContent(html, {
                            waitUntil: 'networkidle0',
                            timeout: 600000
                        });
            
                        await page.pdf({
                            path: fileName,
                            format: 'A4',
                            landscape: false,
                            printBackground: true,
                            displayHeaderFooter: false
                        });
            
                        return res.json(file);
            
                    } catch (err) {
            
                        return next(err);
            
                    } finally {
            
                        if (browser) {
                            await browser.close().catch(console.error);
                        }
            
                        if (connection) {
                            connection.release();
                        }
                    }
            
                },
    getCustomerLedgeReport2: async (req, res, next) => {
        let connection;
         let browser;
        try {
            let response = {
                success: true, message: "",
                AvlCustomerCreditBalance: 0,
                AvlManualCustomerCreditBalance: 0,
                OpeningBalance: 0,
                InvoicedAmount: 0,
                AmountPaid: 0,
                BalanceDue: 0,
                data: [],
                CompanyDetails: null,
                CustomerDetails: null,
                FromDate: null,
                ToDate: null,
            }
            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;
            // const db = await dbConfig.dbByCompanyID(CompanyID);
            const db = req.db;
            if (db.success === false) {
                return res.status(200).json(db);
            }
            connection = await db.getConnection();
            const {
                FromDate,
                ToDate,
                CustomerID
            } = req.body

            if (CustomerID === null || CustomerID === undefined || CustomerID == 0 || CustomerID === "") return res.send({ message: "Invalid CustomerID Data" })
            if (FromDate === null || FromDate === undefined || FromDate == 0 || FromDate === "") return res.send({ message: "Invalid Query Data" })
            if (ToDate === null || ToDate === undefined || ToDate == 0 || ToDate === "") return res.send({ message: "Invalid Query Data" })


            let dateParams = ``
            let datePaymentParams = ``
            let dateParamsForOpening = ``
            var fromDate = moment(FromDate).subtract(1, 'days').format('YYYY-MM-DD');

            if (FromDate && ToDate) {
                dateParams = ` and DATE_FORMAT(billmaster.BillDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                datePaymentParams = ` and DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                dateParamsForOpening = ` and DATE_FORMAT(billmaster.BillDate,"%Y-%m-%d") between '2023-01-01' and '${fromDate}'`
            }


            let [fetchCompany] = await connection.query(`select * from company where Status = 1 and ID = ${CompanyID}`)

            if (!fetchCompany.length) {
                return res.send({ message: "Invalid CompanyID Data, Data not found !!!" })
            }

            response.CompanyDetails = fetchCompany[0]

            let [fetchCustomer] = await connection.query(`select * from customer where Status = 1 and CompanyID = ${CompanyID} and ID = ${CustomerID}`)

            if (!fetchCustomer.length) {
                return res.send({ message: "Invalid CustomerID Data, Data not found !!!" })
            }

            response.CustomerDetails = fetchCustomer[0]

            if (fetchCustomer.length && fetchCompany.length) {

                let creditCreditAmount = 0
                let creditDebitAmount = 0
                let creditManualCreditAmount = 0
                let creditManualDebitAmount = 0

                const [credit] = await connection.query(`select SUM(paymentdetail.Amount) as CreditAmount from paymentdetail where CompanyID = ${CompanyID} and PaymentType = 'Customer Credit' and Credit = 'Credit' and CustomerID = ${CustomerID}`);
                const [debit] = await connection.query(`select SUM(paymentdetail.Amount) as CreditAmount from paymentdetail where CompanyID = ${CompanyID} and PaymentType = 'Customer Credit' and Credit = 'Debit' and CustomerID = ${CustomerID}`);

                if (credit[0].CreditAmount !== null) {
                    creditCreditAmount = credit[0].CreditAmount
                }
                if (debit[0].CreditAmount !== null) {
                    creditDebitAmount = debit[0].CreditAmount
                }

                // Manual

                const [creditMaual] = await connection.query(`select SUM(paymentdetail.Amount) as CreditAmount from paymentdetail where CompanyID = ${CompanyID} and PaymentType = 'Manual Customer Credit' and Credit = 'Credit' and CustomerID = ${CustomerID}`);
                const [debitMaual] = await connection.query(`select SUM(paymentdetail.Amount) as CreditAmount from paymentdetail where CompanyID = ${CompanyID} and PaymentType = 'Manual Customer Credit' and Credit = 'Debit' and CustomerID = ${CustomerID}`);

                if (creditMaual[0].CreditAmount !== null) {
                    creditManualCreditAmount = creditMaual[0].CreditAmount
                }
                if (debitMaual[0].CreditAmount !== null) {
                    creditManualDebitAmount = debitMaual[0].CreditAmount
                }


                response.AvlCustomerCreditBalance = creditDebitAmount - creditCreditAmount || 0
                response.AvlManualCustomerCreditBalance = creditManualDebitAmount - creditManualCreditAmount || 0

            }

            let [fetchInvoiceForOpening] = await connection.query(`select SUM(DueAmount) as OpeningBalance from billmaster where Status = 1 and CompanyID = ${CompanyID} and CustomerID = ${CustomerID}  ${dateParamsForOpening}`) //and Quantity != 0

            if (fetchInvoiceForOpening.length) {
                response.OpeningBalance = Number(fetchInvoiceForOpening[0].OpeningBalance)
            }

            let [fetchInvoice] = await connection.query(`select ID as BillMasterID from billmaster where Status = 1 and TotalAmount > 0 and CompanyID = ${CompanyID} and CustomerID = ${CustomerID}  ${dateParams}`) //and Quantity != 0

            // if (!fetchInvoice.length) {
            //     return res.send({ message: "Bill Invoice not found !!!" })
            // }

            let balance = 0;
            let InvoicedAmount = 0
            let AmountPaid = 0
            let payment = []
            var output = formatBillMasterIDs(fetchInvoice)

            if (fetchInvoice.length && output) {
                [payment] = await connection.query(`select paymentmaster.PaymentReferenceNo, paymentmaster.PayableAmount, paymentmaster.PaymentMode, paymentdetail.Amount as PaidAmount, paymentdetail.BillID as InvoiceNo, 0 as InvoiceAmount,DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") as PaymentDate, paymentdetail.Credit from paymentmaster LEFT JOIN paymentdetail ON paymentdetail.PaymentMasterID = paymentmaster.ID where paymentdetail.BillMasterID IN ${output} and paymentdetail.PaymentType IN('Customer' , 'Customer Credit', 'Manual Customer Credit') and paymentdetail.BillMasterID !=  0 ` + ` and paymentmaster.CompanyID = ${CompanyID} and paymentmaster.CustomerID = ${CustomerID} ${datePaymentParams}`)



                if (payment) {
                    for (let item of payment) {
                        console.log(item);

                        if (item.PaymentMode === "Payment Initiated") {
                            item.Transactions = 'Invoice'
                            item.Description = `${item.InvoiceNo}`
                            item.remark = ``
                            item.InvoiceAmount = Number(item.PayableAmount)
                            balance = Number(balance) + Number(item.InvoiceAmount);
                            InvoicedAmount = Number(InvoicedAmount) + Number(item.InvoiceAmount);
                            item.balance = balance;
                        } else if (item.PaymentMode !== "Payment Initiated") {

                            if (item.PaymentType === 'Customer' && item.PayableAmount == 0) {
                                e.PaymentMode = 'Customer Credit'

                            }
                            // if (item.Credit === 'Debit') {
                            //     item.PaidAmount = - item.PaidAmount
                            //     balance = 0
                            //     InvoicedAmount = 0
                            // }
                            item.PayableAmount = 0
                            item.Transactions = 'Payment Recieved'
                            item.Description = `${item.PaidAmount} ${item.PaymentMode} For Payment Of - ${item.InvoiceNo}`
                            item.remark = `${item.PaymentReferenceNo}`
                            balance = Number(balance) - Number(item.PaidAmount);
                            item.balance = balance;
                            AmountPaid = Number(AmountPaid) + Number(item.PaidAmount);

                            if (item.Credit === 'Debit') {
                                item.Transactions = `Add Customer Credit`
                                item.balance = 0
                                balance = 0
                                AmountPaid -= item.PaidAmount
                            }
                        }

                        delete item.PayableAmount
                        delete item.PaymentReferenceNo
                        // console.log(item);

                    }
                }
            }

            response.FromDate = req.body.FromDate
            response.ToDate = req.body.ToDate
            response.data = payment
            response.InvoicedAmount = InvoicedAmount;
            // response.AmountPaid = 0;
            response.AmountPaid = AmountPaid;
            // response.BalanceDue = Number(response.OpeningBalance) + Number(InvoicedAmount) - Number(AmountPaid);
            response.BalanceDue = Number(response.OpeningBalance) + Number(balance);
            response.message = "data fetch successfully"


            // console.log(response);


            // return res.send(response)

            // Generate PDF
            const printdata = response;
            const Details = printdata.CustomerDetails;
            const paymentList = printdata.data;
            const From = moment(printdata.FromDate).format('DD-MM-YYYY')
            const To = moment(printdata.ToDate).format('DD-MM-YYYY')

            printdata.From = From
            printdata.To = To
            printdata.Details = Details;
            printdata.paymentList = paymentList;

            var formatName = "ladger.ejs";
            var file = "customer" + "_" + "ladger" + ".pdf";
            var fileName = "uploads/" + file;

           const html = await ejs.renderFile(
                            path.join(appRoot, './views/', formatName),
                            { data: printdata }
                        );
            
                        browser = await puppeteer.launch({
                            headless: 'new',
                            args: [
                                '--no-sandbox',
                                '--disable-setuid-sandbox',
                                '--disable-dev-shm-usage',
                                '--disable-gpu'
                            ]
                        });
            
                        const page = await browser.newPage();
            
                        await page.setContent(html, {
                            waitUntil: 'networkidle0',
                            timeout: 600000
                        });
            
                        await page.pdf({
                            path: fileName,
                            format: 'A4',
                            landscape: false,
                            printBackground: true,
                            displayHeaderFooter: false
                        });
            
                        return res.json(file);
            
                    } catch (err) {
            
                        return next(err);
            
                    } finally {
            
                        if (browser) {
                            await browser.close().catch(console.error);
                        }
            
                        if (connection) {
                            connection.release();
                        }
                    }
                },
    getFitterLedgeReport: async (req, res, next) => {
        let connection;
        let browser;
        try {
            let response = {
                success: true, message: "",
                OpeningBalance: 0,
                InvoicedAmount: 0,
                AmountPaid: 0,
                BalanceDue: 0,
                data: [],
                CompanyDetails: null,
                FitterDetails: null,
                FromDate: null,
                ToDate: null,
            }
            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;
            // const db = await dbConfig.dbByCompanyID(CompanyID);
            const db = req.db;
            if (db.success === false) {
                return res.status(200).json(db);
            }
            connection = await db.getConnection();
            const {
                FromDate,
                ToDate,
                FitterID
            } = req.body

            if (FitterID === null || FitterID === undefined || FitterID == 0 || FitterID === "") return res.send({ message: "Invalid FitterID Data" })
            if (FromDate === null || FromDate === undefined || FromDate == 0 || FromDate === "") return res.send({ message: "Invalid Query Data" })
            if (ToDate === null || ToDate === undefined || ToDate == 0 || ToDate === "") return res.send({ message: "Invalid Query Data" })


            let dateParams = ``
            let datePaymentParams = ``
            let dateParamsForOpening = ``
            var fromDate = moment(FromDate).subtract(1, 'days').format('YYYY-MM-DD');

            if (FromDate && ToDate) {
                dateParams = ` and DATE_FORMAT(fittermaster.PurchaseDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                datePaymentParams = ` and DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                dateParamsForOpening = ` and DATE_FORMAT(fittermaster.PurchaseDate,"%Y-%m-%d") between '2023-01-01' and '${fromDate}'`
            }


            let [fetchCompany] = await connection.query(`select * from company where Status = 1 and ID = ${CompanyID}`)

            if (!fetchCompany.length) {
                return res.send({ message: "Invalid CompanyID Data, Data not found !!!" })
            }

            response.CompanyDetails = fetchCompany[0]

            let [fetchFitter] = await connection.query(`select * from fitter where Status = 1 and CompanyID = ${CompanyID} and ID = ${FitterID}`)

            if (!fetchFitter.length) {
                return res.send({ message: "Invalid FitterID Data, Data not found !!!" })
            }

            response.FitterDetails = fetchFitter[0]

            let [fetchInvoiceForOpening] = await connection.query(`select SUM(DueAmount) as OpeningBalance from fittermaster where Status = 1 and CompanyID = ${CompanyID} and FitterID = ${FitterID} and Quantity != 0 ${dateParamsForOpening}`)

            if (fetchInvoiceForOpening.length) {
                response.OpeningBalance = Number(fetchInvoiceForOpening[0].OpeningBalance)
            }

            let [fetchInvoice] = await connection.query(`select ID as BillMasterID from fittermaster where Status = 1 and CompanyID = ${CompanyID} and FitterID = ${FitterID} and Quantity != 0 ${dateParams}`)

            // console.log(`select ID as BillMasterID from fittermaster where Status = 1 and CompanyID = ${CompanyID} and FitterID = ${FitterID} and Quantity != 0 ${dateParams}`);

            // if (!fetchInvoice.length) {
            //     return res.send({ message: "Bill Invoice not found !!!" })
            // }

            let balance = 0;
            let InvoicedAmount = 0
            let AmountPaid = 0
            let payment = 0
            var output = formatBillMasterIDs(fetchInvoice)

            if (fetchInvoice.length && output) {

                [payment] = await connection.query(`select paymentmaster.PaymentReferenceNo, paymentmaster.PayableAmount, paymentmaster.PaymentMode, paymentdetail.Amount as PaidAmount, paymentmaster.PaidAmount as AppliedPayment, paymentdetail.BillID as InvoiceNo, 0 as InvoiceAmount,DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") as PaymentDate, paymentdetail.Credit from paymentmaster LEFT JOIN paymentdetail ON paymentdetail.PaymentMasterID = paymentmaster.ID where paymentdetail.BillMasterID IN ${output} and paymentdetail.PaymentType IN('Fitter' ) and paymentdetail.BillMasterID !=  0 ` + ` and paymentmaster.CompanyID = ${CompanyID} and paymentmaster.CustomerID = ${FitterID}  ${datePaymentParams}`)


                if (payment) {
                    for (let item of payment) {
                        if (item.PaymentMode === "Payment Initiated") {
                            item.Transactions = 'Invoice'
                            item.Description = `${item.InvoiceNo}`
                            item.remark = ``
                            item.InvoiceAmount = Number(item.PayableAmount)
                            balance = Number(balance) + Number(item.InvoiceAmount);
                            InvoicedAmount = Number(InvoicedAmount) + Number(item.InvoiceAmount);
                            item.balance = balance;
                        } else if (item.PaymentMode !== "Payment Initiated") {
                            if (item.Credit === 'Debit') {
                                item.PaidAmount = + item.PaidAmount
                            }
                            item.PayableAmount = 0
                            item.Transactions = 'Payment Recieved'
                            // item.Description = `${item.PaidAmount} ${item.PaymentMode} For Payment Of - ${item.InvoiceNo}`
                            item.Description = `( ${item.AppliedPayment} ${item.PaymentMode} ), Adjust ${item.PaidAmount} From Invoice-${item.InvoiceNo}`;
                            item.remark = `${item.PaymentReferenceNo}`
                            balance = Number(balance) - Number(item.PaidAmount);
                            item.balance = balance;
                            AmountPaid = Number(AmountPaid) + Number(item.PaidAmount);
                        }

                        delete item.PayableAmount
                        delete item.PaymentReferenceNo

                    }
                }

            }

            response.FromDate = req.body.FromDate
            response.ToDate = req.body.ToDate
            response.data = payment
            response.InvoicedAmount = Number(Number(InvoicedAmount).toFixed(2));
            response.AmountPaid = Number(Number(AmountPaid).toFixed(2));
            response.BalanceDue = Number(Number(Number(response.OpeningBalance) + Number(InvoicedAmount) - Number(AmountPaid)).toFixed(2));
            response.message = "data fetch successfully"

            // return res.send(response)

            // Generate PDF
            const printdata = response;
            const Details = printdata.FitterDetails;
            const paymentList = printdata.data;
            const From = moment(printdata.FromDate).format('DD-MM-YYYY')
            const To = moment(printdata.ToDate).format('DD-MM-YYYY')

            printdata.From = From
            printdata.To = To
            printdata.Details = Details;
            printdata.paymentList = paymentList;

            var formatName = "ladger.ejs";
            var file = "fitter" + "_" + "ladger" + ".pdf";
            var fileName = "uploads/" + file;

            const html = await ejs.renderFile(
                            path.join(appRoot, './views/', formatName),
                            { data: printdata }
                        );
            
                        browser = await puppeteer.launch({
                            headless: 'new',
                            args: [
                                '--no-sandbox',
                                '--disable-setuid-sandbox',
                                '--disable-dev-shm-usage',
                                '--disable-gpu'
                            ]
                        });
            
                        const page = await browser.newPage();
            
                        await page.setContent(html, {
                            waitUntil: 'networkidle0',
                            timeout: 600000
                        });
            
                        await page.pdf({
                            path: fileName,
                            format: 'A4',
                            landscape: false,
                            printBackground: true,
                            displayHeaderFooter: false
                        });
            
                        return res.json(file);
            
                    } catch (err) {
            
                        return next(err);
            
                    } finally {
            
                        if (browser) {
                            await browser.close().catch(console.error);
                        }
            
                        if (connection) {
                            connection.release();
                        }
                    }
    },
    getEmployeeLedgeReport: async (req, res, next) => {
        let connection;
         let browser;
        try {
            let response = {
                success: true, message: "",
                OpeningBalance: 0,
                InvoicedAmount: 0,
                AmountPaid: 0,
                BalanceDue: 0,
                data: [],
                CompanyDetails: null,
                UserDetails: null,
                FromDate: null,
                ToDate: null,
            }
            let payrolResponse = {
                totalAmount: 0,
                data: []
            }
            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;
            // const db = await dbConfig.dbByCompanyID(CompanyID);
            const db = req.db;
            if (db.success === false) {
                return res.status(200).json(db);
            }
            connection = await db.getConnection();
            const {
                FromDate,
                ToDate,
                UserID
            } = req.body

            if (UserID === null || UserID === undefined || UserID == 0 || UserID === "") return res.send({ message: "Invalid UserID Data" })
            if (FromDate === null || FromDate === undefined || FromDate == 0 || FromDate === "") return res.send({ message: "Invalid Query Data" })
            if (ToDate === null || ToDate === undefined || ToDate == 0 || ToDate === "") return res.send({ message: "Invalid Query Data" })


            let dateParams = ``
            let datePaymentParams = ``
            let dateParamsForOpening = ``
            var fromDate = moment(FromDate).subtract(1, 'days').format('YYYY-MM-DD');

            if (FromDate && ToDate) {
                dateParams = ` and DATE_FORMAT(commissionmaster.PurchaseDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                datePaymentParams = ` and DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                dateParamsForOpening = ` and DATE_FORMAT(commissionmaster.PurchaseDate,"%Y-%m-%d") between '2023-01-01' and '${fromDate}'`
            }


            let [fetchCompany] = await connection.query(`select * from company where Status = 1 and ID = ${CompanyID}`)

            if (!fetchCompany.length) {
                return res.send({ message: "Invalid CompanyID Data, Data not found !!!" })
            }

            response.CompanyDetails = fetchCompany[0]

            let [fetchEmployee] = await connection.query(`select * from user where Status = 1 and CompanyID = ${CompanyID} and ID = ${UserID}`)

            if (!fetchEmployee.length) {
                return res.send({ message: "Invalid UserID Data, Data not found !!!" })
            }

            response.UserDetails = fetchEmployee[0]

            let [fetchInvoiceForOpening] = await connection.query(`select SUM(DueAmount) as OpeningBalance from commissionmaster where Status = 1 and CompanyID = ${CompanyID} and UserID = ${UserID} and Quantity != 0 ${dateParamsForOpening}`)

            if (fetchInvoiceForOpening.length) {
                response.OpeningBalance = Number(fetchInvoiceForOpening[0].OpeningBalance)
            }

            let [fetchInvoice] = await connection.query(`select ID as BillMasterID from commissionmaster where Status = 1 and CompanyID = ${CompanyID} and UserID = ${UserID} and Quantity != 0 ${dateParams}`)

            // console.log(`select ID as BillMasterID from commissionmaster where Status = 1 and CompanyID = ${CompanyID} and UserID = ${UserID} and Quantity != 0 ${dateParams}`);

            // if (!fetchInvoice.length) {
            //     return res.send({ message: "Bill Invoice not found !!!" })
            // }

            let balance = 0;
            let InvoicedAmount = 0
            let AmountPaid = 0
            let payment = []
            var output = formatBillMasterIDs(fetchInvoice)
            if (fetchInvoice.length && output) {

                [payment] = await connection.query(`select paymentmaster.PaymentReferenceNo, paymentmaster.PayableAmount, paymentmaster.PaymentMode, paymentdetail.Amount as PaidAmount, paymentmaster.PaidAmount as AppliedPayment, paymentdetail.BillID as InvoiceNo, 0 as InvoiceAmount,DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") as PaymentDate, paymentdetail.Credit from paymentmaster LEFT JOIN paymentdetail ON paymentdetail.PaymentMasterID = paymentmaster.ID where paymentdetail.BillMasterID IN ${output} and paymentdetail.PaymentType IN('Employee' ) and paymentdetail.BillMasterID !=  0 ` + ` and paymentmaster.CompanyID = ${CompanyID} and paymentmaster.CustomerID = ${UserID}  ${datePaymentParams}`)

                if (payment) {
                    for (let item of payment) {
                        if (item.PaymentMode === "Payment Initiated") {
                            item.Transactions = 'Invoice'
                            item.Description = `${item.InvoiceNo}`
                            item.remark = ``
                            item.InvoiceAmount = Number(item.PayableAmount)
                            balance = Number(balance) + Number(item.InvoiceAmount);
                            InvoicedAmount = Number(InvoicedAmount) + Number(item.InvoiceAmount);
                            item.balance = balance;
                        } else if (item.PaymentMode !== "Payment Initiated") {
                            if (item.Credit === 'Debit') {
                                item.PaidAmount = + item.PaidAmount
                            }
                            item.PayableAmount = 0
                            item.Transactions = 'Payment Recieved'
                            // item.Description = `${item.PaidAmount} ${item.PaymentMode} For Payment Of - ${item.InvoiceNo}`
                            item.Description = `( ${item.AppliedPayment} ${item.PaymentMode} ), Adjust ${item.PaidAmount} From Invoice-${item.InvoiceNo}`;
                            item.remark = `${item.PaymentReferenceNo}`
                            balance = Number(balance) - Number(item.PaidAmount);
                            item.balance = balance;
                            AmountPaid = Number(AmountPaid) + Number(item.PaidAmount);
                        }

                        delete item.PayableAmount
                        delete item.PaymentReferenceNo

                    }
                }
            }

            response.FromDate = req.body.FromDate
            response.ToDate = req.body.ToDate
            response.data = payment
            response.InvoicedAmount = Number(Number(InvoicedAmount).toFixed(2));
            response.AmountPaid = Number(Number(AmountPaid).toFixed(2));
            response.BalanceDue = Number((Number(response.OpeningBalance) + Number(InvoicedAmount) - Number(AmountPaid)).toFixed(2));
            response.message = "data fetch successfully"

            console.log("EMP Commission :- ", JSON.stringify(response));

            let filterDate = ``
            if (FromDate && ToDate) {
                filterDate = ` and DATE_FORMAT(payroll.CreatedOn,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
            }

            const [fetchPayrollData] = await connection.query(`select payroll.PaymentMode, payroll.Salary as PaidAmount, payroll.Salary as AppliedPayment, payroll.InvoiceNo, payroll.Salary as InvoiceAmount, DATE_FORMAT(payroll.CreatedOn,"%Y-%m-%d") as PaymentDate, "Debit" as Credit,  "Invoice" as Transactions, Comments as remark, 0 as balance from payroll where payroll.Status = 1 and payroll.EmployeeID = ${UserID} ${filterDate}`)

            if (fetchPayrollData && fetchPayrollData.length) {
                payrolResponse.data = fetchPayrollData;
                const [fetchPayrollSum] = await connection.query(`select SUM(Salary) as TotalPaidAmount from payroll where payroll.Status = 1 and payroll.EmployeeID = ${UserID} ${filterDate}`);

                payrolResponse.totalAmount = fetchPayrollSum.length > 0 ? Number(Number(fetchPayrollSum[0].TotalPaidAmount).toFixed(2)) : 0

            }

            console.log("EMP Payroll Data :-", JSON.stringify(payrolResponse));

            // return res.send(response)

            // Generate PDF
            const printdata = response;
            const Details = printdata.UserDetails;
            const paymentList = printdata.data;
            const From = moment(printdata.FromDate).format('DD-MM-YYYY')
            const To = moment(printdata.ToDate).format('DD-MM-YYYY')

            printdata.From = From
            printdata.To = To
            printdata.Details = Details;
            printdata.paymentList = paymentList;

            var formatName = "ladger.ejs";
            var file = "employee" + "_" + "ladger" + ".pdf";
            var fileName = "uploads/" + file;

            const html = await ejs.renderFile(
                            path.join(appRoot, './views/', formatName),
                            { data: printdata }
                        );
            
                        browser = await puppeteer.launch({
                            headless: 'new',
                            args: [
                                '--no-sandbox',
                                '--disable-setuid-sandbox',
                                '--disable-dev-shm-usage',
                                '--disable-gpu'
                            ]
                        });
            
                        const page = await browser.newPage();
            
                        await page.setContent(html, {
                            waitUntil: 'networkidle0',
                            timeout: 600000
                        });
            
                        await page.pdf({
                            path: fileName,
                            format: 'A4',
                            landscape: false,
                            printBackground: true,
                            displayHeaderFooter: false
                        });
            
                        return res.json(file);
            
                    } catch (err) {
            
                        return next(err);
            
                    } finally {
            
                        if (browser) {
                            await browser.close().catch(console.error);
                        }
            
                        if (connection) {
                            connection.release();
                        }
                    }
                
    },
    getDoctorLedgeReport: async (req, res, next) => {
        let connection;
         let browser;
        try {
            let response = {
                success: true, message: "",
                OpeningBalance: 0,
                InvoicedAmount: 0,
                AmountPaid: 0,
                BalanceDue: 0,
                data: [],
                CompanyDetails: null,
                DoctorDetails: null,
                FromDate: null,
                ToDate: null,
            }
            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;
            // const db = await dbConfig.dbByCompanyID(CompanyID);
            const db = req.db;
            if (db.success === false) {
                return res.status(200).json(db);
            }
            connection = await db.getConnection();
            const {
                FromDate,
                ToDate,
                DoctorID
            } = req.body

            if (DoctorID === null || DoctorID === undefined || DoctorID == 0 || DoctorID === "") return res.send({ message: "Invalid DoctorID Data" })
            if (FromDate === null || FromDate === undefined || FromDate == 0 || FromDate === "") return res.send({ message: "Invalid Query Data" })
            if (ToDate === null || ToDate === undefined || ToDate == 0 || ToDate === "") return res.send({ message: "Invalid Query Data" })


            let dateParams = ``
            let datePaymentParams = ``
            let dateParamsForOpening = ``
            var fromDate = moment(FromDate).subtract(1, 'days').format('YYYY-MM-DD');

            if (FromDate && ToDate) {
                dateParams = ` and DATE_FORMAT(commissionmaster.PurchaseDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                datePaymentParams = ` and DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") between '${FromDate}' and '${ToDate}'`
                dateParamsForOpening = ` and DATE_FORMAT(commissionmaster.PurchaseDate,"%Y-%m-%d") between '2023-01-01' and '${fromDate}'`
            }


            let [fetchCompany] = await connection.query(`select * from company where Status = 1 and ID = ${CompanyID}`)

            if (!fetchCompany.length) {
                return res.send({ message: "Invalid CompanyID Data, Data not found !!!" })
            }

            response.CompanyDetails = fetchCompany[0]

            let [fetchDoctor] = await connection.query(`select * from doctor where Status = 1 and CompanyID = ${CompanyID} and ID = ${DoctorID}`)

            if (!fetchDoctor.length) {
                return res.send({ message: "Invalid DoctorID Data, Data not found !!!" })
            }

            response.DoctorDetails = fetchDoctor[0]

            let [fetchInvoiceForOpening] = await connection.query(`select SUM(DueAmount) as OpeningBalance from commissionmaster where Status = 1 and CompanyID = ${CompanyID} and UserID = ${DoctorID} and Quantity != 0 ${dateParamsForOpening}`)

            if (fetchInvoiceForOpening.length) {
                response.OpeningBalance = Number(fetchInvoiceForOpening[0].OpeningBalance)
            }

            let [fetchInvoice] = await connection.query(`select ID as BillMasterID from commissionmaster where Status = 1 and CompanyID = ${CompanyID} and UserID = ${DoctorID} and Quantity != 0 ${dateParams}`)

            // console.log(`select ID as BillMasterID from commissionmaster where Status = 1 and CompanyID = ${CompanyID} and UserID = ${DoctorID} and Quantity != 0 ${dateParams}`);

            // if (!fetchInvoice.length) {
            //     return res.send({ message: "Bill Invoice not found !!!" })
            // }

            let balance = 0;
            let InvoicedAmount = 0
            let AmountPaid = 0
            let payment = []
            var output = formatBillMasterIDs(fetchInvoice)
            if (fetchInvoice.length && output) {
                [payment] = await connection.query(`select paymentmaster.PaymentReferenceNo, paymentmaster.PayableAmount, paymentmaster.PaymentMode, paymentdetail.Amount as PaidAmount, paymentmaster.PaidAmount as AppliedPayment, paymentdetail.BillID as InvoiceNo, 0 as InvoiceAmount,DATE_FORMAT(paymentmaster.PaymentDate,"%Y-%m-%d") as PaymentDate, paymentdetail.Credit from paymentmaster LEFT JOIN paymentdetail ON paymentdetail.PaymentMasterID = paymentmaster.ID where paymentdetail.BillMasterID IN ${output} and paymentdetail.PaymentType IN('Doctor' ) and paymentdetail.BillMasterID !=  0 ` + ` and paymentmaster.CompanyID = ${CompanyID} and paymentmaster.CustomerID = ${DoctorID}  ${datePaymentParams}`)



                if (payment) {
                    for (let item of payment) {
                        if (item.PaymentMode === "Payment Initiated") {
                            item.Transactions = 'Invoice'
                            item.Description = `${item.InvoiceNo}`
                            item.remark = ``
                            item.InvoiceAmount = Number(item.PayableAmount)
                            balance = Number(balance) + Number(item.InvoiceAmount);
                            InvoicedAmount = Number(InvoicedAmount) + Number(item.InvoiceAmount);
                            item.balance = balance;
                        } else if (item.PaymentMode !== "Payment Initiated") {
                            if (item.Credit === 'Debit') {
                                item.PaidAmount = + item.PaidAmount
                            }
                            item.PayableAmount = 0
                            item.Transactions = 'Payment Recieved'
                            // item.Description = `${item.PaidAmount} ${item.PaymentMode} For Payment Of - ${item.InvoiceNo}`
                            item.Description = `( ${item.AppliedPayment} ${item.PaymentMode} ), Adjust ${item.PaidAmount} From Invoice-${item.InvoiceNo}`;
                            item.remark = `${item.PaymentReferenceNo}`
                            balance = Number(balance) - Number(item.PaidAmount);
                            item.balance = balance;
                            AmountPaid = Number(AmountPaid) + Number(item.PaidAmount);
                        }

                        delete item.PayableAmount
                        delete item.PaymentReferenceNo

                    }
                }

            }


            response.FromDate = req.body.FromDate
            response.ToDate = req.body.ToDate
            response.data = payment
            response.InvoicedAmount = Number(Number(InvoicedAmount).toFixed(2));
            response.AmountPaid = Number(Number(AmountPaid).toFixed(2));
            response.BalanceDue = Number((Number(response.OpeningBalance) + Number(InvoicedAmount) - Number(AmountPaid)).toFixed(2));
            response.message = "data fetch successfully"

            // return res.send(response)

            // Generate PDF
            const printdata = response;
            const Details = printdata.DoctorDetails;
            const paymentList = printdata.data;
            const From = moment(printdata.FromDate).format('DD-MM-YYYY')
            const To = moment(printdata.ToDate).format('DD-MM-YYYY')

            printdata.From = From
            printdata.To = To
            printdata.Details = Details;
            printdata.paymentList = paymentList;

            var formatName = "ladger.ejs";
            var file = "doctor" + "_" + "ladger" + ".pdf";
            var fileName = "uploads/" + file;

           const html = await ejs.renderFile(
                            path.join(appRoot, './views/', formatName),
                            { data: printdata }
                        );
            
                        browser = await puppeteer.launch({
                            headless: 'new',
                            args: [
                                '--no-sandbox',
                                '--disable-setuid-sandbox',
                                '--disable-dev-shm-usage',
                                '--disable-gpu'
                            ]
                        });
            
                        const page = await browser.newPage();
            
                        await page.setContent(html, {
                            waitUntil: 'networkidle0',
                            timeout: 600000
                        });
            
                        await page.pdf({
                            path: fileName,
                            format: 'A4',
                            landscape: false,
                            printBackground: true,
                            displayHeaderFooter: false
                        });
            
                        return res.json(file);
            
                    } catch (err) {
            
                        return next(err);
            
                    } finally {
            
                        if (browser) {
                            await browser.close().catch(console.error);
                        }
            
                        if (connection) {
                            connection.release();
                        }
                    }
                },
}
