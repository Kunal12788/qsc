# SSR Bullion — Hallmark & Assay Center Management System

## Product Truth
SSR Bullion (`BIS LAB #AHC-88492`) is an operational BIS Hallmarking & Assay Center management platform orchestrating a 6-stage jewellery custody and verification workflow across 5 distributed Supabase projects and 5 role-scoped workstations.

## Operational Modules & User Roles
- **Views**: Sign-In Gateway (`signin.html` / `login.html`), Dashboard (`#/dashboard`), Assay Center Receive (`#/assay_center_receive`), Center Image (`#/center_image_receive`), Receive Batch (`#/receive`), Tag Generation (`#/tag-generation`), Customer Information (`#/customer-information`), Bill Generation (`#/bill-generation`), Delivery (`#/delivery`), Delivery (Assay Center) (`#/delivery-assay`), Records (`#/records-history`), Settings (`#/settings`).
- **Roles**: `SUPER ADMIN`, `ADMIN`, `ASSAY CENTER RECEIVE`, `CENTER IMAGE`, `PAYMENT`.
- **Hardware & Physical Constraints**: Live webcam piece photography + 3s/5s auto-capture, QR code decoding (`jsQR`), QZ Tray TSPL thermal barcode/HUID tag printer control, and exact physical print formats (`210mm x 17.9cm` tax invoice with `3.8cm` letterhead reserve, `76mm` intake receipt).
- **Hard Invariant**: Visual redesign only — all JS selectors, DOM IDs, Supabase multi-project sync hooks, role locks, and print geometry stay 100% unchanged.
