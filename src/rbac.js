function requireRole(roles) {
  return function (req, res, next) {
    const role = req.session && req.session.user && req.session.user.role ? req.session.user.role : 'guest';
    
    if (roles.includes(role)) {
      return next();
    }
    
    // Redirect guests to login
    if (role === 'guest') {
      return res.redirect('/login');
    }
    
    // For logged-in users without permission, show 403
    return res.status(403).send('Forbidden');
  };
}

function currentRole(req) {
  return req.session && req.session.user && req.session.user.role ? req.session.user.role : 'guest';
}

module.exports = { requireRole, currentRole };
