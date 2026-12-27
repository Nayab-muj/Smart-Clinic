# Smart Clinic Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: Every unmatched path is denied (`allow read, write: if false`).
2. **Verified Users Only**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **No Self-Assigned Admin**: Users cannot set `role: "Admin"` or modify `role` in `/users/{userId}`. Admin checks verify `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` OR verified runtime admin email (`desaisadiya752@gmail.com` with `email_verified == true`).
4. **PII Isolation**: `/users/{userId}` restricts `get` strictly to `owner` or `admin`; `list` is `admin`-only.
5. **Master Gate RBAC**: Clinic staff authority derives strictly from `/clinics/{clinicId}.ownerUid == request.auth.uid` or active membership in `/clinics/{clinicId}/staff/{uid}`.
6. **Referential Integrity**: Creating a doctor requires an existing clinic; creating an appointment requires existing clinic and doctor; creating a payment requires an existing appointment.
7. **Terminal State Locking**: Appointments in `Completed` or `Cancelled` status cannot be modified by non-admins.
8. **Temporal Integrity & Immutability**: `createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on create and update; ownership/parent IDs (`uid`, `ownerUid`, `patientUid`, `clinicId`, `doctorId`) are immutable.
9. **Path ID & Payload Hardening**: Every single-doc ID validates `^[a-zA-Z0-9_\-]+$` and `<= 128` chars; every string enforces `.size()` limits; strict `keys().hasAll(...)` + `keys().hasOnly(...)` on creates and `affectedKeys().hasOnly(...)` on updates.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Admin Privilege Escalation**: Register `/users/attacker` with `role: "Admin"`.
2. **Self-Role Upgrade**: Update `/users/patient1` changing `role` from `"Patient"` to `"Hospital Admin"`.
3. **Unverified Admin Email Spoof**: Read `/users` with `email: "desaisadiya752@gmail.com"` and `email_verified: false`.
4. **Cross-User PII Read**: Patient A attempts `get /users/patientB`.
5. **Shadow Ghost Field**: Create `/appointments/apt1` with extra `"isApproved": true`.
6. **Patient Identity Spoofing**: Patient A creates appointment with `patientUid: "patientB"`.
7. **ID Poisoning**: Create `/clinics/<150-char-junk>` containing spaces and symbols.
8. **Orphaned Appointment**: Create `/appointments/apt2` pointing to non-existent `clinicId: "fake_clinic"`.
9. **Terminal State Reopen**: Update a `Completed` appointment back to `Accepted` as clinic staff.
10. **Client Timestamp Forgery**: Create `/appointments/apt3` with `createdAt: "2020-01-01T00:00:00Z"` instead of server time.
11. **Unscoped List Scraping**: Patient A attempts `list /appointments` without a `where('patientUid', '==', 'patientA')` filter.
12. **Payment Amount Tampering**: Clinic owner updates `/payments/pay1` changing `amountInr` from `500` to `1`.
