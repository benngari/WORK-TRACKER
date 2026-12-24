# Work Tracker - Handoff #3 (updated 19 Dec 2026): a guide for a new user AND for a new Claude account

PART A (next) explains in plain words how the app works for someone using it. PART B (from section 0) is the technical handoff.
Read this whole file first. It says what the app is, how the owner likes to work, how updates are delivered, everything that is built,
everything that is NOT built, and the exact tools to re-create. The code is PUBLIC on GitHub; always clone it fresh (the owner pushes from
his laptop, so GitHub may be ahead of or behind anything you remember).

Repo: https://github.com/benngari/WORK-TRACKER   (branch: main)      GitHub user: benngari
Live app: https://work-tracker-sand-eight.vercel.app      API: https://work-tracker-5x7w.onrender.com

This replaces handoff #2 (8 Dec 2026). Everything in #2 still holds unless section 14 says otherwise. Section 14 lists what changed between 9 and 19 Dec 2026
(greeting header, money flow strip, income pace, map dropdown + "I'm here", Expenses "Add to job" / "Allocate money", balance PDF job details,
no PDF footer, and the new Casual Workers module). Last commit I saw on GitHub: 6dd6ecf "Remove Generated with Work Tracker line from all PDFs"
(the Casual Workers commit was prepared but I cannot see whether he has pushed it - run `git log` first).


---------------------------------------------------------------------------------------------------------
# PART A - How the app works (plain-language guide for a new user)

## A1. What Work Tracker is
A private web app (works like an app on the phone) for an independent technician in Kenya. It keeps track of three things:
1. MONEY COMING IN - clients (mostly banks) call you out to sites; you work; they pay later by M-PESA or cash. The app shows who owes you what.
2. MONEY GOING OUT - your expenses (fares, materials) and, new, the casual workers you pay.
3. PROOF - visits, receipts, statements and PDFs you can send to a client.
Everything is in KES and Kenya time. It works on the phone (Brave/Chrome) and the laptop. Offline entries are queued and sent when the internet is back.

## A2. The idea in one minute
- A CLIENT (a company) has SITES (e.g. "Equity - Kikuyu"). You get a JOB (a "callout") for a client at a site.
- Each day you work on a job is a VISIT (attendance). A visit has a rate (the day pay) and can have fares (transport).
- What the client should pay = visits x rate. What they paid = payments you allocate to the job. The difference is OUTSTANDING.
- Payments arrive as M-PESA messages (you paste the message and the app reads the amount, code, sender and date) or as cash.
- Expenses you pay for a job (e.g. materials) can be marked "client pays this back"; they then appear, with a description, on the client's balance PDF.
- Money that has nothing to do with a job (a deal, bonus, gift, refund) is OTHER INCOME and never changes job totals.
- Casual workers you hire are tracked in the opposite direction: what THEY earned, what YOU paid, what you still owe them.

## A3. A normal day
1. Go to site. Open the app. Tap the big + (phone bottom bar) -> add the visit (client, site, date, rate, fares).
2. Buy materials for a job? Add an expense (Expenses page). Choose the job and keep "The client pays this back" ticked, with a clear description.
3. Client pays by M-PESA: M-PESA Payments -> paste the message -> Allocate it to the job as Job Payment (or Fare / Transport if it refunds your fares).
   Client pays cash: open the job -> Record Cash / Other Payment.
4. Casual helped you today: Casual Workers -> the person -> Add Work (site, days, pay). Pay them later with Pay.
5. In the evening open End of Day (/today) for a one-screen summary you can copy and send.

## A4. Where things are (menu groups)
- Dashboard: greeting with today's visits and overdue balances, a Money flow bar (Expected -> Paid -> Outstanding), summary cards, charts, and the sites map.
  On the map: pick a client from the dropdown; tap a pin to see money owed and directions; "I'm here" saves your phone's position as that site's location.
- Work: Jobs, Attendance, Calendar, End of Day, Job Cards / Documents.
- Clients & Sites: companies and their sites (add a town or coordinates to put a site on the map).
- Money: Payment Ledger, M-PESA Payments, Outstanding Payments (red badge = overdue), Expenses, Other Income, Casual Workers.
- Client Reports: Client Balance (one client or every pending balance; PDF and Excel), Client Statement, Reports.
- Insights: At a Glance (this month vs last, income pace line, monthly goal, today, other income, money owed to casuals), Monthly Profit, Year in Review, Site Ranking.
- Records & Settings: Historical Records, Data Health (mistake checker), Audit Log (restore deleted simple records), Trash (deleted jobs), Settings (backup, goal, themes,
  business details for quotes, monthly summary email).
- Top bar: search, the eye icon (hide amounts on screen), theme.

## A5. Money rules worth knowing
- Job payment = counts toward what the client owes for the job. Fare / Transport = refund of your fares; tracked apart, never counted as job payment.
- Expenses: General (no job) is just your cost. Attached to a job it can be "client pays this back" (shown on the client's statement/balance) or your own cost.
  Money from a client for an expense can be allocated to that expense (Expenses page -> Allocate money) and the expense shows Covered / Partly covered.
  This does not change what the client has paid for the job.
- A job is Paid, Partially Paid, Pending or Overpaid. Overdue = unpaid for more than N days after the last visit (N is in Settings, default 30) or past its due date.
- Other income stays out of job totals and client reports.
- Deleting: jobs go to Trash (restorable); simple records (clients, sites, expenses, other income, attendance, transport, casuals) can be restored from the Audit Log;
  payments and allocations are money records and are not restorable that way.

## A6. Casual Workers (people YOU pay) - new
Use the Normal | Casuals switch at the top of the menu (on the phone: the "Normal" tab in the bottom bar and the switch in the More menu). Casuals mode has its own menu and its own + button.
1. Add Casual: name, phone (optional), usual pay per day.
2. Open the person -> Add Work: choose the SITE, the date, days worked (0.5 is a half day) and pay per day. The amount fills itself (days x pay); type a different
   amount for a fixed deal. Add a short note ("cable pulling").
3. Pay: amount (the "Pay full balance" shortcut fills what you owe), date, Cash / M-PESA / Bank / Other, M-PESA code, and optionally which site it was for.
4. The person's page shows Earned, Paid and You owe, the work split by site, every work entry and every payment (edit or delete each).
5. Statement button -> a PDF to show the casual. WhatsApp button -> opens WhatsApp to their number with a ready message of days, earned, paid and balance.
6. Cost by site tab (on the Casual Workers page): choose This month / Last month / This year / All time; each site shows days and labour cost, tap to see who worked.
7. A casual with records cannot be deleted; untick "Still working with me" in Edit so they leave the main list but their history stays.
8. At a Glance shows "Owed to casuals". The data is included in the full backup.
Casual labour is kept APART from client money: it does not (yet) reduce Monthly Profit or job profit.

## A7. Keeping data safe
- Settings -> download a full backup regularly (the Dashboard reminds you after 7 days). "Check a backup file" compares counts. "Restore from a backup file" can add what is missing (safe) or replace everything (it downloads a safety copy first and asks you to type RESTORE). "Download everything as Excel" gives one workbook for your accountant.
- Data Health runs a mistake checker (duplicates, overpaid jobs, wrong-job hints) - each item has "This is fine".
- Every record belongs to the logged-in owner's account; nobody else can see it.

## A8. Sending things to a client
Client Balance or Client Statement -> pick the client -> PDF. The expenses table lists, for each expense: date, which job (site, job card, visit date), the description, the
amount and whether it is paid. The PDF has no "Generated with Work Tracker" footer (the owner removed it on purpose).

---------------------------------------------------------------------------------------------------------
# PART B - Technical handoff

## 0. First message to paste into the new Claude account

> I am continuing my Work Tracker app. Read the attached WORK_TRACKER_HANDOFF_v3.md fully. Then clone
> https://github.com/benngari/WORK-TRACKER (public) and confirm you can read it and tell me the last commit. Then ask me which
> item from section 12 I want next. Give each finished update as a PowerShell block I can paste (a .txt file to copy from is fine),
> with the git commands separate. Keep replies short and in plain language. I read on my phone and run things on my laptop.

If the sandbox cannot reach github.com, ask the owner to upload a ZIP of the repo (GitHub -> Code -> Download ZIP).

---------------------------------------------------------------------------------------------------------
## 1. Who the owner is and how he works (important)

- Owner: Benson Ngetha, Kenya. Independent technician. Gets "callouts" from clients (mostly banks: Equity, KCB, CIB branches; main client seen:
  DTE Technologies). He goes to a site, works a day (or several), and is paid later - usually M-PESA, sometimes cash. One client has many sites;
  one callout can cover several sites.
- Reads and chats mostly on his PHONE (Brave on Android). Uses a Windows 11 laptop (Brave) for PowerShell and git, often at night.
- Wants SHORT, plain-language answers. Not a developer, but he copy-runs commands you give him.
- Very sensitive to usage limits. Do not re-print big files, do not over-explain, save work early (section 10).
- Gives ideas in short messages with typos. Restate briefly, then build. If he says "don't create yet, just draft" -> only draft.
  He sometimes says "ignore the previous request" (he found the feature already exists). Then drop it and do not ship it.
- When he says "brainstorm" give a numbered list in groups with a short "I'd start with ..." recommendation, then ask which to build.
  He chooses by number or pastes the chosen lines.
- Earlier he asked that the HOME PAGE (Dashboard + its sites map) stay as it was. LATER (Dec 2026) he himself asked for a greeting header and a money flow strip on the
  Dashboard and for map features (client dropdown, "I'm here"), so those are in. Still do not add anything to the Dashboard he did not ask for; extra summaries go on At a Glance.
- He says "be creative" when he wants you to design AND build. He says "brainstorm" / "another list" for ideas only. "stop right there" means drop the current build
  (nothing half-built should be delivered). He removes things he finds useless (Today's route) - remove them cleanly.
- He removed the "Generated with Work Tracker" footer from PDFs; never add it back (update-ALL.ps1 no longer contains it).
- Currency KES. Kenya time (UTC+3, no DST). Dates look like "17 Aug 2026".

How he applies an update (latest preference - follow this):
1. Give him a PowerShell block he can PASTE. It is large (10-30 KB), so deliver it as a text file `update-paste.txt` he opens in Notepad,
   Ctrl+A, Ctrl+C, then pastes into PowerShell opened in `C:\Users\Benson\Documents\projects\work-tracker`. Wait for the green CHECK PASSED line.
2. Give the git commands SEPARATELY, always together: `git add .` , `git commit -m "<message>"` , `git push`.
3. Vercel (frontend) and Render (backend) rebuild automatically. The app is a PWA that caches itself: close it and reload twice.
Also kept in /mnt/user-data/outputs: `update-ALL.ps1` (every update in one idempotent script) and `update-app.ps1` (finds the newest update-ALL in
Downloads, runs it, and only if it passes does git add/commit/push). Keep scripts OUT of the project folder (.gitignore has `*.ps1`, but
`update-paste.txt` is not ignored, so `git add .` would commit it if it were placed in the project).

---------------------------------------------------------------------------------------------------------
## 2. Tech stack and hosting

- Frontend: React (Vite), React Router, Tailwind (classes `card input btn-primary btn-secondary label badge` in index.css), lucide-react icons,
  recharts (Dashboard charts), jspdf + jspdf-autotable (PDFs, loaded on demand), leaflet (sites map, on demand), vite-plugin-pwa.
- Backend: Node + Express 4, Mongoose 8, MongoDB Atlas, JWT auth (localStorage `wt_token`, user in `wt_user`), Cloudinary uploads,
  Resend for email (backend/utils/email.js; env RESEND_API_KEY, optional RESEND_FROM_EMAIL, default onboarding@resend.dev which may only deliver
  to the Resend account owner until a domain is verified).
- Hosting: Vercel (frontend), Render FREE plan (backend sleeps; ~50 s cold start), MongoDB Atlas, GitHub Actions (monthly email trigger).
- Env var NAMES only (never ask for secrets in chat): frontend VITE_API_URL; backend MONGO_URI, JWT_SECRET, CLIENT_ORIGINS, Cloudinary vars,
  RESEND_API_KEY, RESEND_FROM_EMAIL, CRON_SECRET (for the monthly email).

---------------------------------------------------------------------------------------------------------
## 3. Repo map (checked on 8 Dec 2026, HEAD then 36e6c5c; see section 14 for the Dec 9-19 additions)

backend/models: Attendance AuditLog Casual CasualPay CasualWork Client Expense HistoricalRecord Job JobDocument MpesaTransaction OtherIncome Payment PaymentAllocation Settings Site Transport User
backend/controllers: attendance audit auth backup casual checks client dashboard document expense historical income job mpesa pace payment profit report search settings site summary transport
(casualController.js and paceController.js are new in Dec 2026; routes casuals.js, casualWork.js, casualPay.js are mounted at /api/casuals, /api/casual-work, /api/casual-pay)
backend/routes: one per controller. backend/utils: crudFactory.js email.js mpesaParser.js materials.js
backend/middleware: auth.js, audit.js (skips GET, /audit, /checks, /summary and mpesa parse).
frontend/src/pages: AttendanceHistory AuditLog Calendar ClientBalance ClientStatement Clients Dashboard DataHealth Documents EndOfDay Expenses Glance
  HistoricalRecords JobDetail Jobs Login MonthlyProfit MpesaPayments OtherIncome Outstanding PaymentLedger Rankings Register Reports Settings Sites Trash YearReview ...
frontend/src/components: BackupCheck BackupReminder BottomBar ClientBalanceReport EndOfDayCard GoalCard JobExpensesTab JobHistoryTab Layout LedgerReport
  MistakeChecker Modal MonthCompareCard MonthlySummarySettings OtherIncomeCard OtherIncomeForm PaidBalanceReport PaymentReport QuickAttendanceModal
  QuickCashAdd QuoteInvoiceButton Sidebar SiteLocationCard SitesMap SyncStatus ThemeToggle Topbar WorkedToday ...
frontend/src/utils: backup.js compressImage.js dates.js exportCsv.js format.js jobLabel.js kenyaPlaces.js mpesaParseLocal.js offlineQueue.js
  paymentReportPdf.js quotePdf.js reportPdf.js statementPdf.js useSiteNames.js
.github/workflows/monthly-summary.yml (cron `0 5 1 * *` = 08:00 Kenya on the 1st; calls POST /api/summary/cron with header x-cron-secret).

---------------------------------------------------------------------------------------------------------
## 4. Core business rules (do not break)

Original rules (still true):
- Job expected = attendance days x rate, or `expectedPaymentOverride` (whole job agreed total). Paid = sum of PaymentAllocation type Payment.
  Fare received = type Fare. Outstanding = max(0, expected - paid). Status: Pending / Partially Paid / Paid / Overpaid / Unmatched.
- A Payment's `receivedDate` is the date in the M-PESA message (Kenya time). An allocation can never exceed the payment's unallocated amount.
- Never use `new Date().toISOString().slice(0,10)` for today; use todayNairobi(). Date-only values are UTC midnight shown in Africa/Nairobi.
- Soft delete (Trash) for jobs/documents; other things hard-delete; Audit Log keeps snapshots and can restore simple records.
- Every write is audited by middleware/audit.js. New areas need ENTITY_NAMES + MODEL_NAMES there (and auditController RESTORE_* if restorable).
New rules added this session:
- Expense allocations (PaymentAllocation.allocationType 'Expense', field `expense`) are money that REFUNDS an expense. They are never job
  payment, fare, or "paid on" dates, and never change a job's paid/outstanding. Everything that checks allocationType was updated
  (job/client/dashboard/report/site controllers, PaymentReport, JobDetail). Any NEW allocation type must be added to all of those places.
- Expense.billToClient (default ON for new job expenses in the job's Expenses tab) means "materials the client must pay back". Billed expenses are
  returned by utils/materials.js billedMaterials() and shown (description, amount, paid/unpaid) on: Client Statement (page, PDF, CSV), Outstanding (+CSV),
  both Payment Ledger screens (cards/rows, PDF, CSV), and Client Balance. They are separate from the work balance:
  Total due = work balance + billed-expense balance. A covered expense (Expense allocation) shows as paid.
- "You kept" (Monthly Profit, Year in Review, summary email) = job payments + other income + expenses refunded - expenses - (fares spent - fares reimbursed).
- Site/client ranking per visit = (work earned - net fares - (expenses - expense refunds)) / visits. Payment speed = average days from last visit to the
  date the job became fully paid (Fast <=14, Normal <=30, Slow >30, "Not enough data" under 2 paid jobs).
- Overdue = payment due date passed OR unpaid for more than Settings.overdueDays (default 30) since the last visit. Outstanding page sorts overdue first,
  oldest first, and shows the reason. The sidebar badge uses the same rule.
- Other income (OtherIncome) never touches job totals, ledgers, statements or reports. Salary is just a kind.
- Goal progress = job payments + other income received this month vs Settings.monthlyTarget.
- Fares: attendance.fare = SUM of Attendance.fareLegs parts (amount + note); old single-fare visits still work.
- New jobs default to status Completed (he fills the app in at the end of the day).

---------------------------------------------------------------------------------------------------------
## 5. What is built (all on GitHub unless marked)

Original app (see the first handoff): clients, sites (with optional coordinates), jobs (multi-site via extraSites + multiSiteMode), attendance, payments,
M-PESA paste/parse/allocate, documents, calendar, historical records, transport, trash, audit log (with restore), Data Health, global search,
backup export, themes (Light / Soft dark / Black + text size), offline mode (queue, SyncStatus badge), home-screen shortcuts (`?new=1` opens the add
form on /attendance, /expenses, /mpesa), reports (payment report, client profit, paid/balance, ledger, statement PDF), sites map on the Dashboard.

Added in this session:
MONEY AND JOBS
- Several fares per visit + one-tap "usual trip" presets (Settings.fareTrips). Attendance.fareLegs.
- Cover a job expense with a payment ("Cover with payment" in the job's Expenses tab; statuses Covered/Partly/Not covered; guards on delete/shrink).
- Other income: /api/income, OtherIncome page, form (paste M-PESA message), card now lives on At a Glance; restorable from Audit Log; in backup export.
- Receipt photos on expenses (Cloudinary; POST/DELETE /api/expenses/:id/receipt; photo shrunk with utils/compressImage).
- Expenses shown to the client (billToClient) everywhere listed in section 4; "Add to report" button for older unmarked expenses (Client Balance).
- Client Balance (sidebar + Reports tab): one client or "All clients - every pending balance"; PDF (statement PDF for one client, ledger PDF for all),
  Excel/CSV, and a "Who owes you" table.
- Auto-match suggestions when allocating a pasted M-PESA payment (amount = amount owed, whole days at rate, sender name vs client name).
- Quote / Invoice PDF from a job (QuoteInvoiceButton + utils/quotePdf.js); business name/phone/email/payment info in Settings.
INSIGHTS
- Monthly Profit (/profit), Year in Review (/year; vs last year, busiest month, best client, slowest payer), Site Ranking + payment speed (/rankings),
  End of Day (/today, copy-summary), monthly goal (Settings), At a Glance page (/glance) holding: this month vs last month, goal, today strip, other income.
- Backend: /api/profit (GET /, /ranking, /today, /year) in profitController (computeMonths is shared with the summary email).
SAFETY AND DATA
- Weekly backup reminder on the Dashboard (appears only when a backup is more than 7 days old; localStorage wt_last_backup / wt_backup_snooze);
  "Check a backup file" in Settings compares record counts with the live data (it does NOT restore).
- Mistake checker at the top of Data Health (/api/checks): duplicate visits (same job/day/shift/sites), zero-rate visits, future dates, duplicate
  expenses, duplicate payment references, duplicate/dead-job allocations, overpaid jobs, fares received > spent, possible wrong job (M-PESA sender name
  matches a different client), unallocated money >7 days (info). "This is fine" stores keys in Settings.dismissedChecks.
- Search upgraded: regex-escaped (special characters no longer crash it), matches amounts ("4,500", "KES 4500"), payments, expenses, other income,
  client phone/contact; a search icon shows in the top bar on phones (the box was hidden on phones before).
- Monthly summary email: /api/summary (POST /cron with x-cron-secret, GET /preview, POST /email-me), Settings tick "Email me last month's summary on the 1st",
  "Email me last month now", "Open last month in WhatsApp" (wa.me link; cannot auto-send). Needs owner setup (12B).
UI
- Sidebar in 6 collapsible groups (Work; Clients & Sites; Money; Client Reports; Insights; Records & Settings) + Dashboard on its own; open state in
  localStorage wt_nav_open; the group you are in opens automatically; the overdue badge shows on the group when it is closed.
- Dashboard restored to the original (only BackupReminder remains, and it is invisible unless a backup is due).
- Phone: BottomBar (Home, Money, big +, Reports, More; lg:hidden). The + sheet goes to `/attendance?new=1`, `/mpesa?new=1`, `/expenses?new=1`
  (Layout remounts the page via `<Outlet key={refresh}>` when already on that page). VERIFY that /mpesa really opens its form for ?new=1.
  Payment Ledger page on phones: job cards (with expenses), folded Filters button + chips, Download PDF/Excel bar fixed above the bottom bar.

GitHub state on 8 Dec 2026: latest commit 36e6c5c "Phone bottom bar and phone-friendly Payment Ledger"; before it 4a21a79 (tidy dashboard, grouped menu,
At a Glance, all pending balances) and 98ef2ae (everything up to year in review, search, monthly summary, checker, client balance).
>>> HIDE AMOUNTS IS BUILT BUT NOT ON GITHUB (frontend/src/components/HideAmounts.jsx is absent, Topbar has no eye button). See 12A.

---------------------------------------------------------------------------------------------------------
## 6. Architecture notes you will need

- api/axios.js wraps GET with a 30 s cache, de-dups in-flight GETs, retries network errors on cold start, never caches /auth /audit /backup.
- Dark themes: dark.css remaps standard Tailwind classes (bg-white, border-slate-200, text-slate-*), so use the existing class names.
- Ledger endpoint GET /api/reports/ledger rows: jobId, jobDate, client (name string), site, jobCardRef, callouts, expected, paid, balance, status, paidDates,
  paymentDueDate, plus materials[] {date, description, category, amount, covered}, materialsTotal, materialsBalance. /reports/outstanding adds materialsBalance.
- GET /api/sites returns each site with `client` POPULATED ({_id, name}); POST /api/sites also returns it populated. Jobs.jsx `clientSites` relies on
  `s.client?._id`. A test double that returns a raw client id makes new sites vanish from the select (this tripped a test).
- Jobs.jsx `load()` re-fetches /sites and replaces the sites state. The "Quick Add Site" box adds ONE site and makes it the job's main site (existing behaviour).
- Settings (one doc per owner) holds: defaultRate, currency, monthlyTarget, overdueDays, fareTrips[{label,amount}], businessName/Phone/Email, paymentInfo,
  monthlySummaryEmail, lastSummarySent, dismissedChecks[]. Settings.jsx saves a fixed list of fields (patch that list when you add one).
- Hide-amounts method (built, not applied): HideAmounts.jsx adds data-money to the ELEMENT holding any text that matches the currency pattern, and an
  html.hide-amounts class applies `filter: blur(7px)`. Nothing in the DOM is moved or rewritten (wrapping text nodes would break React). Recharts blurred whole.
- Topbar right side order: [mobile search icon] [HideAmountsButton if applied] [SyncStatus] [ThemeToggle] user name, logout.

---------------------------------------------------------------------------------------------------------
## 7. Design decisions agreed with the owner

- Dashboard and its map stay as originally built; extra summaries live on "At a Glance". The menu is grouped into six sections.
- Keep unrelated money separate (other income). Reimbursing an expense never changes job paid/outstanding/fare figures.
- Expenses meant for the client are marked (default ON in the job's Expenses tab; untick for your own costs) and appear with description and amount on
  everything he sends to a client. One client OR all pending balances.
- Restore only for simple records, never money records or jobs (jobs use Trash). A real "restore from backup" was offered, NOT built.
- WhatsApp cannot be sent automatically (needs the paid WhatsApp Business API); the app opens WhatsApp with the text ready. Email is automatic.
- Print shows real amounts even when "hide amounts" is on (deliberate act). Downloaded PDF/Excel always contain real amounts.

---------------------------------------------------------------------------------------------------------
## 8. How to deliver updates (the patch-script method, version 2)

Write the update as operations, generate a PowerShell script, test it in REAL PowerShell, then give the owner the PASTE text file.
Operation kinds in the engine (Appendix A):
- write (new or wholly owned file), patch (ONE single-line anchor that occurs exactly once; skipped if the MARKER is already present),
  regex (insert before first match), replace_regex (replace exactly one match), sub (replace ALL matches, silent when none - used to remove code; no marker).
Rules: anchors and markers single-line; ASCII only; a marker must not appear in an earlier patch's text or in the file before patching; JSX inside a
ternary needs a fragment; grep anchors from the REAL repo first; make ops order-independent; here-string content must not have a line starting with `'@`;
when you REPLACE a file wholesale later (e.g. Sidebar), drop earlier patch ops on that file from the full script, or a rerun will break.
The generated script is hardened: it counts changed / already done / failed, prints "Result: N changed, M already in place, K could not be applied" and
CHECK PASSED or CHECK FAILED, and stops with a red message if PowerShell is not in a folder that contains backend and frontend (nothing is written in the
wrong place). `gen_paste()` wraps the whole script in `& { ... }` so `return` stops everything when pasted into the console.
KEEP THE FULL SCRIPT IN STEP: every new feature's ops are appended to the cumulative list and `update-ALL.ps1` is regenerated each time.
Deliver: `update-paste.txt` (only the NEW ops) + the git commands. Also regenerate `update-ALL.ps1`.

---------------------------------------------------------------------------------------------------------
## 9. Testing approach (do all of it; it is cheap)

1. Clone repo; `cd frontend && npm install`; `cd backend && npm install`; `npm i jsdom` in /home/claude/tt. No MongoDB: stub models via require.cache.
2. Apply ops to a copy with apply_ops (Python) twice: the second run must change nothing. Also apply to a fresh clone AND to the owner's current state.
3. `npx vite build`; `node --check` every backend file.
4. Backend tests with fake models (profit/year/ranking/today, summary/cron security, checker rules, search, materials, allocate/expense guards).
5. UI tests: esbuild-bundle a .jsx test with fake modules for `/api/axios`, `/utils/offlineQueue.js`, `/context/AuthContext.jsx`, csv/pdf utils;
   run in jsdom (Appendix B). Use fresh containers per mount, the native value setter for inputs, and `globalThis.IS_REACT_ACT_ENVIRONMENT = true`.
   Make test doubles realistic (POST /sites returns the client populated; GET /sites is re-read on load).
6. PDFs: build with jspdf in the jsdom runner and check `doc.output()` text. Parentheses are escaped inside PDF strings.
7. REAL PowerShell: install PowerShell 7 in the sandbox (Appendix C), run the generated script with `-File` on an LF copy and a CRLF copy, run it twice,
   run it in the wrong folder, and paste it into an INTERACTIVE pwsh through a pseudo-terminal (Appendix C). Compare the resulting tree.
8. Re-run every earlier suite against the final tree. Never claim it works on his live site; say what was tested and what was not.

---------------------------------------------------------------------------------------------------------
## 10. Lessons / gotchas

- The sandbox is wiped between turns. Save every finished file into /mnt/user-data/outputs immediately. Re-create tools from the appendices.
- The owner's repo is the truth: re-clone and re-grep before patching; features often already exist (multi-site callouts, coordinates, SyncStatus,
  Topbar search, Data Health, compressImage, `?new=1` shortcuts were all found already built). Say so plainly instead of rebuilding.
- A script that only ran through a Python simulation is NOT tested. Earlier in this project the end-of-script check used `Select-String -Pattern`
  with text like `billedMaterials(req.user.id`, an invalid regex, so every run ended in a red error + "CHECK FAILED" even though patches applied.
  Fixed by using .Contains() (Test-Has). Always run real PowerShell.
- Test harness traps: an interactive paste test must wait for the real output line (`Result: \d+ changed`), not text echoed from the pasted script;
  PSReadLine needs cursor-position replies (`\x1b[6n` -> `\x1b[1;1R`) or it hangs; `pwsh -Command -` over a pipe prints nothing - use -File or a pty.
- /bin/sh has no `time` or `{a,b}` expansion; use bash. Use `DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1` when running pwsh.
- A heredoc must end with the same word it started with (a mismatched end marker once swallowed a whole command).
- Do not put money text in a regex without escaping; do not change the Dashboard; jsdom needs NodeFilter/MutationObserver copied to globalThis.
- If the owner reports "nothing happened": ask for the last lines of the PowerShell window and a screenshot of the Vercel/Render deployment; check he ran
  the newest file (the script prints "Script: ... (built <date>)"), and that he pushed (compare GitHub files with this list).
- Render free plan sleeps; the PWA caches: reload twice.

---------------------------------------------------------------------------------------------------------
## 11. Replying to the owner (style)

- Lead with the result in one or two short sentences. Then a short "Apply it" (3 steps) and the git commands in their own block.
- Bold button/screen names. Short bullet lists of what changed. A short "Tested / Not tested" paragraph (always list what could not be tested:
  his real phone, Windows PowerShell on his laptop, real Cloudinary/Resend/GitHub schedule, real data).
- End with ONE question (which feature next). Offer a numbered list only when he asks to brainstorm.
- When something is wrong or was lost, say so plainly and say what you will do.

---------------------------------------------------------------------------------------------------------
## 12. NOT DONE / PENDING

### 12A. Hide amounts - DONE (it is on GitHub: commit "Add hide amounts eye button"). Text below kept for reference
Eye icon in the top bar blurs every figure with the currency (KES) pattern, remembers the choice (localStorage wt_hide_amounts), also blurs charts, unblurs on
print, cannot blur dropdown options or text typed in boxes. Files: components/HideAmounts.jsx (new) + Topbar.jsx (import and `<HideAmountsButton />` before
`<ThemeToggle />`). The owner's `update-ALL.ps1` includes it; if that file is gone, rebuild it from the description above (about 90 lines).
(No action needed unless HideAmounts.jsx is missing from the repo.)

### 12B. Owner-side setup still needed for the monthly summary email
Render -> backend -> Environment: add CRON_SECRET (long random text). GitHub repo -> Settings -> Secrets and variables -> Actions: add BACKEND_URL
(Render address, no trailing slash) and CRON_SECRET (same value). In the app: Settings -> tick "Email me last month's summary on the 1st" -> Save; test with
"Email me last month now". If no email arrives, Resend's default sender may only deliver to the Resend account's own email until a domain is verified.
Unknown whether he has done this.

### 12C. Built but intentionally NOT delivered
"Several NEW sites in one callout with coordinates in Quick Add Site" (an add-another button, new sites join the callout as extra sites, "Use my location",
coordinate cards for every extra site on the job page, map counting every site in a callout). He then found the existing multi-site option and said
"ignore the previous request". Do not ship it unless he asks again. (Existing behaviour: Quick Add Site makes the new site the job's MAIN site;
extra sites are chosen from the client's existing sites; coordinates are added on the Sites page, on the job's Site Location card, or via Data Health.)

### 12D. Map ideas - STATUS: he chose a client filter (built as a single dropdown, not chips) and "I'm here" (built). He rejected "Today's route" (built, then removed on request).
A second creative list was never answered: money heatmap; trip trail with km; day replay; "pay-me" pin that sends a WhatsApp reminder; clusters by town with totals;
fare-vs-reward lines; next-job radius (5/10/20 km); never-visited sites; oldest-unpaid list under the map; personal pins (tea/parking/fuel); weather on a pin; safe-arrival
share; photo pin; visit-streak colouring. Original list (still open):
1 pins coloured by money (paid / owes / overdue), size by visits; 2 map filters (client, period, owes me); 3 pin clusters; 4 satellite toggle (the map
already has OpenStreetMap + Esri satellite layers - verify); 5 route for today (nearest-first order, distance, fare estimate, open all stops in Google Maps);
6 distance from a base; 7 nearby unpaid using phone location; 8 navigate button in pin popups; 9 richer popups (last visit, earned, balance, tap-to-call,
quick add buttons); 10 day replay; 11 tap/drag to place a pin; 12 missing-pins list with "save my current location"; 13 GPS check-in at a site;
14 offline map area; 15 zones with totals. Ask him which.

### 12E. UI refresh - what remains (he approved a phone preview; part 1 is done)
Done: bottom bar with +, Payment Ledger cards/filters/fixed action bar. Remaining ideas: the same card layout for Outstanding, Expenses, Jobs, Attendance,
Client Balance and the Reports ledger tab; folded filters on other pages; sticky action buttons elsewhere; bigger tap targets; colours that mean money
(green received, amber owed, red overdue); better dark-mode label contrast; friendlier empty/loading states; simpler charts; outdoor high-contrast mode;
a friendly "waking up" screen for the Render cold start. DO NOT change Dashboard content (he asked it stays as it was) - the "needs attention strip" idea
from the preview was NOT applied to the Dashboard.

### 12F. Brainstormed ideas not built (only build if he picks them)
Collections: WhatsApp "who owes me" reminder; aging report (0-30/31-60/61-90/90+); payment promise tracker; statement-sent log with follow-up; late-fee option;
client credit limit warning; advance/deposit tracker; withholding-tax tracker; remittance paste (one transfer paying many jobs); share PDFs straight to WhatsApp;
read-only client balance link; one invoice for many jobs; quote follow-up; payment receipt PDF.
Jobs and sites: mileage/trip log; visit check-in with timestamp/GPS; dispute pack PDF; rate history per client; client default rate/terms (auto due date);
pending jobs board; client notes/contacts; site access notes; equipment register; fault log; warranty tracker; before/after photos; job to-do list; sign-off on phone;
scan a job card; return-visit list; split one fare across jobs; night/weekend rates; add a whole week at once; copy yesterday's visits; recurring service jobs.
Money: cash vs M-PESA split; savings pot / tax set-aside; owner's draw; vehicle/bike costs; money I owe suppliers; helper wages; cash-flow forecast; slow-month
warning; best days/months; profit by type of work; hourly earnings; expense budgets; auto expense category; materials price list; VAT invoices (16% + KRA PIN);
tax/income export; accountant pack; KRA reminder; document expiry reminders; M-PESA statement import; Excel import.
Safety and speed: real "restore from backup"; weekly backup by email; undo after delete; merge duplicate clients/sites; bulk actions; app lock (PIN);
accountant (read-only) access; helper login; notification bell; favourites; saved filters; type shortcuts for amounts ("1.5k"); speak to add; ask-your-data box;
data saver mode; Swahili option; "what's new" note after updates.

### 12G. Known limits / honest "not tested"
Never tested: his real phone screens, Windows PowerShell 5.1 on his laptop, real Cloudinary uploads, real Resend email, the real GitHub schedule, real data.
Mistake-checker "wrong job" check is heuristic (sender name word vs client name) and every item has "This is fine". Restore check only compares counts.

---------------------------------------------------------------------------------------------------------
## 13. Checklist for the first hour in the new account

1. Clone the repo; `git log --oneline | head`; confirm HEAD vs this file (6dd6ecf, or the Casual Workers commit if he pushed it). Check CasualDetail.jsx, GreetingHeader.jsx, HideAmounts.jsx exist.
2. Re-create the tools from the appendices (engine, bundle_test.mjs, ui_runner.cjs, paste_test.py), install deps, `npx vite build` once for a clean baseline.
3. Install PowerShell 7 for real script tests (Appendix C).
4. Ask the owner which item he wants next (14A/14C, then 12D / 12E / 12F). Build it with ops -> test -> `update-paste.txt` + git commands.
5. Tell him plainly what was tested and what was not.

---------------------------------------------------------------------------------------------------------
## 14. What changed between 9 and 19 Dec 2026 (read after sections 1-13)

DASHBOARD / AT A GLANCE / MAP
- GreetingHeader (components/GreetingHeader.jsx): "Good morning/afternoon/evening, <first name>" (Kenya hour), date, today's visits (GET /api/profit/today -> visitsCount),
  and an overdue chip (GET /api/reports/overdue-summary -> {count,totalAmount}) that links to /outstanding. Mounted first in Dashboard.jsx.
- MoneyFlowStrip (components/MoneyFlowStrip.jsx): one bar, Paid (green) then Outstanding (amber) as % of Expected, from the Dashboard `cards`
  (totalExpected/totalPaid/totalOutstanding) and the period label. Overpaid is capped at 100%.
- PaceCard on At a Glance: money earned this month vs last month by day. Backend: controllers/paceController.js, GET /api/profit/pace (job payments excluding Fare/Expense
  allocations on live jobs + OtherIncome, Kenya days). The "Today's route" card was built and REMOVED at his request (RouteCard.jsx and GET /profit/route no longer exist).
- SitesMap.jsx: client filter is one <select data-client-select> (All clients (n), then each client with its site count); filter + "only owing" combine.
  "I'm here" button in each pin popup (bound on Leaflet `popupopen`) and per unplaced site under the map: navigator.geolocation (high accuracy), asks before replacing a saved spot
  and when accuracy is worse than 100 m, then PUT /api/sites/:id {latitude, longitude}. The map re-fits only when filters change, not after a save.
- CasualsOwedCard on At a Glance (total owed to casuals and the top three).

EXPENSES PAGE (pages/Expenses.jsx)
- Per row: "Add to job" (general expenses) opens a modal: choose job, edit the description the client will see, keep "client pays this back" ticked -> PUT /api/expenses/:id
  {job, billToClient, description}. "Allocate money" (job expenses not fully covered) opens a modal listing payments with money left -> POST /api/payments/:id/allocate
  {jobId, amount, allocationType:'Expense', expenseId}. Badges: "On client's bill", Not covered / Partly covered / Covered (coverage = sum of Expense allocations from GET /api/payments).
- Add/Edit form: when a job is chosen a checkbox (billToClient, ticked by default for a new job expense); the job select is disabled once payments cover the expense.

BALANCE PDF
- utils/statementPdf.js: the expenses table now reads Date | For job (site, "Job card: ...", "Visit: <date>") | What it was (description) | Amount | Status.
  utils/reportPdf.js (all clients) adds the visit date under the site. ClientBalanceReport.jsx shows job card and visit date under each expense's site.
- The "Generated with Work Tracker" footer line was removed from statementPdf, reportPdf, paymentReportPdf and quotePdf (owner request).

CASUAL WORKERS (the "reverse" feature: you pay them)
- Models: Casual {owner,name,phone,dailyRate,notes,active}; CasualWork {owner,casual,site,job,date,days,rate,amount,description};
  CasualPay {owner,casual,date,amount,method(Cash|M-PESA|Bank Transfer|Other),reference,site,notes}. balance = sum(work.amount) - sum(pay.amount).
- API (all owner-scoped): GET/POST /api/casuals, GET /api/casuals/report?from&to (labour cost by site with per-worker split), GET/PUT/DELETE /api/casuals/:id
  (detail returns work, payments, bySite, totals; delete refused when records exist), POST/PUT/DELETE /api/casual-work, POST/PUT/DELETE /api/casual-pay.
  Work amount = days x rate unless an amount is typed; editing only a note keeps a fixed amount. Dates typed as YYYY-MM-DD mean that day in Kenya (noon +03:00).
- Frontend: pages/Casuals.jsx (Workers list + Cost by site tab, add casual), pages/CasualDetail.jsx (add/edit work and payments, per-site split, PDF via
  utils/casualPdf.js, WhatsApp link wa.me/254...), components/CasualsOwedCard.jsx; routes /casuals and /casuals/:id; sidebar item "Casual Workers" (now in Casual mode, see below; it was first in the Money group).
- Audit log entities: casuals, casual-work, casual-pay (labels + restore). backupController export includes casuals, casualWork, casualPay.
- 19 Dec follow-up (owner asked to manage casuals like the rest of the app): shared pop-ups in components/CasualModals.jsx (CasualWorkModal, CasualPayModal, QuickSiteModal,
  QuickCasualModal) used by BOTH the Casual Workers list (buttons Add Work / Pay a Casual / Add Casual, with a casual picker) and a casual's own page.
  Site pickers have "+ New Site" (needs a client, same fields as the Jobs quick add) and the casual picker has "+ New casual".
  The pay pop-up reads a pasted M-PESA message for money SENT (utils/mpesaSent.js: code, amount, recipient name and phone, date, transaction fee - the fee is ignored),
  fills amount/date/method/code, auto-picks the casual by phone (last 9 digits) then by name, and warns when the message went to someone else.
  Backend refuses a second payment with the same M-PESA code (casualController.readPay). The existing M-PESA parser (backend/utils/mpesaParser.js) only reads RECEIVED messages.
  Casuals have no logins; only the owner signs in.
- Casual mode (19 Dec): Casual Workers is no longer in the Money menu. A Normal | Casuals switch sits at the top of the sidebar (utils/appMode.js keeps the mode in
  localStorage `wt_mode`; components/ModeSwitch.jsx). In Casual mode the sidebar shows only Casual Workers, Sites & Locations and Settings (amber logo, "Casual Workers mode"),
  the phone bottom bar becomes Casuals | By site | + | Normal | More, and the + sheet opens Add work / Pay a casual / Add a casual through /casuals?new=work|pay|casual
  (Casuals.jsx reads ?new= and ?tab=sites|workers). Layout.jsx: opening any /casuals page switches to Casual mode; the home page "/" redirects to /casuals while in Casual mode.
- NOT connected to Monthly Profit / job profit yet (see 14C).

DELIVERY NOTES FOR THIS PERIOD
- Scripts were generated with small python snippets reusing the helper block (Write-Utf8, Patch-File, Patch-Remove, Test-Has) from update-ALL.ps1, plus Write-New (write a file unless
  identical) and Write-Guarded (replace a whole file only if it still holds a known base marker, skip if a done marker is present - safe when his copy drifted).
  Tested in real PowerShell 7 (also on CRLF copies), `npx vite build`, jsdom UI tests with fake API modules, backend logic with an in-memory stub of the models
  (there is no MongoDB in the sandbox, so real database behaviour is untested). update-ALL.ps1 contains all of it.
- He wants the git block as ONE block: git add . / git commit -m "..." / git push.

### 14D. Added 21-22 Dec 2026
- Jobs list (pages/Jobs.jsx): the Date column shows the LATEST visit (j.lastVisit) with a grey "since <first visit>" when there are several, and sorts by it, so "Worked Today" is visible.
- Ask My Data (Insights menu, /ask): POST /api/ask {question} -> backend/controllers/askController.js loads this owner's jobs/payments/expenses/visits/casuals and calls the pure,
  rule-based backend/utils/askData.js (answerQuestion). It understands periods (today, this week, last month, November, November 2026, 2026, last 30 days), a client or site name,
  and the intents owe / paid / earned-kept / expenses (by category or word) / visits / casuals (owe, paid, days) / "who owes me the most". "Owed in November" = unpaid balance of jobs whose
  FIRST visit is in November (same rule as the ledger) and the answer also states the all-dates total. No AI service is used; unknown questions return example questions.
  Not written to the Audit Log (audit.js shouldLog skips entity 'ask').
- Month-End Pack (Client Reports menu, /month-end): choose a month (default: last month during the first 5 days) -> one PDF (utils/monthEndPdf.js): page 1 the month's earnings
  (GET /api/profit?months=24: job payments, other income, expense refunds, expenses, net fares, WHAT I KEPT, visits), a table of clients who owe money, then one statement
  page per client with an unpaid balance or unpaid materials (from GET /api/reports/ledger; jobs table + billed expenses with job/visit/description). Casual labour for the month
  (GET /api/casuals/report) is printed as a note, not deducted. "Copy summary" copies a WhatsApp-ready text.

### 14E. Added 23 Dec 2026 - backup restore and full Excel export (Settings -> Data Backup)
- Restore: POST /api/backup/restore {data, mode:'merge'|'replace', confirm} in backend/controllers/restoreController.js. Every record is re-owned by the signed-in account and checked with its
  Mongoose schema BEFORE anything is written. merge = insert only records whose _id this account does not have (nothing changed or removed); replace = needs confirm "RESTORE", refuses an
  empty backup or any invalid record (nothing is touched), then deletes this account's records of every table and inserts the backup's; settings are restored too. Tables: clients, sites, jobs,
  attendance, payments, allocations, mpesa, documents, transport, historical, expenses, income, casuals, casualWork, casualPay. The UI (components/BackupRestore.jsx) downloads a safety copy
  first when replacing. The body limit in server.js was raised to 30mb. The Audit Log records "Restored data from a backup file". Tested only against an in-memory stand-in for MongoDB.
- Excel: GET /api/backup/excel-data returns readable sheets (Summary, Jobs, Visits, Payments, Allocations, Expenses, Other income, Clients, Sites, Casuals, Casual work, Casual payments);
  components/ExcelExport.jsx adds a Monthly sheet from /api/profit?months=120 and builds the .xlsx in the browser with utils/xlsxWriter.js (no library: a hand-written zip + XML,
  dates as real Excel dates, frozen header, filters). Checked by opening the output with openpyxl and LibreOffice.

### 14A. Stopped, NOT built, NOT delivered: pay an expense / "extra for lunch" when recording a payment
He asked that when a payment is added/allocated there is (1) an option to allocate it to one of the client's expenses (client pays an expense separately) and
(2) a way to treat an excess as "for my lunch / misc". Then he said "stop right there" and asked for Casual Workers instead. Design notes if he asks again:
- (1) needs no backend work: add an "Expense" choice (job + expense picker, amount capped at what is uncovered) to AllocateModal in MpesaPayments.jsx, the allocate form in
  JobDetail.jsx PaymentsTab and QuickCashAdd.jsx, calling POST /payments/:id/allocate with allocationType 'Expense' + expenseId (already supported).
- (2) do NOT add a new allocationType: about 15 places in profit/report/ledger code assume Payment|Fare|Expense. Safer: an OtherIncome row (new source "Tip / Lunch") with a new
  `payment` reference, and subtract such rows from `unallocated` in paymentController (list, allocate remaining, updateAllocation available), from the MpesaTransaction
  allocatedAmount recalculation, and from checksController's unallocated check; POST /payments/:id/extra; deleting the payment deletes its extras; deleting/editing an extra
  must recalculate the M-PESA allocated amount. Needs a real DB test.

### 14B. Brainstormed, unanswered (Dec 2026)
Dashboard redesign lists: "who owes me" on top, fewer top cards, period chips, trend arrows, needs-attention strip, collapsible charts, customise cards, hero number,
cash-in calendar, client cards, oldest-unpaid list with WhatsApp, compact tabbed charts, sticky summary bar, sparklines, compare toggle, share snapshot, big-button field mode.
He chose only the greeting header and the money flow strip.

### 14C. Casual Workers - ideas not built
Subtract casual labour from job/site/month profit (optional per work entry via the job link that already exists in CasualWork.job); "pay everyone this week" sheet;
weekly pay summary to WhatsApp; attendance-style calendar of who worked where; labour cost per site on the Site Ranking page; casual advance tracking; Excel export of the
site cost report; reminder when a casual has been owed for more than N days.


---------------------------------------------------------------------------------------------------------
## Appendix A - ops_engine.py (patch-script generator, simulator and paste wrapper)

```python
import datetime
import os, re, shutil

PS_HEAD = r'''$script:patched = 0
$script:done = 0
$script:failed = @()

function Write-Utf8 {
    param([string]$Path, [string]$Content)
    $full = Join-Path (Get-Location) $Path
    $dir = Split-Path -Path $full -Parent
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [System.IO.File]::WriteAllText($full, $Content, (New-Object System.Text.UTF8Encoding $false))
    $script:patched++
    Write-Host "Wrote $Path"
}
function Patch-File {
    param([string]$Path, [string]$Anchor, [string]$Replacement, [string]$Marker)
    $full = Join-Path (Get-Location) $Path
    if (-not (Test-Path $full)) { $script:failed += "$Path - this file was not found"; Write-Host "COULD NOT PATCH $Path - file not found" -ForegroundColor Red; return }
    $text = [System.IO.File]::ReadAllText($full)
    if ($text.Contains($Marker)) { $script:done++; Write-Host "Already done: $Path ($Marker)"; return }
    if (-not $text.Contains($Anchor)) { $script:failed += "$Path - this line was not found: $Anchor"; Write-Host "COULD NOT PATCH $Path - copy this line and send it to me: $Anchor" -ForegroundColor Red; return }
    [System.IO.File]::WriteAllText($full, $text.Replace($Anchor, $Replacement), (New-Object System.Text.UTF8Encoding $false))
    $script:patched++
    Write-Host "Patched $Path"
}
function Patch-Before {
    param([string]$Path, [string]$Pattern, [string]$Block, [string]$Marker)
    $full = Join-Path (Get-Location) $Path
    if (-not (Test-Path $full)) { $script:failed += "$Path - this file was not found"; Write-Host "COULD NOT PATCH $Path - file not found" -ForegroundColor Red; return }
    $text = [System.IO.File]::ReadAllText($full)
    if ($text.Contains($Marker)) { $script:done++; Write-Host "Already done: $Path ($Marker)"; return }
    $m = [regex]::Match($text, $Pattern)
    if (-not $m.Success) { $script:failed += "$Path - the place to insert was not found ($Marker)"; Write-Host "COULD NOT PATCH $Path - send me this message ($Marker)" -ForegroundColor Red; return }
    [System.IO.File]::WriteAllText($full, $text.Substring(0, $m.Index) + $Block + $text.Substring($m.Index), (New-Object System.Text.UTF8Encoding $false))
    $script:patched++
    Write-Host "Patched $Path"
}
function Patch-Replace {
    param([string]$Path, [string]$Pattern, [string]$Replacement, [string]$Marker)
    $full = Join-Path (Get-Location) $Path
    if (-not (Test-Path $full)) { $script:failed += "$Path - this file was not found"; Write-Host "COULD NOT PATCH $Path - file not found" -ForegroundColor Red; return }
    $text = [System.IO.File]::ReadAllText($full)
    if ($text.Contains($Marker)) { $script:done++; Write-Host "Already done: $Path ($Marker)"; return }
    $m = [regex]::Match($text, $Pattern)
    if (-not $m.Success) { $script:failed += "$Path - the text to replace was not found ($Marker)"; Write-Host "COULD NOT PATCH $Path - send me this message ($Marker)" -ForegroundColor Red; return }
    [System.IO.File]::WriteAllText($full, $text.Substring(0, $m.Index) + $Replacement + $text.Substring($m.Index + $m.Length), (New-Object System.Text.UTF8Encoding $false))
    $script:patched++
    Write-Host "Patched $Path"
}
function Patch-Remove {
    param([string]$Path, [string]$Pattern, [string]$Replacement)
    $full = Join-Path (Get-Location) $Path
    if (-not (Test-Path $full)) { $script:failed += "$Path - this file was not found"; Write-Host "COULD NOT CLEAN $Path - file not found" -ForegroundColor Red; return }
    $text = [System.IO.File]::ReadAllText($full)
    $new = [regex]::Replace($text, $Pattern, $Replacement)
    if ($new -eq $text) { $script:done++; Write-Host "Already clean: $Path"; return }
    [System.IO.File]::WriteAllText($full, $new, (New-Object System.Text.UTF8Encoding $false))
    $script:patched++
    Write-Host "Cleaned $Path"
}
function Test-Has {
    param([string]$Path, [string]$Text)
    $full = Join-Path (Get-Location) $Path
    if (-not (Test-Path $full)) { return $false }
    return ([System.IO.File]::ReadAllText($full)).Contains($Text)
}

# make sure PowerShell is open in the project folder before changing anything
if (-not ((Test-Path 'backend') -and (Test-Path 'frontend'))) {
    Write-Host 'STOP: this is not the Work Tracker project folder (there is no backend and frontend folder here).' -ForegroundColor Red
    Write-Host ('You are in: ' + (Get-Location)) -ForegroundColor Red
    Write-Host 'Open PowerShell in the project folder (the one that contains backend and frontend), then run this again.' -ForegroundColor Red
    return
}
Write-Host ('Running in: ' + (Get-Location)) -ForegroundColor Cyan
Write-Host 'Starting - this takes about a minute. The result is shown at the very end.' -ForegroundColor Cyan
'''
# op kinds: ('write',path,content) ('patch',path,anchor,replacement,marker) ('regex',path,pattern,block,marker)
#           ('replace_regex',path,pattern,replacement,marker)

def apply_ops(ops, root):
    skipped, missing = [], []
    for op in ops:
        kind, path = op[0], os.path.join(root, op[1])
        if kind == 'write':
            os.makedirs(os.path.dirname(path), exist_ok=True)
            open(path, 'w', encoding='utf-8').write(op[2]); continue
        if kind == 'sub':
            s = open(path, encoding='utf-8').read()
            new, n = re.subn(op[2], lambda m: op[3], s)
            if n == 0: skipped.append((op[1], 'nothing to remove')); continue
            open(path, 'w', encoding='utf-8').write(new); continue
        s = open(path, encoding='utf-8').read(); marker = op[4]
        if marker in s: skipped.append((op[1], marker[:40])); continue
        if kind == 'patch':
            if s.count(op[2]) != 1: missing.append((op[1], 'anchor count %d' % s.count(op[2]), op[2][:60])); continue
            s = s.replace(op[2], op[3])
        else:
            m = list(re.finditer(op[2], s))
            if (kind == 'replace_regex' and len(m) != 1) or (kind == 'regex' and len(m) < 1):
                missing.append((op[1], 'regex matches %d' % len(m), op[2][:50])); continue
            m = m[0]
            s = s[:m.start()] + op[3] + (s[m.end():] if kind == 'replace_regex' else s[m.start():])
        open(path, 'w', encoding='utf-8').write(s)
    return skipped, missing

def check_rules(ops):
    for op in ops:
        text = op[2] if op[0] == 'write' else op[3]
        assert all(ord(c) < 128 for c in text), ('non-ASCII in', op[1])
        if op[0] not in ('write', 'sub'): assert '\n' not in op[4], ('multi-line marker', op[1])

def simulate(ops, base, sim):
    check_rules(ops)
    shutil.rmtree(sim, ignore_errors=True)
    shutil.copytree(base, sim, ignore=shutil.ignore_patterns('node_modules', '.git'))
    first = apply_ops(ops, sim)                       # nothing may be skipped or missing on the first run
    patches = [o for o in ops if o[0] != 'write']
    second = apply_ops(patches, sim)                  # every patch must be recognised as already done
    return {'ok': not first[0] and not first[1] and len(second[0]) == len(patches) and not second[1],
            'first': first, 'second_recognised': len(second[0]), 'patches': len(patches)}

def gen_ps(ops, title, check_pairs):
    def hs(n, v):
        assert not any(l.startswith("'@") for l in v.split('\n'))
        return "$%s = @'\n%s\n'@\n" % (n, v)
    stamp = datetime.datetime.now().strftime('%d %b %Y %H:%M')
    out = '# %s\n# Built: %s\n# Run from the project folder: powershell -ExecutionPolicy Bypass -File "<this file>"\n\n' % (title, stamp) + PS_HEAD
    out += "Write-Host 'Script: %s (built %s)' -ForegroundColor Cyan\n\n" % (title.replace("'", "''"), stamp)
    for op in ops:
        k = op[0]
        if k == 'write': out += "Write-Utf8 '%s' @'\n%s\n'@\n\n" % (op[1], op[2].rstrip('\n'))
        elif k == 'patch': out += hs('a', op[2]) + hs('r', op[3]) + "Patch-File '%s' $a $r '%s'\n\n" % (op[1], op[4].replace("'", "''"))
        elif k == 'sub': out += hs('p', op[2]) + hs('r', op[3]) + "Patch-Remove '%s' $p $r\n\n" % op[1]
        elif k == 'regex': out += hs('p', op[2]) + hs('b', op[3]) + "Patch-Before '%s' $p $b '%s'\n\n" % (op[1], op[4].replace("'", "''"))
        else: out += hs('p', op[2]) + hs('r', op[3]) + "Patch-Replace '%s' $p $r '%s'\n\n" % (op[1], op[4].replace("'", "''"))
    conds = ' -and '.join("(Test-Has '%s' '%s')" % (p, t.replace("'", "''")) for p, t in check_pairs)
    out += "Write-Host ''\n"
    out += "Write-Host ('Result: {0} changed, {1} already in place, {2} could not be applied.' -f $script:patched, $script:done, $script:failed.Count) -ForegroundColor Cyan\n"
    out += "if ($script:failed.Count -gt 0) {\n    Write-Host 'These need attention - copy everything below and send it to me:' -ForegroundColor Red\n    $script:failed | ForEach-Object { Write-Host (' - ' + $_) -ForegroundColor Red }\n}\n"
    out += "$ok = %s\n" % conds
    out += "if ($ok -and $script:failed.Count -eq 0) { Write-Host 'CHECK PASSED: %s is in place.' -ForegroundColor Green; Write-Host 'Now run the three git commands: git add . then git commit then git push.' -ForegroundColor Green } else { Write-Host 'CHECK FAILED: send me every red message above.' -ForegroundColor Red }\n" % title.replace("'", "''")
    return out

def write_script(ops, path, title, check_pairs):
    text = gen_ps(ops, title, check_pairs)
    with open(path, 'w', encoding='utf-8-sig', newline='\n') as f: f.write(text)   # BOM + LF line endings


def gen_paste(ops, title, check_pairs):
    body = gen_ps(ops, title, check_pairs)
    lines = [l for l in body.split('\n') if not l.startswith('# Run from the project folder')]
    return "& {\n" + '\n'.join(lines) + "\n}\n"
```

## Appendix B - UI test tools

bundle_test.mjs:
```js
import { build } from '/home/claude/repo/frontend/node_modules/esbuild/lib/main.js';
const [entry, out, ...aliases] = process.argv.slice(2);
const map = aliases.map((a) => { const i = a.indexOf('='); return [new RegExp(a.slice(0, i)), a.slice(i + 1)]; });
await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'cjs', outfile: out, logLevel: 'error', jsx: 'automatic',
  nodePaths: ['/home/claude/repo/frontend/node_modules'], loader: { '.jsx': 'jsx', '.css': 'empty' }, external: ['jsdom'],
  plugins: [{ name: 'fakes', setup(b) { for (const [re, to] of map) b.onResolve({ filter: re }, () => ({ path: to })); } }] });
```
ui_runner.cjs:
```js
const { JSDOM } = require('/home/claude/tt/node_modules/jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' });
for (const k of ['NodeFilter','MutationObserver','HTMLSelectElement','HTMLTextAreaElement','HTMLInputElement','window','document','HTMLElement','Element','Node','SVGElement','MouseEvent','Event','KeyboardEvent','getComputedStyle','requestAnimationFrame','cancelAnimationFrame']) {
  try { globalThis[k] = dom.window[k]; } catch (e) { Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true }); }
}
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.localStorage = dom.window.localStorage; globalThis.confirm = () => true; globalThis.alert = () => {};
globalThis.crypto = require('crypto').webcrypto;
require(require('path').resolve(process.argv[2]));
```
In a test: `globalThis.IS_REACT_ACT_ENVIRONMENT = true;` import `{ act } from 'react-dom/test-utils'`; render with `createRoot`; wrap pages in `<MemoryRouter>` and
`<ToastProvider>`; alias `/api/axios` to a mock whose `get(url)` returns `{ data }` from a table (match prefixes like /profit/year?year=...), whose `post/put/delete`
record calls, and which has `setData(key, value)`. Mock `/context/AuthContext.jsx` (`useAuth` returns { user, logout }) for anything that renders Topbar.

## Appendix C - Real PowerShell in the sandbox

Install (GitHub releases are reachable):
```
cd /tmp && curl -sSL -o pwsh.tar.gz https://github.com/PowerShell/PowerShell/releases/download/v7.4.6/powershell-7.4.6-linux-x64.tar.gz
mkdir -p /tmp/pwsh && cd /tmp/pwsh && tar xzf ../pwsh.tar.gz && chmod +x pwsh
export DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1
/tmp/pwsh/pwsh -NoProfile -File update-ALL.ps1     # run inside a COPY of the repo (LF) and a CRLF copy (sed -i 's/$/\r/')
```
Parse check: `[System.Management.Automation.Language.Parser]::ParseFile(path,[ref]$t,[ref]$e)`.
Interactive paste test (simulates pasting into the console; run as `python3 paste_test.py <repo-copy> <update-paste.txt> 90`). NOTE: change its wait pattern to
`rb'Result: \d+ changed, \d+ already in place'` so it can never match echoed text:
```python
import pty, os, time, select, re, fcntl, termios, struct, sys
cwd, pastefile, wait = sys.argv[1], sys.argv[2], float(sys.argv[3])
text = open(pastefile, encoding='utf-8').read()
pid, fd = pty.fork()
if pid == 0:
    os.chdir(cwd); os.environ['TERM'] = 'xterm'; os.environ['DOTNET_SYSTEM_GLOBALIZATION_INVARIANT'] = '1'
    os.execv('/tmp/pwsh/pwsh', ['/tmp/pwsh/pwsh', '-NoProfile'])
fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', 50, 220, 0, 0))
out = b''
def drain(t, until=None, pattern=None):
    global out
    end = time.time() + t
    while time.time() < end:
        r, _, _ = select.select([fd], [], [], 0.1)
        if r:
            try: chunk = os.read(fd, 65536)
            except OSError: return
            out += chunk
            for _ in range(chunk.count(b'\x1b[6n')): os.write(fd, b'\x1b[1;1R')
        if until and until in out: return
        if pattern and re.search(pattern, out): return
drain(4)
data = text.replace('\n', '\r').encode()
for i in range(0, len(data), 300):
    os.write(fd, data[i:i+300]); drain(0.03)
os.write(fd, b'\r')
drain(wait, pattern=rb'Result: \d+ changed|STOP: this is not')
drain(2.5)
os.write(fd, b'exit\r'); drain(1)
clean = re.sub(rb'\x1b\[[0-9;?]*[a-zA-Z]|\x1b[=>]|\x1b\][^\x07]*\x07', b'', out).decode('utf-8', 'replace').replace('\r', '\n')
res = [l.strip() for l in clean.split('\n') if re.match(r'^(Result|CHECK|STOP|Running in|Script:)', l.strip())]
print('\n'.join(res[-6:]) if res else 'NO RESULT LINES. last output:\n' + clean[-500:])
```

## Appendix D - Handy greps before patching
```
grep -rn "allocationType\|'Fare'\|'Expense'" backend frontend/src --include=*.js --include=*.jsx
grep -n "exports\." backend/controllers/paymentController.js backend/controllers/reportController.js
grep -n "navItems\|groups" frontend/src/components/Sidebar.jsx
grep -n "SyncStatus\|ThemeToggle" frontend/src/components/Topbar.jsx
grep -n "showMap" frontend/src/pages/Dashboard.jsx
```

End of handoff #2.
