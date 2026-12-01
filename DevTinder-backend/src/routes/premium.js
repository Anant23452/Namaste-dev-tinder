const express = require("express");
const { userAuth } = require("../middlewares/auth");
const getRazorpayInstance = require("../utils/razorpay");
const Payment = require("../models/payment");
const paymentRouter = express.Router();

// This course snapshot creates a fixed-price order; it does not activate membership.
paymentRouter.post("/payment/create", userAuth, async (req, res) => {
  try {
    const order = await getRazorpayInstance().orders.create({
      amount: 500 * 100,
      currency: "INR",
      receipt: "receipt_" + Date.now(),
      notes: { membershipType: "premium" },
    });
    const payment = new Payment({
      userId: req.user._id,
      orderId: order.id,
      status: order.status,
      amount: order.amount,
      currency: order.currency,
      receipt: order.receipt,
      notes: order.notes,
    });
    await payment.save();
    res.json(order);
  } catch (error) {
    const status = error.status === 503 ? 503 : 500;
    res.status(status).json({
      msg: status === 503 ? error.message : "Unable to create a payment order.",
    });
  }
});

module.exports = paymentRouter;
