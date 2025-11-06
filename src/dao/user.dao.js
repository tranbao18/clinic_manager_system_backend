import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/user.model.js";
import TokenBlacklist from "../models/tokenBlacklist.model.js";
import BaseDAO from './base.dao.js';

let usersModel = null;

class UserDAO extends BaseDAO {
  constructor() {
    super(User);
  }

  async injectDB(conn) {
    if (usersModel) return;
    usersModel = User;
    return;
  }

  generateRandomString(length) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
    let result = "";
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  getPrefixByRole(role) {
    switch (role) {
      case "Doctor":
        return "Dr.";
      case "Accountant":
        return "Ac.";
      case "Nurse":
        return "Nu.";
      case "Receptionist":
        return "Re.";
      default:
        return "Us."; // fallback prefix nếu role không khớp
    }
  }

  async register(role, employee_id) {
    try {
      if (!usersModel)
        throw new Error("Users DAO has not been initialized. Call injectDB(conn) first.");

      // --- Tạo username và password tự động ---
      const prefix = this.getPrefixByRole(role);
      let newUsername;
      let existing;

      // Tạo username cho đến khi không trùng
      do {
        const randomPart = this.generateRandomString(5);
        newUsername = prefix + randomPart;
        existing = await usersModel.findOne({ username: newUsername }).exec();
      } while (existing);

      const newPassword = this.generateRandomString(9);
      

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      const userDoc = await usersModel.create({
        username: newUsername,
        password_hash: hashedPassword,
        role,
        employee_id,
      });
      const user = userDoc.toObject();
      delete user.password_hash;
      user.generated_password = newPassword;
      
      console.log(newUsername);
      console.log(newPassword);
      return user;
    } catch (e) {
      console.error(`UserDAO.register error: ${e}`);
      throw e;
    }
  }

  async login(username, password) {
    try {
      if (!usersModel) throw new Error('Users DAO has not been initialized. Call injectDB(conn) first.');
      const user = await usersModel.findOne({ username }).exec();
      if (!user) throw new Error('Username hoặc password không đúng');
      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) throw new Error('Username hoặc password không đúng');

      // Tạo Token
      const payload = { sub: user._id.toString(), username: user.username, role: user.role };
      const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.TOKEN_EXPIRE });
      
      const userObj = user.toObject();
      delete userObj.password_hash;
      return { user: userObj, token };
    } catch (e) {
      console.error(`UserDAO.login error: ${e}`);
      throw e;
    }
  }

  async logout(token) {
    try {
      if (!token) throw new Error('Token không hợp lệ');

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      await TokenBlacklist.create({
        token,
        expiresAt: new Date(decoded.exp * 1000),
      });

      return { message: 'Đăng xuất thành công' };
    } catch (err) {
      console.error('UserDAO.logout error:', err);
      throw err;
    }
  }

  async findById(id) {
    if (!usersModel) throw new Error('Users DAO has not been initialized. Call injectDB(conn) first.');
    return usersModel.findById(id).select('-password_hash').exec();
  }

  async findEmployAcc(employee_id) {
    if (!usersModel) throw new Error('Users DAO has not been initialized. Call injectDB(conn) first.');
    return usersModel.findOne({ employee_id }).select('-password_hash').exec();
  }
}

export default new UserDAO();