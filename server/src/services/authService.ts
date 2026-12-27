import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models.js';
export const login = async (email: string, password: string, secret: string) => {
  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return null;
  const token = jwt.sign({ id: user.id, role: user.role }, secret, { expiresIn: '8h' });
  return { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
};
export const currentUser = (id: string) => User.findById(id).select('-passwordHash');
