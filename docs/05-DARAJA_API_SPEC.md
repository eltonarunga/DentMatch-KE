# Daraja API Integration Spec for DentMatch KE

**Objective**: Allow dental clinics to hold locum shift compensation in Safaricom Lipa Na M-Pesa escrow and release funds upon shift completion.

## Flow Choice: Lipa Na M-Pesa Online (STK Push)
STK Push minimizes mobile friction: the clinic enters an M-Pesa number (`+254 7XX / 01XX`), confirms the PIN prompt on their handset, and receives an `MpesaReceiptNumber`.

## Implemented API Endpoints (`server.ts`)
1. **Initiate STK Push (`POST /api/mpesa/stkpush`)** *(Auth Required: `clinic`)*
   - Validates Kenyan phone number and positive KES `amount`.
   - Records a tracked `MpesaTransactionRecord` (`Pending`) keyed by `CheckoutRequestID`.
   - Returns `MerchantRequestID`, `CheckoutRequestID`, `ResponseCode: "0"`, and `CustomerMessage`.

2. **Query Transaction Status (`GET /api/mpesa/query/:checkoutRequestId`)** *(Auth Required: `clinic`, Owner Only)*
   - Verifies transaction ownership.
   - In simulation mode (when `SAFARICOM_CONSUMER_KEY` is unset), completes `Pending` transactions with a generated `mpesaReceiptNumber` (`SLK...`).

3. **Daraja Webhook Callback (`POST /api/mpesa/callback`)**
   - Receives Safaricom `Body.stkCallback` payloads.
   - On `ResultCode === 0`, updates the tracked transaction to `Completed` and stores `MpesaReceiptNumber`; otherwise marks `Failed`.

4. **Offer Escrow Lifecycle**
   - **Creation (`POST /api/offers`)**: Verifies `mpesaCheckoutRequestId` is `Completed` before setting `escrowStatus: "Holding"`.
   - **Acceptance (`PATCH /api/offers/:id/status` -> `"Accepted"`)**: Keeps `escrowStatus: "Holding"` until the shift is performed.
   - **Decline (`PATCH /api/offers/:id/status` -> `"Declined"`)**: Transitions `"Holding"` escrow to `"Refunded"`.
   - **Shift Completion (`POST /api/offers/:id/release-escrow`)**: Clinic releases `"Holding"` funds to `"Released"`.

## Sandbox Credentials (`.env.example`)
- `SAFARICOM_SHORTCODE`: set from environment (sandbox shortcodes are issued in the Daraja portal)
- `SAFARICOM_PASSKEY`: set from environment. Use a placeholder such as `replace-with-daraja-passkey` in docs and examples.
- `SAFARICOM_CALLBACK_URL`: `https://<your-domain>/api/mpesa/callback`
- `SAFARICOM_CALLBACK_TOKEN`: shared secret required on production callbacks
