const Client = require('../models/Client');
const Site = require('../models/Site');
const Job = require('../models/Job');
const Attendance = require('../models/Attendance');
const Payment = require('../models/Payment');
const PaymentAllocation = require('../models/PaymentAllocation');
const MpesaTransaction = require('../models/MpesaTransaction');
const JobDocument = require('../models/JobDocument');
const Transport = require('../models/Transport');
const HistoricalRecord = require('../models/HistoricalRecord');
const Settings = require('../models/Settings');
const Expense = require('../models/Expense');
const OtherIncome = require('../models/OtherIncome');
const Casual = require('../models/Casual');
const CasualWork = require('../models/CasualWork');
const CasualPay = require('../models/CasualPay');

exports.exportAll = async (req, res) => {
  try {
    const owner = req.user.id;

    const [clients, sites, jobs, attendance, payments, allocations, mpesa, documents, transport, historical, settings, expenses, income, casuals, casualWork, casualPay] =
      await Promise.all([
        Client.find({ owner }).lean(),
        Site.find({ owner }).lean(),
        Job.find({ owner }).lean(),
        Attendance.find({ owner }).lean(),
        Payment.find({ owner }).lean(),
        PaymentAllocation.find({ owner }).lean(),
        MpesaTransaction.find({ owner }).lean(),
        JobDocument.find({ owner }).lean(),
        Transport.find({ owner }).lean(),
        HistoricalRecord.find({ owner }).lean(),
        Settings.findOne({ owner }).lean(),
        Expense.find({ owner }).lean(),
        OtherIncome.find({ owner }).lean(),
        Casual.find({ owner }).lean(),
        CasualWork.find({ owner }).lean(),
        CasualPay.find({ owner }).lean(),
      ]);

    res.json({
      exportedAt: new Date().toISOString(),
      version: 2,
      data: { clients, sites, jobs, attendance, payments, allocations, mpesa, documents, transport, historical, settings, expenses, income, casuals, casualWork, casualPay },
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to export data', error: err.message });
  }
};