import {Request} from 'express';
import {Role} from './models.js';
export type AuthRequest=Request & {user?:{id:string;role:Role}};
export type HttpErrorLike=Error & {status?:number};
