let razorpayScriptPromise = null;

export function loadRazorpayCheckoutScript() {
    if (typeof window !== 'undefined' && typeof window.Razorpay === 'function') {
        return Promise.resolve(true);
    }

    if (razorpayScriptPromise) {
        return razorpayScriptPromise;
    }

    razorpayScriptPromise = new Promise((resolve, reject) => {
        const existing = document.querySelector(
            'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
        );
        if (existing) {
            existing.addEventListener('load', () => resolve(true), { once: true });
            existing.addEventListener(
                'error',
                () => {
                    razorpayScriptPromise = null;
                    reject(new Error('Failed to load Razorpay Checkout SDK.'));
                },
                { once: true }
            );
            return;
        }

        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        script.onload = () => resolve(true);
        script.onerror = () => {
            razorpayScriptPromise = null;
            reject(
                new Error(
                    'Unable to load Razorpay Checkout. Please check your network connection and retry.'
                )
            );
        };
        document.body.appendChild(script);
    });

    return razorpayScriptPromise;
}
