const createError = require('http-errors')
const _ = require("lodash")
const { now } = require('lodash')
const chalk = require('chalk');
const connected = chalk.bold.cyan;
const mysql2 = require('../database')
const dbConfig = require('../helpers/db_config');
var moment = require("moment");
const { shopID } = require('../helpers/helper_function')

module.exports = {
    save: async (req, res, next) => {
        let connection;
        try {
            const response = { data: null, success: true, message: "" }

            const Body = req.body;
            const LoggedOnUser = req.user.ID ? req.user.ID : 0;
            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;
            const shopid = await shopID(req.headers)
            const db = req.db;
            if (db.success === false) {
                return res.status(200).json(db);
            }
            connection = await db.getConnection();
            if (_.isEmpty(Body)) {
                return res.send({ message: "Invalid Query Data" });
            }
            if (!Body.IssueDate) return res.send({ message: "Invalid Query Data" })
            if (!Body.ExpiryDate) return res.send({ message: "Invalid Query Data" })
            if (Body.CustomerID == null || Body.CustomerID == "null" || Body.CustomerID === undefined || Body.CustomerID === "None" || Body.CustomerID == 0) {
                return res.send({ message: "Invalid Query CustomerID Data" })
            }
            if (shopid === 0 || shopid === "0") {
                return res.send({ message: "Invalid Query Shop ID Data" })
            }

            const [save] = await connection.query(`insert into membershipcard(CustomerID,CompanyID,ShopID,IssueDate,ExpiryDate,MemberType,Status,CreatedBy,CreatedOn) values(${Body.CustomerID},${CompanyID},${shopid}, '${Body.IssueDate}','${Body.ExpiryDate}','${Body.MemberType}',1,'${LoggedOnUser}',now())`);

            console.log(connected("Membershipcard Added SuccessFUlly !!!"));

            const [data] = await connection.query(`select CASE WHEN customer.Title IS NULL OR customer.Title = '' THEN customer.Name ELSE CONCAT(customer.Title, ' ', customer.Name) END AS CustomerName, membershipcard.* from membershipcard left join customer on customer.ID = membershipcard.CustomerID where membershipcard.Status = 1 and membershipcard.CompanyID = ${CompanyID} and membershipcard.ShopID = ${shopid} and membershipcard.CustomerID = ${Body.CustomerID} order by membershipcard.ID desc`);

            response.data = data || []

            return res.send(response);

        } catch (err) {
            next(err)
        } finally {
            if (connection) {
                connection.release(); // Always release the connection
                //  connection.destroy();
            }
        }
    },
    delete: async (req, res, next) => {
        let connection;
        try {
            const response = { data: null, success: true, message: "" }
            const Body = req.body;
            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;
            const LoggedOnUser = req.user.ID ? req.user.ID : 0;
            const db = req.db;
            if (db.success === false) {
                return res.status(200).json(db);
            }
            connection = await db.getConnection();
            if (_.isEmpty(Body)) return res.send({ message: "Invalid Query Data" })

            if (!Body.ID) return res.send({ message: "Invalid Query Data" })

            const [doesExist] = await connection.query(`select ID, CustomerID from membershipcard where Status = 1 and CompanyID = ${CompanyID} and ID = ${Body.ID}`)

            if (!doesExist.length) {
                return res.send({ message: "Membershipcard doesnot exist from this id " })
            }

            const [deleteData] = await connection.query(`update membershipcard set Status=0, UpdatedBy= ${LoggedOnUser}, UpdatedOn=now() where ID = ${Body.ID} and CompanyID = ${CompanyID}`)
            console.log("Membershipcard Delete SuccessFUlly !!!");

            const [data] = await connection.query(`select CASE WHEN customer.Title IS NULL OR customer.Title = '' THEN customer.Name ELSE CONCAT(customer.Title, ' ', customer.Name) END AS CustomerName, membershipcard.* from membershipcard left join customer on customer.ID = membershipcard.CustomerID where membershipcard.Status = 1 and membershipcard.CompanyID = ${CompanyID} and membershipcard.CustomerID = ${doesExist[0].CustomerID} order by membershipcard.ID desc`);

            response.data = data || []

            response.message = "data delete sucessfully"
            return res.send(response);
        } catch (err) {
            next(err)
        } finally {
            if (connection) {
                connection.release(); // Always release the connection
                //  connection.destroy();
            }
        }
    },
    getMembershipcardByCustomerID: async (req, res, next) => {
        let connection;
        try {
            const response = { data: null, success: true, message: "" }
            const Body = req.body;
            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;
            const LoggedOnUser = req.user.ID ? req.user.ID : 0;
            const db = req.db;
            if (db.success === false) {
                return res.status(200).json(db);
            }
            connection = await db.getConnection();
            if (_.isEmpty(Body)) return res.send({ message: "Invalid Query Data" })

            if (!Body.ID) return res.send({ message: "Invalid Query Data" })

            const [data] = await connection.query(`select CASE WHEN customer.Title IS NULL OR customer.Title = '' THEN customer.Name ELSE CONCAT(customer.Title, ' ', customer.Name) END AS CustomerName, membershipcard.* from membershipcard left join customer on customer.ID = membershipcard.CustomerID where membershipcard.Status = 1 and membershipcard.CompanyID = ${CompanyID} and membershipcard.CustomerID = ${Body.ID} order by membershipcard.ID desc`);

            response.data = data || []
            response.message = "data fetch sucessfully"
            return res.send(response);
        } catch (err) {
            next(err)
        } finally {
            if (connection) {
                connection.release(); // Always release the connection
                //  connection.destroy();
            }
        }
    },
    getMembershipcardDetailByRefID: async (req, res, next) => {
        let connection;
        try {
            const response = {
                data: null,
                success: true,
                message: ""
            };

            const Body = req.body;
            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;
            const db = req.db;

            if (db.success === false) {
                return res.status(200).json(db);
            }

            connection = await db.getConnection();

            if (_.isEmpty(Body)) {
                return res.status(200).json({
                    success: false,
                    data: null,
                    message: "Invalid Query Data"
                });
            }

            if (!Body.MemberShipRefID) {
                return res.status(200).json({
                    success: false,
                    data: null,
                    message: "MemberShipRefID is required"
                });
            }

            const [data] = await connection.query(
                `
            SELECT
                customer.ID AS CustomerID,
                customer.Idd AS MemberShipRefID,

                CASE
                    WHEN customer.Title IS NULL
                        OR customer.Title = ''
                    THEN customer.Name
                    ELSE CONCAT(customer.Title, ' ', customer.Name)
                END AS CustomerName,

                CASE
                    WHEN customer.MobileNo1 IS NOT NULL
                        AND customer.MobileNo1 <> ''
                    THEN customer.MobileNo1

                    WHEN customer.PhoneNo IS NOT NULL
                        AND customer.PhoneNo <> ''
                    THEN customer.PhoneNo

                    ELSE ''
                END AS Mobile,

                membershipcard.IssueDate,
                membershipcard.ExpiryDate,
                membershipcard.MemberType

            FROM customer

            INNER JOIN membershipcard
                ON membershipcard.CustomerID = customer.ID

            WHERE customer.Idd = ?
                AND customer.CompanyID = ?
                AND customer.Status = 1
                AND membershipcard.Status = 1

            ORDER BY membershipcard.ID DESC
            `,
                [
                    Body.MemberShipRefID,
                    CompanyID
                ]
            );

            response.data = data || [];
            response.message = "Data fetched successfully";

            return res.status(200).send(response);

        } catch (err) {
            next(err);

        } finally {
            if (connection) {
                connection.release();
                //  connection.destroy();
            }
        }
    },
    report: async (req, res, next) => {
        let connection;
        try {
            const response = { data: null, success: true, message: "" }
            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;
            const LoggedOnUser = req.user.ID ? req.user.ID : 0;
            const { Parem } = req.body;
            if (Parem === "" || Parem === undefined || Parem === null) {
                return res.send({ message: "Invalid Query Data" })
            }
            const db = req.db;
            if (db.success === false) {
                return res.status(200).json(db);
            }
            connection = await db.getConnection();

            const [data] = await connection.query(`select CASE WHEN customer.Title IS NULL OR customer.Title = '' THEN customer.Name ELSE CONCAT(customer.Title, ' ', customer.Name) END AS CustomerName, customer.MobileNo1 as MobileNo,  membershipcard.* from membershipcard left join customer on customer.ID = membershipcard.CustomerID where membershipcard.Status = 1 and membershipcard.CompanyID = ${CompanyID}  ${Parem}`);

            response.data = data || []
            response.message = "data fetch sucessfully"
            return res.send(response);
        } catch (err) {
            next(err)
        } finally {
            if (connection) {
                connection.release(); // Always release the connection
                //  connection.destroy();
            }
        }
    },
    newReport: async (req, res, next) => {
        let connection;
        try {
            const response = {
                data: null,
                success: true,
                message: ""
            };

            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;

            const LoggedOnUser = req.user.ID ? req.user.ID : 0;

            const { Parem } = req.body;

            if (
                Parem === "" ||
                Parem === undefined ||
                Parem === null
            ) {
                return res.status(200).send({
                    success: false,
                    data: null,
                    message: "Invalid Query Data"
                });
            }

            const db = req.db;

            if (db.success === false) {
                return res.status(200).json(db);
            }

            connection = await db.getConnection();

            const [data] = await connection.query(
                `
            SELECT
                customer.ID AS CustomerID,

                customer.Idd AS MemberShipRefID,

                CASE
                    WHEN customer.Title IS NULL
                        OR customer.Title = ''
                    THEN customer.Name
                    ELSE CONCAT(
                        customer.Title,
                        ' ',
                        customer.Name
                    )
                END AS CustomerName,

                CASE
                    WHEN customer.MobileNo1 IS NOT NULL
                        AND customer.MobileNo1 <> ''
                    THEN customer.MobileNo1

                    WHEN customer.PhoneNo IS NOT NULL
                        AND customer.PhoneNo <> ''
                    THEN customer.PhoneNo

                    ELSE ''
                END AS Mobile,

                membershipcard.IssueDate,
                membershipcard.ExpiryDate,
                membershipcard.MemberType,

                COALESCE(bill.BillAmount, 0) AS BillAmount,
                COALESCE(bill.BillCount, 0) AS BillCount

            FROM membershipcard

            INNER JOIN customer
                ON customer.ID = membershipcard.CustomerID

            LEFT JOIN (
                SELECT
                    CustomerID,
                    SUM(TotalAmount) AS BillAmount,
                    COUNT(ID) AS BillCount
                FROM billmaster
                WHERE CompanyID = ${CompanyID}
                    AND Status = 1
                GROUP BY CustomerID
            ) AS bill
                ON bill.CustomerID = customer.ID

            WHERE membershipcard.Status = 1
                AND membershipcard.CompanyID = ${CompanyID}

            ${Parem}

            ORDER BY BillAmount DESC
            `
            );

            response.data = data || [];
            response.message = "Data fetched successfully";

            return res.status(200).send(response);

        } catch (err) {
            next(err);

        } finally {
            if (connection) {
                connection.release();
                //  connection.destroy();
            }
        }
    },
    detailedReport: async (req, res, next) => {
        let connection;
        try {
            const response = {
                data: null,
                success: true,
                message: ""
            };

            const CompanyID = req.user.CompanyID ? req.user.CompanyID : 0;

            const { MemberShipRefID } = req.body;

            // Validate MemberShipRefID
            if (
                MemberShipRefID === undefined ||
                MemberShipRefID === null ||
                MemberShipRefID === ""
            ) {
                return res.status(200).send({
                    success: false,
                    data: null,
                    message: "MemberShipRefID is required"
                });
            }

            const db = req.db;

            // Check database
            if (db.success === false) {
                return res.status(200).json(db);
            }

            connection = await db.getConnection();

            /*
             * =========================================================
             * 1. GET CUSTOMER + MEMBERSHIP DETAILS
             * =========================================================
             *
             * MemberShipRefID is stored in customer.Idd
             */
            const [customerData] = await connection.query(
                `
            SELECT
                customer.ID AS CustomerID,
                customer.Idd AS MemberShipRefID,

                CASE
                    WHEN customer.Title IS NULL
                        OR customer.Title = ''
                    THEN customer.Name
                    ELSE CONCAT(
                        customer.Title,
                        ' ',
                        customer.Name
                    )
                END AS CustomerName,

                CASE
                    WHEN customer.MobileNo1 IS NOT NULL
                        AND customer.MobileNo1 <> ''
                    THEN customer.MobileNo1

                    WHEN customer.PhoneNo IS NOT NULL
                        AND customer.PhoneNo <> ''
                    THEN customer.PhoneNo

                    ELSE ''
                END AS Mobile,

                membershipcard.IssueDate,
                membershipcard.ExpiryDate,
                membershipcard.MemberType

            FROM customer

            LEFT JOIN membershipcard
                ON membershipcard.CustomerID = customer.ID
                AND membershipcard.CompanyID = ?
                AND membershipcard.Status = 1

            WHERE customer.Idd = ?
                AND customer.CompanyID = ?

            ORDER BY membershipcard.ID DESC

            LIMIT 1
            `,
                [
                    CompanyID,
                    MemberShipRefID,
                    CompanyID
                ]
            );

            // Member not found
            if (!customerData || customerData.length === 0) {
                return res.status(200).send({
                    success: false,
                    data: null,
                    message: "MemberShipRefID not found"
                });
            }

            const membership = customerData[0];

            /*
             * =========================================================
             * 2. GET ALL BILLS
             * =========================================================
             *
             * Bills are directly filtered using:
             *
             * billmaster.MemberShipRefID
             *
             * Each bill can have a different CustomerID.
             */
            const [bills] = await connection.query(
                `
            SELECT
                customer.Idd,
                billmaster.CustomerID,
                billmaster.MemberShipRefID,

                CASE
                    WHEN customer.Title IS NULL
                        OR customer.Title = ''
                    THEN customer.Name
                    ELSE CONCAT(
                        customer.Title,
                        ' ',
                        customer.Name
                    )
                END AS Name,

                CASE
                    WHEN customer.MobileNo1 IS NOT NULL
                        AND customer.MobileNo1 <> ''
                    THEN customer.MobileNo1

                    WHEN customer.PhoneNo IS NOT NULL
                        AND customer.PhoneNo <> ''
                    THEN customer.PhoneNo

                    ELSE ''
                END AS Mobile,

                billmaster.ShopID,

                CASE
                    WHEN shop.Name IS NULL
                        AND shop.AreaName IS NULL
                    THEN ''

                    WHEN shop.AreaName IS NULL
                        OR shop.AreaName = ''
                    THEN shop.Name

                    WHEN shop.Name IS NULL
                        OR shop.Name = ''
                    THEN shop.AreaName

                    ELSE CONCAT(
                        shop.Name,
                        ' (',
                        shop.AreaName,
                        ')'
                    )
                END AS ShopName,

                billmaster.BillDate,
                billmaster.DeliveryDate,
                billmaster.PaymentStatus,
                billmaster.InvoiceNo,
                billmaster.TotalAmount AS BillAmount

            FROM billmaster

            LEFT JOIN customer
                ON customer.ID = billmaster.CustomerID
                AND customer.CompanyID = billmaster.CompanyID

            LEFT JOIN shop
                ON shop.ID = billmaster.ShopID

            WHERE billmaster.MemberShipRefID = ?
                AND billmaster.CompanyID = ?
                AND billmaster.Status = 1

            ORDER BY
                billmaster.BillDate DESC,
                billmaster.ID DESC
            `,
                [
                    MemberShipRefID,
                    CompanyID
                ]
            );

            /*
             * =========================================================
             * 3. FINAL RESPONSE
             * =========================================================
             */


            const TotalBillAmount = (bills || []).reduce((total, bill) => {
                return total + (Number(bill.BillAmount) || 0);
            }, 0);

            response.data = {
                CustomerID: membership.CustomerID,
                MemberShipRefID: membership.MemberShipRefID,
                CustomerName: membership.CustomerName,
                Mobile: membership.Mobile,
                IssueDate: membership.IssueDate,
                ExpiryDate: membership.ExpiryDate,
                MemberType: membership.MemberType,
                TotalBillAmount: TotalBillAmount,
                Bills: bills || []
            };

            response.message = "Detailed report fetched successfully";

            return res.status(200).send(response);

        } catch (err) {
            next(err);

        } finally {
            if (connection) {
                connection.release();
            }
        }
    },

}
