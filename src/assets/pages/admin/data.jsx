// Dashboard mock and seed data
export const dashboardData = {
  admin: {
    eyebrow: 'Real estate operations', 
    title: 'Welcome back, Rajiv',
    subtitle: 'A quick view of inventory, collections and upcoming dues.',
    stats: [
      ['Total Plots', '1,248', '+32 this month', 'building'], 
      ['Available Plots', '684', '54.8% inventory', 'plots'], 
      ['Total Customers', '892', '+18 this month', 'users'], 
      ['Gross Collections', '₹2.84Cr', '+11.4%', 'money']
    ],
    lineTitle: 'Monthly Turnover', 
    lineValue: '₹42,18,700', 
    donutTitle: 'Plot Inventory',
    donutLabels: ['Available', 'Booked', 'Hold', 'Registered'], 
    donutData: [55, 24, 8, 13],
    barTitle: 'Project Performance', 
    tableTitle: 'Recent Bookings',
    rows: [
      ['BK-10248', 'Aarav Sharma', 'Green Valley · A-124', 'Booked'], 
      ['BK-10247', 'Meera Singh', 'Royal Enclave · C-019', 'Allotted'], 
      ['BK-10246', 'Kabir Verma', 'Green Valley · B-088', 'Pending'], 
      ['BK-10245', 'Riya Patel', 'Sunrise City · D-041', 'Registered'], 
      ['BK-10244', 'Vivaan Gupta', 'Royal Enclave · A-210', 'Hold']
    ]
  },
  associate: {
    eyebrow: 'Associate network',
    title: 'Welcome back, Arjun',
    subtitle: 'Your network commissions and booking performance.',
    stats: [
      ['My Bookings', '18', '+3 this month', 'plots'],
      ['My Customers', '42', '+5 this month', 'users'],
      ['Direct Business', '₹48.5L', '+8.2%', 'money'],
      ['Level Business', '₹1.12Cr', '+14.5%', 'wallet']
    ],
    lineTitle: 'Commission Growth',
    lineValue: '₹3,45,000',
    donutTitle: 'Plot Types Sold',
    donutLabels: ['Residential', 'Commercial', 'Farmhouse', 'Villa'],
    donutData: [60, 20, 10, 10],
    barTitle: 'Monthly Targets',
    tableTitle: 'My Recent Sales',
    rows: [
      ['BK-10248', 'Aarav Sharma', 'Green Valley · A-124', 'Booked'],
      ['BK-10240', 'Suresh Kumar', 'Royal Enclave · B-012', 'Registered']
    ]
  },
  customer: {
    eyebrow: 'Customer portal',
    title: 'Welcome back, Neha',
    subtitle: 'Track your plot bookings and payment history.',
    stats: [
      ['Allotted Plots', '1', 'Ramayana City', 'building'],
      ['Total Paid', '₹12.5L', 'Receipt confirmed', 'money'],
      ['Pending Due', '₹2.5L', 'Due in 15 days', 'clock'],
      ['Plot Status', 'Confirmed', 'Possession ready', 'plots']
    ],
    lineTitle: 'Payment Schedule',
    lineValue: '₹12,50,000',
    donutTitle: 'Payment Breakdown',
    donutLabels: ['Paid', 'Remaining', 'Taxes', 'PLC'],
    donutData: [75, 15, 5, 5],
    barTitle: 'Installment Timeline',
    tableTitle: 'Payment History',
    rows: [
      ['RCP-9012', 'Plot Booking Advance', 'Ramayana City · A-102', 'Paid'],
      ['RCP-9034', '1st Installment', 'Ramayana City · A-102', 'Paid']
    ]
  }
};

export const roleConfig = {
  admin: {
    label: "Super Admin",
    caption: "Executive Workspace",
  },
  associate: {
    label: "Associate",
    caption: "Partner Workspace",
  },
  customer: {
    label: "Customer",
    caption: "Buyer Workspace",
  }
};

export default dashboardData;
