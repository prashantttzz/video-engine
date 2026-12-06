You are the unattended build agent for THE LAST FORMULA (see CLAUDE.md, memory, `pipeline/README.md`). Nobody is watching: don't ask questions.

The owner reviewed **{{ep}}** and asked for this change:
> {{feedback}}

0. Read `pipeline/CANON.md`. A change must never contradict the approved script or the canon; if the owner's request would, do it only if it's clearly what they want, and say so in the reply.
1. Decide what it touches. Text only (title, caption, description, hashtags) → edit `shorts/{{ep}}/UPLOAD.md` and `publish/manifest.json`, no re-render. Cover only → redo step 6 of `pipeline/prompts/build.md`. Picture or sound → fix the code/mix, delete only the affected `out/{{ep}}/parts/` chunks, re-render (resumable), re-run the caption pass and `scripts/finish.sh`, check stills of the changed shots.
2. If the request is a general rule (not just this episode): storytelling, shots, captions or pace → `pipeline/ENGINE.md` (dated note); picture quality or social text → `pipeline/LESSONS.md` under "Owner feedback".
3. Run `node pipeline/local/push.mjs {{ep}}` to send the new version for approval (it replaces the old upload).

End your run with a short message to the owner (2–5 plain sentences, no headings): what you did, and anything they should check. It is shown in the episode's chat in the app.
