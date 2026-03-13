# Supabase Authentication Setup Guide

## Prerequisites
1. A Supabase account (sign up at https://supabase.com)
2. Your Supabase project URL and anon key

## Step-by-Step Setup

### 1. Create Supabase Project
1. Go to https://supabase.com and sign in
2. Click "New Project"
3. Fill in your project details and create the project
4. Wait for the project to be fully set up

### 2. Get Your Supabase Credentials
1. In your Supabase dashboard, go to Settings > API
2. Copy your "Project URL" and "anon public" key
3. Create a `.env.local` file in the root of your project:
   ```
   NEXT_PUBLIC_SUPABASE_URL=your_project_url_here
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

### 3. Create Database Table
1. In Supabase dashboard, go to SQL Editor
2. Run this SQL to create the profiles table:
   ```sql
   CREATE TABLE profiles (
     id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
     full_name TEXT NOT NULL,
     phone TEXT,
     created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
     updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
   );

   -- Enable Row Level Security
   ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

   -- Create policy to allow users to read their own profile
   CREATE POLICY "Users can view own profile" ON profiles
     FOR SELECT USING (auth.uid() = id);

   -- Create policy to allow users to update their own profile
   CREATE POLICY "Users can update own profile" ON profiles
     FOR UPDATE USING (auth.uid() = id);

   -- Create policy to allow users to insert their own profile
   CREATE POLICY "Users can insert own profile" ON profiles
     FOR INSERT WITH CHECK (auth.uid() = id);
   ```

### 4. Configure Google OAuth (Optional)
1. Go to Google Cloud Console (https://console.cloud.google.com)
2. Create a new project or select existing one
3. Enable Google+ API
4. Go to "Credentials" > "Create Credentials" > "OAuth 2.0 Client ID"
5. Set application type to "Web application"
6. Add authorized redirect URI: `https://your-project-ref.supabase.co/auth/v1/callback`
7. Copy the Client ID and Client Secret
8. In Supabase dashboard, go to Authentication > Providers
9. Enable Google provider
10. Paste your Client ID and Client Secret
11. Save

### 5. Configure Facebook OAuth (Optional)
1. Go to Facebook Developers (https://developers.facebook.com)
2. Create a new app
3. Add "Facebook Login" product
4. Go to Settings > Basic and add your domain
5. In "Valid OAuth Redirect URIs", add: `https://your-project-ref.supabase.co/auth/v1/callback`
6. Copy App ID and App Secret
7. In Supabase dashboard, go to Authentication > Providers
8. Enable Facebook provider
9. Paste your App ID and App Secret
10. Save

### 6. Test the Application
1. Start your development server: `npm run dev`
2. Navigate to http://localhost:3000
3. Click "Get Started" to go to the auth page
4. Try signing up with email/password
5. Test OAuth providers (if configured)

## Troubleshooting

### OAuth not working?
- Make sure redirect URLs are correctly set in both Supabase and OAuth provider settings
- Check that your `.env.local` file has the correct `NEXT_PUBLIC_SITE_URL`

### Database errors?
- Ensure the profiles table is created with the correct schema
- Check that RLS policies are enabled and configured correctly

### Environment variables not loading?
- Restart your Next.js dev server after creating/updating `.env.local`
- Make sure variable names start with `NEXT_PUBLIC_` for client-side access

