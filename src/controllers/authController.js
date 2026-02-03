const { pool } = require('../db');
const { currentRole } = require('../rbac');
const bcrypt = require('bcryptjs');

exports.loginPage = (req, res) => {
  res.render('login', { role: currentRole(req), devMode: process.env.NODE_ENV !== 'production' });
};

exports.login = async (req, res) => {
  const { username, password } = req.body;
  const un = (username || '').trim();
  
  try {
    // Try to login with phone number (or email/name if needed, but prioritizing phone as per request)
    const [rows] = await pool.query('SELECT * FROM User WHERE phone=? OR email=? OR name=?', [un, un, un]);
    
    if (rows.length > 0) {
      const user = rows[0];
      const match = await bcrypt.compare(password, user.password);
      
      if (match) {
        req.session.user = { id: user.id, username: user.name, role: user.role };
        return res.redirect('/');
      }
    }
  } catch (e) {
    console.error('DB Login Error (ignoring for mock login):', e.message);
  }

  // Fallback / Mock Login
  // Updated for Dealer with Phone Number
  if (un === '5555551111' && password === 'password') {
      req.session.user = { id: 999, username: 'Sedat Motor', role: 'dealer', dealerId: 1 }; // Dealer role for Sedat
      return res.redirect('/dealer'); // Redirect to dealer dashboard
  }
  if (un === 'ahmetp' && password === 'password') {
      req.session.user = { id: 1, username: 'Ahmet P', role: 'admin' };
      return res.redirect('/admin');
  }
    
  // Login failed
  return res.render('login', { 
      role: 'guest', 
      devMode: process.env.NODE_ENV !== 'production',
      error: 'Geçersiz kullanıcı adı veya şifre'
  });
};

exports.logout = (req, res) => {
  req.session.destroy(() => {
    res.redirect('/');
  });
};
