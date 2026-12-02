# Security Specification (Phase 0 — Payload-First Security TDD)

## 1. Data Invariants

1. **Authentication & Email Verification**: Every read and write across all 9 Firestore collections requires an authenticated user with `request.auth.token.email_verified == true`. Unauthenticated visitors can only view the Home page.
2. **PII Isolation**: Mobile numbers, government identity numbers, and street addresses live strictly in owner-only registration collections (`foodRegistrations/{uid}`, `swapRegistrations/{uid}`, `industryRegistrations/{uid}`) or two-party transaction records (`foodClaims`, `swapOrders`, `industryRequests`) readable only by the donor/seller/supplier and the receiver/buyer/requester.
3. **Food Sharing Role & FSSAI Integrity**:
   - Only a registered `donor` with a valid 14-digit `fssaiId` in `foodRegistrations/{uid}` can create a `foodListings` document, and the listing's `fssaiId` must match their registration.
   - Only a registered `receiver` (`NGO` or `Orphanage`) in `foodRegistrations/{uid}` can claim an `available` food listing, enforced atomically with `getAfter()` between `foodClaims` and `foodListings`.
4. **Smart Swap Registration & Order Atomicity**:
   - Only a user registered in `swapRegistrations/{uid}` (with 10-digit Indian mobile, 6-digit PIN code, address, and personal details) can post a `swapListings` item or place a `swapOrders` order.
   - Placing an order atomically transitions `swapListings.status` from `available` to `ordered` via `getAfter()`.
5. **Industry Connect B2B Verification**:
   - Only a company registered in `industryRegistrations/{uid}` (with 15-character GSTIN, mobile, and plant address) can publish an `industryListings` byproduct stream or submit an `industryRequests` bridge request.
6. **Terminal State Locking**: Once a `foodClaims` record reaches `completed`, a `swapOrders` record reaches `completed`, or an `industryRequests` record reaches `accepted`, no further mutations are permitted.
7. **Temporal & Immutable Field Integrity**: `createdAt == request.time` on create, `updatedAt == request.time` on update, and owner/creator UIDs and `createdAt` are immutable across updates.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Identity Spoofing on Food Listing Create**: `donorId: "other_user_uid"` while signed in as `attacker_uid` -> MUST fail (`PERMISSION_DENIED`).
2. **Missing FSSAI Registration on Food Donation**: Creating `foodListings` without a `donor` registration in `foodRegistrations/{uid}` -> MUST fail (`PERMISSION_DENIED`).
3. **Unauthorized Receiver Role Claiming Food**: A `donor` trying to claim a `foodListings` item in `foodClaims` -> MUST fail (`PERMISSION_DENIED`).
4. **Shadow Update / Ghost Field Injection**: Updating `foodRegistrations/{uid}` or `swapListings/{id}` with extra field `{ "isAdmin": true }` -> MUST fail (`hasOnly` + `affectedKeys().hasOnly` rejects).
5. **PII Blanket Read on Registrations**: Reading `/foodRegistrations/victim_uid` or `/swapRegistrations/victim_uid` as `attacker_uid` -> MUST fail (`PERMISSION_DENIED`).
6. **Unscoped List Query on Private Orders**: Listing `/swapOrders` without filtering by `buyerId == uid` or `sellerId == uid` -> MUST fail (`PERMISSION_DENIED`).
7. **Terminal State Bypass**: Updating `/foodClaims/{id}` from `completed` back to `pending_pickup` -> MUST fail (`PERMISSION_DENIED`).
8. **Invalid Document ID Poisoning**: Creating `/foodListings/invalid id with spaces and $$$` or >128 chars -> MUST fail (`isValidId` rejects).
9. **Client Timestamp Forgery**: Creating `swapListings` with backdated `createdAt` instead of `request.time` -> MUST fail (`PERMISSION_DENIED`).
10. **Non-Atomic Orphaned Food Claim**: Creating `foodClaims` without atomically updating `foodListings.status` to `claimed` -> MUST fail (`getAfter` rejects).
11. **Invalid Indian Mobile / FSSAI Format**: Registering `foodRegistrations` as `donor` with `fssaiId: "123"` or `mobileNumber: "12345"` -> MUST fail (`PERMISSION_DENIED`).
12. **Unverified Email Access**: Attempting any read/write with `email_verified: false` -> MUST fail (`PERMISSION_DENIED`).
