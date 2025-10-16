export default class BaseDAO {
  static async injectDB(conn) {
    // initialize DAO with DB connection if needed (Mongoose models are already imported)
    // kept for API compatibility: call this from src/config/db.js
    return;
  }

  constructor(model) {
    this.model = model;
  }

  static async create(data) {
    return await this.model.create(data);
  }

  // filter: object, options: { page, limit, sort, select }
  static async findAll(filter = {}, options = {}) {
    const page = parseInt(options.page) > 0 ? parseInt(options.page) : 1;
    const limit = parseInt(options.limit) > 0 ? parseInt(options.limit) : 20;
    const skip = (page - 1) * limit;
    const sort = options.sort || { created_at: -1 };
    const query = this.model.find(filter).sort(sort).skip(skip).limit(limit);
    if (options.select) query.select(options.select);
    const items = await query.exec();
    const total = await this.model.countDocuments(filter);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  static async findById(id) {
    return await this.model.findById(id);
  }

  static async update(id, data) {
    return await this.model.findByIdAndUpdate(id, data, { new: true });
  }

  static async delete(id) {
    return await this.model.findByIdAndDelete(id);
  }
}