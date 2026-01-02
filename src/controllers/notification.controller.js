import dao from '../dao/notification.dao.js';

class NotificationController {
  async create(req, res) {
    try {
      const result = await dao.create(req.body);
      res.status(201).json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  async findAll(req, res) {
    try {
      // JWT payload có field 'sub' chứa user._id
      const userId = req.user.sub || req.user.userId || req.user._id;
      const userRole = req.user.role;

      if (!userId) {
        return res.status(401).json({ error: 'User ID not found in token' });
      }

      const filter = {};

      if (req.query.read !== undefined) {
        filter.read = req.query.read === 'true';
      }

      // Filter thông báo theo role để mỗi role chỉ thấy thông báo phù hợp
      // Accountant: chỉ thấy invoice_created
      // Doctor: chỉ thấy appointment_created
      // Admin: thấy tất cả
      // Receptionist, Nurse: không có thông báo cụ thể (có thể mở rộng sau)
      if (userRole === 'Accountant') {
        filter.type = 'invoice_created';
      } else if (userRole === 'Doctor') {
        filter.type = 'appointment_created';
      }
      // Admin và các role khác không filter, sẽ thấy tất cả thông báo gửi cho họ

      const result = await dao.findByRecipient(userId, filter);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  async getUnreadCount(req, res) {
    try {
      // JWT payload có field 'sub' chứa user._id
      const userId = req.user.sub || req.user.userId || req.user._id;
      const userRole = req.user.role;

      if (!userId) {
        return res.status(401).json({ error: 'User ID not found in token' });
      }

      // Filter thông báo theo role để đếm đúng
      const filter = { disabled: false, read: false };

      if (userRole === 'Accountant') {
        filter.type = 'invoice_created';
      } else if (userRole === 'Doctor') {
        filter.type = 'appointment_created';
      }

      const count = await dao.getUnreadCount(userId, filter);
      res.json({ count });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  async markAsRead(req, res) {
    try {
      // JWT payload có field 'sub' chứa user._id
      const userId = req.user.sub || req.user.userId || req.user._id;
      if (!userId) {
        return res.status(401).json({ error: 'User ID not found in token' });
      }

      const result = await dao.markAsRead(req.params.id, userId);
      if (!result) {
        return res.status(404).json({ message: 'Notification not found' });
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  async markAllAsRead(req, res) {
    try {
      // JWT payload có field 'sub' chứa user._id
      const userId = req.user.sub || req.user.userId || req.user._id;
      if (!userId) {
        return res.status(401).json({ error: 'User ID not found in token' });
      }

      await dao.markAllAsRead(userId);
      res.json({ message: 'All notifications marked as read' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  async findById(req, res) {
    try {
      // JWT payload có field 'sub' chứa user._id
      const userId = req.user.sub || req.user.userId || req.user._id;
      if (!userId) {
        return res.status(401).json({ error: 'User ID not found in token' });
      }

      const result = await dao.findById(req.params.id);
      if (!result) {
        return res.status(404).json({ message: 'Not found' });
      }
      // Kiểm tra xem user có quyền xem thông báo này không
      if (result.recipient_id.toString() !== userId.toString()) {
        return res.status(403).json({ message: 'Forbidden' });
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }

  async remove(req, res) {
    try {
      await dao.delete(req.params.id);
      res.json({ message: 'Deleted' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  }
  
  async restore(req, res) {
    try {
      await dao.restore(req.params.id);
      res.json({ message: 'Restored' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };
  
}

export default new NotificationController();
