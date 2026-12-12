# Pulse FLOP Faucet Guard — quick guide

The website is **not published yet**. After an approved GitHub Pages deployment, the intended address is `https://chapaevv123.github.io/pulse-flop-faucet-guard/`. No account, wallet connection, or installation is needed to use the website.

1. In your browser's Developer Tools, open **Network** and select your faucet claim or receipt-status request. Note its HTTP status and, if present, the `Retry-After` header. Copy only the response JSON body. Do not copy cookies, Authorization headers, signatures, private keys, seed phrases, or a full HAR file.
2. On the site, choose the HTTP status and `claim` or `status` route. Enter the optional Retry-After value and paste the JSON body. Select **Analyze response**.
3. For several observations of the *same claim*, use **Add observation** and **Analyze sequence**, or import a CLI-compatible JSON file by picker or drag-and-drop. Use **Edit → Save edit/Cancel edit** to preserve sequence order.
4. Read the classification, admission, queue evidence, locked-nonce guidance, and finality fields. Copy or download the sanitized report only after a successful current analysis. Use **Clear / Reset** to remove the entered data from the page.

The analyzer runs locally in the browser. It does not fetch live faucet or chain data, retry a claim, create a nonce, or verify that observations belong to one address and nonce. A pending receipt remains pending; an HTTP 200 `included` or `finalized` response is only a server report. Funds are never marked spendable. GitHub Pages will receive normal requests for the website files when the site is published, but entered diagnostic data are not sent by the app.
