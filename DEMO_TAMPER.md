# EvidenceChain — Live Tampering Demo Guide (`DEMO_TAMPER.md`)

This guide walks through the 6-step live demo flow for **EvidenceChain (FOR01)**.

> **Reminder:** Only use synthetic/dummy files. Never upload real case files.

---

## Step 1: Login as Investigator & Upload Synthetic Evidence
1. Open **http://localhost:5173/login**.
2. Click the **Investigator** quick-fill button (`investigator@evidencechain.demo` / `DemoPass123!`) and click **Sign In to Vault**.
3. Go to **Cases** → click **New Case**, create `CASE-2026-DEMO` ("Synthetic CCTV Vault Demo").
4. Open the case and upload a synthetic text file named `fake_cctv_log.txt` (e.g., `"2026-12-19T10:00Z CAM01 OK"`).
5. Click **Open Vault Item** on `fake_cctv_log.txt` to inspect its **SHA-256 hash** and **QR code**.

## Step 2: Transfer to Custodian & Auto-Verify at Handover
1. On the Evidence Detail page, under **Initiate Custody Transfer**, select **Sgt. Marcus Vance (Custodian)**, enter reason `"Handing over to Vault Custodian"`, and click **Request Transfer**.
2. Notice the evidence status changes to **Pending Transfer**.
3. Sign out (bottom-left) and sign in as **Custodian** (`custodian@evidencechain.demo` / `DemoPass123!`).
4. Go to **Transfers Inbox** → click **Acknowledge & Verify**.
5. The server automatically re-hashes the file on disk: **Handover Integrity: PASS**, custody updates to **Sgt. Marcus Vance**, and the **Custody Timeline** records the verified handover.

## Step 3: Manually Tamper with the Stored File on Disk (1-Byte Edit)
1. On the Evidence Detail page, note the **Stored ID** (e.g., `<uuid>.bin` inside `uploads/`).
2. In your terminal, append a single byte to that stored file:
   ```bash
   printf "X" >> uploads/<uuid>.bin
   ```

## Step 4: Verify Stored File → FAIL & Tamper Alert
1. Back in the EvidenceChain UI, click **Verify Stored File Integrity**.
2. The UI displays a red **VERIFICATION FAIL** banner showing the **Expected SHA-256** and **Computed SHA-256** side-by-side, updates the evidence badge to **TAMPERED**, and writes a `VERIFY` failure entry to the audit log.

## Step 5: Simulate Audit Log Tampering & Detect Broken Chain
1. Sign out and sign in as **Admin** (`admin@evidencechain.demo` / `DemoPass123!`).
2. Go to **Audit Log** — notice the green **AUDIT CHAIN INTACT** banner.
3. Click **Simulate Tampering (Dev)** (mutates a historical MongoDB `AuditEntry` directly without recomputing its hash).
4. The chain verification immediately flags **AUDIT CHAIN BROKEN AT ENTRY #X** and highlights the compromised row in red.

## Step 6: Export Chain of Custody PDF Report
1. Go to **Reports** (or open any Evidence Detail page) and click **Download PDF** / **Export PDF Report**.
2. Open the downloaded PDF to show the case details, SHA-256 fingerprint, custody timeline, verification history (`PASS`/`FAIL`), and the audit chain status.
