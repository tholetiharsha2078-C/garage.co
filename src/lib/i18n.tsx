'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/utils/supabase/client';
import type { LanguageCode } from '@/types/database';

export interface TranslationDictionary {
  // Brand & common
  appName: string;
  builtForIndia: string;
  loading: string;
  save: string;
  saving: string;
  saved: string;
  cancel: string;
  optional: string;
  logout: string;
  loggingOut: string;
  backToHome: string;
  phaseBadge: string;
  readyForPhase2: string;

  // Roles
  roleOwner: string;
  roleBilling: string;
  roleMechanic: string;

  // Controls
  lightMode: string;
  darkMode: string;
  toggleTheme: string;
  language: string;

  // Navigation
  navHome: string;
  navJobs: string;
  navBilling: string;
  navWarehouse: string;
  navCustomers: string;
  navMoreTools: string;
  navSettings: string;
  collapseSidebar: string;
  expandSidebar: string;

  // Landing
  landingBadge: string;
  landingTitle: string;
  landingSubtitle: string;
  garageLogin: string;
  registerGarage: string;
  feature1Title: string;
  feature1Desc: string;
  feature2Title: string;
  feature2Desc: string;
  feature3Title: string;
  feature3Desc: string;

  // Auth
  loginTitle: string;
  loginSubtitle: string;
  signupTitle: string;
  signupSubtitle: string;
  emailLabel: string;
  emailPlaceholder: string;
  passwordLabel: string;
  confirmPasswordLabel: string;
  signInButton: string;
  signingIn: string;
  createAccountButton: string;
  creatingAccount: string;
  noAccountPrompt: string;
  haveAccountPrompt: string;
  checkEmailTitle: string;
  checkEmailDesc: string;
  backToLogin: string;

  // Onboarding
  onboardingBadge: string;
  onboardingTitle: string;
  onboardingSubtitle: string;
  garageNameLabel: string;
  garageNamePlaceholder: string;
  garageSlugLabel: string;
  slugPreviewPrefix: string;
  ownerNameLabel: string;
  ownerNamePlaceholder: string;
  phoneLabel: string;
  phonePlaceholder: string;
  upiIdLabel: string;
  upiIdPlaceholder: string;
  gstNumberLabel: string;
  gstNumberPlaceholder: string;
  launchGarageButton: string;
  settingUpGarage: string;
  onboardingSuccessTitle: string;
  onboardingSuccessDesc: string;

  // Dashboard Home
  welcomeBack: string;
  homeSubtitle: string;
  vehiclesOnFloor: string;
  readyForPickup: string;
  todaysCollection: string;
  todaysRealProfit: string;
  ownerOnlyBadge: string;
  actionCenterTitle: string;
  actionCenterSubtitle: string;
  tabNewBookings: string;
  tabFollowUpsToday: string;
  tabLowStockDues: string;
  emptyBookingsTitle: string;
  emptyBookingsDesc: string;
  emptyFollowUpsTitle: string;
  emptyFollowUpsDesc: string;
  emptyLowStockTitle: string;
  emptyLowStockDesc: string;

  // Quick Action FAB & Drawer
  quickActionTitle: string;
  quickActionSubtitle: string;
  actionNewJobCard: string;
  actionNewJobCardDesc: string;
  actionQuickBill: string;
  actionQuickBillDesc: string;
  actionAddExpense: string;
  actionAddExpenseDesc: string;

  // More Tools Drawer
  moreToolsTitle: string;
  moreToolsSubtitle: string;
  toolSubletWork: string;
  toolSubletWorkDesc: string;
  toolPettyCash: string;
  toolPettyCashDesc: string;
  toolCommission: string;
  toolCommissionDesc: string;
  toolDocReminders: string;
  toolDocRemindersDesc: string;
  toolSettings: string;
  toolSettingsDesc: string;
  noExtraToolsEnabled: string;

  // Settings (Owner Only)
  settingsTitle: string;
  settingsSubtitle: string;
  garageProfileTitle: string;
  garageProfileDesc: string;
  moduleTogglesTitle: string;
  moduleTogglesDesc: string;
  moduleSubletTitle: string;
  moduleSubletDesc: string;
  modulePettyCashTitle: string;
  modulePettyCashDesc: string;
  moduleCommissionTitle: string;
  moduleCommissionDesc: string;
  moduleDocRemindersTitle: string;
  moduleDocRemindersDesc: string;
  staffListTitle: string;
  staffListDesc: string;
  inviteStaffButton: string;
  inviteStaffPlaceholder: string;
  statusActive: string;
  statusInactive: string;

  // Placeholder pages
  jobsPageTitle: string;
  jobsPageDesc: string;
  billingPageTitle: string;
  billingPageDesc: string;
  warehousePageTitle: string;
  warehousePageDesc: string;
  customersPageTitle: string;
  customersPageDesc: string;

  // Mechanic Floor
  mechanicFloorTitle: string;
  mechanicFloorSubtitle: string;
  assignedVehiclesTitle: string;
  assignedVehiclesDesc: string;

  // Phase 2: Staff Creation
  addStaffButton: string;
  addStaffTitle: string;
  addStaffSubtitle: string;
  staffNameLabel: string;
  staffRoleLabel: string;
  preferredLanguageLabel: string;
  createStaffButton: string;
  creatingStaff: string;
  youBadge: string;

  // Phase 2: 30-Second Job Card & Live Workshop
  newJobCardTitle: string;
  newJobCardSubtitle: string;
  regNumberLabel: string;
  regNumberPlaceholder: string;
  returningCustomerBadge: string;
  pastVisits: string;
  customerNameLabel: string;
  vehicleTypeLabel: string;
  brandModelLabel: string;
  brandModelPlaceholder: string;
  odometerLabel: string;
  complaintsLabel: string;
  complaintsPlaceholder: string;
  voiceInput: string;
  listening: string;
  intakeMediaLabel: string;
  takePhotoVideo: string;
  assignMechanicLabel: string;
  unassignedOption: string;
  vehicleDocsSection: string;
  insuranceExpiryLabel: string;
  pucExpiryLabel: string;
  createJobCardButton: string;
  creatingJobCard: string;

  // Phase 2: Job Statuses & Board
  statusCheckedIn: string;
  statusEstimateSent: string;
  statusApproved: string;
  statusInProgress: string;
  statusQualityCheck: string;
  statusReady: string;
  statusDelivered: string;
  filterAllActive: string;
  filterAll: string;
  searchJobsPlaceholder: string;
  noJobsFound: string;
  noJobsFoundDesc: string;
  photosCount: string;

  // Phase 2: Job Detail & Estimate
  backToJobs: string;
  statusProgression: string;
  mediaGallery: string;
  addMediaButton: string;
  noMediaYet: string;
  estimateItemsTitle: string;
  pendingApprovalBadge: string;
  approveButton: string;
  addPartTab: string;
  addLaborTab: string;
  addSubletTab: string;
  customerProvidedPart: string;
  estimatedTotal: string;
  partsSubtotal: string;
  laborSubtotal: string;
  subletSubtotal: string;
  sendWhatsAppEstimate: string;

  // Phase 2: Mechanic Floor Actions
  startWorkButton: string;
  markWorkDoneButton: string;
  mechanicNotesLabel: string;
  mechanicNotesPlaceholder: string;
  saveNotesButton: string;
  uploadProofButton: string;
  requestPartTitle: string;
  requestPartButton: string;
  requestedPartsTitle: string;
  inStockLabel: string;

  // Phase 3: Warehouse, Warranties & Vendor Khata
  warehouseTabStock: string;
  warehouseTabWarranties: string;
  warehouseTabVendors: string;
  lowStockBadge: string;
  buyingPriceLabel: string;
  sellingPriceLabel: string;
  marginLabel: string;
  addPartButton: string;
  restockButton: string;
  addVendorButton: string;
  recordVendorPayment: string;
  warrantyActive: string;
  warrantyExpiringSoon: string;
  warrantyExpired: string;

  // Phase 3: Billing, Khata & Invoice Generator
  generateBillButton: string;
  viewInvoiceButton: string;
  billingTabHistory: string;
  billingTabKhata: string;
  newQuickBillButton: string;
  recordPaymentButton: string;
  whatsappReminderButton: string;
  gstBillToggle: string;
  cashMemoLabel: string;
  gstInvoiceLabel: string;
  addPartOnTheFly: string;
  attachWarranty: string;
  discountLabel: string;
  billingDiscountCapHint: string;
  paymentModeLabel: string;
  paidAmountLabel: string;
  balanceToKhataLabel: string;
  finalizeInvoiceButton: string;
  downloadPdfButton: string;
  thermalPrintButton: string;
  sendBillWhatsAppButton: string;
  paidInFullStamp: string;

  // Phase 4: CRM Retention, Extra Tools & WhatsApp Plan
  crmTabDirectory: string;
  crmTabRetention: string;
  retentionServiceDue: string;
  retentionPucInsurance: string;
  retentionWarrantyExpiring: string;
  retentionLostCustomers: string;
  sentTodayBadge: string;
  oneClickWhatsApp: string;
  autoSendWhatsApp: string;
  subletTrackerTitle: string;
  pettyCashboxTitle: string;
  commissionsTitle: string;
  activityLogsTitle: string;
  whatsappPlanTitle: string;
  whatsappPlanDesc: string;
  planBasicLabel: string;
  planProLabel: string;

  // Phase 5: 3D Customer Showroom, Bookings & QR Standee
  servicePartnerLabel: string;
  showroomSignInTab: string;
  showroomRegisterTab: string;
  showroomEnterBtn: string;
  showroomRegisterBtn: string;
  showroomTabTracker: string;
  showroomTabServiceBook: string;
  showroomTabWarrantyVault: string;
  bookPitSlot: string;
  bookingConfirmedTitle: string;
  morningSlot: string;
  afternoonSlot: string;
  stepService: string;
  stepSlot: string;
  stepConfirm: string;
  selectVehicle: string;
  selectServiceType: string;
  preferredDate: string;
  timeSlotLabel: string;
  notesOptional: string;
  confirmBookingBtn: string;
  nextLabel: string;
  backLabel: string;
  doneLabel: string;
  serviceInterval: string;
  insuranceHealth: string;
  pucEmission: string;
  serviceStatusOptimal: string;
  serviceDueSoon: string;
  serviceDueNow: string;
  noPriorVisit: string;
  notRecorded: string;
  updateAtCounter: string;
  expiredLabel: string;
  renewImmediately: string;
  expiringSoon: string;
  activeValid: string;
  approveEstimateBtn: string;
  pendingCustomerApprovalBadge: string;
  downloadBillPdf: string;
  qrStandeeTitle: string;
  qrStandeeDesc: string;
  downloadQrStandeePdf: string;
  openShowroomLabel: string;
  copyCustomerLink: string;
  copiedLabel: string;
  confirmBookingOwnerBtn: string;
  convertToJobCardBtn: string;
  noBookingsYet: string;

  // v2.1: Collections & Profit, Password Recovery, Job Timer & Live Alerts
  navCollections: string;
  collectionsTitle: string;
  collectionsSubtitle: string;
  filterToday: string;
  filterThisWeek: string;
  filterThisMonth: string;
  filterCustomRange: string;
  totalCollectionLabel: string;
  totalExpensesLabel: string;
  netRealProfitLabel: string;
  pendingCustomerKhataLabel: string;
  pendingVendorKhataLabel: string;
  revenueExclGstLabel: string;
  unifiedLedgerTitle: string;
  ledgerAll: string;
  ledgerMoneyIn: string;
  ledgerMoneyOut: string;
  exportCsvBtn: string;
  forgotPasswordLink: string;
  forgotPasswordTitle: string;
  forgotPasswordSubtitle: string;
  sendResetLinkBtn: string;
  sendingResetLink: string;
  resetEmailSentTitle: string;
  resetEmailSentDesc: string;
  resetPasswordTitle: string;
  resetPasswordSubtitle: string;
  newPasswordLabel: string;
  updatePasswordBtn: string;
  passwordUpdatedMsg: string;
  resetLinkExpiredTitle: string;
  resetLinkExpiredDesc: string;
  requestNewResetLink: string;
  servicePresetLabel: string;
  estDurationMinsLabel: string;
  liveWorkTimerLabel: string;
  runningBehindLabel: string;
  estReadyIn: string;
  delayedEtaTarget: string;
  extendEta30Btn: string;
  workCompletedBanner: string;
  notifyCustomerWaBtn: string;
  customerDelayMessage: string;
  enableLiveAlertsBtn: string;
  alertsEnabledLabel: string;
}

const dictionaries: Record<LanguageCode, TranslationDictionary> = {
  en: {
    appName: 'Garage.co',
    builtForIndia: 'Built for Indian 2W & 4W Workshops',
    loading: 'Loading...',
    save: 'Save',
    saving: 'Saving...',
    saved: 'Saved',
    cancel: 'Cancel',
    optional: 'Optional',
    logout: 'Logout',
    loggingOut: 'Signing out...',
    backToHome: 'Back to Home',
    phaseBadge: 'Phase 1 Foundation',
    readyForPhase2: 'Module shell ready for Phase 2',

    roleOwner: 'Owner',
    roleBilling: 'Billing',
    roleMechanic: 'Mechanic',

    lightMode: 'Light',
    darkMode: 'Dark',
    toggleTheme: 'Toggle theme',
    language: 'Language',

    navHome: 'Home',
    navJobs: 'Jobs',
    navBilling: 'Billing',
    navWarehouse: 'Warehouse',
    navCustomers: 'Customers',
    navMoreTools: 'More Tools',
    navSettings: 'Settings',
    collapseSidebar: 'Collapse sidebar',
    expandSidebar: 'Expand sidebar',

    landingBadge: 'Multi-Tenant Workshop SaaS for India',
    landingTitle: 'Run Your 2W & 4W Garage Without Chaos.',
    landingSubtitle:
      'Digital job cards, GST/non-GST billing, parts margin protection, and mechanic floor clarity — tailored for Indian workshops.',
    garageLogin: 'Garage Login',
    registerGarage: 'Register Your Garage',
    feature1Title: 'Strict 3-Role Security',
    feature1Desc:
      'Owner profit & buying costs stay locked from Billing and Mechanic logins via Postgres RLS.',
    feature2Title: '5-Minute Onboarding',
    feature2Desc:
      'Set up your garage and auto-load 25 essential Indian 2W & 4W starter spare parts instantly.',
    feature3Title: 'EN / हिं / ಕ Support',
    feature3Desc:
      'Every staff member can switch between English, Hindi, and Kannada with instant persistence.',

    loginTitle: 'Welcome back to Garage.co',
    loginSubtitle: 'Sign in with your workshop email and password.',
    signupTitle: 'Create your Garage.co account',
    signupSubtitle: 'Step 1 of 2: Create your owner login to register your garage.',
    emailLabel: 'Email Address',
    emailPlaceholder: 'owner@mygarage.in',
    passwordLabel: 'Password',
    confirmPasswordLabel: 'Confirm Password',
    signInButton: 'Sign In',
    signingIn: 'Signing in...',
    createAccountButton: 'Create Account',
    creatingAccount: 'Creating account...',
    noAccountPrompt: 'New workshop?',
    haveAccountPrompt: 'Already registered?',
    checkEmailTitle: 'Check your email to confirm your account',
    checkEmailDesc:
      'We sent a confirmation link to your email. Open that link, then return and sign in to finish your 5-minute garage setup.',
    backToLogin: 'Go to Login',

    onboardingBadge: '5-Minute Workshop Setup',
    onboardingTitle: 'Set Up Your Garage',
    onboardingSubtitle:
      'We will create your multi-tenant workspace and pre-load 25 common Indian 2W & 4W spare parts.',
    garageNameLabel: 'Garage Name',
    garageNamePlaceholder: 'e.g. Sri Sai Motors',
    garageSlugLabel: 'Workshop URL Slug',
    slugPreviewPrefix: 'garage.co/',
    ownerNameLabel: 'Owner Full Name',
    ownerNamePlaceholder: 'e.g. Rajesh Kumar',
    phoneLabel: 'Mobile Number',
    phonePlaceholder: '+91 98765 43210',
    upiIdLabel: 'UPI ID',
    upiIdPlaceholder: 'srisaimotors@okicici',
    gstNumberLabel: 'GST Number',
    gstNumberPlaceholder: '29ABCDE1234F1Z5',
    launchGarageButton: 'Launch My Garage',
    settingUpGarage: 'Setting up workspace & 25 parts...',
    onboardingSuccessTitle: 'Garage Ready! 25 common parts pre-loaded',
    onboardingSuccessDesc: 'Redirecting you to your workshop dashboard...',

    welcomeBack: 'Action Center',
    homeSubtitle: 'Today’s workshop floor snapshot and priority actions.',
    vehiclesOnFloor: 'Vehicles on Floor',
    readyForPickup: 'Ready for Pickup',
    todaysCollection: "Today's Collection",
    todaysRealProfit: "Today's Real Profit",
    ownerOnlyBadge: 'Owner Only',
    actionCenterTitle: 'Priority Queues',
    actionCenterSubtitle: 'Stay on top of bookings, service reminders, and stock alerts.',
    tabNewBookings: 'New Bookings',
    tabFollowUpsToday: 'Follow-ups Today',
    tabLowStockDues: 'Low Stock & Dues',
    emptyBookingsTitle: 'No pending bookings yet',
    emptyBookingsDesc:
      'Customer service appointments and walk-in booking requests will appear here in Phase 2.',
    emptyFollowUpsTitle: 'No follow-ups due today',
    emptyFollowUpsDesc:
      'Upcoming insurance, PUC, and periodic service reminders will show here automatically.',
    emptyLowStockTitle: 'All 25 starter parts stocked',
    emptyLowStockDesc:
      'Parts falling below threshold and customer Khata dues will surface here automatically.',

    quickActionTitle: 'Quick Action',
    quickActionSubtitle: 'Start a common workshop workflow in one tap.',
    actionNewJobCard: 'New Job Card',
    actionNewJobCardDesc: 'Check in a 2W or 4W vehicle (Coming in Phase 2)',
    actionQuickBill: 'Quick Bill',
    actionQuickBillDesc: 'Generate a counter GST or cash bill (Coming in Phase 3)',
    actionAddExpense: 'Add Expense',
    actionAddExpenseDesc: 'Log tea, courier, or small workshop spend (Coming in Phase 4)',

    moreToolsTitle: 'More Tools',
    moreToolsSubtitle: 'Modules controlled by Owner in Settings.',
    toolSubletWork: 'Sublet Work',
    toolSubletWorkDesc: 'Lathe, painting & outside partner jobs',
    toolPettyCash: 'Petty Cash',
    toolPettyCashDesc: 'Daily workshop cash register & expenses',
    toolCommission: 'Mechanic Commissions',
    toolCommissionDesc: 'Incentives & labor payout tracking',
    toolDocReminders: 'Document Reminders',
    toolDocRemindersDesc: 'Insurance, PUC & service due alerts',
    toolSettings: 'Garage Settings',
    toolSettingsDesc: 'Modules, staff roles & GST/UPI profile',
    noExtraToolsEnabled: 'No optional modules are currently enabled.',

    settingsTitle: 'Garage Settings',
    settingsSubtitle: 'Owner-only control over optional modules and workshop staff.',
    garageProfileTitle: 'Workshop Profile',
    garageProfileDesc: 'Core identity configured during onboarding.',
    moduleTogglesTitle: 'Optional Feature Modules',
    moduleTogglesDesc:
      'Enable or hide optional tools. Changes sync immediately to your More Tools drawer.',
    moduleSubletTitle: 'Sublet Work Tracking',
    moduleSubletDesc: 'Track outsourced lathe, denting, painting, and AC jobs.',
    modulePettyCashTitle: 'Petty Cash Ledger',
    modulePettyCashDesc: 'Allow billing and owner to record daily workshop expenses.',
    moduleCommissionTitle: 'Mechanic Commissions',
    moduleCommissionDesc: 'Track per-job labor commissions for technicians.',
    moduleDocRemindersTitle: 'Document & Service Reminders',
    moduleDocRemindersDesc: 'Track insurance, PUC, and next service due dates.',
    staffListTitle: 'Staff & Role Access',
    staffListDesc: 'Manage Owner, Billing, and Mechanic access for your garage.',
    inviteStaffButton: 'Invite Staff (Phase 2)',
    inviteStaffPlaceholder:
      'Billing & Mechanic email/phone invitations with automatic role assignment will launch in Phase 2.',
    statusActive: 'Active',
    statusInactive: 'Inactive',

    jobsPageTitle: 'Job Cards & Floor Board',
    jobsPageDesc:
      'Check-ins, 2W/4W inspection photos, customer WhatsApp estimates, and mechanic assignment arrive in Phase 2.',
    billingPageTitle: 'GST & Quick Billing',
    billingPageDesc:
      'GST/non-GST invoices, UPI QR collection, and customer Khata ledger arrive in Phase 3.',
    warehousePageTitle: 'Spare Parts Warehouse',
    warehousePageDesc:
      '25 Indian 2W & 4W starter parts are already seeded in your database. Live stock adjustments and owner-only cost margins arrive in Phase 3.',
    customersPageTitle: 'Customers & Vehicles',
    customersPageDesc:
      'Customer directory, vehicle service history, and pending Khata dues arrive in Phase 2.',

    mechanicFloorTitle: 'Mechanic Floor',
    mechanicFloorSubtitle: 'Focused view — zero billing or financial clutter.',
    assignedVehiclesTitle: 'No assigned vehicles right now',
    assignedVehiclesDesc:
      'Vehicles assigned to you for service, diagnostics, and quality check will appear here live.',

    addStaffButton: 'Add Staff',
    addStaffTitle: 'Create Staff Account',
    addStaffSubtitle:
      'Create a login for a Billing Manager or Mechanic in your garage.',
    staffNameLabel: 'Full Name',
    staffRoleLabel: 'Role',
    preferredLanguageLabel: 'Preferred Language',
    createStaffButton: 'Create Staff Account',
    creatingStaff: 'Creating account...',
    youBadge: 'You',

    newJobCardTitle: 'New Job Card',
    newJobCardSubtitle: '30-second vehicle check-in with photos & voice notes.',
    regNumberLabel: 'Registration Number',
    regNumberPlaceholder: 'KA01AB1234',
    returningCustomerBadge: 'Returning Customer',
    pastVisits: 'past visits',
    customerNameLabel: 'Customer Name',
    vehicleTypeLabel: 'Vehicle Type',
    brandModelLabel: 'Brand & Model',
    brandModelPlaceholder: 'e.g. Honda Activa 6G / Maruti Swift',
    odometerLabel: 'Odometer (km)',
    complaintsLabel: 'Customer Complaints',
    complaintsPlaceholder: 'Describe issues or tap mic to speak...',
    voiceInput: 'Speak',
    listening: 'Listening...',
    intakeMediaLabel: 'Intake Photos / Videos',
    takePhotoVideo: 'Camera / Gallery',
    assignMechanicLabel: 'Assign Mechanic',
    unassignedOption: 'Unassigned',
    vehicleDocsSection: 'Vehicle Documents (Optional)',
    insuranceExpiryLabel: 'Insurance Expiry',
    pucExpiryLabel: 'PUC Expiry',
    createJobCardButton: 'Check In Vehicle',
    creatingJobCard: 'Creating job card...',

    statusCheckedIn: 'Checked In',
    statusEstimateSent: 'Estimate Sent',
    statusApproved: 'Approved',
    statusInProgress: 'In Progress',
    statusQualityCheck: 'Quality Check',
    statusReady: 'Ready',
    statusDelivered: 'Delivered',
    filterAllActive: 'All Active',
    filterAll: 'All',
    searchJobsPlaceholder: 'Search reg number, customer, phone...',
    noJobsFound: 'No job cards match your filter',
    noJobsFoundDesc: 'Tap New Job Card to check in a 2W or 4W vehicle.',
    photosCount: 'media',

    backToJobs: 'All Jobs',
    statusProgression: 'Job Status',
    mediaGallery: 'Intake & Proof Media',
    addMediaButton: 'Add Photo / Video',
    noMediaYet: 'No photos or videos uploaded yet.',
    estimateItemsTitle: 'Estimate & Job Items',
    pendingApprovalBadge: 'Pending Approval',
    approveButton: 'Approve',
    addPartTab: 'Add Part',
    addLaborTab: 'Add Labor',
    addSubletTab: 'Add Sublet',
    customerProvidedPart: 'Customer Provided Part (₹0)',
    estimatedTotal: 'Estimated Total',
    partsSubtotal: 'Parts',
    laborSubtotal: 'Labor',
    subletSubtotal: 'Sublet',
    sendWhatsAppEstimate: 'Send Estimate on WhatsApp',

    startWorkButton: 'Start Work',
    markWorkDoneButton: 'Mark Work Done',
    mechanicNotesLabel: 'Mechanic Notes',
    mechanicNotesPlaceholder: 'Add inspection notes or tap mic to speak...',
    saveNotesButton: 'Save Notes',
    uploadProofButton: 'Upload Broken Part / Proof',
    requestPartTitle: 'Request Part Needed',
    requestPartButton: 'Request Part',
    requestedPartsTitle: 'Requested & Added Parts',
    inStockLabel: 'in stock',

    warehouseTabStock: 'Spare Parts Stock',
    warehouseTabWarranties: 'Active Warranties Vault',
    warehouseTabVendors: 'Parts Vendor Khata',
    lowStockBadge: 'Low Stock',
    buyingPriceLabel: 'Buying',
    sellingPriceLabel: 'Selling',
    marginLabel: 'Margin',
    addPartButton: 'Add Part',
    restockButton: 'Restock',
    addVendorButton: 'Add Vendor',
    recordVendorPayment: 'Pay Vendor',
    warrantyActive: 'Active',
    warrantyExpiringSoon: 'Expiring Soon',
    warrantyExpired: 'Expired',

    generateBillButton: 'Generate Bill',
    viewInvoiceButton: 'View Invoice',
    billingTabHistory: 'Invoices History',
    billingTabKhata: 'Customer Khata',
    newQuickBillButton: 'New Quick Bill',
    recordPaymentButton: 'Record Payment',
    whatsappReminderButton: 'WhatsApp Reminder',
    gstBillToggle: 'GST Tax Invoice',
    cashMemoLabel: 'Cash Memo (0% Tax)',
    gstInvoiceLabel: 'GST Invoice',
    addPartOnTheFly: 'Add Part on the Fly',
    attachWarranty: 'Attach Warranty',
    discountLabel: 'Discount (₹)',
    billingDiscountCapHint: 'Billing staff discount capped at 5%',
    paymentModeLabel: 'Payment Mode',
    paidAmountLabel: 'Paid Amount (₹)',
    balanceToKhataLabel: 'Balance to Khata',
    finalizeInvoiceButton: 'Finalize & Generate Bill',
    downloadPdfButton: 'Download A4 PDF',
    thermalPrintButton: 'Thermal Print',
    sendBillWhatsAppButton: 'Send Bill on WhatsApp',
    paidInFullStamp: 'Paid in Full',

    crmTabDirectory: 'Customer Directory',
    crmTabRetention: 'Retention & Reminders',
    retentionServiceDue: 'Service Due',
    retentionPucInsurance: 'PUC & Insurance',
    retentionWarrantyExpiring: 'Warranty Expiring',
    retentionLostCustomers: 'Lost Customers',
    sentTodayBadge: 'Sent Today ✓',
    oneClickWhatsApp: '1-Click WhatsApp',
    autoSendWhatsApp: 'Auto-Send WhatsApp',
    subletTrackerTitle: 'Outsourced / Sublet Work',
    pettyCashboxTitle: 'Daily Petty Cashbox',
    commissionsTitle: 'Mechanic Commissions',
    activityLogsTitle: 'Owner Activity Logs',
    whatsappPlanTitle: 'WhatsApp Plan & Automation',
    whatsappPlanDesc:
      'Switch between Basic (1-Click Manual) and Pro (Auto WhatsApp API) for testing.',
    planBasicLabel: 'Basic — 1-Click Manual',
    planProLabel: 'Pro — Auto WhatsApp',
    servicePartnerLabel: 'Your Service Partner',
    showroomSignInTab: 'Existing Vehicle',
    showroomRegisterTab: 'New Vehicle / Register',
    showroomEnterBtn: 'Enter 3D Showroom',
    showroomRegisterBtn: 'Create Showroom Pass',
    showroomTabTracker: 'Live Pit-Stop',
    showroomTabServiceBook: 'Digital Service Book',
    showroomTabWarrantyVault: 'Warranty Vault',
    bookPitSlot: 'Book Service Slot',
    bookingConfirmedTitle: 'Pit-Stop Slot Reserved!',
    morningSlot: 'Morning Bay',
    afternoonSlot: 'Afternoon Bay',
    stepService: 'Service',
    stepSlot: 'Date & Slot',
    stepConfirm: 'Confirm',
    selectVehicle: 'Select Vehicle',
    selectServiceType: 'Choose Service Package',
    preferredDate: 'Preferred Date',
    timeSlotLabel: 'Workshop Slot',
    notesOptional: 'Notes / Specific Issues (Optional)',
    confirmBookingBtn: 'Lock Service Slot',
    nextLabel: 'Continue',
    backLabel: 'Back',
    doneLabel: 'Done',
    serviceInterval: 'Service Health',
    insuranceHealth: 'Insurance',
    pucEmission: 'PUC Emission',
    serviceStatusOptimal: 'Optimal',
    serviceDueSoon: 'Due Soon',
    serviceDueNow: 'Service Due',
    noPriorVisit: 'Ready for 1st Log',
    notRecorded: 'Not Recorded',
    updateAtCounter: 'Share at Workshop',
    expiredLabel: 'Expired',
    renewImmediately: 'Renew Soon',
    expiringSoon: 'Expiring Soon',
    activeValid: 'Valid',
    approveEstimateBtn: 'Approve Estimate',
    pendingCustomerApprovalBadge: 'Pending Your Approval',
    downloadBillPdf: 'Download A4 PDF',
    qrStandeeTitle: 'Customer 3D Showroom & QR Standee',
    qrStandeeDesc:
      'Print and place this QR code at your billing desk so customers can scan and enter their 3D vehicle showroom.',
    downloadQrStandeePdf: 'Download QR Standee PDF',
    openShowroomLabel: 'Open Showroom',
    copyCustomerLink: 'Copy Link',
    copiedLabel: 'Copied!',
    confirmBookingOwnerBtn: 'Confirm Slot',
    convertToJobCardBtn: 'Convert to Job Card',
    noBookingsYet: 'No pending or confirmed online bookings yet.',
    navCollections: 'Collections',
    collectionsTitle: 'Collections & Profit',
    collectionsSubtitle:
      'Complete cashflow ledger, direct expenses, and net real profit (IST)',
    filterToday: 'Today',
    filterThisWeek: 'This Week',
    filterThisMonth: 'This Month',
    filterCustomRange: 'Custom Date Range',
    totalCollectionLabel: 'Total Collection',
    totalExpensesLabel: 'Total Expenses',
    netRealProfitLabel: 'Net Real Profit',
    pendingCustomerKhataLabel: 'Pending Customer Khata',
    pendingVendorKhataLabel: 'Pending Vendor Khata',
    revenueExclGstLabel: 'Revenue (Excl. GST)',
    unifiedLedgerTitle: 'Unified Money Ledger',
    ledgerAll: 'All',
    ledgerMoneyIn: 'Money In',
    ledgerMoneyOut: 'Money Out',
    exportCsvBtn: 'Export CSV',
    forgotPasswordLink: 'Forgot Password?',
    forgotPasswordTitle: 'Reset Your Password',
    forgotPasswordSubtitle:
      'Enter your staff or owner email and we will send a secure reset link.',
    sendResetLinkBtn: 'Send Reset Link',
    sendingResetLink: 'Sending reset link...',
    resetEmailSentTitle: 'Check your email',
    resetEmailSentDesc: 'We sent a password reset link to',
    resetPasswordTitle: 'Choose New Password',
    resetPasswordSubtitle: 'Enter a strong new password (at least 6 characters).',
    newPasswordLabel: 'New Password',
    updatePasswordBtn: 'Update Password',
    passwordUpdatedMsg: 'Password updated! Redirecting to your garage...',
    resetLinkExpiredTitle: 'Reset link expired or invalid',
    resetLinkExpiredDesc:
      'Your password reset link has expired or was already used. Request a fresh link below.',
    requestNewResetLink: 'Request New Reset Link',
    servicePresetLabel: 'Service Preset & Est. Time',
    estDurationMinsLabel: 'Est. Time',
    liveWorkTimerLabel: 'Live Work Timer',
    runningBehindLabel: 'Behind Schedule',
    estReadyIn: 'Est. Ready in',
    delayedEtaTarget: 'Updated ETA:',
    extendEta30Btn: '+30m / Mark Delayed',
    workCompletedBanner: 'Work Completed — Ready for Pickup!',
    notifyCustomerWaBtn: 'Notify Customer on WhatsApp',
    customerDelayMessage:
      'Running slightly behind schedule due to an unforeseen workshop situation. Our technician is actively working on your vehicle — you will be updated the moment it is completed.',
    enableLiveAlertsBtn: 'Enable Live Alerts 🔔',
    alertsEnabledLabel: 'Live Alerts Active',
  },
  hi: {
    appName: 'Garage.co',
    builtForIndia: 'भारतीय 2W और 4W वर्कशॉप के लिए बनाया गया',
    loading: 'लोड हो रहा है...',
    save: 'सहेजें',
    saving: 'सहेजा जा रहा है...',
    saved: 'सहेजा गया',
    cancel: 'रद्द करें',
    optional: 'वैकल्पिक',
    logout: 'लॉग आउट',
    loggingOut: 'लॉग आउट हो रहा है...',
    backToHome: 'होम पर जाएं',
    phaseBadge: 'फ़ेज़ 1 फ़ाउंडेशन',
    readyForPhase2: 'फ़ेज़ 2 के लिए मॉड्यूल तैयार है',

    roleOwner: 'मालिक (Owner)',
    roleBilling: 'बिलिंग',
    roleMechanic: 'मैकेनिक',

    lightMode: 'लाइट',
    darkMode: 'डार्क',
    toggleTheme: 'थीम बदलें',
    language: 'भाषा',

    navHome: 'होम',
    navJobs: 'जॉब कार्ड',
    navBilling: 'बिलिंग',
    navWarehouse: 'वेयरहाउस',
    navCustomers: 'ग्राहक',
    navMoreTools: 'अन्य टूल्स',
    navSettings: 'सेटिंग्स',
    collapseSidebar: 'साइडबार छोटा करें',
    expandSidebar: 'साइडबार बड़ा करें',

    landingBadge: 'भारत के लिए मल्टी-टेनेंट वर्कशॉप SaaS',
    landingTitle: 'अपना 2W और 4W गैराज बिना झंझट चलाएं।',
    landingSubtitle:
      'डिजिटल जॉब कार्ड, GST/नॉन-GST बिलिंग, पार्ट्स मार्जिन सुरक्षा और मैकेनिक फ़्लोर क्लैरिटी — भारतीय वर्कशॉप के लिए।',
    garageLogin: 'गैराज लॉगिन',
    registerGarage: 'अपना गैराज रजिस्टर करें',
    feature1Title: 'सख्त 3-रोल सुरक्षा',
    feature1Desc:
      'मालिक का मुनाफ़ा और ख़रीद मूल्य Postgres RLS द्वारा बिलिंग व मैकेनिक से सुरक्षित रहता है।',
    feature2Title: '5-मिनट में शुरुआत',
    feature2Desc:
      'अपना गैराज बनाएं और तुरंत 25 ज़रूरी भारतीय 2W व 4W स्पेयर पार्ट्स प्री-लोड पाएं।',
    feature3Title: 'EN / हिं / ಕ भाषा सपोर्ट',
    feature3Desc:
      'हर स्टाफ़ अंग्रेज़ी, हिंदी और कन्नड़ में तुरंत भाषा बदल सकता है।',

    loginTitle: 'Garage.co में आपका स्वागत है',
    loginSubtitle: 'अपने वर्कशॉप ईमेल और पासवर्ड से लॉगिन करें।',
    signupTitle: 'अपना Garage.co अकाउंट बनाएं',
    signupSubtitle: 'चरण 1/2: गैराज रजिस्टर करने के लिए ओनर लॉगिन बनाएं।',
    emailLabel: 'ईमेल पता',
    emailPlaceholder: 'owner@mygarage.in',
    passwordLabel: 'पासवर्ड',
    confirmPasswordLabel: 'पासवर्ड की पुष्टि करें',
    signInButton: 'लॉगिन करें',
    signingIn: 'लॉगिन हो रहा है...',
    createAccountButton: 'अकाउंट बनाएं',
    creatingAccount: 'अकाउंट बन रहा है...',
    noAccountPrompt: 'नया वर्कशॉप?',
    haveAccountPrompt: 'पहले से रजिस्टर्ड हैं?',
    checkEmailTitle: 'अपना अकाउंट कन्फर्म करने के लिए ईमेल देखें',
    checkEmailDesc:
      'हमने आपके ईमेल पर कन्फर्मेशन लिंक भेजा है। लिंक खोलें और फिर लॉगिन करके 5-मिनट का गैराज सेटअप पूरा करें।',
    backToLogin: 'लॉगिन पर जाएं',

    onboardingBadge: '5-मिनट वर्कशॉप सेटअप',
    onboardingTitle: 'अपना गैराज सेटअप करें',
    onboardingSubtitle:
      'हम आपका वर्कस्पेस बनाएंगे और 25 सामान्य भारतीय 2W और 4W पार्ट्स प्री-लोड करेंगे।',
    garageNameLabel: 'गैराज का नाम',
    garageNamePlaceholder: 'जैसे श्री साई मोटर्स',
    garageSlugLabel: 'वर्कशॉप URL स्लग',
    slugPreviewPrefix: 'garage.co/',
    ownerNameLabel: 'मालिक का पूरा नाम',
    ownerNamePlaceholder: 'जैसे राजेश कुमार',
    phoneLabel: 'मोबाइल नंबर',
    phonePlaceholder: '+91 98765 43210',
    upiIdLabel: 'UPI आईडी',
    upiIdPlaceholder: 'srisaimotors@okicici',
    gstNumberLabel: 'GST नंबर',
    gstNumberPlaceholder: '29ABCDE1234F1Z5',
    launchGarageButton: 'मेरा गैराज शुरू करें',
    settingUpGarage: 'वर्कस्पेस और 25 पार्ट्स सेट हो रहे हैं...',
    onboardingSuccessTitle: 'गैराज तैयार! 25 सामान्य पार्ट्स प्री-लोड हो गए',
    onboardingSuccessDesc: 'आपको वर्कशॉप डैशबोर्ड पर ले जाया जा रहा है...',

    welcomeBack: 'एक्शन सेंटर',
    homeSubtitle: 'आज के वर्कशॉप फ़्लोर की स्थिति और ज़रूरी काम।',
    vehiclesOnFloor: 'फ़्लोर पर गाड़ियाँ',
    readyForPickup: 'पिकअप के लिए तैयार',
    todaysCollection: 'आज की वसूली',
    todaysRealProfit: 'आज का असली मुनाफ़ा',
    ownerOnlyBadge: 'सिर्फ़ मालिक',
    actionCenterTitle: 'प्राथमिकता सूची',
    actionCenterSubtitle: 'बुकिंग, सर्विस रिमाइंडर और स्टॉक अलर्ट पर नज़र रखें।',
    tabNewBookings: 'नई बुकिंग',
    tabFollowUpsToday: 'आज के फ़ॉलो-अप',
    tabLowStockDues: 'कम स्टॉक व बकाया',
    emptyBookingsTitle: 'अभी कोई पेंडिंग बुकिंग नहीं है',
    emptyBookingsDesc:
      'ग्राहकों की सर्विस अपॉइंटमेंट और बुकिंग अनुरोध फ़ेज़ 2 में यहाँ दिखेंगे।',
    emptyFollowUpsTitle: 'आज कोई फ़ॉलो-अप बाकी नहीं है',
    emptyFollowUpsDesc:
      'इंश्योरेंस, PUC और अगली सर्विस के रिमाइंडर यहाँ अपने-आप दिखेंगे।',
    emptyLowStockTitle: 'सभी 25 स्टार्टर पार्ट्स स्टॉक में हैं',
    emptyLowStockDesc:
      'कम स्टॉक वाले पार्ट्स और ग्राहकों का खाता बकाया यहाँ अपने-आप दिखेगा।',

    quickActionTitle: 'त्वरित कार्य',
    quickActionSubtitle: 'एक टैप में वर्कशॉप का काम शुरू करें।',
    actionNewJobCard: 'नया जॉब कार्ड',
    actionNewJobCardDesc: '2W या 4W गाड़ी चेक-इन करें (फ़ेज़ 2 में)',
    actionQuickBill: 'त्वरित बिल',
    actionQuickBillDesc: 'काउंटर GST या कैश बिल बनाएं (फ़ेज़ 3 में)',
    actionAddExpense: 'खर्च जोड़ें',
    actionAddExpenseDesc: 'चाय, कूरियर या छोटा खर्च दर्ज करें (फ़ेज़ 4 में)',

    moreToolsTitle: 'अन्य टूल्स',
    moreToolsSubtitle: 'सेटिंग्स में मालिक द्वारा नियंत्रित मॉड्यूल।',
    toolSubletWork: 'सबलेट वर्क',
    toolSubletWorkDesc: 'लेथ, पेंटिंग और बाहरी पार्टनर काम',
    toolPettyCash: 'पेटी कैश',
    toolPettyCashDesc: 'दैनिक वर्कशॉप नकद खर्च रजिस्टर',
    toolCommission: 'मैकेनिक कमीशन',
    toolCommissionDesc: 'इंसेंटिव और लेबर भुगतान ट्रैकिंग',
    toolDocReminders: 'डॉक्यूमेंट रिमाइंडर',
    toolDocRemindersDesc: 'इंश्योरेंस, PUC और सर्विस अलर्ट',
    toolSettings: 'गैराज सेटिंग्स',
    toolSettingsDesc: 'मॉड्यूल, स्टाफ़ रोल और GST/UPI प्रोफ़ाइल',
    noExtraToolsEnabled: 'अभी कोई वैकल्पिक मॉड्यूल चालू नहीं है।',

    settingsTitle: 'गैराज सेटिंग्स',
    settingsSubtitle: 'वैकल्पिक मॉड्यूल और स्टाफ़ पर मालिक का नियंत्रण।',
    garageProfileTitle: 'वर्कशॉप प्रोफ़ाइल',
    garageProfileDesc: 'ऑनबोर्डिंग के समय सेट की गई जानकारी।',
    moduleTogglesTitle: 'वैकल्पिक फ़ीचर मॉड्यूल',
    moduleTogglesDesc:
      'ज़रूरत के अनुसार टूल्स चालू या बंद करें। बदलाव तुरंत अन्य टूल्स में दिखेंगे।',
    moduleSubletTitle: 'सबलेट वर्क ट्रैकिंग',
    moduleSubletDesc: 'बाहरी लेथ, डेंटिंग, पेंटिंग और AC काम ट्रैक करें।',
    modulePettyCashTitle: 'पेटी कैश खाता',
    modulePettyCashDesc: 'बिलिंग और मालिक को रोज़ के छोटे खर्च दर्ज करने दें।',
    moduleCommissionTitle: 'मैकेनिक कमीशन',
    moduleCommissionDesc: 'तकनीशियनों के प्रति-जॉब लेबर कमीशन को ट्रैक करें।',
    moduleDocRemindersTitle: 'डॉक्यूमेंट और सर्विस रिमाइंडर',
    moduleDocRemindersDesc: 'इंश्योरेंस, PUC और अगली सर्विस तारीख़ ट्रैक करें।',
    staffListTitle: 'स्टाफ़ और रोल एक्सेस',
    staffListDesc: 'अपने गैराज के मालिक, बिलिंग और मैकेनिक स्टाफ़ को देखें।',
    inviteStaffButton: 'स्टाफ़ आमंत्रित करें (फ़ेज़ 2)',
    inviteStaffPlaceholder:
      'बिलिंग और मैकेनिक को ईमेल/फ़ोन से आमंत्रित करने की सुविधा फ़ेज़ 2 में आएगी।',
    statusActive: 'सक्रिय',
    statusInactive: 'निष्क्रिय',

    jobsPageTitle: 'जॉब कार्ड और फ़्लोर बोर्ड',
    jobsPageDesc:
      'चेक-इन, 2W/4W इंस्पेक्शन फ़ोटो, WhatsApp एस्टीमेट और मैकेनिक असाइनमेंट फ़ेज़ 2 में आएंगे।',
    billingPageTitle: 'GST और त्वरित बिलिंग',
    billingPageDesc:
      'GST/नॉन-GST इनवॉइस, UPI QR और ग्राहक खाता बकाया फ़ेज़ 3 में आएंगे।',
    warehousePageTitle: 'स्पेयर पार्ट्स वेयरहाउस',
    warehousePageDesc:
      'आपके डेटाबेस में 25 भारतीय 2W और 4W स्टार्टर पार्ट्स पहले से जुड़ चुके हैं। लाइव स्टॉक और मालिक-ओनली ख़रीद मूल्य फ़ेज़ 3 में आएंगे।',
    customersPageTitle: 'ग्राहक और गाड़ियाँ',
    customersPageDesc:
      'ग्राहक सूची, गाड़ी सर्विस इतिहास और खाता बकाया फ़ेज़ 2 में आएंगे।',

    mechanicFloorTitle: 'मैकेनिक फ़्लोर',
    mechanicFloorSubtitle: 'सरल दृश्य — कोई बिलिंग या वित्तीय जानकारी नहीं।',
    assignedVehiclesTitle: 'अभी कोई गाड़ी असाइन नहीं है',
    assignedVehiclesDesc:
      'सर्विस, जांच और क्वालिटी चेक के लिए आपको दी गई गाड़ियाँ यहाँ लाइव दिखेंगी।',

    addStaffButton: 'स्टाफ़ जोड़ें',
    addStaffTitle: 'नया स्टाफ़ अकाउंट बनाएं',
    addStaffSubtitle:
      'अपने गैराज के लिए बिलिंग मैनेजर या मैकेनिक लॉगिन बनाएं।',
    staffNameLabel: 'पूरा नाम',
    staffRoleLabel: 'रोल',
    preferredLanguageLabel: 'पसंदीदा भाषा',
    createStaffButton: 'स्टाफ़ अकाउंट बनाएं',
    creatingStaff: 'अकाउंट बन रहा है...',
    youBadge: 'आप',

    newJobCardTitle: 'नया जॉब कार्ड',
    newJobCardSubtitle: 'फ़ोटो और वॉइस नोट्स के साथ 30-सेकंड चेक-इन।',
    regNumberLabel: 'गाड़ी नंबर',
    regNumberPlaceholder: 'KA01AB1234',
    returningCustomerBadge: 'पुराना ग्राहक',
    pastVisits: 'पिछली विज़िट',
    customerNameLabel: 'ग्राहक का नाम',
    vehicleTypeLabel: 'गाड़ी प्रकार',
    brandModelLabel: 'ब्रांड और मॉडल',
    brandModelPlaceholder: 'जैसे Honda Activa 6G / Maruti Swift',
    odometerLabel: 'ओडोमीटर (किमी)',
    complaintsLabel: 'ग्राहक की शिकायतें',
    complaintsPlaceholder: 'समस्या लिखें या माइक दबाकर बोलें...',
    voiceInput: 'बोलें',
    listening: 'सुन रहे हैं...',
    intakeMediaLabel: 'चेक-इन फ़ोटो / वीडियो',
    takePhotoVideo: 'कैमरा / गैलरी',
    assignMechanicLabel: 'मैकेनिक चुनें',
    unassignedOption: 'असाइन नहीं',
    vehicleDocsSection: 'गाड़ी के दस्तावेज़ (वैकल्पिक)',
    insuranceExpiryLabel: 'इंश्योरेंस समाप्ति',
    pucExpiryLabel: 'PUC समाप्ति',
    createJobCardButton: 'गाड़ी चेक-इन करें',
    creatingJobCard: 'जॉब कार्ड बन रहा है...',

    statusCheckedIn: 'चेक इन',
    statusEstimateSent: 'एस्टीमेट भेजा',
    statusApproved: 'मंजूर',
    statusInProgress: 'काम चालू',
    statusQualityCheck: 'क्वालिटी चेक',
    statusReady: 'तैयार',
    statusDelivered: 'डिलीवर',
    filterAllActive: 'सभी सक्रिय',
    filterAll: 'सभी',
    searchJobsPlaceholder: 'गाड़ी नंबर, ग्राहक, फ़ोन खोजें...',
    noJobsFound: 'कोई जॉब कार्ड नहीं मिला',
    noJobsFoundDesc: '2W या 4W गाड़ी चेक-इन करने के लिए नया जॉब कार्ड दबाएं।',
    photosCount: 'मीडिया',

    backToJobs: 'सभी जॉब',
    statusProgression: 'जॉब स्थिति',
    mediaGallery: 'चेक-इन व प्रूफ़ मीडिया',
    addMediaButton: 'फ़ोटो / वीडियो जोड़ें',
    noMediaYet: 'अभी कोई फ़ोटो या वीडियो अपलोड नहीं हुआ है।',
    estimateItemsTitle: 'एस्टीमेट और जॉब आइटम',
    pendingApprovalBadge: 'मंजूरी बाकी',
    approveButton: 'मंजूर करें',
    addPartTab: 'पार्ट जोड़ें',
    addLaborTab: 'लेबर जोड़ें',
    addSubletTab: 'सबलेट जोड़ें',
    customerProvidedPart: 'ग्राहक द्वारा दिया गया पार्ट (₹0)',
    estimatedTotal: 'अनुमानित कुल',
    partsSubtotal: 'पार्ट्स',
    laborSubtotal: 'लेबर',
    subletSubtotal: 'सबलेट',
    sendWhatsAppEstimate: 'WhatsApp पर एस्टीमेट भेजें',

    startWorkButton: 'काम शुरू करें',
    markWorkDoneButton: 'काम पूरा हुआ',
    mechanicNotesLabel: 'मैकेनिक नोट्स',
    mechanicNotesPlaceholder: 'जांच के नोट्स लिखें या माइक से बोलें...',
    saveNotesButton: 'नोट्स सहेजें',
    uploadProofButton: 'टूटा पार्ट / प्रूफ़ फ़ोटो डालें',
    requestPartTitle: 'पार्ट की माँग करें',
    requestPartButton: 'पार्ट माँगें',
    requestedPartsTitle: 'माँगे गए और जोड़े गए पार्ट्स',
    inStockLabel: 'स्टॉक में',

    warehouseTabStock: 'स्पेयर पार्ट्स स्टॉक',
    warehouseTabWarranties: 'वारंटी वॉल्ट',
    warehouseTabVendors: 'वेंडर खाता',
    lowStockBadge: 'कम स्टॉक',
    buyingPriceLabel: 'ख़रीद',
    sellingPriceLabel: 'बिक्री',
    marginLabel: 'मार्जिन',
    addPartButton: 'पार्ट जोड़ें',
    restockButton: 'रीस्टॉक',
    addVendorButton: 'वेंडर जोड़ें',
    recordVendorPayment: 'वेंडर भुगतान',
    warrantyActive: 'सक्रिय',
    warrantyExpiringSoon: 'जल्द समाप्त',
    warrantyExpired: 'समाप्त',

    generateBillButton: 'बिल बनाएं',
    viewInvoiceButton: 'इनवॉइस देखें',
    billingTabHistory: 'इनवॉइस इतिहास',
    billingTabKhata: 'ग्राहक खाता',
    newQuickBillButton: 'नया त्वरित बिल',
    recordPaymentButton: 'भुगतान दर्ज करें',
    whatsappReminderButton: 'WhatsApp रिमाइंडर',
    gstBillToggle: 'GST टैक्स इनवॉइस',
    cashMemoLabel: 'कैश मेमो (0% टैक्स)',
    gstInvoiceLabel: 'GST इनवॉइस',
    addPartOnTheFly: 'नया पार्ट तुरंत जोड़ें',
    attachWarranty: 'वारंटी जोड़ें',
    discountLabel: 'छूट (₹)',
    billingDiscountCapHint: 'बिलिंग स्टाफ़ के लिए छूट सीमा 5% है',
    paymentModeLabel: 'भुगतान का तरीका',
    paidAmountLabel: 'प्राप्त राशि (₹)',
    balanceToKhataLabel: 'खाता बकाया',
    finalizeInvoiceButton: 'बिल फाइनल करें',
    downloadPdfButton: 'A4 PDF डाउनलोड',
    thermalPrintButton: 'थर्मल प्रिंट',
    sendBillWhatsAppButton: 'WhatsApp पर बिल भेजें',
    paidInFullStamp: 'पूरा भुगतान प्राप्त',

    crmTabDirectory: 'ग्राहक सूची',
    crmTabRetention: 'रिटेंशन और रिमाइंडर',
    retentionServiceDue: 'सर्विस ड्यू',
    retentionPucInsurance: 'PUC व इंश्योरेंस',
    retentionWarrantyExpiring: 'वारंटी समाप्ति',
    retentionLostCustomers: 'पुराने ग्राहक',
    sentTodayBadge: 'आज भेजा गया ✓',
    oneClickWhatsApp: '1-क्लिक WhatsApp',
    autoSendWhatsApp: 'ऑटो-सेंड WhatsApp',
    subletTrackerTitle: 'आउटसोर्स / सबलेट वर्क',
    pettyCashboxTitle: 'दैनिक पेटी कैशबॉक्स',
    commissionsTitle: 'मैकेनिक कमीशन',
    activityLogsTitle: 'मालिक एक्टिविटी लॉग्स',
    whatsappPlanTitle: 'WhatsApp प्लान और ऑटोमेशन',
    whatsappPlanDesc:
      'टेस्टिंग के लिए Basic (1-क्लिक मैनुअल) और Pro (ऑटो WhatsApp API) के बीच बदलें।',
    planBasicLabel: 'Basic — 1-क्लिक मैनुअल',
    planProLabel: 'Pro — ऑटो WhatsApp',
    servicePartnerLabel: 'आपका सर्विस पार्टनर',
    showroomSignInTab: 'मौजूदा वाहन',
    showroomRegisterTab: 'नया वाहन / रजिस्टर',
    showroomEnterBtn: '3D शोरूम खोलें',
    showroomRegisterBtn: 'शोरूम पास बनाएं',
    showroomTabTracker: 'लाइव पिट-स्टॉप',
    showroomTabServiceBook: 'डिजिटल सर्विस बुक',
    showroomTabWarrantyVault: 'वारंटी वॉल्ट',
    bookPitSlot: 'सर्विस स्लॉट बुक करें',
    bookingConfirmedTitle: 'सर्विस स्लॉट बुक हो गया!',
    morningSlot: 'सुबह का स्लॉट',
    afternoonSlot: 'दोपहर का स्लॉट',
    stepService: 'सर्विस',
    stepSlot: 'तारीख व समय',
    stepConfirm: 'पुष्टि करें',
    selectVehicle: 'वाहन चुनें',
    selectServiceType: 'सर्विस पैकेज चुनें',
    preferredDate: 'पसंदीदा तारीख',
    timeSlotLabel: 'वर्कशॉप स्लॉट',
    notesOptional: 'नोट्स / समस्या बताएं (वैकल्पिक)',
    confirmBookingBtn: 'स्लॉट कन्फर्म करें',
    nextLabel: 'आगे बढ़ें',
    backLabel: 'पीछे',
    doneLabel: 'हो गया',
    serviceInterval: 'सर्विस हेल्थ',
    insuranceHealth: 'इंश्योरेंस',
    pucEmission: 'PUC सर्टिफिकेट',
    serviceStatusOptimal: 'एकदम सही',
    serviceDueSoon: 'जल्द ड्यू',
    serviceDueNow: 'सर्विस ड्यू है',
    noPriorVisit: 'पहली विज़िट',
    notRecorded: 'दर्ज नहीं',
    updateAtCounter: 'काउंटर पर अपडेट करें',
    expiredLabel: 'समाप्त',
    renewImmediately: 'तुरंत रिन्यू करें',
    expiringSoon: 'जल्द समाप्त',
    activeValid: 'वैध',
    approveEstimateBtn: 'अप्रूव करें',
    pendingCustomerApprovalBadge: 'आपकी मंजूरी बाकी',
    downloadBillPdf: 'A4 PDF डाउनलोड',
    qrStandeeTitle: 'ग्राहक 3D शोरूम और QR स्टैंडी',
    qrStandeeDesc:
      'इस QR कोड को प्रिंट करके काउंटर पर रखें ताकि ग्राहक स्कैन करके अपना 3D शोरूम देख सकें।',
    downloadQrStandeePdf: 'QR स्टैंडी PDF डाउनलोड करें',
    openShowroomLabel: 'शोरूम खोलें',
    copyCustomerLink: 'लिंक कॉपी करें',
    copiedLabel: 'कॉपी हो गया!',
    confirmBookingOwnerBtn: 'कन्फर्म करें',
    convertToJobCardBtn: 'जॉब कार्ड बनाएं',
    noBookingsYet: 'अभी कोई पेंडिंग या कन्फर्म ऑनलाइन बुकिंग नहीं है।',
    navCollections: 'कलेक्शन',
    collectionsTitle: 'कलेक्शन और मुनाफा',
    collectionsSubtitle: 'कैशफ़्लो लेजर, खर्च और शुद्ध लाभ (IST)',
    filterToday: 'आज',
    filterThisWeek: 'इस सप्ताह',
    filterThisMonth: 'इस महीने',
    filterCustomRange: 'कस्टम तारीख',
    totalCollectionLabel: 'कुल कलेक्शन',
    totalExpensesLabel: 'कुल खर्च',
    netRealProfitLabel: 'शुद्ध मुनाफा',
    pendingCustomerKhataLabel: 'बकाया ग्राहक खाता',
    pendingVendorKhataLabel: 'बकाया वेंडर खाता',
    revenueExclGstLabel: 'कुल आय (बिना GST)',
    unifiedLedgerTitle: 'मनी लेजर',
    ledgerAll: 'सभी',
    ledgerMoneyIn: 'आवक (In)',
    ledgerMoneyOut: 'खर्च (Out)',
    exportCsvBtn: 'CSV एक्सपोर्ट',
    forgotPasswordLink: 'पासवर्ड भूल गए?',
    forgotPasswordTitle: 'पासवर्ड रीसेट करें',
    forgotPasswordSubtitle:
      'अपना ईमेल दर्ज करें, हम आपको सुरक्षित रीसेट लिंक भेजेंगे।',
    sendResetLinkBtn: 'रीसेट लिंक भेजें',
    sendingResetLink: 'लिंक भेजा जा रहा है...',
    resetEmailSentTitle: 'अपना ईमेल जांचें',
    resetEmailSentDesc: 'हमने पासवर्ड रीसेट लिंक भेजा है:',
    resetPasswordTitle: 'नया पासवर्ड सेट करें',
    resetPasswordSubtitle: 'कम से कम 6 अक्षरों का नया पासवर्ड दर्ज करें।',
    newPasswordLabel: 'नया पासवर्ड',
    updatePasswordBtn: 'पासवर्ड अपडेट करें',
    passwordUpdatedMsg: 'पासवर्ड अपडेट हो गया! डैशबोर्ड खुल रहा है...',
    resetLinkExpiredTitle: 'रीसेट लिंक अमान्य या समाप्त हो गया',
    resetLinkExpiredDesc:
      'यह रीसेट लिंक समाप्त हो चुका है। कृपया नया लिंक मांगें।',
    requestNewResetLink: 'नया रीसेट लिंक मांगें',
    servicePresetLabel: 'सर्विस प्रीसेट व अनुमानित समय',
    estDurationMinsLabel: 'अनुमानित समय',
    liveWorkTimerLabel: 'लाइव काम टाइमर',
    runningBehindLabel: 'निर्धारित समय से देरी',
    estReadyIn: 'तैयार होने का समय',
    delayedEtaTarget: 'नया समय:',
    extendEta30Btn: '+30m / देरी दर्ज करें',
    workCompletedBanner: 'काम पूरा हुआ — गाड़ी पिकअप के लिए तैयार है!',
    notifyCustomerWaBtn: 'WhatsApp पर अपडेट भेजें',
    customerDelayMessage:
      'वर्कशॉप में अप्रत्याशित परिस्थिति के कारण थोड़ा अतिरिक्त समय लग रहा है। हमारे मैकेनिक आपकी गाड़ी पर काम कर रहे हैं — काम पूरा होते ही आपको सूचित किया जाएगा।',
    enableLiveAlertsBtn: 'लाइव अलर्ट चालू करें 🔔',
    alertsEnabledLabel: 'लाइव अलर्ट चालू',
  },
  kn: {
    appName: 'Garage.co',
    builtForIndia: 'ಭಾರತೀಯ 2W ಮತ್ತು 4W ಗ್ಯಾರೇಜ್‌ಗಳಿಗಾಗಿ ನಿರ್ಮಿತ',
    loading: 'ಲೋಡ್ ಆಗುತ್ತಿದೆ...',
    save: 'ಉಳಿಸಿ',
    saving: 'ಉಳಿಸಲಾಗುತ್ತಿದೆ...',
    saved: 'ಉಳಿಸಲಾಗಿದೆ',
    cancel: 'ರದ್ದುಮಾಡಿ',
    optional: 'ಐಚ್ಛಿಕ',
    logout: 'ಲಾಗ್ ಔಟ್',
    loggingOut: 'ಲಾಗ್ ಔಟ್ ಆಗುತ್ತಿದೆ...',
    backToHome: 'ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ',
    phaseBadge: 'ಹಂತ 1 ಅಡಿಪಾಯ',
    readyForPhase2: 'ಹಂತ 2ಕ್ಕೆ ಮಾಡ್ಯೂಲ್ ಸಿದ್ಧವಾಗಿದೆ',

    roleOwner: 'ಮಾಲೀಕ (Owner)',
    roleBilling: 'ಬಿಲ್ಲಿಂಗ್',
    roleMechanic: 'ಮೆಕ್ಯಾನಿಕ್',

    lightMode: 'ಲೈಟ್',
    darkMode: 'ಡಾರ್ಕ್',
    toggleTheme: 'ಥೀಮ್ ಬದಲಾಯಿಸಿ',
    language: 'ಭಾಷೆ',

    navHome: 'ಹೋಮ್',
    navJobs: 'ಜಾಬ್‌ಗಳು',
    navBilling: 'ಬಿಲ್ಲಿಂಗ್',
    navWarehouse: 'ಗೋದಾಮು',
    navCustomers: 'ಗ್ರಾಹಕರು',
    navMoreTools: 'ಹೆಚ್ಚಿನ ಟೂಲ್ಸ್',
    navSettings: 'ಸೆಟ್ಟಿಂಗ್ಸ್',
    collapseSidebar: 'ಸೈಡ್‌ಬಾರ್ ಕುಗ್ಗಿಸಿ',
    expandSidebar: 'ಸೈಡ್‌ಬಾರ್ ವಿಸ್ತರಿಸಿ',

    landingBadge: 'ಭಾರತಕ್ಕಾಗಿ ಮಲ್ಟಿ-ಟೆನೆಂಟ್ ವರ್ಕ್‌ಶಾಪ್ SaaS',
    landingTitle: 'ನಿಮ್ಮ 2W ಮತ್ತು 4W ಗ್ಯಾರೇಜ್ ಅನ್ನು ಗೊಂದಲವಿಲ್ಲದೆ ನಡೆಸಿ.',
    landingSubtitle:
      'ಡಿಜಿಟಲ್ ಜಾಬ್ ಕಾರ್ಡ್‌ಗಳು, GST/ನಾನ್-GST ಬಿಲ್ಲಿಂಗ್, ಬಿಡಿಭಾಗಗಳ ಲಾಭ ಸುರಕ್ಷತೆ ಮತ್ತು ಮೆಕ್ಯಾನಿಕ್ ಫ್ಲೋರ್ ಸ್ಪಷ್ಟತೆ.',
    garageLogin: 'ಗ್ಯಾರೇಜ್ ಲಾಗಿನ್',
    registerGarage: 'ನಿಮ್ಮ ಗ್ಯಾರೇಜ್ ನೋಂದಾಯಿಸಿ',
    feature1Title: 'ಕಟ್ಟುನಿಟ್ಟಿನ 3-ಪಾತ್ರದ ಭದ್ರತೆ',
    feature1Desc:
      'ಮಾಲೀಕರ ಲಾಭ ಮತ್ತು ಖರೀದಿ ದರಗಳು Postgres RLS ಮೂಲಕ ಬಿಲ್ಲಿಂಗ್ ಮತ್ತು ಮೆಕ್ಯಾನಿಕ್‌ರಿಂದ ಸುರಕ್ಷಿತವಾಗಿರುತ್ತವೆ.',
    feature2Title: '5-ನಿಮಿಷದ ಸೆಟಪ್',
    feature2Desc:
      'ಗ್ಯಾರೇಜ್ ರಚಿಸಿ ಮತ್ತು ತಕ್ಷಣವೇ 25 ಅಗತ್ಯ ಭಾರತೀಯ 2W & 4W ಬಿಡಿಭಾಗಗಳನ್ನು ಪಡೆಯಿರಿ.',
    feature3Title: 'EN / हिं / ಕ ಬೆಂಬಲ',
    feature3Desc:
      'ಪ್ರತಿ ಸಿಬ್ಬಂದಿಯೂ ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ ಮತ್ತು ಕನ್ನಡದ ನಡುವೆ ತಕ್ಷಣ ಬದಲಾಯಿಸಬಹುದು.',

    loginTitle: 'Garage.co ಗೆ ಮರಳಿ ಸ್ವಾಗತ',
    loginSubtitle: 'ನಿಮ್ಮ ವರ್ಕ್‌ಶಾಪ್ ಇಮೇಲ್ ಮತ್ತು ಪಾಸ್‌ವರ್ಡ್‌ನೊಂದಿಗೆ ಲಾಗಿನ್ ಆಗಿ.',
    signupTitle: 'ನಿಮ್ಮ Garage.co ಖಾತೆ ರಚಿಸಿ',
    signupSubtitle: 'ಹಂತ 1/2: ಗ್ಯಾರೇಜ್ ನೋಂದಾಯಿಸಲು ಮಾಲೀಕರ ಲಾಗಿನ್ ರಚಿಸಿ.',
    emailLabel: 'ಇಮೇಲ್ ವಿಳಾಸ',
    emailPlaceholder: 'owner@mygarage.in',
    passwordLabel: 'ಪಾಸ್‌ವರ್ಡ್',
    confirmPasswordLabel: 'ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ',
    signInButton: 'ಲಾಗಿನ್ ಮಾಡಿ',
    signingIn: 'ಲಾಗಿನ್ ಆಗುತ್ತಿದೆ...',
    createAccountButton: 'ಖಾತೆ ರಚಿಸಿ',
    creatingAccount: 'ಖಾತೆ ರಚಿಸಲಾಗುತ್ತಿದೆ...',
    noAccountPrompt: 'ಹೊಸ ವರ್ಕ್‌ಶಾಪ್?',
    haveAccountPrompt: 'ಈಗಾಗಲೇ ನೋಂದಾಯಿಸಿದ್ದೀರಾ?',
    checkEmailTitle: 'ಖಾತೆಯನ್ನು ದೃಢೀಕರಿಸಲು ನಿಮ್ಮ ಇಮೇಲ್ ಪರಿಶೀಲಿಸಿ',
    checkEmailDesc:
      'ನಿಮ್ಮ ಇಮೇಲ್‌ಗೆ ದೃಢೀಕರಣ ಲಿಂಕ್ ಕಳುಹಿಸಿದ್ದೇವೆ. ಅದನ್ನು ತೆರೆದು ನಂತರ ಲಾಗಿನ್ ಮಾಡಿ 5-ನಿಮಿಷದ ಗ್ಯಾರೇಜ್ ಸೆಟಪ್ ಪೂರ್ಣಗೊಳಿಸಿ.',
    backToLogin: 'ಲಾಗಿನ್‌ಗೆ ಹೋಗಿ',

    onboardingBadge: '5-ನಿಮಿಷದ ವರ್ಕ್‌ಶಾಪ್ ಸೆಟಪ್',
    onboardingTitle: 'ನಿಮ್ಮ ಗ್ಯಾರೇಜ್ ಸೆಟಪ್ ಮಾಡಿ',
    onboardingSubtitle:
      'ನಾವು ನಿಮ್ಮ ವರ್ಕ್‌ಸ್ಪೇಸ್ ರಚಿಸಿ 25 ಸಾಮಾನ್ಯ ಭಾರತೀಯ 2W ಮತ್ತು 4W ಬಿಡಿಭಾಗಗಳನ್ನು ಲೋಡ್ ಮಾಡುತ್ತೇವೆ.',
    garageNameLabel: 'ಗ್ಯಾರೇಜ್ ಹೆಸರು',
    garageNamePlaceholder: 'ಉದಾ. ಶ್ರೀ ಸಾಯಿ ಮೋಟಾರ್ಸ್',
    garageSlugLabel: 'ವರ್ಕ್‌ಶಾಪ್ URL ಸ್ಲಗ್',
    slugPreviewPrefix: 'garage.co/',
    ownerNameLabel: 'ಮಾಲೀಕರ ಪೂರ್ಣ ಹೆಸರು',
    ownerNamePlaceholder: 'ಉದಾ. ರಾಜೇಶ್ ಕುಮಾರ್',
    phoneLabel: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ',
    phonePlaceholder: '+91 98765 43210',
    upiIdLabel: 'UPI ಐಡಿ',
    upiIdPlaceholder: 'srisaimotors@okicici',
    gstNumberLabel: 'GST ಸಂಖ್ಯೆ',
    gstNumberPlaceholder: '29ABCDE1234F1Z5',
    launchGarageButton: 'ನನ್ನ ಗ್ಯಾರೇಜ್ ಪ್ರಾರಂಭಿಸಿ',
    settingUpGarage: 'ವರ್ಕ್‌ಸ್ಪೇಸ್ ಮತ್ತು 25 ಭಾಗಗಳನ್ನು ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ...',
    onboardingSuccessTitle: 'ಗ್ಯಾರೇಜ್ ಸಿದ್ಧವಾಗಿದೆ! 25 ಸಾಮಾನ್ಯ ಭಾಗಗಳು ಲೋಡ್ ಆಗಿವೆ',
    onboardingSuccessDesc: 'ನಿಮ್ಮ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗೆ ಕರೆದೊಯ್ಯಲಾಗುತ್ತಿದೆ...',

    welcomeBack: 'ಆಕ್ಷನ್ ಸೆಂಟರ್',
    homeSubtitle: 'ಇಂದಿನ ವರ್ಕ್‌ಶಾಪ್ ಸ್ಥಿತಿ ಮತ್ತು ಪ್ರಮುಖ ಕಾರ್ಯಗಳು.',
    vehiclesOnFloor: 'ಫ್ಲೋರ್‌ನಲ್ಲಿರುವ ವಾಹನಗಳು',
    readyForPickup: 'ಪಿಕಪ್‌ಗೆ ಸಿದ್ಧ',
    todaysCollection: 'ಇಂದಿನ ಸಂಗ್ರಹ',
    todaysRealProfit: 'ಇಂದಿನ ನಿಜವಾದ ಲಾಭ',
    ownerOnlyBadge: 'ಮಾಲೀಕರಿಗೆ ಮಾತ್ರ',
    actionCenterTitle: 'ಪ್ರಮುಖ ಪಟ್ಟಿಗಳು',
    actionCenterSubtitle: 'ಬುಕಿಂಗ್, ಸರ್ವಿಸ್ ರಿಮೈಂಡರ್ ಮತ್ತು ಸ್ಟಾಕ್ ಎಚ್ಚರಿಕೆಗಳನ್ನು ನೋಡಿ.',
    tabNewBookings: 'ಹೊಸ ಬುಕಿಂಗ್',
    tabFollowUpsToday: 'ಇಂದಿನ ಫಾಲೋ-ಅಪ್',
    tabLowStockDues: 'ಕಡಿಮೆ ಸ್ಟಾಕ್ ಮತ್ತು ಬಾಕಿ',
    emptyBookingsTitle: 'ಇನ್ನೂ ಯಾವುದೇ ಬಾಕಿ ಬುಕಿಂಗ್‌ಗಳಿಲ್ಲ',
    emptyBookingsDesc:
      'ಗ್ರಾಹಕರ ಸರ್ವಿಸ್ ಬುಕಿಂಗ್‌ಗಳು ಹಂತ 2ರಲ್ಲಿ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
    emptyFollowUpsTitle: 'ಇಂದು ಯಾವುದೇ ಫಾಲೋ-ಅಪ್ ಬಾಕಿ ಇಲ್ಲ',
    emptyFollowUpsDesc:
      'ವಿಮೆ, PUC ಮತ್ತು ಮುಂದಿನ ಸರ್ವಿಸ್ ರಿಮೈಂಡರ್‌ಗಳು ಇಲ್ಲಿ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಕಾಣಿಸುತ್ತವೆ.',
    emptyLowStockTitle: 'ಎಲ್ಲಾ 25 ಸ್ಟಾರ್ಟರ್ ಭಾಗಗಳು ಸ್ಟಾಕ್‌ನಲ್ಲಿವೆ',
    emptyLowStockDesc:
      'ಕಡಿಮೆ ಸ್ಟಾಕ್ ಭಾಗಗಳು ಮತ್ತು ಗ್ರಾಹಕರ ಖಾತಾ ಬಾಕಿ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',

    quickActionTitle: 'ತ್ವರಿತ ಕ್ರಿಯೆ',
    quickActionSubtitle: 'ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ ವರ್ಕ್‌ಶಾಪ್ ಕೆಲಸ ಪ್ರಾರಂಭಿಸಿ.',
    actionNewJobCard: 'ಹೊಸ ಜಾಬ್ ಕಾರ್ಡ್',
    actionNewJobCardDesc: '2W ಅಥವಾ 4W ವಾಹನ ಚೆಕ್-ಇನ್ (ಹಂತ 2ರಲ್ಲಿ)',
    actionQuickBill: 'ತ್ವರಿತ ಬಿಲ್',
    actionQuickBillDesc: 'ಕೌಂಟರ್ GST ಅಥವಾ ನಗದು ಬಿಲ್ (ಹಂತ 3ರಲ್ಲಿ)',
    actionAddExpense: 'ಖರ್ಚು ಸೇರಿಸಿ',
    actionAddExpenseDesc: 'ಚಹಾ, ಕೊರಿಯರ್ ಅಥವಾ ಸಣ್ಣ ಖರ್ಚು (ಹಂತ 4ರಲ್ಲಿ)',

    moreToolsTitle: 'ಹೆಚ್ಚಿನ ಟೂಲ್ಸ್',
    moreToolsSubtitle: 'ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಮಾಲೀಕರು ನಿಯಂತ್ರಿಸುವ ಮಾಡ್ಯೂಲ್‌ಗಳು.',
    toolSubletWork: 'ಸಬ್ಲೆಟ್ ಕೆಲಸ',
    toolSubletWorkDesc: 'ಲೇತ್, ಪೇಂಟಿಂಗ್ ಮತ್ತು ಹೊರಗಿನ ಕೆಲಸಗಳು',
    toolPettyCash: 'ಪೆಟ್ಟಿ ಕ್ಯಾಶ್',
    toolPettyCashDesc: 'ದೈನಂದಿನ ವರ್ಕ್‌ಶಾಪ್ ನಗದು ಖರ್ಚು',
    toolCommission: 'ಮೆಕ್ಯಾನಿಕ್ ಕಮಿಷನ್',
    toolCommissionDesc: 'ಪ್ರೋತ್ಸಾಹಧನ ಮತ್ತು ಲೇಬರ್ ಪಾವತಿ ಟ್ರ್ಯಾಕಿಂಗ್',
    toolDocReminders: 'ದಾಖಲೆ ರಿಮೈಂಡರ್',
    toolDocRemindersDesc: 'ವಿಮೆ, PUC ಮತ್ತು ಸರ್ವಿಸ್ ಎಚ್ಚರಿಕೆಗಳು',
    toolSettings: 'ಗ್ಯಾರೇಜ್ ಸೆಟ್ಟಿಂಗ್ಸ್',
    toolSettingsDesc: 'ಮಾಡ್ಯೂಲ್‌ಗಳು, ಸಿಬ್ಬಂದಿ ಪಾತ್ರ ಮತ್ತು GST/UPI ವಿವರ',
    noExtraToolsEnabled: 'ಪ್ರಸ್ತುತ ಯಾವುದೇ ಐಚ್ಛಿಕ ಮಾಡ್ಯೂಲ್ ಸಕ್ರಿಯವಾಗಿಲ್ಲ.',

    settingsTitle: 'ಗ್ಯಾರೇಜ್ ಸೆಟ್ಟಿಂಗ್ಸ್',
    settingsSubtitle: 'ಐಚ್ಛಿಕ ಮಾಡ್ಯೂಲ್‌ಗಳು ಮತ್ತು ಸಿಬ್ಬಂದಿ ಮೇಲೆ ಮಾಲೀಕರ ನಿಯಂತ್ರಣ.',
    garageProfileTitle: 'ವರ್ಕ್‌ಶಾಪ್ ಪ್ರೊಫೈಲ್',
    garageProfileDesc: 'ಆನ್‌ಬೋರ್ಡಿಂಗ್ ಸಮಯದಲ್ಲಿ ನಮೂದಿಸಿದ ವಿವರಗಳು.',
    moduleTogglesTitle: 'ಐಚ್ಛಿಕ ಫೀಚರ್ ಮಾಡ್ಯೂಲ್‌ಗಳು',
    moduleTogglesDesc:
      'ಬೇಕಾದ ಟೂಲ್‌ಗಳನ್ನು ಆನ್ ಅಥವಾ ಆಫ್ ಮಾಡಿ. ಬದಲಾವಣೆಗಳು ತಕ್ಷಣ ಹೆಚ್ಚಿನ ಟೂಲ್ಸ್‌ನಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
    moduleSubletTitle: 'ಸಬ್ಲೆಟ್ ಕೆಲಸ ಟ್ರ್ಯಾಕಿಂಗ್',
    moduleSubletDesc: 'ಹೊರಗಿನ ಲೇತ್, ಡೆಂಟಿಂಗ್, ಪೇಂಟಿಂಗ್ ಮತ್ತು AC ಕೆಲಸಗಳನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ.',
    modulePettyCashTitle: 'ಪೆಟ್ಟಿ ಕ್ಯಾಶ್ ಲೆಡ್ಜರ್',
    modulePettyCashDesc: 'ಬಿಲ್ಲಿಂಗ್ ಮತ್ತು ಮಾಲೀಕರಿಗೆ ದೈನಂದಿನ ಖರ್ಚು ದಾಖಲಿಸಲು ಅನುಮತಿಸಿ.',
    moduleCommissionTitle: 'ಮೆಕ್ಯಾನಿಕ್ ಕಮಿಷನ್',
    moduleCommissionDesc: 'ಪ್ರತಿ ಜಾಬ್ ಲೇಬರ್ ಕಮಿಷನ್ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ.',
    moduleDocRemindersTitle: 'ದಾಖಲೆ ಮತ್ತು ಸರ್ವಿಸ್ ರಿಮೈಂಡರ್',
    moduleDocRemindersDesc: 'ವಿಮೆ, PUC ಮತ್ತು ಮುಂದಿನ ಸರ್ವಿಸ್ ದಿನಾಂಕಗಳನ್ನು ಟ್ರ್ಯಾಕ್ ಮಾಡಿ.',
    staffListTitle: 'ಸಿಬ್ಬಂದಿ ಮತ್ತು ಪಾತ್ರ ಪ್ರವೇಶ',
    staffListDesc: 'ನಿಮ್ಮ ಗ್ಯಾರೇಜ್‌ನ ಮಾಲೀಕ, ಬಿಲ್ಲಿಂಗ್ ಮತ್ತು ಮೆಕ್ಯಾನಿಕ್ ಸಿಬ್ಬಂದಿಯನ್ನು ನೋಡಿ.',
    inviteStaffButton: 'ಸಿಬ್ಬಂದಿಯನ್ನು ಆಹ್ವಾನಿಸಿ (ಹಂತ 2)',
    inviteStaffPlaceholder:
      'ಬಿಲ್ಲಿಂಗ್ ಮತ್ತು ಮೆಕ್ಯಾನಿಕ್ ಸಿಬ್ಬಂದಿಯನ್ನು ಆಹ್ವಾನಿಸುವ ಸೌಲಭ್ಯ ಹಂತ 2ರಲ್ಲಿ ಬರಲಿದೆ.',
    statusActive: 'ಸಕ್ರಿಯ',
    statusInactive: 'ನಿಷ್ಕ್ರಿಯ',

    jobsPageTitle: 'ಜಾಬ್ ಕಾರ್ಡ್‌ಗಳು ಮತ್ತು ಫ್ಲೋರ್ ಬೋರ್ಡ್',
    jobsPageDesc:
      'ಚೆಕ್-ಇನ್, 2W/4W ಫೋಟೋಗಳು, WhatsApp ಎಸ್ಟಿಮೇಟ್ ಮತ್ತು ಮೆಕ್ಯಾನಿಕ್ ಹಂಚಿಕೆ ಹಂತ 2ರಲ್ಲಿ ಬರಲಿವೆ.',
    billingPageTitle: 'GST ಮತ್ತು ತ್ವರಿತ ಬಿಲ್ಲಿಂಗ್',
    billingPageDesc:
      'GST/ನಾನ್-GST ಇನ್‌ವಾಯ್ಸ್‌ಗಳು, UPI QR ಮತ್ತು ಖಾತಾ ಲೆಡ್ಜರ್ ಹಂತ 3ರಲ್ಲಿ ಬರಲಿವೆ.',
    warehousePageTitle: 'ಸ್ಪೇರ್ ಪಾರ್ಟ್ಸ್ ಗೋದಾಮು',
    warehousePageDesc:
      'ನಿಮ್ಮ ಡೇಟಾಬೇಸ್‌ನಲ್ಲಿ 25 ಭಾರತೀಯ 2W ಮತ್ತು 4W ಬಿಡಿಭಾಗಗಳು ಈಗಾಗಲೇ ಲೋಡ್ ಆಗಿವೆ. ಲೈವ್ ಸ್ಟಾಕ್ ಮತ್ತು ಖರೀದಿ ದರಗಳು ಹಂತ 3ರಲ್ಲಿ ಬರಲಿವೆ.',
    customersPageTitle: 'ಗ್ರಾಹಕರು ಮತ್ತು ವಾಹನಗಳು',
    customersPageDesc:
      'ಗ್ರಾಹಕರ ಪಟ್ಟಿ, ವಾಹನ ಸರ್ವಿಸ್ ಇತಿಹಾಸ ಮತ್ತು ಬಾಕಿ ಖಾತಾ ಹಂತ 2ರಲ್ಲಿ ಬರಲಿವೆ.',

    mechanicFloorTitle: 'ಮೆಕ್ಯಾನಿಕ್ ಫ್ಲೋರ್',
    mechanicFloorSubtitle: 'ಸರಳ ವೀಕ್ಷಣೆ — ಯಾವುದೇ ಬಿಲ್ಲಿಂಗ್ ಅಥವಾ ಹಣಕಾಸು ಮಾಹಿತಿ ಇಲ್ಲ.',
    assignedVehiclesTitle: 'ಪ್ರಸ್ತುತ ಯಾವುದೇ ವಾಹನ ಹಂಚಿಕೆಯಾಗಿಲ್ಲ',
    assignedVehiclesDesc:
      'ಸರ್ವಿಸ್, ತಪಾಸಣೆ ಮತ್ತು ಗುಣಮಟ್ಟ ಪರೀಕ್ಷೆಗಾಗಿ ನಿಮಗೆ ಹಂಚಿದ ವಾಹನಗಳು ಇಲ್ಲಿ ಲೈವ್ ಕಾಣಿಸುತ್ತವೆ.',

    addStaffButton: 'ಸಿಬ್ಬಂದಿ ಸೇರಿಸಿ',
    addStaffTitle: 'ಹೊಸ ಸಿಬ್ಬಂದಿ ಖಾತೆ ರಚಿಸಿ',
    addStaffSubtitle:
      'ನಿಮ್ಮ ಗ್ಯಾರೇಜ್‌ಗಾಗಿ ಬಿಲ್ಲಿಂಗ್ ಮ್ಯಾನೇಜರ್ ಅಥವಾ ಮೆಕ್ಯಾನಿಕ್ ಲಾಗಿನ್ ರಚಿಸಿ.',
    staffNameLabel: 'ಪೂರ್ಣ ಹೆಸರು',
    staffRoleLabel: 'ಪಾತ್ರ',
    preferredLanguageLabel: 'ಆದ್ಯತೆಯ ಭಾಷೆ',
    createStaffButton: 'ಸಿಬ್ಬಂದಿ ಖಾತೆ ರಚಿಸಿ',
    creatingStaff: 'ಖಾತೆ ರಚಿಸಲಾಗುತ್ತಿದೆ...',
    youBadge: 'ನೀವು',

    newJobCardTitle: 'ಹೊಸ ಜಾಬ್ ಕಾರ್ಡ್',
    newJobCardSubtitle: 'ಫೋಟೋ ಮತ್ತು ಧ್ವನಿ ಟಿಪ್ಪಣಿಗಳೊಂದಿಗೆ 30-ಸೆಕೆಂಡ್ ಚೆಕ್-ಇನ್.',
    regNumberLabel: 'ನೋಂದಣಿ ಸಂಖ್ಯೆ',
    regNumberPlaceholder: 'KA01AB1234',
    returningCustomerBadge: 'ಹಳೆಯ ಗ್ರಾಹಕ',
    pastVisits: 'ಹಿಂದಿನ ಭೇಟಿಗಳು',
    customerNameLabel: 'ಗ್ರಾಹಕರ ಹೆಸರು',
    vehicleTypeLabel: 'ವಾಹನ ಪ್ರಕಾರ',
    brandModelLabel: 'ಬ್ರ್ಯಾಂಡ್ ಮತ್ತು ಮಾಡೆಲ್',
    brandModelPlaceholder: 'ಉದಾ. Honda Activa 6G / Maruti Swift',
    odometerLabel: 'ಓಡೋಮೀಟರ್ (ಕಿಮೀ)',
    complaintsLabel: 'ಗ್ರಾಹಕರ ದೂರುಗಳು',
    complaintsPlaceholder: 'ಸಮಸ್ಯೆಯನ್ನು ಬರೆಯಿರಿ ಅಥವಾ ಮೈಕ್ ಒತ್ತಿ ಮಾತನಾಡಿ...',
    voiceInput: 'ಮಾತನಾಡಿ',
    listening: 'ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದೆ...',
    intakeMediaLabel: 'ಚೆಕ್-ಇನ್ ಫೋಟೋ / ವೀಡಿಯೊ',
    takePhotoVideo: 'ಕ್ಯಾಮೆರಾ / ಗ್ಯಾಲರಿ',
    assignMechanicLabel: 'ಮೆಕ್ಯಾನಿಕ್ ಹಂಚಿ',
    unassignedOption: 'ಹಂಚಿಕೆಯಾಗಿಲ್ಲ',
    vehicleDocsSection: 'ವಾಹನ ದಾಖಲೆಗಳು (ಐಚ್ಛಿಕ)',
    insuranceExpiryLabel: 'ವಿಮೆ ಮುಕ್ತಾಯ',
    pucExpiryLabel: 'PUC ಮುಕ್ತಾಯ',
    createJobCardButton: 'ವಾಹನ ಚೆಕ್-ಇನ್ ಮಾಡಿ',
    creatingJobCard: 'ಜಾಬ್ ಕಾರ್ಡ್ ರಚಿಸಲಾಗುತ್ತಿದೆ...',

    statusCheckedIn: 'ಚೆಕ್ ಇನ್',
    statusEstimateSent: 'ಎಸ್ಟಿಮೇಟ್ ಕಳುಹಿಸಲಾಗಿದೆ',
    statusApproved: 'ಅನುಮೋದಿತ',
    statusInProgress: 'ಕೆಲಸ ನಡೆಯುತ್ತಿದೆ',
    statusQualityCheck: 'ಗುಣಮಟ್ಟ ಪರಿಶೀಲನೆ',
    statusReady: 'ಸಿದ್ಧವಾಗಿದೆ',
    statusDelivered: 'ವಿತರಿಸಲಾಗಿದೆ',
    filterAllActive: 'ಎಲ್ಲಾ ಸಕ್ರಿಯ',
    filterAll: 'ಎಲ್ಲಾ',
    searchJobsPlaceholder: 'ವಾಹನ ಸಂಖ್ಯೆ, ಗ್ರಾಹಕ, ಫೋನ್ ಹುಡುಕಿ...',
    noJobsFound: 'ಯಾವುದೇ ಜಾಬ್ ಕಾರ್ಡ್ ಕಂಡುಬಂದಿಲ್ಲ',
    noJobsFoundDesc: '2W ಅಥವಾ 4W ವಾಹನ ಚೆಕ್-ಇನ್ ಮಾಡಲು ಹೊಸ ಜಾಬ್ ಕಾರ್ಡ್ ಒತ್ತಿರಿ.',
    photosCount: 'ಮೀಡಿಯಾ',

    backToJobs: 'ಎಲ್ಲಾ ಜಾಬ್‌ಗಳು',
    statusProgression: 'ಜಾಬ್ ಸ್ಥಿತಿ',
    mediaGallery: 'ಚೆಕ್-ಇನ್ ಮತ್ತು ಪುರಾವೆ ಮೀಡಿಯಾ',
    addMediaButton: 'ಫೋಟೋ / ವೀಡಿಯೊ ಸೇರಿಸಿ',
    noMediaYet: 'ಇನ್ನೂ ಯಾವುದೇ ಫೋಟೋ ಅಥವಾ ವೀಡಿಯೊ ಅಪ್‌ಲೋಡ್ ಆಗಿಲ್ಲ.',
    estimateItemsTitle: 'ಎಸ್ಟಿಮೇಟ್ ಮತ್ತು ಜಾಬ್ ಐಟಂಗಳು',
    pendingApprovalBadge: 'ಅನುಮೋದನೆ ಬಾಕಿ',
    approveButton: 'ಅನುಮೋದಿಸಿ',
    addPartTab: 'ಭಾಗ ಸೇರಿಸಿ',
    addLaborTab: 'ಲೇಬರ್ ಸೇರಿಸಿ',
    addSubletTab: 'ಸಬ್ಲೆಟ್ ಸೇರಿಸಿ',
    customerProvidedPart: 'ಗ್ರಾಹಕರು ನೀಡಿದ ಭಾಗ (₹0)',
    estimatedTotal: 'ಅಂದಾಜು ಒಟ್ಟು',
    partsSubtotal: 'ಭಾಗಗಳು',
    laborSubtotal: 'ಲೇಬರ್',
    subletSubtotal: 'ಸಬ್ಲೆಟ್',
    sendWhatsAppEstimate: 'WhatsApp ನಲ್ಲಿ ಎಸ್ಟಿಮೇಟ್ ಕಳುಹಿಸಿ',

    startWorkButton: 'ಕೆಲಸ ಪ್ರಾರಂಭಿಸಿ',
    markWorkDoneButton: 'ಕೆಲಸ ಮುಗಿದಿದೆ',
    mechanicNotesLabel: 'ಮೆಕ್ಯಾನಿಕ್ ಟಿಪ್ಪಣಿಗಳು',
    mechanicNotesPlaceholder: 'ತಪಾಸಣೆ ಟಿಪ್ಪಣಿ ಬರೆಯಿರಿ ಅಥವಾ ಮೈಕ್ ಒತ್ತಿ ಮಾತನಾಡಿ...',
    saveNotesButton: 'ಟಿಪ್ಪಣಿ ಉಳಿಸಿ',
    uploadProofButton: 'ಮುರಿದ ಭಾಗ / ಪುರಾವೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
    requestPartTitle: 'ಅಗತ್ಯವಿರುವ ಭಾಗವನ್ನು ಕೇಳಿ',
    requestPartButton: 'ಭಾಗ ಕೇಳಿ',
    requestedPartsTitle: 'ಕೇಳಲಾದ ಮತ್ತು ಸೇರಿಸಿದ ಭಾಗಗಳು',
    inStockLabel: 'ಸ್ಟಾಕ್‌ನಲ್ಲಿದೆ',

    warehouseTabStock: 'ಸ್ಪೇರ್ ಪಾರ್ಟ್ಸ್ ಸ್ಟಾಕ್',
    warehouseTabWarranties: 'ವಾರಂಟಿ ವಾಲ್ಟ್',
    warehouseTabVendors: 'ವೆಂಡರ್ ಖಾತಾ',
    lowStockBadge: 'ಕಡಿಮೆ ಸ್ಟಾಕ್',
    buyingPriceLabel: 'ಖರೀದಿ',
    sellingPriceLabel: 'ಮಾರಾಟ',
    marginLabel: 'ಲಾಭ',
    addPartButton: 'ಭಾಗ ಸೇರಿಸಿ',
    restockButton: 'ರೀಸ್ಟಾಕ್',
    addVendorButton: 'ವೆಂಡರ್ ಸೇರಿಸಿ',
    recordVendorPayment: 'ವೆಂಡರ್ ಪಾವತಿ',
    warrantyActive: 'ಸಕ್ರಿಯ',
    warrantyExpiringSoon: 'ಶೀಘ್ರ ಮುಕ್ತಾಯ',
    warrantyExpired: 'ಅವಧಿ ಮುಗಿದಿದೆ',

    generateBillButton: 'ಬಿಲ್ ರಚಿಸಿ',
    viewInvoiceButton: 'ಇನ್‌ವಾಯ್ಸ್ ನೋಡಿ',
    billingTabHistory: 'ಇನ್‌ವಾಯ್ಸ್ ಇತಿಹಾಸ',
    billingTabKhata: 'ಗ್ರಾಹಕ ಖಾತಾ',
    newQuickBillButton: 'ಹೊಸ ತ್ವರಿತ ಬಿಲ್',
    recordPaymentButton: 'ಪಾವತಿ ದಾಖಲಿಸಿ',
    whatsappReminderButton: 'WhatsApp ಜ್ಞಾಪನೆ',
    gstBillToggle: 'GST ತೆರಿಗೆ ಇನ್‌ವಾಯ್ಸ್',
    cashMemoLabel: 'ಕ್ಯಾಶ್ ಮೆಮೊ (0% ತೆರಿಗೆ)',
    gstInvoiceLabel: 'GST ಇನ್‌ವಾಯ್ಸ್',
    addPartOnTheFly: 'ತಕ್ಷಣ ಭಾಗ ಸೇರಿಸಿ',
    attachWarranty: 'ವಾರಂಟಿ ಸೇರಿಸಿ',
    discountLabel: 'ರಿಯಾಯಿತಿ (₹)',
    billingDiscountCapHint: 'ಬಿಲ್ಲಿಂಗ್ ಸಿಬ್ಬಂದಿಗೆ ಗರಿಷ್ಠ 5% ರಿಯಾಯಿತಿ ಮಿತಿ',
    paymentModeLabel: 'ಪಾವತಿ ವಿಧಾನ',
    paidAmountLabel: 'ಪಾವತಿಸಿದ ಮೊತ್ತ (₹)',
    balanceToKhataLabel: 'ಖಾತಾ ಬಾಕಿ',
    finalizeInvoiceButton: 'ಬಿಲ್ ಅಂತಿಮಗೊಳಿಸಿ',
    downloadPdfButton: 'A4 PDF ಡೌನ್‌ಲೋಡ್',
    thermalPrintButton: 'ಥರ್ಮಲ್ ಪ್ರಿಂಟ್',
    sendBillWhatsAppButton: 'WhatsApp ನಲ್ಲಿ ಬಿಲ್ ಕಳುಹಿಸಿ',
    paidInFullStamp: 'ಪೂರ್ಣ ಪಾವತಿಯಾಗಿದೆ',

    crmTabDirectory: 'ಗ್ರಾಹಕರ ಪಟ್ಟಿ',
    crmTabRetention: 'ರಿಟೆನ್ಶನ್ ಮತ್ತು ಜ್ಞಾಪನೆಗಳು',
    retentionServiceDue: 'ಸರ್ವಿಸ್ ಬಾಕಿ',
    retentionPucInsurance: 'PUC ಮತ್ತು ವಿಮೆ',
    retentionWarrantyExpiring: 'ವಾರಂಟಿ ಮುಕ್ತಾಯ',
    retentionLostCustomers: 'ಹಳೆಯ ಗ್ರಾಹಕರು',
    sentTodayBadge: 'ಇಂದು ಕಳುಹಿಸಲಾಗಿದೆ ✓',
    oneClickWhatsApp: '1-ಕ್ಲಿಕ್ WhatsApp',
    autoSendWhatsApp: 'ಆಟೋ-ಸೆಂಡ್ WhatsApp',
    subletTrackerTitle: 'ಸಬ್ಲೆಟ್ ಕೆಲಸ ಟ್ರ್ಯಾಕರ್',
    pettyCashboxTitle: 'ದೈನಂದಿನ ಪೆಟ್ಟಿ ಕ್ಯಾಶ್‌ಬಾಕ್ಸ್',
    commissionsTitle: 'ಮೆಕ್ಯಾನಿಕ್ ಕಮಿಷನ್',
    activityLogsTitle: 'ಮಾಲೀಕರ ಚಟುವಟಿಕೆ ಲಾಗ್‌ಗಳು',
    whatsappPlanTitle: 'WhatsApp ಪ್ಲಾನ್ ಮತ್ತು ಆಟೋಮೇಷನ್',
    whatsappPlanDesc:
      'ಪರೀಕ್ಷೆಗಾಗಿ Basic (1-ಕ್ಲಿಕ್ ಮ್ಯಾನುಯಲ್) ಮತ್ತು Pro (ಆಟೋ WhatsApp API) ನಡುವೆ ಬದಲಿಸಿ.',
    planBasicLabel: 'Basic — 1-ಕ್ಲಿಕ್ ಮ್ಯಾನುಯಲ್',
    planProLabel: 'Pro — ಆಟೋ WhatsApp',
    servicePartnerLabel: 'ನಿಮ್ಮ ಸರ್ವಿಸ್ ಪಾಲುದಾರ',
    showroomSignInTab: 'ಹಾಲಿ ವಾಹನ',
    showroomRegisterTab: 'ಹೊಸ ವಾಹನ / ನೋಂದಣಿ',
    showroomEnterBtn: '3D ಶೋರೂಂ ಪ್ರವೇಶಿಸಿ',
    showroomRegisterBtn: 'ಶೋರೂಂ ಪಾಸ್ ರಚಿಸಿ',
    showroomTabTracker: 'ಲೈವ್ ಪಿಟ್-ಸ್ಟಾಪ್',
    showroomTabServiceBook: 'ಡಿಜಿಟಲ್ ಸರ್ವಿಸ್ ಬುಕ್',
    showroomTabWarrantyVault: 'ವಾರಂಟಿ ವಾಲ್ಟ್',
    bookPitSlot: 'ಸರ್ವಿಸ್ ಸ್ಲಾಟ್ ಬುಕ್ ಮಾಡಿ',
    bookingConfirmedTitle: 'ಸರ್ವಿಸ್ ಸ್ಲಾಟ್ ಬುಕ್ ಆಗಿದೆ!',
    morningSlot: 'ಬೆಳಗಿನ ಸ್ಲಾಟ್',
    afternoonSlot: 'ಮಧ್ಯಾಹ್ನದ ಸ್ಲಾಟ್',
    stepService: 'ಸರ್ವಿಸ್',
    stepSlot: 'ದಿನಾಂಕ & ಸಮಯ',
    stepConfirm: 'ದೃಢೀಕರಿಸಿ',
    selectVehicle: 'ವಾಹನ ಆಯ್ಕೆಮಾಡಿ',
    selectServiceType: 'ಸರ್ವಿಸ್ ಪ್ಯಾಕೇಜ್ ಆಯ್ಕೆಮಾಡಿ',
    preferredDate: 'ದಿನಾಂಕ',
    timeSlotLabel: 'ವರ್ಕ್‌ಶಾಪ್ ಸ್ಲಾಟ್',
    notesOptional: 'ಟಿಪ್ಪಣಿಗಳು / ಸಮಸ್ಯೆಗಳು (ಐಚ್ಛಿಕ)',
    confirmBookingBtn: 'ಸ್ಲಾಟ್ ದೃಢೀಕರಿಸಿ',
    nextLabel: 'ಮುಂದುವರಿಸಿ',
    backLabel: 'ಹಿಂದೆ',
    doneLabel: 'ಮುಗಿಯಿತು',
    serviceInterval: 'ಸರ್ವಿಸ್ ಹೆಲ್ತ್',
    insuranceHealth: 'ವಿಮೆ (Insurance)',
    pucEmission: 'PUC ಪ್ರಮಾಣಪತ್ರ',
    serviceStatusOptimal: 'ಉತ್ತಮವಾಗಿದೆ',
    serviceDueSoon: 'ಶೀಘ್ರದಲ್ಲಿ ಬಾಕಿ',
    serviceDueNow: 'ಸರ್ವಿಸ್ ಬಾಕಿ ಇದೆ',
    noPriorVisit: 'ಮೊದಲ ಭೇಟಿ',
    notRecorded: 'ದಾಖಲಾಗಿಲ್ಲ',
    updateAtCounter: 'ಕೌಂಟರ್‌ನಲ್ಲಿ ನವೀಕರಿಸಿ',
    expiredLabel: 'ಅವಧಿ ಮುಗಿದಿದೆ',
    renewImmediately: 'ತಕ್ಷಣ ನವೀಕರಿಸಿ',
    expiringSoon: 'ಶೀಘ್ರ ಮುಕ್ತಾಯ',
    activeValid: 'ಮಾನ್ಯವಾಗಿದೆ',
    approveEstimateBtn: 'ಅನುಮೋದಿಸಿ',
    pendingCustomerApprovalBadge: 'ನಿಮ್ಮ ಅನುಮೋದನೆ ಬಾಕಿ ಇದೆ',
    downloadBillPdf: 'A4 PDF ಡೌನ್‌ಲೋಡ್',
    qrStandeeTitle: 'ಗ್ರಾಹಕ 3D ಶೋರೂಂ ಮತ್ತು QR ಸ್ಟ್ಯಾಂಡಿ',
    qrStandeeDesc:
      'ಈ QR ಕೋಡ್ ಅನ್ನು ಪ್ರಿಂಟ್ ಮಾಡಿ ಕೌಂಟರ್‌ನಲ್ಲಿ ಇರಿಸಿ, ಇದರಿಂದ ಗ್ರಾಹಕರು ಸ್ಕ್ಯಾನ್ ಮಾಡಿ ತಮ್ಮ 3D ಶೋರೂಂ ತೆರೆಯಬಹುದು.',
    downloadQrStandeePdf: 'QR ಸ್ಟ್ಯಾಂಡಿ PDF ಡೌನ್‌ಲೋಡ್',
    openShowroomLabel: 'ಶೋರೂಂ ತೆರೆಯಿರಿ',
    copyCustomerLink: 'ಲಿಂಕ್ ಕಾಪಿ ಮಾಡಿ',
    copiedLabel: 'ಕಾಪಿಯಾಗಿದೆ!',
    confirmBookingOwnerBtn: 'ದೃಢೀಕರಿಸಿ',
    convertToJobCardBtn: 'ಜಾಬ್ ಕಾರ್ಡ್ ರಚಿಸಿ',
    noBookingsYet: 'ಇನ್ನೂ ಯಾವುದೇ ಆನ್‌ಲೈನ್ ಬುಕಿಂಗ್‌ಗಳು ಬಂದಿಲ್ಲ.',
    navCollections: 'ಕಲೆಕ್ಷನ್',
    collectionsTitle: 'ಕಲೆಕ್ಷನ್ ಮತ್ತು ಲಾಭ',
    collectionsSubtitle: 'ಸಂಪೂರ್ಣ ಹಣಕಾಸು ಲೆಡ್ಜರ್, ವೆಚ್ಚಗಳು ಮತ್ತು ನಿವ್ವಳ ಲಾಭ (IST)',
    filterToday: 'ಇಂದು',
    filterThisWeek: 'ಈ ವಾರ',
    filterThisMonth: 'ಈ ತಿಂಗಳು',
    filterCustomRange: 'ಕಸ್ಟಮ್ ದಿನಾಂಕ',
    totalCollectionLabel: 'ಒಟ್ಟು ಕಲೆಕ್ಷನ್',
    totalExpensesLabel: 'ಒಟ್ಟು ವೆಚ್ಚ',
    netRealProfitLabel: 'ನಿವ್ವಳ ನಿಜವಾದ ಲಾಭ',
    pendingCustomerKhataLabel: 'ಬಾಕಿ ಗ್ರಾಹಕರ ಖಾತಾ',
    pendingVendorKhataLabel: 'ಬಾಕಿ ವೆಂಡರ್ ಖಾತಾ',
    revenueExclGstLabel: 'ಆದಾಯ (GST ಹೊರತುಪಡಿಸಿ)',
    unifiedLedgerTitle: 'ಮನಿ ಲೆಡ್ಜರ್',
    ledgerAll: 'ಎಲ್ಲಾ',
    ledgerMoneyIn: 'ಒಳಬರುವಿಕೆ (In)',
    ledgerMoneyOut: 'ಹೊರಹೋಗುವಿಕೆ (Out)',
    exportCsvBtn: 'CSV ರಫ್ತು ಮಾಡಿ',
    forgotPasswordLink: 'ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿರುವಿರಾ?',
    forgotPasswordTitle: 'ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸಿ',
    forgotPasswordSubtitle:
      'ನಿಮ್ಮ ಇಮೇಲ್ ನಮೂದಿಸಿ, ನಾವು ಸುರಕ್ಷಿತ ಲಿಂಕ್ ಕಳುಹಿಸುತ್ತೇವೆ.',
    sendResetLinkBtn: 'ರೀಸೆಟ್ ಲಿಂಕ್ ಕಳುಹಿಸಿ',
    sendingResetLink: 'ಲಿಂಕ್ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...',
    resetEmailSentTitle: 'ನಿಮ್ಮ ಇಮೇಲ್ ಪರಿಶೀಲಿಸಿ',
    resetEmailSentDesc: 'ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸುವ ಲಿಂಕ್ ಕಳುಹಿಸಲಾಗಿದೆ:',
    resetPasswordTitle: 'ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ಹೊಂದಿಸಿ',
    resetPasswordSubtitle: 'ಕನಿಷ್ಠ 6 ಅಕ್ಷರಗಳ ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ.',
    newPasswordLabel: 'ಹೊಸ ಪಾಸ್‌ವರ್ಡ್',
    updatePasswordBtn: 'ಪಾಸ್‌ವರ್ಡ್ ನವೀಕರಿಸಿ',
    passwordUpdatedMsg: 'ಪಾಸ್‌ವರ್ಡ್ ನವೀಕರಿಸಲಾಗಿದೆ! ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯುತ್ತಿದೆ...',
    resetLinkExpiredTitle: 'ಲಿಂಕ್ ಅವಧಿ ಮುಗಿದಿದೆ ಅಥವಾ ಅಮಾನ್ಯವಾಗಿದೆ',
    resetLinkExpiredDesc:
      'ನಿಮ್ಮ ಪಾಸ್‌ವರ್ಡ್ ಮರುಹೊಂದಿಸುವ ಲಿಂಕ್ ಅವಧಿ ಮುಗಿದಿದೆ. ದಯವಿಟ್ಟು ಹೊಸ ಲಿಂಕ್ ವಿನಂತಿಸಿ.',
    requestNewResetLink: 'ಹೊಸ ರೀಸೆಟ್ ಲಿಂಕ್ ಪಡೆಯಿರಿ',
    servicePresetLabel: 'ಸರ್ವಿಸ್ ಪ್ಯಾಕೇಜ್ ಮತ್ತು ಅಂದಾಜು ಸಮಯ',
    estDurationMinsLabel: 'ಅಂದಾಜು ಸಮಯ',
    liveWorkTimerLabel: 'ಲೈವ್ ಕೆಲಸದ ಟೈಮರ್',
    runningBehindLabel: 'ಸಮಯಕ್ಕಿಂತ ಸ್ವಲ್ಪ ವಿಳಂಬ',
    estReadyIn: 'ಸಿದ್ಧವಾಗುವ ಸಮಯ',
    delayedEtaTarget: 'ನವೀಕರಿಸಿದ ಸಮಯ:',
    extendEta30Btn: '+30m / ವಿಳಂಬ ಗುರುತಿಸಿ',
    workCompletedBanner: 'ಕೆಲಸ ಪೂರ್ಣಗೊಂಡಿದೆ — ಪಿಕಪ್‌ಗೆ ಸಿದ್ಧವಾಗಿದೆ!',
    notifyCustomerWaBtn: 'WhatsApp ಮೂಲಕ ತಿಳಿಸಿ',
    customerDelayMessage:
      'ವರ್ಕ್‌ಶಾಪ್‌ನಲ್ಲಿನ ಅನಿರೀಕ್ಷಿತ ಪರಿಸ್ಥಿತಿಯಿಂದಾಗಿ ಸ್ವಲ್ಪ ವಿಳಂಬವಾಗುತ್ತಿದೆ. ನಮ್ಮ ತಂತ್ರಜ್ಞರು ನಿಮ್ಮ ವಾಹನದ ಮೇಲೆ ಕೆಲಸ ಮಾಡುತ್ತಿದ್ದಾರೆ — ಪೂರ್ಣಗೊಂಡ ತಕ್ಷಣ ನಿಮಗೆ ತಿಳಿಸಲಾಗುವುದು.',
    enableLiveAlertsBtn: 'ಲೈವ್ ಅಲರ್ಟ್ ಆನ್ ಮಾಡಿ 🔔',
    alertsEnabledLabel: 'ಲೈವ್ ಅಲರ್ಟ್ ಸಕ್ರಿಯ',
  },
};

interface I18nContextValue {
  locale: LanguageCode;
  t: TranslationDictionary;
  setLocale: (nextLang: LanguageCode) => Promise<void>;
  isSyncing: boolean;
}

const I18nContext = React.createContext<I18nContextValue | null>(null);

const STORAGE_KEY = 'garage_co_lang';
const LANG_EVENT = 'garage-co-lang-change';

function subscribeToLanguageStorage(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(LANG_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(LANG_EVENT, callback);
  };
}

function readStoredLanguage(fallback: LanguageCode): LanguageCode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'hi' || saved === 'kn') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return fallback;
}

export function LanguageProvider({
  initialLocale = 'en',
  syncWithDatabase = false,
  children,
}: {
  initialLocale?: LanguageCode;
  syncWithDatabase?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [dbOverride, setDbOverride] = React.useState<{
    base: LanguageCode;
    selected: LanguageCode;
  } | null>(null);
  const [isSyncing, setIsSyncing] = React.useState(false);

  const storedLocale = React.useSyncExternalStore(
    subscribeToLanguageStorage,
    () => readStoredLanguage(initialLocale),
    () => initialLocale
  );

  const locale: LanguageCode = syncWithDatabase
    ? dbOverride && dbOverride.base === initialLocale
      ? dbOverride.selected
      : initialLocale
    : storedLocale;

  const setLocale = React.useCallback(
    async (nextLang: LanguageCode) => {
      try {
        window.localStorage.setItem(STORAGE_KEY, nextLang);
        window.dispatchEvent(new Event(LANG_EVENT));
      } catch {
        // Ignore storage errors
      }

      if (!syncWithDatabase) return;

      setDbOverride({ base: initialLocale, selected: nextLang });
      setIsSyncing(true);
      try {
        const supabase = createClient();
        const { error } = await supabase.rpc('update_my_language', {
          p_lang: nextLang,
        });
        if (!error) {
          router.refresh();
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [initialLocale, router, syncWithDatabase]
  );

  const value = React.useMemo<I18nContextValue>(
    () => ({
      locale,
      t: dictionaries[locale],
      setLocale,
      isSyncing,
    }),
    [locale, setLocale, isSyncing]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = React.useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within LanguageProvider');
  }
  return ctx;
}
