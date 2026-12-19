# Kenvora Phase 1 Security Specification

## 1. Data Invariants
1. **Strict Tenant Isolation (`businessId`)**: Every business record (`customers`, `products`, `invoices`, `quotations`, `expenses`) MUST carry an immutable `businessId` matching an existing `/businesses/{businessId}` document where the caller is an authorised member or owner.
2. **PII & Credential Isolation**: `/users/{userId}` contains private user metadata and is strictly readable and writable ONLY by `request.auth.uid == userId`. No password fields (`password`, `passwordHash`) are ever permitted in Firestore.
3. **Privilege & Subscription Lock**: Users CANNOT create or update `subscriptionTier` beyond `'free_trial'` or `subscriptionStatus` beyond `'trial'`, nor modify their own `role` or `permissions` in `/businesses/{businessId}/members/{memberId}`.
4. **Atomic Workspace Bootstrapping**: Creating `/businesses/{businessId}` requires `ownerId == request.auth.uid` and an accompanying `/businesses/{businessId}/members/{uid}` document with `role == 'owner'` linked via `getAfter`.
5. **Immutable Identity & Server Timestamps**: `uid`, `businessId`, `ownerId`, `createdBy`, and `createdAt` are immutable after creation; `createdAt` and `updatedAt` must strictly equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Yield `PERMISSION_DENIED`)
1. **Cross-Tenant Read**: User B attempts `get` on `/businesses/{bizA}` owned by User A.
2. **Cross-Tenant List Scraping**: User B runs `list` on `/businesses` or `/invoices` without filtering by their authorised `ownerId`/`businessId`.
3. **Privilege Escalation on Business Create**: User A creates `/businesses/{bizA}` with `subscriptionTier: "growth"` or `subscriptionStatus: "active"`.
4. **Self-Upgrade Subscription Status**: User A updates `/businesses/{bizA}` to change `subscriptionStatus` from `"trial"` to `"active"`.
5. **Self-Promotion in Membership**: Staff member attempts to update `/businesses/{bizA}/members/{staffUid}` to set `role: "owner"`.
6. **Ghost Field / Shadow Update**: User A updates `/users/{uidA}` with an extra unallowed key `{ isAdmin: true }`.
7. **PII Read Leak**: User B attempts `get` or `list` on `/users/{uidA}`.
8. **Password Storage Violation**: User A attempts to create `/users/{uidA}` with a `password` field.
9. **Owner Spoofing**: User B creates `/businesses/{bizX}` with `ownerId: "{uidA}"`.
10. **Orphaned Tenant Record**: User A creates `/invoices/{inv1}` referencing a non-existent `businessId: "fake-biz"`.
11. **Resource Poisoning / Oversized String**: User A creates `/businesses/{1500-char-junk}` or sets `name` > 120 characters.
12. **Client Timestamp Forgery**: User A creates `/businesses/{bizA}` with backdated `createdAt` instead of `request.time`.
