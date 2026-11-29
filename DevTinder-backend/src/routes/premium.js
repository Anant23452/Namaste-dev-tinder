const express = require("express");
const { userAuth } = require("../middlewares/auth");
const payementRoute = express.Router();
const razorpayInstance = require("../utils/razorpay")
const Payment = require("../models/payment")
payementRoute.post("/payment/create", userAuth, async (req, res) => {
    try {
        const order = await razorpayInstance.orders.create({
            amount: 500 * 100,
            currency: "INR",
            receipt: "receipt_" + Date.now(),
            notes: {
                membershipType: "premium"
            }
        })
        //save data to database 
        const payment = new Payment({
            userId:req.user._id,
            orderId:order.id,
            status:order.status,
            amount:order.amount,
            currency:order.currency,
            receipt:order.receipt,
            notes:order.notes,



        })
        const savedPayment= await payment.save();
        console.log(...savedPayment.toJSON())
        //return back my order to json
        res.json(order)

    } catch (err) {
        return res.status(500).json({ msg: err.message })

    }
})














module.exports = payementRoute