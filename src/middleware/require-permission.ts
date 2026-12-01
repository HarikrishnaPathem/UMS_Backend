import type { RequestHandler } from 'express';
import { accessContext } from '../platform/auth/auth.routes.js';
export function requirePermission(permission:string):RequestHandler{return async(req,res,next)=>{try{res.locals.accessContext=await accessContext(req,permission);next();}catch(error){next(error);}};}
