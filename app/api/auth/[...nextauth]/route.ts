import NextAuth, { NextAuthOptions } from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import { getUserRole } from '@/lib/auth';

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      // Check if user is allowed
      const email = user.email || '';

      // Check if email is from allowed domain
      const allowedDomain = process.env.ALLOWED_DOMAIN;
      if (allowedDomain && email.endsWith(`@${allowedDomain}`)) {
        return true;
      }

      // Check if email is in admin or developer lists
      const admins = process.env.ADMINS?.split(',').map(e => e.trim()) || [];
      const developers = process.env.DEVELOPERS?.split(',').map(e => e.trim()) || [];
      const viewers = process.env.VIEWERS?.split(',').map(e => e.trim()) || [];

      if (admins.includes(email) || developers.includes(email) || viewers.includes(email)) {
        return true;
      }

      // Not allowed
      return false;
    },
    async session({ session, token }) {
      // Add user role to session
      if (session.user) {
        const email = session.user.email || '';
        session.user.role = await getUserRole(email);
      }
      return session;
    },
  },
  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
