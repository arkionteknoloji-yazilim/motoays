
const ejs = require('ejs');
const path = require('path');
const fs = require('fs');

const viewsDir = path.join(__dirname, '../src/views');

const mockData = {
  dealer: {
    role: 'dealer',
    rate: 30,
    balance: { usd: 100, try: 3000 },
    pendingCount: 5,
    shipmentCount: 2,
    monthTurnoverUsd: 500,
    recentOrders: [
      { order_no: 'ORD1', status: 'PENDING', total_usd: 100, created_at: new Date() }
    ]
  },
  salesrep_dashboard: {
    role: 'sales_rep',
    rate: 30,
    todayOrders: 2,
    totalOrders: 10,
    monthTurnoverUsd: 2000,
    rows: [
      { order_no: 'ORD2', status: 'APPROVED', total_usd: 200, created_at: new Date() }
    ]
  },
  admin_reservations: {
    role: 'admin',
    rate: null,
    order: { order_no: 'ORD1' },
    rows: [
      { sku: 'SKU1', name: 'Prod1', warehouse_id: 'WH1', qty_reserved: 1 }
    ]
  },
  admin_picklist: {
    role: 'admin',
    rate: null,
    order: { order_no: 'ORD1' },
    items: [
      { sku: 'SKU1', name: 'Prod1', qty: 2 }
    ]
  },
  admin_stock_movements: {
    role: 'admin',
    rate: null,
    rows: [
      { sku: 'SKU1', qty_delta: 5, reason: 'ORDER_ALLOCATION', ref_type: 'ORDER', ref_id: 'ORD1', actor: 'admin', created_at: new Date() }
    ]
  }
};

const views = [
  'dealer.ejs',
  'salesrep_dashboard.ejs',
  'admin_reservations.ejs',
  'admin_picklist.ejs',
  'admin_stock_movements.ejs'
];

async function check() {
  let errors = 0;
  for (const view of views) {
    const filePath = path.join(viewsDir, view);
    const template = fs.readFileSync(filePath, 'utf-8');
    const key = view.replace('.ejs', '');
    const data = mockData[key] || { role: 'admin', rate: null };
    
    try {
      // Mock include function
      const dataWithInclude = {
        ...data,
        include: (file, d) => {
           // Simple mock for layout include
           return d.body; 
        }
      };
      
      ejs.render(template, dataWithInclude, { filename: filePath });
      console.log(`PASS: ${view}`);
    } catch (e) {
      console.error(`FAIL: ${view}`, e.message);
      errors++;
    }
  }
  
  if (errors > 0) process.exit(1);
}

check();
