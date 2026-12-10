# Sanghavi & Bafana Consultants — Operations Dashboard (frontend demo)

Front-end-only demo of a operations dashboard (ERP & CRM) for a UAE tax & corporate advisory firm.
No backend: all data is generated in `src/data/seed.ts` and held in a Zustand store (`src/store/store.ts`).

```
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
```

## Demo login: enter email → enter the 6-digit code **123456**
| Portal | Email | Lands on |
| --- | --- | --- |
| Management / Partner | admin@sanghaviandbafana.com | Command Center |
| Employee | aisha.khan@sanghaviandbafana.com | My Workspace |
| Client | james@meridian-demo.ae | Client portal (Meridian Group, 5 companies) |

Demo date is fixed to **9 Dec 2026** (`TODAY` in `src/lib/utils.ts`) so every screen stays consistent.

## What is interactive
- Compliance deadlines are **calculated** from client profiles + editable rules (Settings → Regulatory rules): CT, VAT (staggered), audit, licence, UBO, AML.
- Engagement status / task updates, submit-for-review, partner approvals, quotation → approval → sent → accepted,
  engagement letters with e-signature, payments, document upload (mock OCR), credential reveal (audit-logged),
  leave approval, automation toggles, lead pipeline. All actions write to the audit log.

## Structure
`src/pages/management` (staff modules) · `src/pages/client` (portal) · `src/components` (shell + UI kit) · `src/lib/compliance.ts` (deadline engine)
