const express = require('express');
const router = express.Router();
const crypto = require('node:crypto');
const { getPayFast, createPaymentUrl } = require('./payfast');

const orders = new Map();

router.post('/create-payment', async (req, res) => {
    try {
        const total = Number(req.body.total);
        const orderId = `EA-${Date.now().toString().slice(-10)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

        orders.set(orderId, {
            amount: total,
            status: 'pending',
            customer: req.body.customer || {},
            items: Array.isArray(req.body.items) ? req.body.items : [],
            updatedAt: new Date().toISOString(),
        });

        const paymentUrl = await createPaymentUrl({
            orderId,
            total,
            itemName: 'Effata Atelier Order',
            nameFirst: req.body.customer?.firstName,
            nameLast: req.body.customer?.lastName,
            emailAddress: req.body.customer?.email,
            phone: req.body.customer?.phone,
        });

        res.json({ orderId, paymentUrl });
    } catch (error) {
        console.error('PayFast create-payment error:', error);
        res.status(400).json({ error: error.message });
    }
});

router.post('/notify', async (req, res) => {
    try {
        const payfast = await getPayFast();
        const result = await payfast.itn.verify(req.body, req.ip);

        if (!result.valid) {
            return res.status(400).send(result.error);
        }

        const order = orders.get(req.body.m_payment_id);

        if (!order) {
            return res.status(404).send('Unknown order');
        }

        if (Math.abs(Number(req.body.amount_gross) - order.amount) > 0.01) {
            return res.status(400).send('Amount mismatch');
        }

        order.status = payfast.itn.isComplete(req.body) ? 'paid' : req.body.payment_status;
        order.updatedAt = new Date().toISOString();
        orders.set(req.body.m_payment_id, order);

        res.send('OK');
    } catch (error) {
        console.error('PayFast ITN error:', error);
        res.status(500).send('ITN validation failed');
    }
});

router.get('/status/:orderId', (req, res) => {
    const order = orders.get(req.params.orderId);

    if (!order) {
        return res.status(404).json({ error: 'Order not found' });
    }

    res.json({
        orderId: req.params.orderId,
        status: order.status,
        amount: order.amount,
        updatedAt: order.updatedAt,
    });
});

module.exports = router;