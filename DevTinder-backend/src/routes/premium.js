const express = require("express");
const { userAuth } = require("../middlewares/auth");
const payementRoute = express.Router();
const razorpayInstance = require("../utils/razorpay")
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

        console.log(order)
        //return back my order to json
        res.json(order)

    } catch (err) {
        return res.status(500).json({ msg: err.message })

    }
})














module.exports = payementRoute