# Workspace persistence test checklist

The workspace stores prompt drafts in the current browser's localStorage under `sam-ai-video.projects.v1`.

Manual browser checks required before release:
1. Save a non-empty prompt from the studio; confirm a success message.
2. Open `projects.html`; confirm the saved prompt appears.
3. Refresh the page; confirm the draft remains.
4. Edit a draft and confirm the updated text remains after refresh.
5. Delete a draft and confirm it is removed after refresh.
6. Open the dashboard and confirm the local draft count matches.
7. Test with localStorage disabled/full; confirm a clear failure message.
8. Verify on a second browser/device that drafts do not sync (expected until backend storage exists).

Limitations:
- Drafts are local to one browser profile and device; they are not account-bound or cloud-backed.
- Only the prompt and basic settings/image filename are saved. The uploaded image bytes are not stored.
- Do not store secrets, private documents, or sensitive personal information in these drafts.
