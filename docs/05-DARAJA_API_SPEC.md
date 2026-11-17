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
- `SAFARICOM_SHORTCODE`: `174379`
- `SAFARICOM_PASSKEY`: `bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919`
- `SAFARICOM_CALLBACK_URL`: `https://<your-domain>/api/mpesa/callback`
