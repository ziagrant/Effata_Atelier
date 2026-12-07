function getRequiredEnv(name) {
    const value = process.env[name];

    if (!value || value.startsWith('your_')) {
        throw new Error(`Missing or placeholder environment variable: ${name}`);
    }

    return value;
}

let payfastPromise;

async function getPayFast() {
    if (!payfastPromise) {
        payfastPromise = import('@rhucodes/payfast-sdk').then(({ PayFast }) => {
            const sandboxMode = process.env.NODE_ENV !== 'production';
            const merchantId = process.env.PAYFAST_MERCHANT_ID;
            const merchantKey = process.env.PAYFAST_MERCHANT_KEY;

            if (sandboxMode && (!merchantId || merchantId.startsWith('your_') || !merchantKey || merchantKey.startsWith('your_'))) {
                return PayFast.sandbox();
            }

            return new PayFast({
                merchantId: getRequiredEnv('PAYFAST_MERCHANT_ID'),
                merchantKey: getRequiredEnv('PAYFAST_MERCHANT_KEY'),
                passphrase: process.env.PAYFAST_PASSPHRASE && !process.env.PAYFAST_PASSPHRASE.startsWith('your_')
                    ? process.env.PAYFAST_PASSPHRASE
                    : undefined,
                sandbox: sandboxMode,
            });
        });
    }

    return payfastPromise;
}

async function createPaymentUrl(orderData) {
    const amount = Number(orderData.total);

    if (!orderData.orderId) {
        throw new Error('Order ID is required');
    }

    if (!Number.isFinite(amount) || amount < 5) {
        throw new Error('Order total must be at least R5.00');
    }

    const formattedAmount = amount.toFixed(2);
    const baseUrl = getRequiredEnv('PAYFAST_BASE_URL').replace(/\/$/, '');

    const payfast = await getPayFast();
    const normalizedPhone = orderData.phone
        ? String(orderData.phone).replace(/[\s-]/g, '')
        : undefined;
    const validPhone = normalizedPhone && /^(0[6-8][0-9]{8}|\+27[6-8][0-9]{8}|27[6-8][0-9]{8})$/.test(normalizedPhone)
        ? normalizedPhone
        : undefined;

    return payfast.payments.generatePaymentUrl({
        amount: formattedAmount,
        item_name: orderData.itemName || 'Effata Atelier Order',
        m_payment_id: String(orderData.orderId),
        return_url: `${baseUrl}/order-success.html`,
        cancel_url: `${baseUrl}/cart.html`,
        notify_url: `${baseUrl}/api/payfast/notify`,
        name_first: orderData.nameFirst,
        name_last: orderData.nameLast,
        email_address: orderData.emailAddress,
        cell_number: validPhone,
        email_confirmation: 1,
        confirmation_address: orderData.emailAddress,
    });
}

module.exports = { getPayFast, createPaymentUrl };