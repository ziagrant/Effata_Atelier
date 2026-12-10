"use strict";


document.addEventListener(
    "DOMContentLoaded",
    initialiseCheckout
);


function initialiseCheckout() {

    const checkoutForm =
        document.getElementById(
            "checkout-form"
        );


    const itemsContainer =
        document.getElementById(
            "checkout-items"
        );


    const totalElement =
        document.getElementById(
            "checkout-total"
        );


    const cart =
        getCheckoutCart();


    /* =====================================
       EMPTY CART
    ===================================== */

    if (cart.length === 0) {

        window.location.replace(
            "cart.html"
        );

        return;

    }


    /* =====================================
       SHOW PRODUCTS
    ===================================== */

    if (itemsContainer) {

        itemsContainer.innerHTML =
            cart
                .map(
                    function (item) {

                        const price =
                            Number(item.price) || 0;


                        const quantity =
                            Number(item.quantity) || 1;


                        const total =
                            price * quantity;


                        return `

                            <div class="summary-item">

                                <div>

                                    <strong>

                                        ${escapeCheckoutText(
                                            item.name
                                        )}

                                    </strong>

                                    <br>

                                    <small>

                                        Design:
                                        ${escapeCheckoutText(
                                            item.designName ||
                                            "Selected design"
                                        )}

                                        × ${quantity}

                                    </small>

                                </div>


                                <span>

                                    ${formatCheckoutPrice(
                                        total
                                    )}

                                </span>

                            </div>

                        `;

                    }
                )
                .join("");

    }


    const productTotal =
        calculateCheckoutTotal(
            cart
        );


    if (totalElement) {

        totalElement.textContent =
            formatCheckoutPrice(
                productTotal
            );

    }


    /* =====================================
       SUBMIT ORDER
    ===================================== */

    if (!checkoutForm) {
        return;
    }


    checkoutForm.addEventListener(
        "submit",
        function (event) {

            event.preventDefault();


            if (
                !checkoutForm.checkValidity()
            ) {

                checkoutForm.reportValidity();

                return;

            }


            const submitButton =
                checkoutForm.querySelector('[type="submit"]');


            if (submitButton) {

                submitButton.disabled = true;
                submitButton.textContent = "Preparing Payment...";

            }


            const formData =
                new FormData(checkoutForm);


            fetch("/api/payfast/create-payment", {

                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({

                    total: productTotal,

                    items: cart,

                    customer: {

                        firstName:
                            formData.get("firstName"),

                        lastName:
                            formData.get("lastName"),

                        email:
                            formData.get("email"),

                        phone:
                            formData.get("phone")

                    }

                })

            })
                .then(function (response) {

                    return response.text().then(function (text) {
                        let body;

                        try {
                            body = text ? JSON.parse(text) : {};
                        } catch {
                            throw new Error(
                                response.ok
                                    ? "The payment server returned an invalid response."
                                    : `Unable to start payment (HTTP ${response.status}).`
                            );
                        }

                        if (!response.ok) {
                            throw new Error(
                                body.error ||
                                `Unable to start payment (HTTP ${response.status}).`
                            );
                        }

                        if (!body.orderId || !body.paymentUrl) {
                            throw new Error(
                                "The payment server returned an incomplete response. Please try again."
                            );
                        }

                        return body;

                })
                .then(function (body) {

                    sessionStorage.setItem(
                        "effataLastOrder",
                        JSON.stringify({

                            reference:
                                body.orderId,

                            productTotal:
                                productTotal,

                            status:
                                "pending"

                        })
                    );

                    window.location.href = body.paymentUrl;

                })
                .catch(function (error) {

                    window.alert(error.message);

                    if (submitButton) {

                        submitButton.disabled = false;
                        submitButton.textContent =
                            "Proceed To PayFast";

                    }

                });

        }
    );

}


/* =========================================
   GET CART
========================================= */

function getCheckoutCart() {

    if (
        window.EffataCart &&
        typeof window.EffataCart.read ===
            "function"
    ) {

        return window.EffataCart.read();

    }


    try {

        const saved =
            localStorage.getItem(
                "effataAtelierCart"
            );


        const parsed =
            saved
                ? JSON.parse(saved)
                : [];


        return Array.isArray(parsed)
            ? parsed
            : [];

    } catch (error) {

        return [];

    }

}


/* =========================================
   SAVE CART
========================================= */

function saveCheckoutCart(cart) {

    if (
        window.EffataCart &&
        typeof window.EffataCart.write ===
            "function"
    ) {

        window.EffataCart.write(
            cart
        );

        return;

    }


    localStorage.setItem(
        "effataAtelierCart",
        JSON.stringify(cart)
    );

}


/* =========================================
   TOTAL
========================================= */

function calculateCheckoutTotal(cart) {

    return cart.reduce(
        function (total, item) {

            return (
                total +
                (Number(item.price) || 0) *
                (Number(item.quantity) || 0)
            );

        },
        0
    );

}


/* =========================================
   UTILITIES
========================================= */

function formatCheckoutPrice(value) {

    return `R${Number(value).toFixed(2)}`;

}


function escapeCheckoutText(value) {

    const element =
        document.createElement("div");


    element.textContent =
        String(value || "");


    return element.innerHTML;

}