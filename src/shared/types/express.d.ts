import type { Role } from '../../generated/prisma/client.ts';

// بنضيف req.user لنوع Request تبع Express (Declaration merging)
// ≈ $request->user() بـ Laravel. الـ authenticate middleware هو اللي بيعبّيه
declare global {
  namespace Express {
    interface Request {
      user?: { id: number; role: Role };
    }
  }
}

export {};
