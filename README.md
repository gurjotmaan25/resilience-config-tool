# Resilience Config Manager

A modern web-based tool for managing Portkey resilience configurations stored in AWS S3. Built with Next.js 15, TypeScript, and Tailwind CSS.

## 🚀 Features

### Core Functionality
- **Config Management**: Create, edit, and delete resilience configs for dev/prod environments
- **Visual Editor**: Form-based editor with real-time JSON preview using Monaco Editor
- **Environment Comparison**: Side-by-side diff view between dev and prod configs
- **Portkey Integration**: Autocomplete for prompt IDs fetched from Portkey API
- **Response Format Validation**: JSON Schema validation using AJV (supports anyOf, allOf, $ref, etc.)

### Access Control
- **Google OAuth**: Secure authentication via NextAuth
- **Role-Based Access**: Admin, Developer, and Viewer roles with different permissions
- **Database-Backed**: User roles stored in PostgreSQL (Railway)
- **Admin Dashboard**: Manage user access and roles inline

### User Experience
- **Responsive Design**: Mobile-first design with Tailwind CSS
- **Loading States**: Button-level loading for better UX
- **SWR Caching**: Instant page loads with stale-while-revalidate
- **Custom Dialogs**: Branded Toast and ConfirmDialog components
- **Theme**: Gushwork blue (#0c67df) with consistent styling

## 📋 Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4
- **Authentication**: NextAuth.js v4 with Google OAuth
- **Database**: PostgreSQL on Railway (Prisma ORM v7)
- **Storage**: AWS S3 for config files
- **Editor**: Monaco Editor (VS Code editor)
- **Validation**: AJV (JSON Schema validator)
- **Caching**: SWR (Stale-While-Revalidate)

## 🛠️ Setup

### Prerequisites
- Node.js 18+
- AWS account with S3 access
- PostgreSQL database (Railway recommended)
- Google OAuth credentials
- Portkey API key (optional, for autocomplete)

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Variables

Create `.env.local`:

```env
# AWS S3 Configuration
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
AWS_REGION=us-east-1
S3_BUCKET=gw-stormbreaker

# Database
DATABASE_URL=postgresql://user:password@host:port/database

# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
NEXTAUTH_SECRET=your-random-secret-key
NEXTAUTH_URL=http://localhost:3000

# Access Control
ALLOWED_DOMAIN=gushwork.ai

# Portkey (Optional - for prompt autocomplete)
PORTKEY_API_KEY=pk-your-api-key
PORTKEY_VIRTUAL_KEY=your-virtual-key
```

### 3. Database Setup

```bash
# Push schema to database
npx prisma db push

# Seed initial admin user (optional)
# Add your email to database manually or use migrate script
```

### 4. Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## 🔐 User Roles

### Admin
- Edit dev & prod configs
- Delete configs
- Manage user access
- View access management dashboard

### Developer
- Edit dev configs
- View prod configs
- Compare dev vs prod
- Cannot delete or edit prod

### Viewer
- Read-only access
- View configs in both environments
- Cannot edit or delete

### Default Access
- All users with `@gushwork.ai` email get **Developer** access automatically
- Other users must be explicitly added by admins

## 📁 Project Structure

```
resilience-config-tool/
├── app/
│   ├── api/
│   │   ├── admin/access/          # User management API
│   │   ├── auth/[...nextauth]/    # NextAuth routes
│   │   ├── configs/               # Config CRUD APIs
│   │   └── portkey/prompts/       # Portkey integration
│   ├── admin/access/              # Access management UI
│   └── page.tsx                   # Main application page
├── components/
│   ├── AuthGate.tsx               # Authentication wrapper
│   ├── ConfigEditor.tsx           # Form + Monaco editor
│   ├── ConfigList.tsx             # Config table with SWR
│   ├── DiffViewer.tsx             # Side-by-side comparison
│   ├── PromptIdInput.tsx          # Autocomplete for prompts
│   ├── UserMenu.tsx               # User dropdown menu
│   ├── Toast.tsx                  # Notification component
│   └── ConfirmDialog.tsx          # Confirmation modal
├── lib/
│   ├── auth.ts                    # User role management
│   ├── prisma.ts                  # Database client
│   ├── s3.ts                      # S3 operations
│   └── validation.ts              # Config validation (AJV)
├── prisma/
│   └── schema.prisma              # Database schema
└── types/
    └── config.ts                  # TypeScript types
```

## 🚀 Deployment

### Railway (Recommended)

1. **Push to GitHub**:
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin <your-repo-url>
git push -u origin main
```

2. **Deploy on Railway**:
   - Go to [railway.app](https://railway.app)
   - Click "New Project" → "Deploy from GitHub repo"
   - Select your repository
   - Add all environment variables from `.env.local`
   - Railway auto-deploys on push

3. **Database Setup**:
   - Railway provides PostgreSQL add-on
   - Copy `DATABASE_URL` from Railway to env vars
   - Run migrations: `railway run npx prisma db push`

### Production Checklist
- ✅ Update `NEXTAUTH_URL` to production URL
- ✅ Use strong `NEXTAUTH_SECRET` (32+ characters)
- ✅ Rotate AWS credentials regularly
- ✅ Set up proper IAM policies (see below)
- ✅ Add admin users to database
- ✅ Test Google OAuth callback URLs

### AWS IAM Policy

Create IAM user with minimal S3 permissions:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": "arn:aws:s3:::gw-stormbreaker",
      "Condition": {
        "StringLike": {
          "s3:prefix": "portkey-resilience-config/*"
        }
      }
    },
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::gw-stormbreaker/portkey-resilience-config/*"
    }
  ]
}
```

## 🧪 Testing

```bash
# Run type check
npm run build

# Test locally in production mode
npm run build
npm run start
```

## 🐛 Troubleshooting

### Build Errors
- Check Node.js version (requires 18+)
- Clear cache: `rm -rf .next node_modules && npm install`
- Fix TypeScript errors: `npm run build`

### Cannot Connect to S3
- Verify AWS credentials
- Check IAM policy permissions
- Ensure S3 bucket name and region are correct

### Database Connection Issues
- Verify `DATABASE_URL` format
- Check PostgreSQL is running
- Test connection: `npx prisma db push`

### Authentication Not Working
- Verify Google OAuth credentials
- Check `NEXTAUTH_URL` matches your domain
- Clear browser cookies and sessionStorage

### Prompts Not Loading
- Check `PORTKEY_API_KEY` is set
- Verify API key is valid
- Prompt autocomplete fails gracefully (still usable)

## 📝 Configuration Schema

### Resilience Config Structure

```typescript
{
  primary: {
    prompt_id: string;         // e.g., "pp-create-blog-123"
    retry_count: number;       // Default: 0
    structured_output: boolean; // Default: false
  },
  fallbacks: [
    {
      prompt_id: string;
      retry_count: number;
      structured_output: boolean;
    }
  ],
  check_refusal: boolean,      // Default: true
  response_format?: {
    schema: {
      type: "object" | "array" | "string" | ...;
      properties?: { ... };    // For object type
      items?: { ... };         // For array type
      // Supports anyOf, allOf, $ref, etc.
    }
  }
}
```

### Validation Rules
- ✅ At least one fallback required
- ✅ Prompt IDs must start with "pp-"
- ✅ Retry count must be non-negative integer
- ✅ Response format validated with AJV (supports all JSON Schema features)
- ✅ Schema cannot be empty if provided

## 🎨 Design System

- **Primary Color**: Gushwork Blue (#0c67df)
- **Background**: Light Blue (#f0f5fe)
- **Buttons**: Gradient from primary to darker blue
- **Danger Actions**: Red (#ef4444)
- **Font**: System fonts (sans-serif)

## 💰 Costs

- **Google OAuth**: FREE ✅
- **Next.js/React**: FREE (open source)
- **Railway**: Starts at $5/month (Hobby plan)
- **PostgreSQL**: Included in Railway plan
- **AWS S3**: Pay-per-use (~$0.023/GB/month)
- **Portkey API**: Check Portkey pricing

## 📄 License

Proprietary - Gushwork Internal Tool

---

**Ready to deploy!** Follow the setup guide and you're good to go. 🚀
