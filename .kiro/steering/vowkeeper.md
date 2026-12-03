# The Vowkeeper (a NEW feature, it does not exist yet in this project)

A vow is a sentence in answers 1 to 3 where the person promises a future action. Promises are the knowledge most easily lost when someone leaves, so the next person must inherit them.

Detection (simple keyword rules, no AI): a sentence is a vow if it contains "I will", "I'll", "we will", "promise", "promised", "vow", "vowed", or "by" followed by a weekday or "tomorrow".

Vows: "I promised Meena the totals by Friday." / "I will send the handover notes by Monday."

Not vows: "Bank file upload is pending." / "Sent the totals yesterday."

Behavior:

1. While the user types, when a new vow is detected, the Vowkeeper (a ghost holding a scroll) peeks down from the top and asks: keep it or release it?

2. Leaving Chapter 3 with an unresolved vow is blocked. The Vowkeeper peeks again and the user must choose.

3. "Keep my vow" marks it kept. "Release it" marks it released, as an explicit choice by the user. Either way it is resolved and never listed again.

4. The final gate test stays shut (cobwebs and guard ghosts) while any vow is unresolved, and opens once every vow is resolved and all four answers are filled.

5. The final summary lists each vow as kept or released.

Storage: resolved vows are saved per app, under that app's own localStorage prefix.

Honesty: this is keyword detection and can miss or misflag promises. The UI and the write-up must say so.
