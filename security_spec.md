# KaaLink Security Specification

## Role Hierarchy (5-Tier RBAC)
1. **Platform Administrator (`platform_admin`)**: KaaLink governance authority (`/platform-admin/*`). Approves/rejects/requests-info on residence registrations, suspends/reactivates residences or user accounts, manages Platform Admin roster, and inspects platform-wide audit logs.
2. **Residence Owner (`residence_owner`)**: Verified owner/authorised representative of approved residence(s). Full management over their assigned residence(s), including appointing `residence_admin` and `caretaker` staff. Never receives `platform_admin` privileges automatically.
3. **Residence Administrator (`residence_admin`)**: Operational manager appointed by an owner or Platform Admin. Manages residents, rooms, settings, invitation codes, and may appoint/manage `caretaker` staff. Cannot appoint `residence_owner` or access `/platform-admin`.
4. **Caretaker (`caretaker`)**: Day-to-day residence operations (Overview, Maintenance tickets + internal notes, Deliveries, Announcements, read-only Residents directory). Blocked from Staff management, Reports, Residence Settings, Invitation Code minting, and Membership approvals.
5. **Student Resident (`student`)**: Verified resident scoped strictly to their approved residence (`/student/*`), own FixIt tickets (excluding `isInternal == true` updates), residence announcements, community threads, and own deliveries.

## Isolation & Enforcement
- **Operational Guard**: Unapproved (`pending`, `rejected`, `info_requested`) or `suspended` residences cannot onboard residents, verify/mint invite codes, or mutate operational records.
- **Suspended Users**: Accounts marked `accountStatus == 'suspended'` are blocked from all portals and mutations in frontend guards, Express APIs, and `firestore.rules`.
- **Server-Side Authority**: Express `/api/*` endpoints verify Firebase Auth ID tokens (RS256) and inspect Firestore documents via the authenticated Firestore REST API rather than trusting client-supplied role flags.
- **No Client-Side Admin Secrets**: `BOOTSTRAP_ADMIN_EMAIL` / `PLATFORM_ADMIN_EMAILS` reside strictly on the server (`process.env.PLATFORM_ADMIN_EMAILS`).
