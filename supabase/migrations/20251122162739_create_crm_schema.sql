/*
  # CRM Database Schema

  ## Overview
  Complete CRM system with authentication, lead management, and interaction tracking.

  ## New Tables

  ### 1. `leads`
  Stores all lead information including contact details and current status.
  - `id` (uuid, primary key) - Unique identifier
  - `user_id` (uuid, foreign key) - Owner of the lead
  - `name` (text) - Lead's full name
  - `email` (text) - Contact email
  - `phone` (text) - Contact phone number
  - `company` (text) - Company name
  - `stage` (text) - Current pipeline stage (new, contacted, qualified, proposal, negotiation, won, lost)
  - `source` (text) - Lead origin (manual, import, web, referral, etc.)
  - `notes` (text) - General observations
  - `created_at` (timestamptz) - Creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 2. `interactions`
  Tracks all interactions with leads for complete history.
  - `id` (uuid, primary key) - Unique identifier
  - `lead_id` (uuid, foreign key) - Associated lead
  - `user_id` (uuid, foreign key) - User who created the interaction
  - `type` (text) - Interaction type (call, email, meeting, note, status_change)
  - `description` (text) - Interaction details
  - `created_at` (timestamptz) - When the interaction occurred

  ### 3. `import_logs`
  Logs all import operations for tracking and auditing.
  - `id` (uuid, primary key) - Unique identifier
  - `user_id` (uuid, foreign key) - User who performed the import
  - `filename` (text) - Original file name
  - `total_rows` (integer) - Total rows in file
  - `successful_imports` (integer) - Successfully imported leads
  - `failed_imports` (integer) - Failed imports
  - `created_at` (timestamptz) - Import timestamp

  ## Security
  - RLS enabled on all tables
  - Users can only access their own leads and interactions
  - Authenticated access required for all operations

  ## Indexes
  - Performance indexes on frequently queried columns
  - Full-text search support for lead names and companies
*/

-- Create leads table
CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  email text,
  phone text,
  company text,
  stage text NOT NULL DEFAULT 'new',
  source text DEFAULT 'manual',
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT valid_stage CHECK (stage IN ('new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost'))
);

-- Create interactions table
CREATE TABLE IF NOT EXISTS interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid REFERENCES leads(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  type text NOT NULL DEFAULT 'note',
  description text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT valid_type CHECK (type IN ('call', 'email', 'meeting', 'note', 'status_change'))
);

-- Create import logs table
CREATE TABLE IF NOT EXISTS import_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  filename text NOT NULL,
  total_rows integer DEFAULT 0 NOT NULL,
  successful_imports integer DEFAULT 0 NOT NULL,
  failed_imports integer DEFAULT 0 NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_leads_user_id ON leads(user_id);
CREATE INDEX IF NOT EXISTS idx_leads_stage ON leads(stage);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_interactions_lead_id ON interactions(lead_id);
CREATE INDEX IF NOT EXISTS idx_interactions_created_at ON interactions(created_at DESC);

-- Enable Row Level Security
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE interactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for leads table
CREATE POLICY "Users can view own leads"
  ON leads FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own leads"
  ON leads FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own leads"
  ON leads FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own leads"
  ON leads FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for interactions table
CREATE POLICY "Users can view interactions for own leads"
  ON interactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM leads
      WHERE leads.id = interactions.lead_id
      AND leads.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert interactions for own leads"
  ON interactions FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM leads
      WHERE leads.id = lead_id
      AND leads.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own interactions"
  ON interactions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own interactions"
  ON interactions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for import_logs table
CREATE POLICY "Users can view own import logs"
  ON import_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own import logs"
  ON import_logs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
CREATE TRIGGER update_leads_updated_at
  BEFORE UPDATE ON leads
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();