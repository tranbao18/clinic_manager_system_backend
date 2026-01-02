import InvoiceDAO from '../dao/invoice.dao.js';
import PaymentDAO from '../dao/payment.dao.js';

class InvoiceService {
  async deleteCascade(invoiceId) {
    await PaymentDAO.model.updateMany(
      { invoice_id: invoiceId, disabled: false },
      { disabled: true }
    );

    return InvoiceDAO.delete(invoiceId);
  }

  async restoreCascade(invoiceId) {
    await PaymentDAO.model.updateMany(
      { invoice_id: invoiceId, disabled: true },
      { disabled: false }
    );

    return InvoiceDAO.restore(invoiceId);
  }
}

export default new InvoiceService();