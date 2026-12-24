# Spec: Recallo v1

Terms in capitals (Text, Word, Reminder and so on) are defined in `GLOSSARY.md`. Decisions marked **(assumed)** are defaults chosen to fill a gap and may be revisited.

## Problem Statement

A Korean speaker learning English meets unknown words both in writing they study and while using other programs. There is no single place to keep those words with the Korean meaning that applied, an example and common combinations, or to go back to them by date or by the writing they came from. Stopping to look up and file a word interrupts whatever they were doing, so words get lost.

## Solution

A Windows desktop app that stays in the tray. One hotkey saves the selected writing as a Text; another opens a tiny popup for adding a Word. In the main window the user reads a Text, marks unknown words, and clicks Highlights to see Details in a right sidebar. A local AI model fills in Details while the main window is open. The user Reviews Words in a plain list with the Korean hidden until clicked, and sees a small Reminder of Words they have not Opened for a long time.

## User Stories

### Saving Texts

1. As a learner, I want to select writing in any program and press a hotkey to save it as a Text, so that I don't have to copy and paste it myself.
2. As a learner, I want a brief notification when a Text is saved, so that I know it worked without leaving my current program.
3. As a learner, I want to be told when the hotkey found no selected text, so that I don't think something was saved.
4. As a learner, I want my previous clipboard contents to survive the hotkey, so that saving a Text doesn't disrupt my work.
5. As a learner, I want a new Text titled with its first line and dated today, so that I can find it without filling in a form.
6. As a learner, I want to rename a Text, so that its title is meaningful.
7. As a learner, I want to paste a Text directly into the main window, so that I can add one without the hotkey.
8. As a learner, I want to see my Texts with their dates, so that I can return to an earlier one.
9. As a learner, I want to delete a Text without losing its Words, so that tidying up never costs me vocabulary.

### Marking and reading

10. As a learner, I want to click a word in a Text to mark it as unknown, so that it becomes a Text Word.
11. As a learner, I want to drag across several words to mark a phrase, so that expressions like "give up" are saved as one Word.
12. As a learner, I want only the place I marked to be highlighted, so that the Text stays readable when the word repeats.
13. As a learner, I want Words from other Texts and Standalone Words left unhighlighted, so that I see only what I marked here.
14. As a learner, I want Highlights to be there when I reopen a Text, so that I can study it again later.
15. As a learner, I want to click a Highlight and see its Details in a right sidebar, so that I can keep reading beside them.
16. As a learner, I want the sidebar to show the original sentence, so that I remember how the Word was used.
17. As a learner, I want to unmark a Word from the sidebar, so that I can undo a mistake.
18. As a learner, I want the same word marked in two Texts kept as two entries, so that each keeps the Meaning from its own Text.

### Adding Standalone Words

19. As a learner, I want a hotkey that opens a very small popup, so that I can add a Word while using another program.
20. As a learner, I want to type a word or phrase and press Enter to save it, so that it takes only a moment.
21. As a learner, I want Escape to close the popup without saving, so that I can back out.
22. As a learner, I want focus to return to my previous program after the popup closes, so that I can carry on.
23. As a learner, I want to add a Standalone Word from the main window, so that I can type words in while studying.
24. As a learner, I want a Word saved before any Details exist, so that I never wait for the AI.

### Details

25. As a learner, I want missing Details filled in automatically while the main window is open, so that I don't have to look words up.
26. As a learner, I want a Text Word to get the one Meaning used in its sentence, so that I learn the relevant sense.
27. As a learner, I want a Standalone Word to be able to have several Meanings, so that I see its common senses.
28. As a learner, I want Meanings in Korean, so that I understand them exactly.
29. As a learner, I want an English Example in addition to the original sentence, so that I see another use.
30. As a learner, I want Chunks for each Word, so that I learn what it combines with.
31. As a learner, I want to edit any Details, so that I can correct the AI.
32. As a learner, I want my edits never overwritten by the AI, so that corrections last.
33. As a learner, I want to see which Words are still waiting for Details, so that a blank entry isn't confusing.
34. As a learner, I want to retry a Word whose Details failed, so that one bad answer isn't permanent.
35. As a learner, I want a clear message when the local model isn't available, so that I know how to fix it, while everything else keeps working.
36. As a learner, I want no AI work while the app is only in the tray, so that games and other programs aren't slowed.

### Reviewing

37. As a learner, I want a plain list of Words with the Korean hidden until I click, so that I can test myself.
38. As a learner, I want to filter Words by today, this week or a custom date range, so that I can Review daily or weekly.
39. As a learner, I want to filter Words by Text, so that I can Review the Words from one piece of writing.
40. As a learner, I want a Reminder of 4 Words I haven't Opened for the longest time when I open the main window, so that old Words come back without a schedule.
41. As a learner, I want Opening a Word to reset its place in the Reminder, so that the suggestions keep moving.
42. As a learner, I want to delete a Word, so that my list contains only what I want to learn.

### Running the app

43. As a learner, I want Recallo to start with Windows and stay in the tray when I close the window, so that the hotkeys always work.
44. As a learner, I want to quit fully from the tray, so that I stay in control.
45. As a learner, I want to change both hotkeys, so that they don't clash with other programs.
46. As a learner, I want to be told if a hotkey is already taken, so that I know why it doesn't respond.
47. As a learner, I want everything stored on my PC without an account, so that my study material stays private.
48. As a learner, I want an automatic daily backup, so that a damaged file doesn't cost me my Words.

## Implementation Decisions

### Structure

- Electron app for Windows with an English interface.
- **Core**: holds all behaviour and storage behind one interface of commands and queries. It knows nothing about Electron. Its external dependencies, the clock and the Details generator, are passed in.
- **Shell**: a thin Electron layer for the tray, windows, global hotkeys, selection copying, notifications and start with Windows. It translates events into Core calls and contains no vocabulary rules.
- **Interface**: the main window and the add-Word popup. They reach the Core only through a narrow, typed bridge, with no direct access to the filesystem or Node.
- **Details generator**: given a Word and, for a Text Word, its sentence, returns validated Details or a failure. The real one calls Ollama on this PC.

### Data

- One SQLite database in the user's application data folder, never in the project folder, because the repository is public.
- A Text has a title, body and date added. The body can't be edited after saving, so Highlight positions stay valid.
- A Word has its written form, date added, last Opened time, Details status (waiting, ready or failed) and whether the user has edited it.
- A Text Word also has its Text, the start and end of its marked position, and a stored copy of its original sentence. When its Text is deleted it stays a Text Word and keeps the sentence.
- A Meaning belongs to a Word. A Text Word has at most one; a Standalone Word may have several. Examples belong to a Meaning; Chunks belong to a Word.
- Marks in one Text can't overlap **(assumed)**.
- Adding a Standalone Word that already exists, ignoring case, creates no duplicate and says it is already saved.

### Behaviour

- Default hotkeys: Ctrl+Alt+S saves a Text; Ctrl+Alt+A adds a Word.
- Saving a Text sends a copy command to the active program, reads the clipboard, then restores the previous contents. If the clipboard didn't change, nothing is saved and the user is notified.
- Date filters use the PC's local calendar day. Weeks start on Monday.
- Clicking to reveal a Meaning, or clicking a Highlight, counts as Opening a Word.
- The Reminder picks the 4 Words with the oldest last Opened time, using the date added for Words never Opened. If there are fewer than 4, it shows them all. The selection is made when the main window opens and doesn't reshuffle while it stays open **(assumed)**.
- Unmarking a Highlight deletes its Text Word.

### Local AI

- Waiting Words are processed one at a time while the main window is open. Closing the window stops the queue, cancels the current request and leaves that Word waiting.
- The model is unloaded from memory when the queue empties or the window closes.
- The model must answer in a fixed structure, which is validated before saving. Invalid answers are retried once **(assumed)**, then marked failed.
- Results are discarded if the user edited or deleted the Word in the meantime.
- The model isn't chosen yet. Compare several small models that fit on a typical consumer graphics card, using a fixed set of Words in sentences that includes phrases and words with several senses. Choose the lightest one whose Korean Meanings are reliable; the user judges the Korean. The model name is a setting.

### Backup

- The first time the app runs each day it writes a consistent copy of the database to a backup folder, keeping the latest 14.

## Testing Decisions

- A good test drives the app the way a user action would and checks what the user would then see. It doesn't inspect tables, private functions or call order.
- **One seam: the Core's command and query interface.** Tests use a real SQLite database in a temporary folder, a controllable clock and a fake Details generator.
- Cover through that seam:
  - saving, titling and deleting Texts, including Words surviving deletion
  - marking words and phrases, with only the marked position highlighted when a word repeats
  - the same word in two Texts giving two entries
  - Standalone Words, including duplicates and several Meanings
  - date and Text filters, including day and week boundaries
  - Reminder order, never-Opened Words, and the effect of Opening
  - the Details queue: running only while the window is open, stopping midway, failures, retries and protection of user edits
  - data still being there after a restart, and backups being usable
- The Shell and the real Ollama connection are checked by hand: both hotkeys in a browser, an editor and a borderless game; clipboard restoration; tray; start with Windows; and graphics memory being released.
- Model quality is judged by the comparison described above, not by automated tests.
- There is no prior art; the repository has no code yet.

## Out of Scope

- Accounts, sync, and phone or web versions
- Languages other than English to Korean
- Pronunciation, audio and reading aloud
- Quizzes, "knew it / forgot" buttons and spaced repetition
- AI suggestions of which words to learn
- Generating Texts inside the app
- Paid or cloud AI services

## Further Notes

- The popup may not appear over games in exclusive fullscreen. Borderless windowed mode normally works.
- Windows doesn't let a normal program send a copy command to one running as administrator, so the save-Text hotkey won't work there.
- Ollama is a prerequisite and is installed separately.
