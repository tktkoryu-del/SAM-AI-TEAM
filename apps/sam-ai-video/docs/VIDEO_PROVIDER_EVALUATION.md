# SAM AI VIDEO — Video provider evaluation
**Checked:** 2026-11-27  
**Purpose:** select a generation API without activating paid usage.

## Evidence-based shortlist

| Provider / route | Published price evidence | Integration notes | Current decision |
|---|---:|---|---|
| Runway Dev model gateway | One credit = $0.01. Published examples include Gen-4.5 at $0.12/s; Seedance 2.5 at $0.20/s (480p), $0.30/s (720p), $0.68/s (1080p). | One API project can expose multiple model endpoints and list model capabilities/rates. API calls consume prepaid credits. | Preferred technical candidate for a unified multi-model adapter, but not enabled: connected developer account currently has no owned API projects. |
| fal Model APIs | Billing is per successful output (including per-second video); server errors and queue waiting are not charged. Public pricing page lists MiniMax H3 Max Turbo at $0.025/s and Kling v3 Pro at $0.14/s. | Per-model endpoint and billing units vary. Need validate the exact model endpoint, output settings, and Arabic audio/lip-sync capability separately. | Strong alternative for cost-focused model-by-model routing. |
| Kling direct API | Kling's developer page lists API packages and supports text/image-to-video, avatar, lip sync and audio workflows. Current listed prepaid packages shown on page start at $300 for one unit family and $500 for another; confirm package/model mapping before any purchase. | Feature coverage is attractive, but upfront package requirements may be unsuitable for a zero-capital MVP. | Do not select as initial provider until minimum commitment and account eligibility are confirmed. |

## Cost examples (illustrative, not a quote)
- 5 seconds at $0.12/s = $0.60 (Runway Dev Gen-4.5 published rate).
- 5 seconds at $0.025/s = $0.125 (fal MiniMax H3 Max Turbo published rate).
- 5 seconds at $0.14/s = $0.70 (fal Kling v3 Pro published rate).

Actual bills may vary by model, resolution, audio, references, minimum charges, taxes, currency conversion, and provider price changes. Do not set customer credit prices from these figures alone.

## Recommendation
1. Keep the provider behind a server-side adapter; never expose API keys in browser code.
2. Start with a single low-cost text-to-video endpoint, short output duration, one resolution, and a strict server-side cost ceiling.
3. Before charging users, run a small explicitly approved paid test and measure successful, failed, retried, and moderated jobs.
4. Add image-to-video, Arabic speech, lip-sync, and character animation only after each capability is verified against real endpoint documentation and sample outputs.
5. Implement an internal ledger with reservation -> provider job -> settlement/refund; never trust client-supplied credit balances.

## Account check performed
The connected Runway Dev account was inspected read-only. The account has **zero owned Public API projects**, so there is no project ID or balance to inspect and no generation can be submitted through that account at this time. No project was created and no credits were purchased.

## Sources
- Runway Dev pricing: https://dev.runwayml.com/pricing
- Runway Dev pricing guide: https://docs.dev.runwayml.com/guides/pricing/
- fal pricing: https://fal.ai/pricing
- fal billing documentation: https://fal.ai/docs/documentation/model-apis/pricing
- Kling API pricing: https://kling.ai/dev/pricing
