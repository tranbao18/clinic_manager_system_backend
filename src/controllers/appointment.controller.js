// Tự code
import dao from '../dao/appointment.dao.js';
import notificationDao from '../dao/notification.dao.js';
import UserDAO from '../dao/user.dao.js';
import Patient from '../models/patient.model.js';
import AppointmentService from '../services/appointment.service.js';

class AppointmentController {
  async create(req, res) {
    try {
      const result = await dao.create(req.body);

      // Tạo thông báo cho Doctor khi có lịch hẹn mới
      if (result.doctor_id) {
        try {
          let doctorId = result.doctor_id;
          if (doctorId && typeof doctorId === 'object' && doctorId._id) {
            doctorId = doctorId._id;
          }
          if (doctorId && typeof doctorId === 'object' && doctorId.toString) {
            doctorId = doctorId.toString();
          }
          console.log('🔔 [Appointment] Creating notification for doctor_id:', doctorId);

          const doctorUser = await UserDAO.findEmployAcc(doctorId);
          console.log('🔔 [Appointment] Found doctor user:', doctorUser ? {
            _id: doctorUser._id,
            username: doctorUser.username,
            role: doctorUser.role,
            employee_id: doctorUser.employee_id
          } : 'NOT FOUND');

          if (doctorUser) {
            const patient = await Patient.findById(result.patient_id);
            const patientName = patient ? patient.fullname : 'Bệnh nhân';
            const appointmentDate = new Date(result.appointment_date);
            const formattedDate = appointmentDate.toLocaleString('vi-VN', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            });

            let doctorUserId = doctorUser._id;
            if (doctorUserId && typeof doctorUserId === 'object' && doctorUserId.toString) {
              doctorUserId = doctorUserId.toString();
            }

            const notificationData = {
              type: 'appointment_created',
              title: 'Lịch hẹn mới',
              message: `Bạn có lịch hẹn mới với ${patientName} vào ${formattedDate}`,
              related_id: result._id,
              related_type: 'appointment'
            };
            console.log('🔔 [Appointment] Creating notification with data:', {
              ...notificationData,
              recipient_user_id: doctorUserId
            });

            const notification = await notificationDao.createForUser(doctorUserId, notificationData);
            console.log('✅ [Appointment] Notification created successfully:', notification._id);
          } else {
            console.warn('⚠️ [Appointment] Doctor user not found for employee_id:', doctorId);
          }
        } catch (notifErr) {
          console.error('❌ [Appointment] Error creating notification for appointment:', notifErr);
          console.error('❌ [Appointment] Error details:', {
            message: notifErr.message,
            stack: notifErr.stack,
            doctor_id: result.doctor_id
          });
        }
      } else {
        console.log('ℹ️ [Appointment] No doctor_id in appointment, skipping notification');
      }

      res.status(201).json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async findAll(req, res) {
    try {
      const filter = {};
      if (req.query.disabled !== undefined) {
        filter.disabled = req.query.disabled === 'true';
      }

      const result = await dao.findAll(filter);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async findById(req, res) {
    try {
      const result = await dao.findById(req.params.id);
      if (!result) return res.status(404).json({ message: 'Not found' });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async findByDocId(req, res) {
    try {
      const result = await dao.findDoctorAppoint(req.params.id);
      if (!result) return res.status(404).json({ message: 'Not found' });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async findByPatientId(req, res) {
    try {
      const result = await dao.findPatientAppoint(req.params.id);
      if (!result) return res.status(404).json({ message: 'Not found' });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async update(req, res) {
    try {
      const oldAppointment = await dao.findById(req.params.id);

      const result = await dao.update(req.params.id, req.body);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

  async remove(req, res) {
    try {
      await AppointmentService.deleteCascade(req.params.id);
      res.json({ message: 'Appointment deleted with cascade' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };
  
  async restore(req, res) {
    try {
      await AppointmentService.restoreCascade(req.params.id);
      res.json({ message: 'Appointment restore with cascade' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };

}

export default new AppointmentController();