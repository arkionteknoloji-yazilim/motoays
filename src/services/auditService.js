const { pool } = require('../db');
const logger = require('../logger');

class AuditService {
  async log(req, action, entityType, entityId, beforeJson, afterJson) {
    try {
      const actor = req.session?.user || {};
      const ip = req.ip || req.connection.remoteAddress;
      const userAgent = req.headers['user-agent'];

      await pool.query(
        'INSERT INTO AuditLog(actor_user_id, actor_role, action, entity_type, entity_id, before_json, after_json, ip, user_agent) VALUES (?,?,?,?,?,?,?,?,?)',
        [
          actor.id || null, 
          actor.role || null, 
          action, 
          entityType || null, 
          entityId || null, 
          beforeJson ? JSON.stringify(beforeJson) : null, 
          afterJson ? JSON.stringify(afterJson) : null, 
          ip, 
          userAgent
        ]
      );
    } catch (e) {
      logger.error('Audit Log Error:', e);
    }
  }
}

module.exports = new AuditService();
