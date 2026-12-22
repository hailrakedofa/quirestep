# Quirestep

**An offline book club reading schedule maker that stops at chapter breaks.** Give it a table of contents, the number of meetings, and the date of your first discussion. Quirestep finds the smallest possible *heaviest* reading assignment without splitting chapters or reading them out of order.

![Quirestep reading desk: a chart compares four balanced meetings to equal chapter counts; alongside it are the book and meeting controls.](docs/reading-desk.png)

## Try it in a minute

1. Download [Quirestep.html](Quirestep.html) (use **Download raw file** if GitHub shows source), then open the saved file in a modern browser. No install, account, or server.
2. Expand a meeting in **The Estuary Atlas** sample to see its chapters. Choose **Edit book → Start a blank book** to make your own.
3. Enter the number of meetings, the number of days between them, and the **first discussion date**, not the first day of reading.
4. Enter one chapter per line. Pick **Page counts** if you know their lengths, or **Start pages from contents** if you're copying a table of contents. In the latter mode, enter the last printed page too. You can switch between the formats later without retyping.
5. Take the result: **Save calendar** for an all-day `.ics` file, **Save text** for an assignment list to share, or **Print plan** for a handout with every chapter, including those collapsed on screen.

### A real scheduling difference

In the original 200-page sample, giving each of four meetings three chapters makes the third assignment **102 pages**. Quirestep's busiest meeting is **55 pages**, a reduction of 47. Every one of the 12 chapters still appears once.

| Read by (sample dates) | Chapters | Printed pages | Workload |
| --- | --- | --- | ---: |
| Thu, Feb 4, 2027 | 1–5 | 1–55 | 55 |
| Thu, Feb 11 | 6–7 | 56–102 | 47 |
| Thu, Feb 18 | 8 | 103–148 | 46 |
| Thu, Feb 25 | 9–12 | 149–200 | 52 |

Open [the example chapter list](examples/estuary-chapters.txt) or read [the exported text handout](examples/estuary-reading-plan.txt). A fresh app uses one week from today as the first date; change it to February 4, 2027 to reproduce the dated sample.

## Enter pages from your edition

If a paperback's contents lists *Soundings* on page 17, *The Bell House* on 27, and *Where the River Bends* on 39, choose **Start pages from contents** and enter:

```text
Soundings | 17
The Bell House | 27
Where the River Bends | 39
```

With last printed page **46**, the three chapter lengths are **10, 12, and 8**. Page ranges are inclusive. Include interludes, appendices, or blanks that should count; pagination must come from the same edition. Page-count input also accepts a first printed page other than 1.

## What it optimizes

Assignments are contiguous, nonempty runs of whole chapters. First the planner minimizes the largest total page count; among plans tied on that maximum it chooses the one with the smallest sum of squared deviations from the average. The comparison chart divides chapters as equally as possible, assigning spare chapters to earlier meetings. It is a page-load comparison, not a prediction of reading time or chapter difficulty. A single long chapter cannot be split.

The planner handles 1–120 chapters, 1–24 meetings, and intervals of 1–366 days. Each chapter can contain 1–20,000 pages. The same regular interval applies to the entire plan; irregular meeting dates, e-book percentage locations and time-of-day reminders are not modeled.

## Keep or share a plan

- The current draft is saved in this browser when local storage is available; nothing leaves the device. **Back up or replace this draft → Save draft** produces editable JSON. Use **Open draft** to move it to another browser or computer. Browser cleanup, private browsing, or moving a local HTML file can make browser-saved drafts disappear.
- Calendar export creates *all-day meeting dates*, each with the chapter list and printed page range. It does not connect to or sync with a calendar service or create alarms. Import behavior for a revised copy depends on your calendar app; remove the previous import first if necessary. **Start a blank book** creates a separate calendar identity.
- Print is formatted for paper or your browser's **Save as PDF**. [Narrow-screen preview](docs/phone.png).

## Develop and verify

The ready-to-open HTML is checked in. Only development and browser QA use Node packages. For source locations, build commands, test instructions, measurements and limits, see [verification notes](docs/verification.md). The illustration and demo text were drawn and written for this project; the application has no remote fonts, images, analytics, or backend.
