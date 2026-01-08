export default class BaseDAO {
  static async injectDB(conn) {
    return;
  }

  constructor(model) {
    this.model = model;
  }

  async findAll(filter = {}) {
    if (filter.disabled === undefined) {
      filter.disabled = false;
    }
    return await this.model.find(filter);
  }

  async findRestore(filter = {}) {
    if (filter.disabled === undefined) {
      filter.disabled = true;
    }
    return await this.model.find(filter);
  }

  async findById(id) {
    return await this.model.findOne({ _id: id, disabled: false });
  }

  async create(data) {
    return await this.model.create(data);
  }

  async update(id, data) {
    return await this.model.findByIdAndUpdate(id, data, { new: true });
  }

  async delete(id) {
    return await this.model.findByIdAndUpdate(
      id,
      { disabled: true },
      { new: true }
    );
  }

  async restore(id) {
    return await this.model.findByIdAndUpdate(
      id,
      { disabled: false },
      { new: true }
    );
  }

  async hardDelete(id) {
    return await this.model.findByIdAndDelete(id);
  }
}