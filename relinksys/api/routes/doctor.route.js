const express = require('express')
const router = express.Router()
const Controller = require('../controllers/doctor.controller')
const { verifyAccessTokenAdmin } = require('../helpers/jwt_helper');
const { dbConnection } = require('../helpers/helper_function')



router.post('/save', verifyAccessTokenAdmin, dbConnection, Controller.save)
router.post('/list', verifyAccessTokenAdmin, dbConnection, Controller.list)
router.get('/dropdownlist', verifyAccessTokenAdmin, dbConnection, Controller.dropdownlist)
router.post('/delete',verifyAccessTokenAdmin, dbConnection, Controller.delete)
router.post('/getDoctorById',verifyAccessTokenAdmin, dbConnection, Controller.getDoctorById)
router.post('/update',verifyAccessTokenAdmin, dbConnection, Controller.update)

// Regex search

router.post('/searchByFeild',verifyAccessTokenAdmin, dbConnection, Controller.searchByFeild)



module.exports = router