import { body, param } from 'express-validator';
export const createPayroll = [
  body('employee_id').isMongoId(),
  body('basic_salary').isFloat({ gt: 0 }),
  body('bonus').optional().isFloat(),
  body('deductions').optional().isFloat(),
  body('net_salary').optional().isFloat(),
  body('paydate').isISO8601().toDate(),
  body('accountant_id').optional().isMongoId()
];

export const updatePayroll = [
  param('id').isMongoId(),
  body('bonus').optional().isFloat(),
  body('deductions').optional().isFloat()
];
