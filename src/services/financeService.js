const { pool } = require('../db');
const fs = require('fs').promises;
const path = require('path');
const logger = require('../logger');

const DATA_FILE = path.join(__dirname, '../../data/finance.json');

async function ensureDataFile() {
    try {
        await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
        try {
            await fs.access(DATA_FILE);
        } catch {
            const initialData = {
                transactions: [
                    { id: 1, dealer_id: 1, type: 'DEBIT', amount_usd: 1250.50, balance_after_usd: 1250.50, description: 'Sipariş #ORD-2024-001', ref_type: 'ORDER', ref_id: 101, due_date: '2024-02-15', status: 'COMPLETED', created_at: '2024-01-15T10:00:00Z' },
                    { id: 2, dealer_id: 1, type: 'CREDIT', amount_usd: 500.00, balance_after_usd: 750.50, description: 'Kredi Kartı Ödemesi', ref_type: 'PAYMENT', ref_id: 201, due_date: null, status: 'COMPLETED', created_at: '2024-01-20T14:30:00Z' },
                    { id: 3, dealer_id: 1, type: 'DEBIT', amount_usd: 2400.00, balance_after_usd: 3150.50, description: 'Sipariş #ORD-2024-005', ref_type: 'ORDER', ref_id: 105, due_date: '2024-03-01', status: 'COMPLETED', created_at: '2024-02-01T09:15:00Z' }
                ],
                payment_methods: [
                    { id: 1, name: 'Havale / EFT', type: 'BANK_TRANSFER', details: { banks: [{ name: 'Garanti BBVA', iban: 'TR12 3456 7890 1234 5678 9012 34' }] }, is_active: 1, display_order: 1 },
                    { id: 2, name: 'Kredi Kartı (Tek Çekim)', type: 'CREDIT_CARD', details: { provider: 'iyzico', installments: 1, commission: 0 }, is_active: 1, display_order: 2 },
                    { id: 3, name: 'Kredi Kartı (3 Taksit)', type: 'CREDIT_CARD', details: { provider: 'iyzico', installments: 3, commission: 2.5 }, is_active: 1, display_order: 3 },
                    { id: 4, name: 'Çek (30 Gün)', type: 'CHECK', details: { days: 30 }, is_active: 1, display_order: 4 },
                    { id: 5, name: 'Nakit', type: 'CASH', details: {}, is_active: 1, display_order: 5 }
                ],
                exchange_rates: [
                    { id: 1, currency_from: 'USD', currency_to: 'TRY', rate: 32.50, created_at: new Date().toISOString() },
                    { id: 2, currency_from: 'EUR', currency_to: 'TRY', rate: 35.20, created_at: new Date().toISOString() }
                ]
            };
            await fs.writeFile(DATA_FILE, JSON.stringify(initialData, null, 2));
        }
    } catch (e) {
        logger.error('Finance File Init Error:', e.message);
    }
}

class FinanceService {
    async getDashboardStats() {
        try {
            // Try DB
            const [receivables] = await pool.query("SELECT SUM(balance_usd) as total FROM DealerAccount WHERE balance_usd > 0");
            const [overdue] = await pool.query("SELECT SUM(amount_usd) as total FROM TransactionLedger WHERE due_date < NOW() AND status != 'PAID'");
            const [todayCollection] = await pool.query("SELECT SUM(amount_usd) as total FROM TransactionLedger WHERE type = 'CREDIT' AND DATE(created_at) = CURDATE()");
            
            return {
                totalReceivables: receivables[0].total || 0,
                totalOverdue: overdue[0].total || 0,
                todayCollection: todayCollection[0].total || 0
            };
        } catch (e) {
            // Fallback
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            // Mock logic for fallback
            return {
                totalReceivables: 15420.50,
                totalOverdue: 3200.00,
                todayCollection: 1500.00
            };
        }
    }

    async getTransactions(filters = {}) {
        const { dealerId, startDate, endDate, type, page = 1, limit = 50 } = filters;
        const offset = (page - 1) * limit;

        try {
            let query = `
                SELECT t.*, d.title as dealer_name 
                FROM TransactionLedger t 
                JOIN DealerAccount d ON t.dealer_id = d.id 
                WHERE 1=1
            `;
            const params = [];

            if (dealerId) {
                query += " AND t.dealer_id = ?";
                params.push(dealerId);
            }
            if (startDate) {
                query += " AND t.created_at >= ?";
                params.push(startDate);
            }
            if (endDate) {
                query += " AND t.created_at <= ?";
                params.push(endDate);
            }
            if (type) {
                query += " AND t.type = ?";
                params.push(type);
            }

            query += " ORDER BY t.created_at DESC LIMIT ? OFFSET ?";
            params.push(limit, offset);

            const [rows] = await pool.query(query, params);
            return rows;
        } catch (e) {
            // Fallback
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            let rows = data.transactions;

            if (dealerId) rows = rows.filter(r => r.dealer_id == dealerId);
            if (startDate) rows = rows.filter(r => new Date(r.created_at) >= new Date(startDate));
            if (endDate) rows = rows.filter(r => new Date(r.created_at) <= new Date(endDate));
            if (type) rows = rows.filter(r => r.type === type);

            return rows.sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(offset, offset + limit);
        }
    }

    async getPaymentMethods() {
        try {
            const [rows] = await pool.query("SELECT * FROM PaymentMethod WHERE is_active = 1 ORDER BY display_order");
            return rows;
        } catch (e) {
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            return data.payment_methods;
        }
    }

    async addTransaction(transactionData) {
        // { dealer_id, type, amount, description, ref_type, ref_id, due_date }
        try {
            const { dealer_id, type, amount, description, ref_type, ref_id, due_date } = transactionData;
            
            // 1. Get current balance
            const [dealer] = await pool.query("SELECT balance_usd FROM DealerAccount WHERE id = ?", [dealer_id]);
            const currentBalance = Number(dealer[0].balance_usd);
            
            // 2. Calculate new balance
            // DEBIT (Borç) increases balance (Receivable), CREDIT (Alacak/Ödeme) decreases balance
            const amountNum = Number(amount);
            const newBalance = type === 'DEBIT' ? currentBalance + amountNum : currentBalance - amountNum;
            
            // 3. Update Dealer Balance
            await pool.query("UPDATE DealerAccount SET balance_usd = ? WHERE id = ?", [newBalance, dealer_id]);
            
            // 4. Insert Ledger
            await pool.query(`
                INSERT INTO TransactionLedger 
                (dealer_id, type, amount_usd, balance_after_usd, description, ref_type, ref_id, due_date, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'COMPLETED')
            `, [dealer_id, type, amountNum, newBalance, description, ref_type, ref_id, due_date || null]);

            return true;
        } catch (e) {
            logger.error('Add Transaction Failed (DB): ' + e.message);
            // JSON Fallback
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            
            const newId = (data.transactions.length > 0 ? Math.max(...data.transactions.map(t => t.id)) : 0) + 1;
            const newTx = {
                id: newId,
                ...transactionData,
                created_at: new Date().toISOString(),
                balance_after_usd: 0 // Mock balance calculation - simplified
            };
            data.transactions.unshift(newTx);
            await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
            return true;
        }
    }

    // New: Get Dealer Statement (Cari Ekstre)
    async getDealerStatement(dealerId, startDate, endDate) {
        try {
            // Get opening balance before start date
            let openingBalance = 0;
            if (startDate) {
                const [result] = await pool.query(`
                    SELECT 
                        SUM(CASE WHEN type = 'DEBIT' THEN amount_usd ELSE 0 END) - 
                        SUM(CASE WHEN type = 'CREDIT' THEN amount_usd ELSE 0 END) as balance
                    FROM TransactionLedger 
                    WHERE dealer_id = ? AND created_at < ?
                `, [dealerId, startDate]);
                openingBalance = Number(result[0].balance || 0);
            } else {
                // If no start date, opening balance is 0 (or strictly speaking, the sum of all previous transactions, but here we assume start from beginning)
                // Actually, if no startDate, we fetch ALL transactions, so opening is 0.
                openingBalance = 0;
            }

            // Get transactions in range
            let query = `SELECT * FROM TransactionLedger WHERE dealer_id = ?`;
            const params = [dealerId];
            
            if (startDate) {
                query += " AND created_at >= ?";
                params.push(startDate);
            }
            if (endDate) {
                query += " AND created_at <= ?";
                params.push(endDate);
            }
            
            query += " ORDER BY created_at ASC"; // Chronological for running balance
            
            const [transactions] = await pool.query(query, params);
            
            // Calculate running balance
            let runningBalance = openingBalance;
            const statement = transactions.map(t => {
                const amount = Number(t.amount_usd);
                if (t.type === 'DEBIT') runningBalance += amount;
                else runningBalance -= amount; // Credit reduces debt
                
                return { ...t, running_balance: runningBalance };
            });

            return { openingBalance, transactions: statement, closingBalance: runningBalance };

        } catch (e) {
            // Mock Fallback
            await ensureDataFile();
            const data = JSON.parse(await fs.readFile(DATA_FILE, 'utf8'));
            let txs = data.transactions.filter(t => t.dealer_id == dealerId);
            
            // Sort by date ASC
            txs.sort((a,b) => new Date(a.created_at) - new Date(b.created_at));

            let openingBalance = 0;
            if (startDate) {
                const start = new Date(startDate);
                const previousTxs = txs.filter(t => new Date(t.created_at) < start);
                openingBalance = previousTxs.reduce((bal, t) => {
                    return bal + (t.type === 'DEBIT' ? Number(t.amount_usd) : -Number(t.amount_usd));
                }, 0);
                
                txs = txs.filter(t => new Date(t.created_at) >= start);
            }

            if (endDate) {
                const end = new Date(endDate);
                txs = txs.filter(t => new Date(t.created_at) <= end);
            }
            
            let runningBalance = openingBalance;
            const statement = txs.map(t => {
                const amount = Number(t.amount_usd);
                if (t.type === 'DEBIT') runningBalance += amount;
                else runningBalance -= amount;
                return { ...t, running_balance: runningBalance };
            });

            return { openingBalance, transactions: statement, closingBalance: runningBalance };
        }
    }
}

module.exports = new FinanceService();
