# EvidenceChain — Tamper-Evident Digital Evidence Vault

> **DEMO NOTICE:** Synthetic evidence only. Do not upload real case files.

Built for **DECODEP HackDay 2.0 (ForensicTech Track — Problem FOR01)**.

EvidenceChain solves the problem of digital evidence scattered across ad-hoc folders and tools by providing a centralized, cryptographically verifiable vault with **streaming SHA-256 sealing**, **automated handover integrity checks**, **role-based access control (RBAC)**, **hash-chained append-only audit logs**, and **court-ready Chain of Custody PDF reports**.

---

## Architecture Overview

```mermaid
flowchart LR
    User["Investigator / Custodian / Court Officer / Admin"] -->|"HTTPS / JWT"| Client["React + Vite + Tailwind UI (:5173)"]
    Client -->|"REST API (/api)"| Server["Node.js + Express API (:5050)"]
    Server -->|"Streaming SHA-256 + UUID filenames"| Disk["Local Disk Vault (/server/uploads)"]
    Server -->|"Mongoose ODM + Mutex Audit Chain"| Mongo["MongoDB (:27017)"]
    Server -->|"PDFKit"| PDF["Chain of Custody PDF Report"]
```

### Key Security & Forensic Properties
- **Streaming SHA-256 on Upload**: Incoming files are hashed in-stream as they are written to disk with randomized UUID filenames (`*.bin`), never trusting client-supplied filenames or MIME types (magic-byte inspection).
- **Handover-Verified Custody**: Custody only transfers when the recipient explicitly acknowledges; acknowledgement automatically re-hashes the stored file and records `integrityAtHandover`.
- **Hash-Chained Audit Log**: Every action appends an `AuditEntry` serialized by an in-process mutex, linking `prevHash` to the previous `entryHash` (genesis = 64 zeros). No update or delete routes exist.
- **External Copy Verification**: Verify an external file copy in-stream without saving it to disk.

---

## Demo Credentials

After running `npm run seed`, the following 4 accounts are available (all share password **`DemoPass123!`**):

| Role | Name | Email | Capabilities |
| :--- | :--- | :--- | :--- |
| **Investigator** | Det. Maya Lin | `investigator@evidencechain.demo` | Create cases, upload evidence, initiate transfers, verify |
| **Custodian** | Sgt. Marcus Vance | `custodian@evidencechain.demo` | Receive/acknowledge transfers, hold evidence, verify |
| **Court Officer** | Hon. Elena Rostova | `officer@evidencechain.demo` | Read-only access to evidence/history/reports, run verification |
| **Admin** | Alex Rivera | `admin@evidencechain.demo` | Manage users, view everything, dev-only tamper simulation |

---

## Local Setup & Run

### Prerequisites
- Node.js 20+
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or Docker)

### 1. Configure Environment
```bash
cp .env.example .env
```

Environment variables (`.env`):
- `PORT=5050` — Express API port
- `MONGO_URI=mongodb://127.0.0.1:27017/evidencechain` — MongoDB connection string
- `JWT_SECRET=...` — JWT signing secret
- `JWT_EXPIRES_IN=12h` — Token lifetime
- `UPLOAD_DIR=./uploads` — Local disk directory for stored evidence
- `MAX_UPLOAD_MB=25` — Max upload file size
- `NODE_ENV=development` — Enables dev-only tamper simulation endpoint

### 2. Install, Seed, and Run (One Command)
```bash
npm run install:all
npm run seed
npm run dev
```

Open **http://localhost:5173** in your browser.
