import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models.js';
export const login = async (email: string, password: string, secret: string) => {
  const user = await User.findOne({ email });
  if (!user || user.active === false || !(await bcrypt.compare(password, user.passwordHash)))
    return null;
  const token = jwt.sign({ id: user.id, sessionVersion: user.sessionVersion || 0 }, secret, {
    algorithm: 'HS256',
    expiresIn: '8h',
  });
  return { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
};
export const currentUser = (id: string) => User.findById(id).select('-passwordHash');
export const invalidateSession = (id: string) =>
  User.findByIdAndUpdate(id, { $inc: { sessionVersion: 1 } }, { returnDocument: 'after' });
