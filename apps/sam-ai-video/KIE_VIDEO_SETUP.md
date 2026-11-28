# KIE Seedance 2.0 Mini — SAM free-trial setup

SAM calls KIE server-to-server. Customers stay inside the SAM studio and receive the finished MP4 in their SAM project library.

## Free-trial mode (no paid generation)

KIE currently advertises 80 free test credits for new accounts. The selected model is `bytedance/seedance-2-mini` at 480p. KIE's published no-reference rate is 3.8 credits/second, so a 5-second test is approximately 19 credits. Four 5-second tests are approximately 76 credits.

The code enforces a deliberately small trial:
- exactly 5 seconds per generation
- 480p output
- at most 4 queued/running/succeeded trial jobs across the SAM service
- zero SAM wallet points reserved in this free-trial mode
- no paid fallback if the KIE free balance is exhausted; KIE should reject the request and SAM shows the service unavailable
- no KIE top-up, card, subscription, or paid billing action is performed by SAM

The free-credit amount is provider/account dependent and can change. Verify the actual balance in the KIE dashboard before testing. Do not add a payment method or top up for this trial.

## Owner setup

1. Create a KIE account at https://kie.ai/.
2. Create an API key at https://kie.ai/api-key.
3. In the Render service environment for SAM staging, add:
   - `KIE_API_KEY`: the API key (secret; never place it in browser code, source control, or a customer-facing page).
   - `VIDEO_PROVIDER=kie`
   - `KIE_FREE_TRIAL_ONLY=true`
4. Leave all paid approval flags unset/false:
   - `KIE_VIDEO_ENABLED`
   - `KIE_VIDEO_BILLING_APPROVED`
   - `VIDEO_GENERATION_ENABLED`
   - `VIDEO_GENERATION_BILLING_APPROVED`

After the service restarts, `/api/config` reports KIE readiness without revealing the API key. A real API smoke test consumes KIE's free trial credits, so do not run it until the owner confirms the new account's free balance is visible.

## Official API docs

- Model: https://docs.kie.ai/market/bytedance/seedance-2-mini
- Task status: https://docs.kie.ai/market/common/get-task-detail
- API key: https://kie.ai/api-key
