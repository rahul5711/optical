const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const axios = require('axios');

let qrCodeImage = '';
let clientReady = false;

// WhatsApp Client
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu',
            '--no-first-run',
            '--no-zygote',
            '--single-process'
        ]
    }
});

// Generate QR
client.on('qr', async (qr) => {
    try {
        console.log('QR RECEIVED');
        qrCodeImage = await qrcode.toDataURL(qr);
    } catch (err) {
        console.log('QR Error:', err);
    }
});

// Ready
client.on('ready', () => {
    console.log('WhatsApp Client Ready!');
    clientReady = true;
    qrCodeImage = ''; // clear QR after login
});

// Handle Disconnect
client.on('disconnected', (reason) => {
    console.log('Client disconnected:', reason);
    clientReady = false;
});

// Handle Auth Failure
client.on('auth_failure', (msg) => {
    console.error('Auth failure:', msg);
    clientReady = false;
});

// Prevent Crash
process.on('unhandledRejection', err => {
    console.log('Unhandled Rejection:', err.message);
});

// Initialize
client.initialize();

module.exports = {
    qr: async (req, res, next) => {
        try {
            if (clientReady) {
                return res.send({
                    success: false,
                    message: 'Already Connected'
                });
            }

            if (!qrCodeImage) {
                return res.send({
                    success: false,
                    message: 'QR not generated yet, please wait...'
                });
            }

            return res.send({
                success: true,
                qr: qrCodeImage
            });

        } catch (error) {
            next(error);
        }
    },
    sendMessage: async (req, res, next) => {
        try {
            const { number, message } = req.body;

            if (!number || !message) {
                return res.status(200).send({
                    success: false,
                    message: 'Number and message are required'
                });
            }

            // 🔴 MAIN CHECK
            if (!clientReady) {
                return res.status(200).send({
                    success: false,
                    message: 'WhatsApp session expired. Please scan QR again.'
                });
            }

            // Format number safely
            const chatId = number.includes('@c.us') ? number : number + '@c.us';

            // Extra safety (prevents crash after logout)
            const state = await client.getState().catch(() => null);

            if (!state || state !== 'CONNECTED') {
                clientReady = false;

                return res.status(200).send({
                    success: false,
                    message: 'WhatsApp not connected. Please reconnect.'
                });
            }

            await client.sendMessage(chatId, message);

            return res.send({
                success: true,
                message: 'Message sent successfully'
            });

        } catch (error) {
            console.log('Send Message Error:', error.message);

            return res.status(200).send({
                success: false,
                message: 'Failed to send message. WhatsApp may be disconnected.'
            });
        }
    },
    sendPDFFromURL: async (req, res, next) => {
        try {
            const { number, fileUrl, fileName } = req.body;

            if (!number || !fileUrl) {
                return res.status(400).send({
                    success: false,
                    message: 'Number and fileUrl are required'
                });
            }

            if (!clientReady) {
                return res.status(401).send({
                    success: false,
                    message: 'WhatsApp not connected'
                });
            }

            const chatId = number.includes('@c.us')
                ? number
                : number + '@c.us';

            // 🔽 Download PDF properly
            const response = await axios.get(fileUrl, {
                responseType: 'arraybuffer'
            });

            // ✅ Validate it's actually PDF
            const contentType = response.headers['content-type'];
            if (!contentType || !contentType.includes('pdf')) {
                return res.status(400).send({
                    success: false,
                    message: 'URL does not return a valid PDF'
                });
            }

            const media = new MessageMedia(
                'application/pdf',
                Buffer.from(response.data).toString('base64'),
                fileName || 'file.pdf'
            );

            await client.sendMessage(chatId, media, {
                caption: fileName || 'Here is your PDF 📄'
            });

            return res.send({
                success: true,
                message: 'PDF sent successfully'
            });

        } catch (error) {
            console.log('PDF Send Error:', error.message);

            return res.status(500).send({
                success: false,
                message: 'Failed to send valid PDF'
            });
        }
    }
};