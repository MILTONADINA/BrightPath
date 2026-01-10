export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      academic_advisors: {
        Row: {
          advisor_id: string
          assigned_date: string | null
          created_at: string | null
          end_date: string | null
          id: string
          is_primary: boolean | null
          notes: string | null
          program_id: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          advisor_id: string
          assigned_date?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          is_primary?: boolean | null
          notes?: string | null
          program_id?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          advisor_id?: string
          assigned_date?: string | null
          created_at?: string | null
          end_date?: string | null
          id?: string
          is_primary?: boolean | null
          notes?: string | null
          program_id?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academic_advisors_advisor_id_fkey"
            columns: ["advisor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_advisors_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_advisors_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_advisors_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_departments: {
        Row: {
          chair_id: string | null
          code: string
          created_at: string | null
          deputy_chair_id: string | null
          description: string | null
          email: string | null
          established_date: string | null
          faculty_id: string
          id: string
          is_active: boolean | null
          metadata: Json | null
          name: string
          office_location: string | null
          phone: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          chair_id?: string | null
          code: string
          created_at?: string | null
          deputy_chair_id?: string | null
          description?: string | null
          email?: string | null
          established_date?: string | null
          faculty_id: string
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name: string
          office_location?: string | null
          phone?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          chair_id?: string | null
          code?: string
          created_at?: string | null
          deputy_chair_id?: string | null
          description?: string | null
          email?: string | null
          established_date?: string | null
          faculty_id?: string
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name?: string
          office_location?: string | null
          phone?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academic_departments_chair_id_fkey"
            columns: ["chair_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_departments_deputy_chair_id_fkey"
            columns: ["deputy_chair_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_departments_faculty_id_fkey"
            columns: ["faculty_id"]
            isOneToOne: false
            referencedRelation: "faculties"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_departments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_programs: {
        Row: {
          accreditation_body: string | null
          accreditation_status: string | null
          code: string
          coordinator_id: string | null
          created_at: string | null
          department_id: string
          description: string | null
          duration_years: number
          id: string
          is_active: boolean | null
          metadata: Json | null
          name: string
          program_type: string
          requirements: string | null
          tenant_id: string
          total_credits: number
          updated_at: string | null
        }
        Insert: {
          accreditation_body?: string | null
          accreditation_status?: string | null
          code: string
          coordinator_id?: string | null
          created_at?: string | null
          department_id: string
          description?: string | null
          duration_years: number
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name: string
          program_type: string
          requirements?: string | null
          tenant_id: string
          total_credits: number
          updated_at?: string | null
        }
        Update: {
          accreditation_body?: string | null
          accreditation_status?: string | null
          code?: string
          coordinator_id?: string | null
          created_at?: string | null
          department_id?: string
          description?: string | null
          duration_years?: number
          id?: string
          is_active?: boolean | null
          metadata?: Json | null
          name?: string
          program_type?: string
          requirements?: string | null
          tenant_id?: string
          total_credits?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academic_programs_coordinator_id_fkey"
            columns: ["coordinator_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_programs_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "academic_departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_programs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      academic_years: {
        Row: {
          created_at: string
          end_date: string
          id: string
          is_current: boolean
          name: string
          start_date: string
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          is_current?: boolean
          name: string
          start_date: string
          status: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          is_current?: boolean
          name?: string
          start_date?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "academic_years_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_assessments: {
        Row: {
          activity_name: string
          activity_type: string
          assessed_by: string
          assessment_date: string
          created_at: string | null
          engagement_level: string | null
          id: string
          observations: string | null
          photos: Json | null
          skill_demonstrated: string[] | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          activity_name: string
          activity_type: string
          assessed_by: string
          assessment_date: string
          created_at?: string | null
          engagement_level?: string | null
          id?: string
          observations?: string | null
          photos?: Json | null
          skill_demonstrated?: string[] | null
          student_id: string
          tenant_id: string
        }
        Update: {
          activity_name?: string
          activity_type?: string
          assessed_by?: string
          assessment_date?: string
          created_at?: string | null
          engagement_level?: string | null
          id?: string
          observations?: string | null
          photos?: Json | null
          skill_demonstrated?: string[] | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_assessments_assessed_by_fkey"
            columns: ["assessed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_assessments_assessed_by_fkey"
            columns: ["assessed_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "activity_assessments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_assessments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_participants: {
        Row: {
          activity_id: string | null
          created_at: string | null
          id: string
          joined_at: string
          left_at: string | null
          notes: string | null
          participant_id: string
          participant_type: string
          role: string | null
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          activity_id?: string | null
          created_at?: string | null
          id?: string
          joined_at?: string
          left_at?: string | null
          notes?: string | null
          participant_id: string
          participant_type: string
          role?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          activity_id?: string | null
          created_at?: string | null
          id?: string
          joined_at?: string
          left_at?: string | null
          notes?: string | null
          participant_id?: string
          participant_type?: string
          role?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_participants_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "extra_curricular_activities"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_participation: {
        Row: {
          academic_year_id: string
          activity_id: string
          created_at: string
          id: string
          joined_date: string
          left_date: string | null
          notes: string | null
          role: string | null
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          activity_id: string
          created_at?: string
          id?: string
          joined_date?: string
          left_date?: string | null
          notes?: string | null
          role?: string | null
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          activity_id?: string
          created_at?: string
          id?: string
          joined_date?: string
          left_date?: string | null
          notes?: string | null
          role?: string | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_participation_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_participation_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "extra_curricular_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_participation_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_participation_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_sessions: {
        Row: {
          activity_id: string
          attendance_taken: boolean | null
          created_at: string
          description: string | null
          duration_minutes: number | null
          id: string
          location: string | null
          outcome: string | null
          session_date: string
          session_time: string | null
          session_type: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          activity_id: string
          attendance_taken?: boolean | null
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          location?: string | null
          outcome?: string | null
          session_date: string
          session_time?: string | null
          session_type?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          activity_id?: string
          attendance_taken?: boolean | null
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          location?: string | null
          outcome?: string | null
          session_date?: string
          session_time?: string | null
          session_type?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_sessions_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "extra_curricular_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      admission_number_settings: {
        Row: {
          created_at: string | null
          current_number: number | null
          format: string | null
          id: string
          padding: number | null
          prefix: string | null
          start_number: number | null
          suffix: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          current_number?: number | null
          format?: string | null
          id?: string
          padding?: number | null
          prefix?: string | null
          start_number?: number | null
          suffix?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          current_number?: number | null
          format?: string | null
          id?: string
          padding?: number | null
          prefix?: string | null
          start_number?: number | null
          suffix?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admission_number_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_settings: {
        Row: {
          created_at: string | null
          feature_key: string
          id: string
          is_enabled: boolean | null
          model: string | null
          provider: string | null
          settings: Json | null
          tenant_id: string
          updated_at: string | null
          usage_limits: Json | null
        }
        Insert: {
          created_at?: string | null
          feature_key: string
          id?: string
          is_enabled?: boolean | null
          model?: string | null
          provider?: string | null
          settings?: Json | null
          tenant_id: string
          updated_at?: string | null
          usage_limits?: Json | null
        }
        Update: {
          created_at?: string | null
          feature_key?: string
          id?: string
          is_enabled?: boolean | null
          model?: string | null
          provider?: string | null
          settings?: Json | null
          tenant_id?: string
          updated_at?: string | null
          usage_limits?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      alumni: {
        Row: {
          created_at: string
          current_city: string | null
          current_country: string | null
          current_email: string | null
          current_phone: string | null
          degree_obtained: string | null
          full_name: string | null
          graduation_year: number
          id: string
          is_contactable: boolean
          last_class_id: string | null
          linkedin_url: string | null
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_city?: string | null
          current_country?: string | null
          current_email?: string | null
          current_phone?: string | null
          degree_obtained?: string | null
          full_name?: string | null
          graduation_year: number
          id?: string
          is_contactable?: boolean
          last_class_id?: string | null
          linkedin_url?: string | null
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_city?: string | null
          current_country?: string | null
          current_email?: string | null
          current_phone?: string | null
          degree_obtained?: string | null
          full_name?: string | null
          graduation_year?: number
          id?: string
          is_contactable?: boolean
          last_class_id?: string | null
          linkedin_url?: string | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alumni_last_class_id_fkey"
            columns: ["last_class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alumni_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alumni_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      alumni_contributions: {
        Row: {
          acknowledgment_date: string | null
          acknowledgment_sent: boolean | null
          alumni_id: string
          amount: number | null
          anonymous: boolean | null
          beneficiary_program: string | null
          beneficiary_student_id: string | null
          contribution_date: string
          contribution_type: string
          created_at: string
          currency: string | null
          description: string
          frequency: string | null
          id: string
          impact_report_sent: boolean | null
          is_recurring: boolean | null
          next_contribution_date: string | null
          notes: string | null
          payment_method: string | null
          public_acknowledgment: boolean | null
          purpose: string | null
          receipt_issued: boolean | null
          receipt_number: string | null
          receipt_url: string | null
          status: string | null
          tax_deductible: boolean | null
          tax_receipt_issued: boolean | null
          tenant_id: string
          transaction_reference: string | null
          updated_at: string
        }
        Insert: {
          acknowledgment_date?: string | null
          acknowledgment_sent?: boolean | null
          alumni_id: string
          amount?: number | null
          anonymous?: boolean | null
          beneficiary_program?: string | null
          beneficiary_student_id?: string | null
          contribution_date?: string
          contribution_type: string
          created_at?: string
          currency?: string | null
          description: string
          frequency?: string | null
          id?: string
          impact_report_sent?: boolean | null
          is_recurring?: boolean | null
          next_contribution_date?: string | null
          notes?: string | null
          payment_method?: string | null
          public_acknowledgment?: boolean | null
          purpose?: string | null
          receipt_issued?: boolean | null
          receipt_number?: string | null
          receipt_url?: string | null
          status?: string | null
          tax_deductible?: boolean | null
          tax_receipt_issued?: boolean | null
          tenant_id: string
          transaction_reference?: string | null
          updated_at?: string
        }
        Update: {
          acknowledgment_date?: string | null
          acknowledgment_sent?: boolean | null
          alumni_id?: string
          amount?: number | null
          anonymous?: boolean | null
          beneficiary_program?: string | null
          beneficiary_student_id?: string | null
          contribution_date?: string
          contribution_type?: string
          created_at?: string
          currency?: string | null
          description?: string
          frequency?: string | null
          id?: string
          impact_report_sent?: boolean | null
          is_recurring?: boolean | null
          next_contribution_date?: string | null
          notes?: string | null
          payment_method?: string | null
          public_acknowledgment?: boolean | null
          purpose?: string | null
          receipt_issued?: boolean | null
          receipt_number?: string | null
          receipt_url?: string | null
          status?: string | null
          tax_deductible?: boolean | null
          tax_receipt_issued?: boolean | null
          tenant_id?: string
          transaction_reference?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alumni_contributions_alumni_id_fkey"
            columns: ["alumni_id"]
            isOneToOne: false
            referencedRelation: "alumni"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alumni_contributions_beneficiary_student_id_fkey"
            columns: ["beneficiary_student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alumni_contributions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      alumni_employment: {
        Row: {
          alumni_id: string
          company_name: string
          created_at: string
          end_date: string | null
          id: string
          industry: string | null
          is_current: boolean
          job_title: string | null
          start_date: string | null
          updated_at: string
        }
        Insert: {
          alumni_id: string
          company_name: string
          created_at?: string
          end_date?: string | null
          id?: string
          industry?: string | null
          is_current?: boolean
          job_title?: string | null
          start_date?: string | null
          updated_at?: string
        }
        Update: {
          alumni_id?: string
          company_name?: string
          created_at?: string
          end_date?: string | null
          id?: string
          industry?: string | null
          is_current?: boolean
          job_title?: string | null
          start_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alumni_employment_alumni_id_fkey"
            columns: ["alumni_id"]
            isOneToOne: false
            referencedRelation: "alumni"
            referencedColumns: ["id"]
          },
        ]
      }
      alumni_event_registrations: {
        Row: {
          alumni_id: string
          attendance_status: string | null
          event_id: string
          id: string
          registration_date: string
        }
        Insert: {
          alumni_id: string
          attendance_status?: string | null
          event_id: string
          id?: string
          registration_date?: string
        }
        Update: {
          alumni_id?: string
          attendance_status?: string | null
          event_id?: string
          id?: string
          registration_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "alumni_event_registrations_alumni_id_fkey"
            columns: ["alumni_id"]
            isOneToOne: false
            referencedRelation: "alumni"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alumni_event_registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "alumni_events"
            referencedColumns: ["id"]
          },
        ]
      }
      alumni_events: {
        Row: {
          created_at: string
          description: string | null
          event_date: string
          event_name: string
          id: string
          location: string | null
          max_attendees: number | null
          organizer_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          event_date: string
          event_name: string
          id?: string
          location?: string | null
          max_attendees?: number | null
          organizer_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          event_date?: string
          event_name?: string
          id?: string
          location?: string | null
          max_attendees?: number | null
          organizer_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "alumni_events_organizer_id_fkey"
            columns: ["organizer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alumni_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_events: {
        Row: {
          created_at: string | null
          event_data: Json | null
          event_name: string
          event_type: string
          id: string
          ip_address: string | null
          properties: Json | null
          session_id: string | null
          tenant_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          event_data?: Json | null
          event_name: string
          event_type: string
          id?: string
          ip_address?: string | null
          properties?: Json | null
          session_id?: string | null
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          event_data?: Json | null
          event_name?: string
          event_type?: string
          id?: string
          ip_address?: string | null
          properties?: Json | null
          session_id?: string | null
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_monthly_metrics: {
        Row: {
          active_tenants: number | null
          churn_rate: number | null
          created_at: string | null
          id: string
          report_month: string
          total_revenue_cents: number | null
          total_tenants: number | null
        }
        Insert: {
          active_tenants?: number | null
          churn_rate?: number | null
          created_at?: string | null
          id?: string
          report_month: string
          total_revenue_cents?: number | null
          total_tenants?: number | null
        }
        Update: {
          active_tenants?: number | null
          churn_rate?: number | null
          created_at?: string | null
          id?: string
          report_month?: string
          total_revenue_cents?: number | null
          total_tenants?: number | null
        }
        Relationships: []
      }
      announcements: {
        Row: {
          author_id: string
          channels: Json | null
          content: string
          created_at: string
          expires_at: string | null
          id: string
          is_published: boolean
          priority: string | null
          publish_at: string
          target_audience: string
          target_class_id: string | null
          target_grade_id: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          author_id: string
          channels?: Json | null
          content: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_published?: boolean
          priority?: string | null
          publish_at: string
          target_audience: string
          target_class_id?: string | null
          target_grade_id?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          channels?: Json | null
          content?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_published?: boolean
          priority?: string | null
          publish_at?: string
          target_audience?: string
          target_class_id?: string | null
          target_grade_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_target_class_id_fkey"
            columns: ["target_class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_target_grade_id_fkey"
            columns: ["target_grade_id"]
            isOneToOne: false
            referencedRelation: "grade_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          created_at: string | null
          created_by: string | null
          expires_at: string | null
          id: string
          is_active: boolean | null
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          rate_limit_per_hour: number | null
          scopes: string[] | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          rate_limit_per_hour?: number | null
          scopes?: string[] | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          rate_limit_per_hour?: number | null
          scopes?: string[] | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_coverage: {
        Row: {
          assessment_id: string
          created_at: string | null
          id: string
          subtopics: Json | null
          tenant_id: string
          topic: string
          weight: number | null
        }
        Insert: {
          assessment_id: string
          created_at?: string | null
          id?: string
          subtopics?: Json | null
          tenant_id: string
          topic: string
          weight?: number | null
        }
        Update: {
          assessment_id?: string
          created_at?: string | null
          id?: string
          subtopics?: Json | null
          tenant_id?: string
          topic?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "assessment_coverage_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_coverage_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_types: {
        Row: {
          category: string
          code: string
          created_at: string
          default_weight: number | null
          id: string
          is_active: boolean | null
          name: string
          organization_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          category: string
          code: string
          created_at?: string
          default_weight?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          organization_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          category?: string
          code?: string
          created_at?: string
          default_weight?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          organization_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_types_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_types_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assessments: {
        Row: {
          class_section_id: string | null
          course_id: string | null
          created_at: string
          date: string | null
          description: string | null
          due_date: string | null
          id: string
          is_published: boolean
          max_marks: number
          name: string
          passing_marks: number | null
          status: string | null
          subject_id: string | null
          tenant_id: string
          term_id: string | null
          type: string
          updated_at: string
          weight: number | null
          workflow_status: string | null
        }
        Insert: {
          class_section_id?: string | null
          course_id?: string | null
          created_at?: string
          date?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          is_published?: boolean
          max_marks?: number
          name: string
          passing_marks?: number | null
          status?: string | null
          subject_id?: string | null
          tenant_id: string
          term_id?: string | null
          type: string
          updated_at?: string
          weight?: number | null
          workflow_status?: string | null
        }
        Update: {
          class_section_id?: string | null
          course_id?: string | null
          created_at?: string
          date?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          is_published?: boolean
          max_marks?: number
          name?: string
          passing_marks?: number | null
          status?: string | null
          subject_id?: string | null
          tenant_id?: string
          term_id?: string | null
          type?: string
          updated_at?: string
          weight?: number | null
          workflow_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assessments_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      asset_assignments: {
        Row: {
          asset_id: string | null
          assigned_date: string
          assigned_to: string
          assigned_to_type: string
          condition_at_assignment: string | null
          condition_at_return: string | null
          created_at: string | null
          created_by: string | null
          expected_return_date: string | null
          id: string
          notes: string | null
          returned_date: string | null
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          asset_id?: string | null
          assigned_date?: string
          assigned_to: string
          assigned_to_type: string
          condition_at_assignment?: string | null
          condition_at_return?: string | null
          created_at?: string | null
          created_by?: string | null
          expected_return_date?: string | null
          id?: string
          notes?: string | null
          returned_date?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          asset_id?: string | null
          assigned_date?: string
          assigned_to?: string
          assigned_to_type?: string
          condition_at_assignment?: string | null
          condition_at_return?: string | null
          created_at?: string | null
          created_by?: string | null
          expected_return_date?: string | null
          id?: string
          notes?: string | null
          returned_date?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asset_assignments_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
        ]
      }
      asset_categories: {
        Row: {
          category_name: string
          created_at: string
          depreciation_rate: number | null
          description: string | null
          expected_lifespan_years: number | null
          id: string
          is_active: boolean
          organization_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          category_name: string
          created_at?: string
          depreciation_rate?: number | null
          description?: string | null
          expected_lifespan_years?: number | null
          id?: string
          is_active?: boolean
          organization_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          category_name?: string
          created_at?: string
          depreciation_rate?: number | null
          description?: string | null
          expected_lifespan_years?: number | null
          id?: string
          is_active?: boolean
          organization_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "asset_categories_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_categories_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      asset_maintenance: {
        Row: {
          asset_id: string
          cost: number | null
          created_at: string
          description: string
          id: string
          maintenance_date: string
          maintenance_type: string
          next_maintenance_due: string | null
          notes: string | null
          performed_by: string | null
          updated_at: string
        }
        Insert: {
          asset_id: string
          cost?: number | null
          created_at?: string
          description: string
          id?: string
          maintenance_date: string
          maintenance_type: string
          next_maintenance_due?: string | null
          notes?: string | null
          performed_by?: string | null
          updated_at?: string
        }
        Update: {
          asset_id?: string
          cost?: number | null
          created_at?: string
          description?: string
          id?: string
          maintenance_date?: string
          maintenance_type?: string
          next_maintenance_due?: string | null
          notes?: string | null
          performed_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "asset_maintenance_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
        ]
      }
      asset_transfers: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          asset_id: string
          created_at: string
          from_location: string | null
          from_user: string | null
          id: string
          notes: string | null
          reason: string | null
          status: string | null
          to_location: string
          to_user: string | null
          transfer_date: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          asset_id: string
          created_at?: string
          from_location?: string | null
          from_user?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          status?: string | null
          to_location: string
          to_user?: string | null
          transfer_date?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          asset_id?: string
          created_at?: string
          from_location?: string | null
          from_user?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          status?: string | null
          to_location?: string
          to_user?: string | null
          transfer_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "asset_transfers_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_transfers_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_transfers_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_transfers_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      assets: {
        Row: {
          asset_category_id: string
          asset_code: string
          asset_name: string
          assigned_to: string | null
          barcode: string | null
          condition: string | null
          created_at: string
          current_value: number | null
          description: string | null
          id: string
          location: string | null
          manufacturer: string | null
          model: string | null
          notes: string | null
          organization_id: string
          photo_url: string | null
          purchase_date: string | null
          purchase_price: number | null
          serial_number: string | null
          status: string | null
          supplier: string | null
          tenant_id: string
          updated_at: string
          warranty_expiry: string | null
        }
        Insert: {
          asset_category_id: string
          asset_code: string
          asset_name: string
          assigned_to?: string | null
          barcode?: string | null
          condition?: string | null
          created_at?: string
          current_value?: number | null
          description?: string | null
          id?: string
          location?: string | null
          manufacturer?: string | null
          model?: string | null
          notes?: string | null
          organization_id: string
          photo_url?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          serial_number?: string | null
          status?: string | null
          supplier?: string | null
          tenant_id: string
          updated_at?: string
          warranty_expiry?: string | null
        }
        Update: {
          asset_category_id?: string
          asset_code?: string
          asset_name?: string
          assigned_to?: string | null
          barcode?: string | null
          condition?: string | null
          created_at?: string
          current_value?: number | null
          description?: string | null
          id?: string
          location?: string | null
          manufacturer?: string | null
          model?: string | null
          notes?: string | null
          organization_id?: string
          photo_url?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          serial_number?: string | null
          status?: string | null
          supplier?: string | null
          tenant_id?: string
          updated_at?: string
          warranty_expiry?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assets_asset_category_id_fkey"
            columns: ["asset_category_id"]
            isOneToOne: false
            referencedRelation: "asset_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_files: {
        Row: {
          assignment_id: string
          created_at: string | null
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          tenant_id: string
          uploaded_by: string | null
        }
        Insert: {
          assignment_id: string
          created_at?: string | null
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          tenant_id: string
          uploaded_by?: string | null
        }
        Update: {
          assignment_id?: string
          created_at?: string | null
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          tenant_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_files_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_reminder_rules: {
        Row: {
          assignment_id: string | null
          created_at: string | null
          days_before_due: number
          id: string
          is_active: boolean | null
          notify_parents: boolean | null
          notify_students: boolean | null
          notify_via: string[] | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          assignment_id?: string | null
          created_at?: string | null
          days_before_due: number
          id?: string
          is_active?: boolean | null
          notify_parents?: boolean | null
          notify_students?: boolean | null
          notify_via?: string[] | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          assignment_id?: string | null
          created_at?: string | null
          days_before_due?: number
          id?: string
          is_active?: boolean | null
          notify_parents?: boolean | null
          notify_students?: boolean | null
          notify_via?: string[] | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_reminder_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_submissions: {
        Row: {
          assignment_id: string
          created_at: string
          feedback: string | null
          file_urls: Json | null
          graded_at: string | null
          graded_by: string | null
          id: string
          score: number | null
          status: string
          student_id: string
          submission_text: string | null
          submitted_at: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          assignment_id: string
          created_at?: string
          feedback?: string | null
          file_urls?: Json | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          score?: number | null
          status?: string
          student_id: string
          submission_text?: string | null
          submitted_at?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          created_at?: string
          feedback?: string | null
          file_urls?: Json | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          score?: number | null
          status?: string
          student_id?: string
          submission_text?: string | null
          submitted_at?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "lms_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submissions_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_submissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          academic_year_id: string | null
          allow_late_submission: boolean | null
          assignment_type: string | null
          attachments: Json | null
          class_id: string | null
          created_at: string | null
          description: string | null
          due_date: string
          id: string
          is_published: boolean | null
          late_penalty_percent: number | null
          points_possible: number | null
          rubric_id: string | null
          subject_id: string | null
          teacher_id: string | null
          tenant_id: string
          term_id: string | null
          title: string
          updated_at: string | null
        }
        Insert: {
          academic_year_id?: string | null
          allow_late_submission?: boolean | null
          assignment_type?: string | null
          attachments?: Json | null
          class_id?: string | null
          created_at?: string | null
          description?: string | null
          due_date: string
          id?: string
          is_published?: boolean | null
          late_penalty_percent?: number | null
          points_possible?: number | null
          rubric_id?: string | null
          subject_id?: string | null
          teacher_id?: string | null
          tenant_id: string
          term_id?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          academic_year_id?: string | null
          allow_late_submission?: boolean | null
          assignment_type?: string | null
          attachments?: Json | null
          class_id?: string | null
          created_at?: string | null
          description?: string | null
          due_date?: string
          id?: string
          is_published?: boolean | null
          late_penalty_percent?: number | null
          points_possible?: number | null
          rubric_id?: string | null
          subject_id?: string | null
          teacher_id?: string | null
          tenant_id?: string
          term_id?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignments_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      attachment_logbooks: {
        Row: {
          activities_description: string
          attachment_id: string
          created_at: string
          entry_date: string
          id: string
          skills_learned: string | null
          supervisor_comments: string | null
          supervisor_signature_url: string | null
          tenant_id: string
          updated_at: string
          uploaded_at: string | null
          week_number: number | null
        }
        Insert: {
          activities_description: string
          attachment_id: string
          created_at?: string
          entry_date: string
          id?: string
          skills_learned?: string | null
          supervisor_comments?: string | null
          supervisor_signature_url?: string | null
          tenant_id: string
          updated_at?: string
          uploaded_at?: string | null
          week_number?: number | null
        }
        Update: {
          activities_description?: string
          attachment_id?: string
          created_at?: string
          entry_date?: string
          id?: string
          skills_learned?: string | null
          supervisor_comments?: string | null
          supervisor_signature_url?: string | null
          tenant_id?: string
          updated_at?: string
          uploaded_at?: string | null
          week_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "attachment_logbooks_attachment_id_fkey"
            columns: ["attachment_id"]
            isOneToOne: false
            referencedRelation: "industry_attachments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachment_logbooks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      attachment_placements: {
        Row: {
          acceptance_letter_url: string | null
          approval_date: string | null
          approved_by: string | null
          completion_certificate_url: string | null
          created_at: string | null
          department_assigned: string | null
          duration_weeks: number | null
          end_date: string
          final_grade: string | null
          id: string
          industry_evaluation_score: number | null
          industry_supervisor_email: string | null
          industry_supervisor_name: string | null
          industry_supervisor_phone: string | null
          institution_evaluation_score: number | null
          institution_supervisor_id: string | null
          metadata: Json | null
          notes: string | null
          partner_id: string
          start_date: string
          status: string | null
          student_id: string
          tenant_id: string
          trade_department_id: string | null
          updated_at: string | null
          work_location: string | null
        }
        Insert: {
          acceptance_letter_url?: string | null
          approval_date?: string | null
          approved_by?: string | null
          completion_certificate_url?: string | null
          created_at?: string | null
          department_assigned?: string | null
          duration_weeks?: number | null
          end_date: string
          final_grade?: string | null
          id?: string
          industry_evaluation_score?: number | null
          industry_supervisor_email?: string | null
          industry_supervisor_name?: string | null
          industry_supervisor_phone?: string | null
          institution_evaluation_score?: number | null
          institution_supervisor_id?: string | null
          metadata?: Json | null
          notes?: string | null
          partner_id: string
          start_date: string
          status?: string | null
          student_id: string
          tenant_id: string
          trade_department_id?: string | null
          updated_at?: string | null
          work_location?: string | null
        }
        Update: {
          acceptance_letter_url?: string | null
          approval_date?: string | null
          approved_by?: string | null
          completion_certificate_url?: string | null
          created_at?: string | null
          department_assigned?: string | null
          duration_weeks?: number | null
          end_date?: string
          final_grade?: string | null
          id?: string
          industry_evaluation_score?: number | null
          industry_supervisor_email?: string | null
          industry_supervisor_name?: string | null
          industry_supervisor_phone?: string | null
          institution_evaluation_score?: number | null
          institution_supervisor_id?: string | null
          metadata?: Json | null
          notes?: string | null
          partner_id?: string
          start_date?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          trade_department_id?: string | null
          updated_at?: string | null
          work_location?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attachment_placements_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachment_placements_institution_supervisor_id_fkey"
            columns: ["institution_supervisor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachment_placements_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "industry_partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachment_placements_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachment_placements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachment_placements_trade_department_id_fkey"
            columns: ["trade_department_id"]
            isOneToOne: false
            referencedRelation: "trade_departments"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          class_id: string | null
          created_at: string | null
          date: string
          id: string
          notes: string | null
          recorded_by: string | null
          status: string
          student_id: string
          tenant_id: string
          time_in: string | null
          time_out: string | null
          updated_at: string | null
        }
        Insert: {
          class_id?: string | null
          created_at?: string | null
          date: string
          id?: string
          notes?: string | null
          recorded_by?: string | null
          status: string
          student_id: string
          tenant_id: string
          time_in?: string | null
          time_out?: string | null
          updated_at?: string | null
        }
        Update: {
          class_id?: string | null
          created_at?: string | null
          date?: string
          id?: string
          notes?: string | null
          recorded_by?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          time_in?: string | null
          time_out?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_entries: {
        Row: {
          arrival_time: string | null
          attendance_record_id: string
          created_at: string
          id: string
          notes: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          arrival_time?: string | null
          attendance_record_id: string
          created_at?: string
          id?: string
          notes?: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          arrival_time?: string | null
          attendance_record_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_entries_attendance_record_id_fkey"
            columns: ["attendance_record_id"]
            isOneToOne: false
            referencedRelation: "attendance_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_entries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_patterns: {
        Row: {
          absence_count: number
          absence_rate: number
          created_at: string | null
          detection_date: string
          id: string
          is_active: boolean | null
          pattern_type: string
          period_end: string
          period_start: string
          student_id: string
          tenant_id: string
          total_days: number
        }
        Insert: {
          absence_count: number
          absence_rate: number
          created_at?: string | null
          detection_date: string
          id?: string
          is_active?: boolean | null
          pattern_type: string
          period_end: string
          period_start: string
          student_id: string
          tenant_id: string
          total_days: number
        }
        Update: {
          absence_count?: number
          absence_rate?: number
          created_at?: string | null
          detection_date?: string
          id?: string
          is_active?: boolean | null
          pattern_type?: string
          period_end?: string
          period_start?: string
          student_id?: string
          tenant_id?: string
          total_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "attendance_patterns_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_patterns_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          class_id: string
          created_at: string
          date: string
          id: string
          marked_at: string
          marked_by: string
          notes: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          class_id: string
          created_at?: string
          date: string
          id?: string
          marked_at: string
          marked_by: string
          notes?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          date?: string
          id?: string
          marked_at?: string
          marked_by?: string
          notes?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          changes: Json | null
          created_at: string
          error_message: string | null
          id: string
          ip_address: unknown
          resource_id: string | null
          resource_type: string
          status: string
          tenant_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          changes?: Json | null
          created_at?: string
          error_message?: string | null
          id?: string
          ip_address?: unknown
          resource_id?: string | null
          resource_type: string
          status: string
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          changes?: Json | null
          created_at?: string
          error_message?: string | null
          id?: string
          ip_address?: unknown
          resource_id?: string | null
          resource_type?: string
          status?: string
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_workflows: {
        Row: {
          actions: Json
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          last_run_at: string | null
          name: string
          run_count: number | null
          tenant_id: string
          trigger_config: Json
          trigger_type: string
          updated_at: string | null
        }
        Insert: {
          actions: Json
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          last_run_at?: string | null
          name: string
          run_count?: number | null
          tenant_id: string
          trigger_config: Json
          trigger_type: string
          updated_at?: string | null
        }
        Update: {
          actions?: Json
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          last_run_at?: string | null
          name?: string
          run_count?: number | null
          tenant_id?: string
          trigger_config?: Json
          trigger_type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "automation_workflows_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_account_settings: {
        Row: {
          account_name: string
          account_number: string
          bank_name: string
          branch_code: string | null
          branch_name: string | null
          created_at: string | null
          currency: string
          id: string
          is_active: boolean | null
          is_primary: boolean | null
          school_id: string | null
          swift_code: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          account_name: string
          account_number: string
          bank_name: string
          branch_code?: string | null
          branch_name?: string | null
          created_at?: string | null
          currency?: string
          id?: string
          is_active?: boolean | null
          is_primary?: boolean | null
          school_id?: string | null
          swift_code?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_name?: string
          branch_code?: string | null
          branch_name?: string | null
          created_at?: string | null
          currency?: string
          id?: string
          is_active?: boolean | null
          is_primary?: boolean | null
          school_id?: string | null
          swift_code?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_account_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_accounts: {
        Row: {
          account_name: string
          account_number: string
          bank_name: string
          branch_code: string | null
          created_at: string | null
          currency: string | null
          id: string
          is_active: boolean | null
          is_primary: boolean | null
          swift_code: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          account_name: string
          account_number: string
          bank_name: string
          branch_code?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          is_active?: boolean | null
          is_primary?: boolean | null
          swift_code?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          account_name?: string
          account_number?: string
          bank_name?: string
          branch_code?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          is_active?: boolean | null
          is_primary?: boolean | null
          swift_code?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_transfer_requests: {
        Row: {
          amount: number
          approved_by: string | null
          created_at: string | null
          from_account_id: string | null
          id: string
          reason: string | null
          requested_by: string | null
          status: string | null
          tenant_id: string
          to_account_id: string | null
          transfer_date: string | null
          updated_at: string | null
        }
        Insert: {
          amount: number
          approved_by?: string | null
          created_at?: string | null
          from_account_id?: string | null
          id?: string
          reason?: string | null
          requested_by?: string | null
          status?: string | null
          tenant_id: string
          to_account_id?: string | null
          transfer_date?: string | null
          updated_at?: string | null
        }
        Update: {
          amount?: number
          approved_by?: string | null
          created_at?: string | null
          from_account_id?: string | null
          id?: string
          reason?: string | null
          requested_by?: string | null
          status?: string | null
          tenant_id?: string
          to_account_id?: string | null
          transfer_date?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_transfer_requests_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transfer_requests_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "bank_transfer_requests_from_account_id_fkey"
            columns: ["from_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transfer_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transfer_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "bank_transfer_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transfer_requests_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_transfers: {
        Row: {
          amount: number
          created_at: string | null
          from_account_id: string | null
          id: string
          notes: string | null
          processed_by: string | null
          reference: string | null
          status: string | null
          tenant_id: string
          to_account_id: string | null
          transfer_date: string
          updated_at: string | null
        }
        Insert: {
          amount: number
          created_at?: string | null
          from_account_id?: string | null
          id?: string
          notes?: string | null
          processed_by?: string | null
          reference?: string | null
          status?: string | null
          tenant_id: string
          to_account_id?: string | null
          transfer_date: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          created_at?: string | null
          from_account_id?: string | null
          id?: string
          notes?: string | null
          processed_by?: string | null
          reference?: string | null
          status?: string | null
          tenant_id?: string
          to_account_id?: string | null
          transfer_date?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_transfers_from_account_id_fkey"
            columns: ["from_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transfers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transfers_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_operations: {
        Row: {
          completed_at: string | null
          created_at: string | null
          entity_type: string
          error_details: Json | null
          failed_records: number | null
          id: string
          operation_type: string
          processed_records: number | null
          started_at: string | null
          started_by: string | null
          status: string | null
          tenant_id: string
          total_records: number | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          entity_type: string
          error_details?: Json | null
          failed_records?: number | null
          id?: string
          operation_type: string
          processed_records?: number | null
          started_at?: string | null
          started_by?: string | null
          status?: string | null
          tenant_id: string
          total_records?: number | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          entity_type?: string
          error_details?: Json | null
          failed_records?: number | null
          id?: string
          operation_type?: string
          processed_records?: number | null
          started_at?: string | null
          started_by?: string | null
          status?: string | null
          tenant_id?: string
          total_records?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "batch_operations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bece_prep_modules: {
        Row: {
          content: Json | null
          created_at: string | null
          difficulty_level: string | null
          id: string
          is_active: boolean | null
          learning_objectives: string[] | null
          past_paper_references: Json | null
          practice_questions: Json | null
          sequence_order: number | null
          subject: string
          tenant_id: string
          topic: string
        }
        Insert: {
          content?: Json | null
          created_at?: string | null
          difficulty_level?: string | null
          id?: string
          is_active?: boolean | null
          learning_objectives?: string[] | null
          past_paper_references?: Json | null
          practice_questions?: Json | null
          sequence_order?: number | null
          subject: string
          tenant_id: string
          topic: string
        }
        Update: {
          content?: Json | null
          created_at?: string | null
          difficulty_level?: string | null
          id?: string
          is_active?: boolean | null
          learning_objectives?: string[] | null
          past_paper_references?: Json | null
          practice_questions?: Json | null
          sequence_order?: number | null
          subject?: string
          tenant_id?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "bece_prep_modules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bed_allocations: {
        Row: {
          academic_year_id: string
          allocation_date: string
          bed_number: string | null
          created_at: string
          deallocation_date: string | null
          dormitory_id: string
          dormitory_room_id: string
          id: string
          notes: string | null
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          allocation_date?: string
          bed_number?: string | null
          created_at?: string
          deallocation_date?: string | null
          dormitory_id: string
          dormitory_room_id: string
          id?: string
          notes?: string | null
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          allocation_date?: string
          bed_number?: string | null
          created_at?: string
          deallocation_date?: string | null
          dormitory_id?: string
          dormitory_room_id?: string
          id?: string
          notes?: string | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bed_allocations_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bed_allocations_dormitory_id_fkey"
            columns: ["dormitory_id"]
            isOneToOne: false
            referencedRelation: "dormitories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bed_allocations_dormitory_room_id_fkey"
            columns: ["dormitory_room_id"]
            isOneToOne: false
            referencedRelation: "dormitory_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bed_allocations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bed_allocations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      behavior_incidents: {
        Row: {
          created_at: string
          description: string
          id: string
          incident_date: string
          incident_type: string
          location: string | null
          reported_by: string
          severity: string
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string
          witnesses: string | null
        }
        Insert: {
          created_at?: string
          description: string
          id?: string
          incident_date: string
          incident_type: string
          location?: string | null
          reported_by: string
          severity: string
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
          witnesses?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          incident_date?: string
          incident_type?: string
          location?: string | null
          reported_by?: string
          severity?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
          witnesses?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "behavior_incidents_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavior_incidents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "behavior_incidents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_history: {
        Row: {
          action: string
          amount: number
          balance_after: number | null
          balance_before: number | null
          created_at: string | null
          description: string | null
          id: string
          invoice_id: string | null
          payment_id: string | null
          performed_by: string | null
          tenant_id: string
        }
        Insert: {
          action: string
          amount: number
          balance_after?: number | null
          balance_before?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          invoice_id?: string | null
          payment_id?: string | null
          performed_by?: string | null
          tenant_id: string
        }
        Update: {
          action?: string
          amount?: number
          balance_after?: number | null
          balance_before?: number | null
          created_at?: string | null
          description?: string | null
          id?: string
          invoice_id?: string | null
          payment_id?: string | null
          performed_by?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      boarding_allocations: {
        Row: {
          academic_year_id: string | null
          allocated_date: string | null
          bed_number: string | null
          created_at: string | null
          house_id: string | null
          id: string
          room_number: string | null
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          academic_year_id?: string | null
          allocated_date?: string | null
          bed_number?: string | null
          created_at?: string | null
          house_id?: string | null
          id?: string
          room_number?: string | null
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          academic_year_id?: string | null
          allocated_date?: string | null
          bed_number?: string | null
          created_at?: string | null
          house_id?: string | null
          id?: string
          room_number?: string | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boarding_allocations_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boarding_allocations_house_id_fkey"
            columns: ["house_id"]
            isOneToOne: false
            referencedRelation: "boarding_houses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boarding_allocations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boarding_allocations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      boarding_houses: {
        Row: {
          capacity: number | null
          created_at: string | null
          gender: string | null
          id: string
          is_active: boolean | null
          location: string | null
          name: string
          tenant_id: string
          updated_at: string | null
          warden_id: string | null
        }
        Insert: {
          capacity?: number | null
          created_at?: string | null
          gender?: string | null
          id?: string
          is_active?: boolean | null
          location?: string | null
          name: string
          tenant_id: string
          updated_at?: string | null
          warden_id?: string | null
        }
        Update: {
          capacity?: number | null
          created_at?: string | null
          gender?: string | null
          id?: string
          is_active?: boolean | null
          location?: string | null
          name?: string
          tenant_id?: string
          updated_at?: string | null
          warden_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boarding_houses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boarding_houses_warden_id_fkey"
            columns: ["warden_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      book_loans: {
        Row: {
          book_id: string
          borrowed_date: string
          borrower_id: string
          created_at: string | null
          due_date: string
          fine_amount: number | null
          id: string
          notes: string | null
          returned_date: string | null
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          book_id: string
          borrowed_date?: string
          borrower_id: string
          created_at?: string | null
          due_date: string
          fine_amount?: number | null
          id?: string
          notes?: string | null
          returned_date?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          book_id?: string
          borrowed_date?: string
          borrower_id?: string
          created_at?: string | null
          due_date?: string
          fine_amount?: number | null
          id?: string
          notes?: string | null
          returned_date?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "book_loans_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_loans_borrower_id_fkey"
            columns: ["borrower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_loans_borrower_id_fkey"
            columns: ["borrower_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "book_loans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_logs: {
        Row: {
          approved_by: string | null
          broadcast_type: string
          channels: Json | null
          content: string | null
          created_at: string | null
          delivered_count: number | null
          failed_count: number | null
          id: string
          initiated_by: string | null
          organization_id: string | null
          recipient_count: number | null
          sent_at: string | null
          sent_count: number | null
          subject: string | null
          template_id: string | null
          tenant_id: string
        }
        Insert: {
          approved_by?: string | null
          broadcast_type: string
          channels?: Json | null
          content?: string | null
          created_at?: string | null
          delivered_count?: number | null
          failed_count?: number | null
          id?: string
          initiated_by?: string | null
          organization_id?: string | null
          recipient_count?: number | null
          sent_at?: string | null
          sent_count?: number | null
          subject?: string | null
          template_id?: string | null
          tenant_id: string
        }
        Update: {
          approved_by?: string | null
          broadcast_type?: string
          channels?: Json | null
          content?: string | null
          created_at?: string | null
          delivered_count?: number | null
          failed_count?: number | null
          id?: string
          initiated_by?: string | null
          organization_id?: string | null
          recipient_count?: number | null
          sent_at?: string | null
          sent_count?: number | null
          subject?: string | null
          template_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_logs_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcast_logs_initiated_by_fkey"
            columns: ["initiated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcast_logs_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "communication_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcast_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_message_logs: {
        Row: {
          broadcast_id: string | null
          created_at: string | null
          delivered_at: string | null
          error_message: string | null
          external_id: string | null
          id: string
          message: string
          provider: string | null
          recipient: string
          recipient_type: string | null
          sent_at: string | null
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          broadcast_id?: string | null
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          message: string
          provider?: string | null
          recipient: string
          recipient_type?: string | null
          sent_at?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          broadcast_id?: string | null
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          message?: string
          provider?: string | null
          recipient?: string
          recipient_type?: string | null
          sent_at?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      calendar_event_attendees: {
        Row: {
          attendee_type: string
          created_at: string
          event_id: string
          id: string
          responded_at: string | null
          response_status: string | null
          tenant_id: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          attendee_type: string
          created_at?: string
          event_id: string
          id?: string
          responded_at?: string | null
          response_status?: string | null
          tenant_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          attendee_type?: string
          created_at?: string
          event_id?: string
          id?: string
          responded_at?: string | null
          response_status?: string | null
          tenant_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calendar_event_attendees_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_event_attendees_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          all_day: boolean
          class_section_id: string | null
          color: string | null
          country_code: string | null
          created_at: string
          created_by: string | null
          description: string | null
          end_date: string
          end_time: string | null
          event_type: string
          id: string
          is_public_holiday: boolean | null
          is_recurring: boolean
          location: string | null
          meeting_platform: string | null
          meeting_url: string | null
          organization_id: string | null
          recurrence_pattern: Json | null
          reminder_enabled: boolean | null
          reminder_hours_before: number | null
          start_date: string
          start_time: string | null
          sync_to_calendar: boolean | null
          target_audience: string
          target_class_id: string | null
          target_grade_id: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          all_day?: boolean
          class_section_id?: string | null
          color?: string | null
          country_code?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date: string
          end_time?: string | null
          event_type: string
          id?: string
          is_public_holiday?: boolean | null
          is_recurring?: boolean
          location?: string | null
          meeting_platform?: string | null
          meeting_url?: string | null
          organization_id?: string | null
          recurrence_pattern?: Json | null
          reminder_enabled?: boolean | null
          reminder_hours_before?: number | null
          start_date: string
          start_time?: string | null
          sync_to_calendar?: boolean | null
          target_audience: string
          target_class_id?: string | null
          target_grade_id?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          class_section_id?: string | null
          color?: string | null
          country_code?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string
          end_time?: string | null
          event_type?: string
          id?: string
          is_public_holiday?: boolean | null
          is_recurring?: boolean
          location?: string | null
          meeting_platform?: string | null
          meeting_url?: string | null
          organization_id?: string | null
          recurrence_pattern?: Json | null
          reminder_enabled?: boolean | null
          reminder_hours_before?: number | null
          start_date?: string
          start_time?: string | null
          sync_to_calendar?: boolean | null
          target_audience?: string
          target_class_id?: string | null
          target_grade_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_target_class_id_fkey"
            columns: ["target_class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_target_grade_id_fkey"
            columns: ["target_grade_id"]
            isOneToOne: false
            referencedRelation: "grade_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      career_assessments: {
        Row: {
          areas_for_development: string[] | null
          assessed_by: string | null
          assessment_date: string
          assessment_type: string
          counselor_notes: string | null
          created_at: string
          follow_up_date: string | null
          id: string
          recommended_careers: string[] | null
          recommended_subjects: string[] | null
          results: Json
          strengths: string[] | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          areas_for_development?: string[] | null
          assessed_by?: string | null
          assessment_date: string
          assessment_type: string
          counselor_notes?: string | null
          created_at?: string
          follow_up_date?: string | null
          id?: string
          recommended_careers?: string[] | null
          recommended_subjects?: string[] | null
          results: Json
          strengths?: string[] | null
          student_id: string
          tenant_id: string
        }
        Update: {
          areas_for_development?: string[] | null
          assessed_by?: string | null
          assessment_date?: string
          assessment_type?: string
          counselor_notes?: string | null
          created_at?: string
          follow_up_date?: string | null
          id?: string
          recommended_careers?: string[] | null
          recommended_subjects?: string[] | null
          results?: Json
          strengths?: string[] | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "career_assessments_assessed_by_fkey"
            columns: ["assessed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "career_assessments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "career_assessments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      career_exploration_activities: {
        Row: {
          activity_type: string
          career_cluster: string | null
          created_at: string | null
          created_by: string | null
          date: string
          description: string | null
          facilitator: string | null
          id: string
          is_completed: boolean | null
          max_participants: number | null
          tenant_id: string
          title: string
        }
        Insert: {
          activity_type: string
          career_cluster?: string | null
          created_at?: string | null
          created_by?: string | null
          date: string
          description?: string | null
          facilitator?: string | null
          id?: string
          is_completed?: boolean | null
          max_participants?: number | null
          tenant_id: string
          title: string
        }
        Update: {
          activity_type?: string
          career_cluster?: string | null
          created_at?: string | null
          created_by?: string | null
          date?: string
          description?: string | null
          facilitator?: string | null
          id?: string
          is_completed?: boolean | null
          max_participants?: number | null
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "career_exploration_activities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "career_exploration_activities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "career_exploration_activities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      child_milestone_progress: {
        Row: {
          assessed_by: string | null
          created_at: string
          evidence_url: string | null
          id: string
          milestone_id: string
          notes: string | null
          observed_date: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          assessed_by?: string | null
          created_at?: string
          evidence_url?: string | null
          id?: string
          milestone_id: string
          notes?: string | null
          observed_date?: string | null
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assessed_by?: string | null
          created_at?: string
          evidence_url?: string | null
          id?: string
          milestone_id?: string
          notes?: string | null
          observed_date?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "child_milestone_progress_assessed_by_fkey"
            columns: ["assessed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_milestone_progress_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "developmental_milestones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_milestone_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "child_milestone_progress_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      class_sections: {
        Row: {
          academic_year_id: string | null
          capacity: number | null
          class_id: string | null
          class_teacher_id: string | null
          code: string | null
          created_at: string
          grade_level_id: string | null
          id: string
          is_active: boolean
          metadata: Json | null
          name: string
          program_id: string | null
          room_number: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id?: string | null
          capacity?: number | null
          class_id?: string | null
          class_teacher_id?: string | null
          code?: string | null
          created_at?: string
          grade_level_id?: string | null
          id?: string
          is_active?: boolean
          metadata?: Json | null
          name: string
          program_id?: string | null
          room_number?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          capacity?: number | null
          class_id?: string | null
          class_teacher_id?: string | null
          code?: string | null
          created_at?: string
          grade_level_id?: string | null
          id?: string
          is_active?: boolean
          metadata?: Json | null
          name?: string
          program_id?: string | null
          room_number?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_sections_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sections_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sections_grade_level_id_fkey"
            columns: ["grade_level_id"]
            isOneToOne: false
            referencedRelation: "grade_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sections_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      class_subject_teachers: {
        Row: {
          academic_year_id: string | null
          class_id: string
          created_at: string | null
          id: string
          is_primary: boolean | null
          subject_id: string
          teacher_id: string
          tenant_id: string
        }
        Insert: {
          academic_year_id?: string | null
          class_id: string
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          subject_id: string
          teacher_id: string
          tenant_id: string
        }
        Update: {
          academic_year_id?: string | null
          class_id?: string
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          subject_id?: string
          teacher_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_subject_teachers_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_subject_teachers_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_subject_teachers_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_subject_teachers_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_subject_teachers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      class_subjects: {
        Row: {
          class_section_id: string
          created_at: string | null
          id: string
          subject_id: string
          teacher_id: string | null
          tenant_id: string
        }
        Insert: {
          class_section_id: string
          created_at?: string | null
          id?: string
          subject_id: string
          teacher_id?: string | null
          tenant_id: string
        }
        Update: {
          class_section_id?: string
          created_at?: string | null
          id?: string
          subject_id?: string
          teacher_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_subjects_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_subjects_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_subjects_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_subjects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          academic_year_id: string
          capacity: number | null
          class_teacher_id: string | null
          code: string | null
          created_at: string
          grade_level_id: string
          id: string
          is_active: boolean
          name: string
          organization_id: string
          room_number: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          capacity?: number | null
          class_teacher_id?: string | null
          code?: string | null
          created_at?: string
          grade_level_id: string
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          room_number?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          capacity?: number | null
          class_teacher_id?: string | null
          code?: string | null
          created_at?: string
          grade_level_id?: string
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          room_number?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_grade_level_id_fkey"
            columns: ["grade_level_id"]
            isOneToOne: false
            referencedRelation: "grade_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_classes_class_teacher"
            columns: ["class_teacher_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      clinic_visits: {
        Row: {
          attended_by: string | null
          blood_pressure: string | null
          complaint: string
          created_at: string
          diagnosis: string | null
          id: string
          notes: string | null
          prescription: string | null
          referred_to: string | null
          return_to_class: boolean | null
          student_id: string
          temperature: number | null
          tenant_id: string
          treatment: string | null
          updated_at: string
          visit_date: string
          visit_time: string
          weight: number | null
        }
        Insert: {
          attended_by?: string | null
          blood_pressure?: string | null
          complaint: string
          created_at?: string
          diagnosis?: string | null
          id?: string
          notes?: string | null
          prescription?: string | null
          referred_to?: string | null
          return_to_class?: boolean | null
          student_id: string
          temperature?: number | null
          tenant_id: string
          treatment?: string | null
          updated_at?: string
          visit_date?: string
          visit_time?: string
          weight?: number | null
        }
        Update: {
          attended_by?: string | null
          blood_pressure?: string | null
          complaint?: string
          created_at?: string
          diagnosis?: string | null
          id?: string
          notes?: string | null
          prescription?: string | null
          referred_to?: string | null
          return_to_class?: boolean | null
          student_id?: string
          temperature?: number | null
          tenant_id?: string
          treatment?: string | null
          updated_at?: string
          visit_date?: string
          visit_time?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "clinic_visits_attended_by_fkey"
            columns: ["attended_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_visits_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clinic_visits_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      club_memberships: {
        Row: {
          academic_year_id: string | null
          club_id: string
          created_at: string
          id: string
          is_active: boolean | null
          joined_date: string
          left_date: string | null
          role: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          academic_year_id?: string | null
          club_id: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          joined_date?: string
          left_date?: string | null
          role?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          academic_year_id?: string | null
          club_id?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          joined_date?: string
          left_date?: string | null
          role?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_memberships_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_memberships_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "student_clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_memberships_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_logs: {
        Row: {
          cost: number | null
          created_at: string
          delivered_at: string | null
          error_message: string | null
          id: string
          message: string
          metadata: Json | null
          provider: string | null
          provider_message_id: string | null
          recipient_contact: string
          recipient_id: string | null
          recipient_type: string
          sent_at: string | null
          status: string
          subject: string | null
          tenant_id: string | null
          type: string
        }
        Insert: {
          cost?: number | null
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          message: string
          metadata?: Json | null
          provider?: string | null
          provider_message_id?: string | null
          recipient_contact: string
          recipient_id?: string | null
          recipient_type: string
          sent_at?: string | null
          status?: string
          subject?: string | null
          tenant_id?: string | null
          type: string
        }
        Update: {
          cost?: number | null
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          message?: string
          metadata?: Json | null
          provider?: string | null
          provider_message_id?: string | null
          recipient_contact?: string
          recipient_id?: string | null
          recipient_type?: string
          sent_at?: string | null
          status?: string
          subject?: string | null
          tenant_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_permissions: {
        Row: {
          can_send_announcements: boolean | null
          can_send_to_parents: boolean | null
          can_send_to_staff: boolean | null
          can_send_to_students: boolean | null
          can_use_email: boolean | null
          can_use_sms: boolean | null
          can_use_whatsapp: boolean | null
          created_at: string | null
          daily_send_limit: number | null
          id: string
          tenant_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          can_send_announcements?: boolean | null
          can_send_to_parents?: boolean | null
          can_send_to_staff?: boolean | null
          can_send_to_students?: boolean | null
          can_use_email?: boolean | null
          can_use_sms?: boolean | null
          can_use_whatsapp?: boolean | null
          created_at?: string | null
          daily_send_limit?: number | null
          id?: string
          tenant_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          can_send_announcements?: boolean | null
          can_send_to_parents?: boolean | null
          can_send_to_staff?: boolean | null
          can_send_to_students?: boolean | null
          can_use_email?: boolean | null
          can_use_sms?: boolean | null
          can_use_whatsapp?: boolean | null
          created_at?: string | null
          daily_send_limit?: number | null
          id?: string
          tenant_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_permissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_recipients: {
        Row: {
          communication_id: string
          created_at: string | null
          delivered_at: string | null
          delivery_status: string | null
          id: string
          read_at: string | null
          recipient_id: string | null
          recipient_type: string | null
          tenant_id: string
        }
        Insert: {
          communication_id: string
          created_at?: string | null
          delivered_at?: string | null
          delivery_status?: string | null
          id?: string
          read_at?: string | null
          recipient_id?: string | null
          recipient_type?: string | null
          tenant_id: string
        }
        Update: {
          communication_id?: string
          created_at?: string | null
          delivered_at?: string | null
          delivery_status?: string | null
          id?: string
          read_at?: string | null
          recipient_id?: string | null
          recipient_type?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_recipients_communication_id_fkey"
            columns: ["communication_id"]
            isOneToOne: false
            referencedRelation: "communications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_recipients_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_recipients_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communication_recipients_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_settings: {
        Row: {
          channel: string
          created_at: string | null
          daily_limit: number | null
          id: string
          is_enabled: boolean | null
          provider: string | null
          settings: Json | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          channel: string
          created_at?: string | null
          daily_limit?: number | null
          id?: string
          is_enabled?: boolean | null
          provider?: string | null
          settings?: Json | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          channel?: string
          created_at?: string | null
          daily_limit?: number | null
          id?: string
          is_enabled?: boolean | null
          provider?: string | null
          settings?: Json | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_templates: {
        Row: {
          body_template: string
          created_at: string | null
          created_by: string | null
          default_channels: Json | null
          id: string
          is_active: boolean | null
          organization_id: string | null
          requires_approval: boolean | null
          subject_template: string | null
          template_name: string
          template_type: string
          tenant_id: string
          updated_at: string | null
          variables: Json | null
        }
        Insert: {
          body_template: string
          created_at?: string | null
          created_by?: string | null
          default_channels?: Json | null
          id?: string
          is_active?: boolean | null
          organization_id?: string | null
          requires_approval?: boolean | null
          subject_template?: string | null
          template_name: string
          template_type: string
          tenant_id: string
          updated_at?: string | null
          variables?: Json | null
        }
        Update: {
          body_template?: string
          created_at?: string | null
          created_by?: string | null
          default_channels?: Json | null
          id?: string
          is_active?: boolean | null
          organization_id?: string | null
          requires_approval?: boolean | null
          subject_template?: string | null
          template_name?: string
          template_type?: string
          tenant_id?: string
          updated_at?: string | null
          variables?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "communication_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communication_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      communications: {
        Row: {
          body: string | null
          created_at: string | null
          id: string
          priority: string | null
          scheduled_at: string | null
          sender_id: string | null
          sent_at: string | null
          status: string | null
          subject: string
          tenant_id: string
          type: string
          updated_at: string | null
        }
        Insert: {
          body?: string | null
          created_at?: string | null
          id?: string
          priority?: string | null
          scheduled_at?: string | null
          sender_id?: string | null
          sent_at?: string | null
          status?: string | null
          subject: string
          tenant_id: string
          type: string
          updated_at?: string | null
        }
        Update: {
          body?: string | null
          created_at?: string | null
          id?: string
          priority?: string | null
          scheduled_at?: string | null
          sender_id?: string | null
          sent_at?: string | null
          status?: string | null
          subject?: string
          tenant_id?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communications_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communications_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "communications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      competency_assessments: {
        Row: {
          assessment_date: string | null
          assessor_id: string
          attempt_number: number | null
          created_at: string
          enrollment_id: string
          feedback: string | null
          id: string
          overall_result: string
          practical_result: string | null
          student_id: string
          tenant_id: string
          theory_result: string | null
          unit_id: string
          updated_at: string
        }
        Insert: {
          assessment_date?: string | null
          assessor_id: string
          attempt_number?: number | null
          created_at?: string
          enrollment_id: string
          feedback?: string | null
          id?: string
          overall_result?: string
          practical_result?: string | null
          student_id: string
          tenant_id: string
          theory_result?: string | null
          unit_id: string
          updated_at?: string
        }
        Update: {
          assessment_date?: string | null
          assessor_id?: string
          attempt_number?: number | null
          created_at?: string
          enrollment_id?: string
          feedback?: string | null
          id?: string
          overall_result?: string
          practical_result?: string | null
          student_id?: string
          tenant_id?: string
          theory_result?: string | null
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "competency_assessments_assessor_id_fkey"
            columns: ["assessor_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competency_assessments_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "student_program_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competency_assessments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competency_assessments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competency_assessments_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "competency_units"
            referencedColumns: ["id"]
          },
        ]
      }
      competency_units: {
        Row: {
          assessment_criteria: string | null
          created_at: string
          description: string | null
          id: string
          is_core: boolean
          learning_outcomes: string | null
          level: number
          practical_hours: number | null
          program_id: string
          tenant_id: string
          theory_hours: number | null
          total_hours: number
          unit_code: string
          unit_title: string
          updated_at: string
        }
        Insert: {
          assessment_criteria?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_core?: boolean
          learning_outcomes?: string | null
          level: number
          practical_hours?: number | null
          program_id: string
          tenant_id: string
          theory_hours?: number | null
          total_hours: number
          unit_code: string
          unit_title: string
          updated_at?: string
        }
        Update: {
          assessment_criteria?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_core?: boolean
          learning_outcomes?: string | null
          level?: number
          practical_hours?: number | null
          program_id?: string
          tenant_id?: string
          theory_hours?: number | null
          total_hours?: number
          unit_code?: string
          unit_title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "competency_units_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competency_units_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_overrides: {
        Row: {
          approved_by: string | null
          created_at: string | null
          effective_date: string | null
          expiry_date: string | null
          id: string
          new_value: Json | null
          original_value: Json | null
          override_type: string
          staff_id: string
          tenant_id: string
        }
        Insert: {
          approved_by?: string | null
          created_at?: string | null
          effective_date?: string | null
          expiry_date?: string | null
          id?: string
          new_value?: Json | null
          original_value?: Json | null
          override_type: string
          staff_id: string
          tenant_id: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string | null
          effective_date?: string | null
          expiry_date?: string | null
          id?: string
          new_value?: Json | null
          original_value?: Json | null
          override_type?: string
          staff_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_overrides_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_overrides_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "contract_overrides_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_overrides_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_messages: {
        Row: {
          attachments: Json | null
          content: string
          conversation_id: string
          created_at: string | null
          id: string
          is_deleted: boolean | null
          is_edited: boolean | null
          message_type: string | null
          reply_to_id: string | null
          sender_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          attachments?: Json | null
          content: string
          conversation_id: string
          created_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          message_type?: string | null
          reply_to_id?: string | null
          sender_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          attachments?: Json | null
          content?: string
          conversation_id?: string
          created_at?: string | null
          id?: string
          is_deleted?: boolean | null
          is_edited?: boolean | null
          message_type?: string | null
          reply_to_id?: string | null
          sender_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversation_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "conversation_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          created_at: string | null
          id: string
          is_muted: boolean | null
          joined_at: string | null
          last_read_at: string | null
          left_at: string | null
          role: string | null
          tenant_id: string
          user_id: string
        }
        Insert: {
          conversation_id: string
          created_at?: string | null
          id?: string
          is_muted?: boolean | null
          joined_at?: string | null
          last_read_at?: string | null
          left_at?: string | null
          role?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          created_at?: string | null
          id?: string
          is_muted?: boolean | null
          joined_at?: string | null
          last_read_at?: string | null
          left_at?: string | null
          role?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_participants_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string | null
          created_by: string | null
          id: string
          is_archived: boolean | null
          last_message_at: string | null
          metadata: Json | null
          tenant_id: string
          title: string | null
          type: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_archived?: boolean | null
          last_message_at?: string | null
          metadata?: Json | null
          tenant_id: string
          title?: string | null
          type?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_archived?: boolean | null
          last_message_at?: string | null
          metadata?: Json | null
          tenant_id?: string
          title?: string | null
          type?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      counseling_notes: {
        Row: {
          content: string
          counselor_id: string
          created_at: string | null
          id: string
          is_confidential: boolean | null
          note_type: string | null
          session_id: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          content: string
          counselor_id: string
          created_at?: string | null
          id?: string
          is_confidential?: boolean | null
          note_type?: string | null
          session_id?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          content?: string
          counselor_id?: string
          created_at?: string | null
          id?: string
          is_confidential?: boolean | null
          note_type?: string | null
          session_id?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "counseling_notes_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "counseling_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "counseling_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "counseling_notes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      counseling_sessions: {
        Row: {
          confidential: boolean | null
          counselor_id: string
          created_at: string
          duration_minutes: number | null
          follow_up_date: string | null
          follow_up_required: boolean | null
          id: string
          notes: string | null
          parent_notified: boolean | null
          reason: string
          recommendations: string | null
          session_date: string
          session_time: string | null
          session_type: string | null
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          confidential?: boolean | null
          counselor_id: string
          created_at?: string
          duration_minutes?: number | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          notes?: string | null
          parent_notified?: boolean | null
          reason: string
          recommendations?: string | null
          session_date: string
          session_time?: string | null
          session_type?: string | null
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          confidential?: boolean | null
          counselor_id?: string
          created_at?: string
          duration_minutes?: number | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          notes?: string | null
          parent_notified?: boolean | null
          reason?: string
          recommendations?: string | null
          session_date?: string
          session_time?: string | null
          session_type?: string | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "counseling_sessions_counselor_id_fkey"
            columns: ["counselor_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "counseling_sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "counseling_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      country_calendar_settings: {
        Row: {
          academic_year_start_month: number | null
          country_code: string
          created_at: string
          id: string
          tenant_id: string
          updated_at: string
          weekend_days: number[] | null
          work_week_start: number | null
        }
        Insert: {
          academic_year_start_month?: number | null
          country_code: string
          created_at?: string
          id?: string
          tenant_id: string
          updated_at?: string
          weekend_days?: number[] | null
          work_week_start?: number | null
        }
        Update: {
          academic_year_start_month?: number | null
          country_code?: string
          created_at?: string
          id?: string
          tenant_id?: string
          updated_at?: string
          weekend_days?: number[] | null
          work_week_start?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "country_calendar_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      country_presets: {
        Row: {
          academic_year_end: number | null
          academic_year_start: number | null
          created_at: string | null
          currency: string
          education_system: string | null
          grading_system: Json | null
          id: string
          name: string
          timezone: string
        }
        Insert: {
          academic_year_end?: number | null
          academic_year_start?: number | null
          created_at?: string | null
          currency: string
          education_system?: string | null
          grading_system?: Json | null
          id: string
          name: string
          timezone: string
        }
        Update: {
          academic_year_end?: number | null
          academic_year_start?: number | null
          created_at?: string | null
          currency?: string
          education_system?: string | null
          grading_system?: Json | null
          id?: string
          name?: string
          timezone?: string
        }
        Relationships: []
      }
      course_enrollments: {
        Row: {
          attendance_percentage: number | null
          created_at: string | null
          enrollment_date: string | null
          final_grade: string | null
          grade: string | null
          grade_points: number | null
          id: string
          midterm_grade: string | null
          remarks: string | null
          section_id: string
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          attendance_percentage?: number | null
          created_at?: string | null
          enrollment_date?: string | null
          final_grade?: string | null
          grade?: string | null
          grade_points?: number | null
          id?: string
          midterm_grade?: string | null
          remarks?: string | null
          section_id: string
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          attendance_percentage?: number | null
          created_at?: string | null
          enrollment_date?: string | null
          final_grade?: string | null
          grade?: string | null
          grade_points?: number | null
          id?: string
          midterm_grade?: string | null
          remarks?: string | null
          section_id?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_enrollments_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "course_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_enrollments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      course_materials: {
        Row: {
          class_id: string | null
          course_id: string | null
          created_at: string
          description: string | null
          display_order: number | null
          duration_seconds: number | null
          external_url: string | null
          file_size_bytes: number | null
          file_url: string | null
          id: string
          material_type: string
          organization_id: string
          subject_id: string | null
          tenant_id: string
          title: string
          updated_at: string
          uploaded_by: string
          visibility: string | null
        }
        Insert: {
          class_id?: string | null
          course_id?: string | null
          created_at?: string
          description?: string | null
          display_order?: number | null
          duration_seconds?: number | null
          external_url?: string | null
          file_size_bytes?: number | null
          file_url?: string | null
          id?: string
          material_type: string
          organization_id: string
          subject_id?: string | null
          tenant_id: string
          title: string
          updated_at?: string
          uploaded_by: string
          visibility?: string | null
        }
        Update: {
          class_id?: string | null
          course_id?: string | null
          created_at?: string
          description?: string | null
          display_order?: number | null
          duration_seconds?: number | null
          external_url?: string | null
          file_size_bytes?: number | null
          file_url?: string | null
          id?: string
          material_type?: string
          organization_id?: string
          subject_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
          uploaded_by?: string
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_materials_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      course_offerings: {
        Row: {
          academic_year_id: string
          course_id: string
          created_at: string
          current_enrollment: number | null
          id: string
          is_active: boolean
          lecturer_id: string | null
          max_enrollment: number | null
          schedule_details: string | null
          semester: number
          tenant_id: string
          updated_at: string
          venue: string | null
        }
        Insert: {
          academic_year_id: string
          course_id: string
          created_at?: string
          current_enrollment?: number | null
          id?: string
          is_active?: boolean
          lecturer_id?: string | null
          max_enrollment?: number | null
          schedule_details?: string | null
          semester: number
          tenant_id: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          academic_year_id?: string
          course_id?: string
          created_at?: string
          current_enrollment?: number | null
          id?: string
          is_active?: boolean
          lecturer_id?: string | null
          max_enrollment?: number | null
          schedule_details?: string | null
          semester?: number
          tenant_id?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_offerings_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_offerings_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_offerings_lecturer_id_fkey"
            columns: ["lecturer_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_offerings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      course_prerequisites: {
        Row: {
          course_id: string
          created_at: string
          id: string
          is_mandatory: boolean
          prerequisite_course_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          is_mandatory?: boolean
          prerequisite_course_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          is_mandatory?: boolean
          prerequisite_course_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_prerequisites_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_prerequisites_prerequisite_course_id_fkey"
            columns: ["prerequisite_course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_sections: {
        Row: {
          academic_year_id: string
          course_id: string
          created_at: string | null
          current_enrollment: number | null
          delivery_mode: string | null
          id: string
          instructor_id: string | null
          max_enrollment: number | null
          room_location: string | null
          schedule: Json | null
          section_number: string
          semester: string
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          academic_year_id: string
          course_id: string
          created_at?: string | null
          current_enrollment?: number | null
          delivery_mode?: string | null
          id?: string
          instructor_id?: string | null
          max_enrollment?: number | null
          room_location?: string | null
          schedule?: Json | null
          section_number?: string
          semester: string
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          academic_year_id?: string
          course_id?: string
          created_at?: string | null
          current_enrollment?: number | null
          delivery_mode?: string | null
          id?: string
          instructor_id?: string | null
          max_enrollment?: number | null
          room_location?: string | null
          schedule?: Json | null
          section_number?: string
          semester?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_sections_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_sections_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "university_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_sections_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_sections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          course_code: string
          course_name: string
          created_at: string
          credit_hours: number
          description: string | null
          id: string
          is_active: boolean
          is_elective: boolean
          level: number
          practical_hours: number | null
          tenant_id: string
          theory_hours: number | null
          updated_at: string
        }
        Insert: {
          course_code: string
          course_name: string
          created_at?: string
          credit_hours: number
          description?: string | null
          id?: string
          is_active?: boolean
          is_elective?: boolean
          level: number
          practical_hours?: number | null
          tenant_id: string
          theory_hours?: number | null
          updated_at?: string
        }
        Update: {
          course_code?: string
          course_name?: string
          created_at?: string
          credit_hours?: number
          description?: string | null
          id?: string
          is_active?: boolean
          is_elective?: boolean
          level?: number
          practical_hours?: number | null
          tenant_id?: string
          theory_hours?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_note_applications: {
        Row: {
          amount_applied: number
          applied_at: string
          applied_by: string | null
          credit_note_id: string
          id: string
          invoice_id: string
        }
        Insert: {
          amount_applied: number
          applied_at?: string
          applied_by?: string | null
          credit_note_id: string
          id?: string
          invoice_id: string
        }
        Update: {
          amount_applied?: number
          applied_at?: string
          applied_by?: string | null
          credit_note_id?: string
          id?: string
          invoice_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_note_applications_credit_note_id_fkey"
            columns: ["credit_note_id"]
            isOneToOne: false
            referencedRelation: "credit_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_note_applications_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_notes: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          expires_at: string | null
          id: string
          notes: string | null
          reason: string | null
          refund_id: string | null
          remaining_balance: number
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          expires_at?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          refund_id?: string | null
          remaining_balance: number
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          expires_at?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          refund_id?: string | null
          remaining_balance?: number
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_notes_refund_id_fkey"
            columns: ["refund_id"]
            isOneToOne: false
            referencedRelation: "refunds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_notes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      currency_rates: {
        Row: {
          created_at: string
          effective_date: string
          from_currency: string
          id: string
          rate: number
          to_currency: string
        }
        Insert: {
          created_at?: string
          effective_date?: string
          from_currency: string
          id?: string
          rate: number
          to_currency: string
        }
        Update: {
          created_at?: string
          effective_date?: string
          from_currency?: string
          id?: string
          rate?: number
          to_currency?: string
        }
        Relationships: []
      }
      daily_activity_reports: {
        Row: {
          activities: Json | null
          areas_to_work_on: string | null
          bathroom_notes: string | null
          created_at: string
          created_by: string | null
          highlights: string | null
          id: string
          meals_eaten: Json | null
          mood: string | null
          nap_duration_minutes: number | null
          nap_quality: string | null
          parent_acknowledged: boolean | null
          report_date: string
          sent_at: string | null
          sent_to_parent: boolean | null
          student_id: string
          teacher_notes: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          activities?: Json | null
          areas_to_work_on?: string | null
          bathroom_notes?: string | null
          created_at?: string
          created_by?: string | null
          highlights?: string | null
          id?: string
          meals_eaten?: Json | null
          mood?: string | null
          nap_duration_minutes?: number | null
          nap_quality?: string | null
          parent_acknowledged?: boolean | null
          report_date: string
          sent_at?: string | null
          sent_to_parent?: boolean | null
          student_id: string
          teacher_notes?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          activities?: Json | null
          areas_to_work_on?: string | null
          bathroom_notes?: string | null
          created_at?: string
          created_by?: string | null
          highlights?: string | null
          id?: string
          meals_eaten?: Json | null
          mood?: string | null
          nap_duration_minutes?: number | null
          nap_quality?: string | null
          parent_acknowledged?: boolean | null
          report_date?: string
          sent_at?: string | null
          sent_to_parent?: boolean | null
          student_id?: string
          teacher_notes?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_activity_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_activity_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_activity_reports_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      data_erasure_requests: {
        Row: {
          created_at: string | null
          id: string
          processed_at: string | null
          processed_by: string | null
          reason: string | null
          requested_by: string | null
          status: string | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          reason?: string | null
          requested_by?: string | null
          status?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          reason?: string | null
          requested_by?: string | null
          status?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "data_erasure_requests_processed_by_fkey"
            columns: ["processed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_erasure_requests_processed_by_fkey"
            columns: ["processed_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "data_erasure_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_erasure_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "data_erasure_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_erasure_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_erasure_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
        ]
      }
      data_export_requests: {
        Row: {
          completed_at: string | null
          created_at: string
          download_expires_at: string | null
          download_url: string | null
          error_message: string | null
          file_size_bytes: number | null
          id: string
          started_at: string | null
          status: string
          tenant_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          download_expires_at?: string | null
          download_url?: string | null
          error_message?: string | null
          file_size_bytes?: number | null
          id?: string
          started_at?: string | null
          status?: string
          tenant_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          download_expires_at?: string | null
          download_url?: string | null
          error_message?: string | null
          file_size_bytes?: number | null
          id?: string
          started_at?: string | null
          status?: string
          tenant_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_export_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_export_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      data_processing_consents: {
        Row: {
          consent_type: string
          created_at: string | null
          granted: boolean
          granted_at: string | null
          id: string
          ip_address: unknown
          revoked_at: string | null
          tenant_id: string
          user_id: string
        }
        Insert: {
          consent_type: string
          created_at?: string | null
          granted: boolean
          granted_at?: string | null
          id?: string
          ip_address?: unknown
          revoked_at?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          consent_type?: string
          created_at?: string | null
          granted?: boolean
          granted_at?: string | null
          id?: string
          ip_address?: unknown
          revoked_at?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_processing_consents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_processing_consents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_processing_consents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
        ]
      }
      department_delegations: {
        Row: {
          created_at: string | null
          delegate_id: string
          delegator_id: string
          department_id: string | null
          end_date: string | null
          id: string
          is_active: boolean | null
          permission_scope: Json
          reason: string | null
          start_date: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          delegate_id: string
          delegator_id: string
          department_id?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean | null
          permission_scope: Json
          reason?: string | null
          start_date?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          delegate_id?: string
          delegator_id?: string
          department_id?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean | null
          permission_scope?: Json
          reason?: string | null
          start_date?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "department_delegations_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_delegations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      department_presets: {
        Row: {
          category: string | null
          created_at: string | null
          default_permissions: Json | null
          description: string | null
          id: string
          is_system: boolean | null
          name: string
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          default_permissions?: Json | null
          description?: string | null
          id?: string
          is_system?: boolean | null
          name: string
        }
        Update: {
          category?: string | null
          created_at?: string | null
          default_permissions?: Json | null
          description?: string | null
          id?: string
          is_system?: boolean | null
          name?: string
        }
        Relationships: []
      }
      departments: {
        Row: {
          budget_allocated: number | null
          code: string | null
          created_at: string | null
          description: string | null
          head_of_department_id: string | null
          id: string
          is_active: boolean | null
          name: string
          school_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          budget_allocated?: number | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          head_of_department_id?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          school_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          budget_allocated?: number | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          head_of_department_id?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          school_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "departments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      developmental_milestones: {
        Row: {
          age_range_months_max: number
          age_range_months_min: number
          created_at: string
          description: string | null
          domain: string
          id: string
          indicators: string[] | null
          is_active: boolean | null
          milestone_name: string
          organization_id: string | null
          sort_order: number | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          age_range_months_max: number
          age_range_months_min: number
          created_at?: string
          description?: string | null
          domain: string
          id?: string
          indicators?: string[] | null
          is_active?: boolean | null
          milestone_name: string
          organization_id?: string | null
          sort_order?: number | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          age_range_months_max?: number
          age_range_months_min?: number
          created_at?: string
          description?: string | null
          domain?: string
          id?: string
          indicators?: string[] | null
          is_active?: boolean | null
          milestone_name?: string
          organization_id?: string | null
          sort_order?: number | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "developmental_milestones_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "developmental_milestones_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      disciplinary_actions: {
        Row: {
          action_type: string
          appeal_notes: string | null
          appeal_status: string | null
          completed: boolean | null
          completed_date: string | null
          created_at: string | null
          created_by: string | null
          description: string
          end_date: string | null
          id: string
          record_id: string | null
          review_notes: string | null
          reviewed_by: string | null
          start_date: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          action_type: string
          appeal_notes?: string | null
          appeal_status?: string | null
          completed?: boolean | null
          completed_date?: string | null
          created_at?: string | null
          created_by?: string | null
          description: string
          end_date?: string | null
          id?: string
          record_id?: string | null
          review_notes?: string | null
          reviewed_by?: string | null
          start_date: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          action_type?: string
          appeal_notes?: string | null
          appeal_status?: string | null
          completed?: boolean | null
          completed_date?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string
          end_date?: string | null
          id?: string
          record_id?: string | null
          review_notes?: string | null
          reviewed_by?: string | null
          start_date?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "disciplinary_actions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_actions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "disciplinary_actions_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "disciplinary_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_actions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_actions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
        ]
      }
      disciplinary_hearings: {
        Row: {
          appeal_deadline: string | null
          created_at: string
          decision: string
          decision_rationale: string | null
          evidence_presented: string | null
          hearing_date: string
          hearing_time: string | null
          id: string
          incident_id: string
          is_final: boolean | null
          minutes_document_url: string | null
          panel_findings: string | null
          panel_members: Json
          parent_present: boolean | null
          parent_representative: string | null
          parent_statement: string | null
          presided_by: string | null
          student_present: boolean | null
          student_statement: string | null
          tenant_id: string
          updated_at: string
          venue: string | null
          witness_statements: Json | null
        }
        Insert: {
          appeal_deadline?: string | null
          created_at?: string
          decision: string
          decision_rationale?: string | null
          evidence_presented?: string | null
          hearing_date: string
          hearing_time?: string | null
          id?: string
          incident_id: string
          is_final?: boolean | null
          minutes_document_url?: string | null
          panel_findings?: string | null
          panel_members: Json
          parent_present?: boolean | null
          parent_representative?: string | null
          parent_statement?: string | null
          presided_by?: string | null
          student_present?: boolean | null
          student_statement?: string | null
          tenant_id: string
          updated_at?: string
          venue?: string | null
          witness_statements?: Json | null
        }
        Update: {
          appeal_deadline?: string | null
          created_at?: string
          decision?: string
          decision_rationale?: string | null
          evidence_presented?: string | null
          hearing_date?: string
          hearing_time?: string | null
          id?: string
          incident_id?: string
          is_final?: boolean | null
          minutes_document_url?: string | null
          panel_findings?: string | null
          panel_members?: Json
          parent_present?: boolean | null
          parent_representative?: string | null
          parent_statement?: string | null
          presided_by?: string | null
          student_present?: boolean | null
          student_statement?: string | null
          tenant_id?: string
          updated_at?: string
          venue?: string | null
          witness_statements?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "disciplinary_hearings_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "behavior_incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_hearings_presided_by_fkey"
            columns: ["presided_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_hearings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      disciplinary_incidents: {
        Row: {
          category: string
          created_at: string | null
          description: string
          id: string
          incident_date: string
          location: string | null
          reported_by: string | null
          severity: string
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
          witnesses: string | null
        }
        Insert: {
          category: string
          created_at?: string | null
          description: string
          id?: string
          incident_date?: string
          location?: string | null
          reported_by?: string | null
          severity: string
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
          witnesses?: string | null
        }
        Update: {
          category?: string
          created_at?: string | null
          description?: string
          id?: string
          incident_date?: string
          location?: string | null
          reported_by?: string | null
          severity?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
          witnesses?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "disciplinary_incidents_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_incidents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_incidents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      disciplinary_records: {
        Row: {
          created_at: string | null
          description: string
          follow_up_date: string | null
          follow_up_required: boolean | null
          id: string
          incident_date: string
          incident_type: string
          investigation_notes: string | null
          location: string | null
          outcome: string | null
          parent_notification_date: string | null
          parent_notified: boolean | null
          reported_by: string | null
          severity: string | null
          status: string | null
          student_id: string | null
          tenant_id: string
          updated_at: string | null
          witnesses: string | null
        }
        Insert: {
          created_at?: string | null
          description: string
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          incident_date: string
          incident_type: string
          investigation_notes?: string | null
          location?: string | null
          outcome?: string | null
          parent_notification_date?: string | null
          parent_notified?: boolean | null
          reported_by?: string | null
          severity?: string | null
          status?: string | null
          student_id?: string | null
          tenant_id: string
          updated_at?: string | null
          witnesses?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          incident_date?: string
          incident_type?: string
          investigation_notes?: string | null
          location?: string | null
          outcome?: string | null
          parent_notification_date?: string | null
          parent_notified?: boolean | null
          reported_by?: string | null
          severity?: string | null
          status?: string | null
          student_id?: string | null
          tenant_id?: string
          updated_at?: string | null
          witnesses?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "disciplinary_records_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_records_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "disciplinary_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      disciplinary_sanctions: {
        Row: {
          appeal_date: string | null
          appeal_notes: string | null
          appeal_outcome: string | null
          community_service_hours: number | null
          conditions: string | null
          created_at: string
          duration_days: number | null
          end_date: string | null
          fine_amount: number | null
          hearing_id: string | null
          id: string
          imposed_by: string | null
          incident_id: string
          notes: string | null
          parent_notified: boolean | null
          parent_notified_at: string | null
          sanction_type: string
          served_date: string | null
          start_date: string
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          appeal_date?: string | null
          appeal_notes?: string | null
          appeal_outcome?: string | null
          community_service_hours?: number | null
          conditions?: string | null
          created_at?: string
          duration_days?: number | null
          end_date?: string | null
          fine_amount?: number | null
          hearing_id?: string | null
          id?: string
          imposed_by?: string | null
          incident_id: string
          notes?: string | null
          parent_notified?: boolean | null
          parent_notified_at?: string | null
          sanction_type: string
          served_date?: string | null
          start_date: string
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          appeal_date?: string | null
          appeal_notes?: string | null
          appeal_outcome?: string | null
          community_service_hours?: number | null
          conditions?: string | null
          created_at?: string
          duration_days?: number | null
          end_date?: string | null
          fine_amount?: number | null
          hearing_id?: string | null
          id?: string
          imposed_by?: string | null
          incident_id?: string
          notes?: string | null
          parent_notified?: boolean | null
          parent_notified_at?: string | null
          sanction_type?: string
          served_date?: string | null
          start_date?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "disciplinary_sanctions_hearing_id_fkey"
            columns: ["hearing_id"]
            isOneToOne: false
            referencedRelation: "disciplinary_hearings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_sanctions_imposed_by_fkey"
            columns: ["imposed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_sanctions_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "behavior_incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_sanctions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_sanctions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      discipline_actions: {
        Row: {
          action_date: string
          action_type: string
          assigned_by: string
          completed: boolean | null
          completion_date: string | null
          created_at: string
          description: string | null
          duration_days: number | null
          id: string
          incident_id: string
          notes: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          action_date: string
          action_type: string
          assigned_by: string
          completed?: boolean | null
          completion_date?: string | null
          created_at?: string
          description?: string | null
          duration_days?: number | null
          id?: string
          incident_id: string
          notes?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          action_date?: string
          action_type?: string
          assigned_by?: string
          completed?: boolean | null
          completion_date?: string | null
          created_at?: string
          description?: string | null
          duration_days?: number | null
          id?: string
          incident_id?: string
          notes?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discipline_actions_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discipline_actions_incident_id_fkey"
            columns: ["incident_id"]
            isOneToOne: false
            referencedRelation: "behavior_incidents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discipline_actions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      discussion_forums: {
        Row: {
          class_id: string | null
          course_id: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_locked: boolean
          subject_id: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          class_id?: string | null
          course_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_locked?: boolean
          subject_id?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          class_id?: string | null
          course_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_locked?: boolean
          subject_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discussion_forums_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussion_forums_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussion_forums_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussion_forums_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussion_forums_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      document_access_logs: {
        Row: {
          action: string
          created_at: string | null
          document_id: string
          id: string
          ip_address: unknown
          tenant_id: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          action: string
          created_at?: string | null
          document_id: string
          id?: string
          ip_address?: unknown
          tenant_id: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string | null
          document_id?: string
          id?: string
          ip_address?: unknown
          tenant_id?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_access_logs_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_access_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          access_level: string | null
          category: string
          created_at: string
          deleted_at: string | null
          description: string | null
          file_name: string
          file_size: number
          file_type: string
          file_url: string
          id: string
          is_archived: boolean
          related_entity_id: string | null
          related_entity_type: string | null
          tenant_id: string
          title: string
          updated_at: string
          uploaded_by: string
        }
        Insert: {
          access_level?: string | null
          category: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          file_name: string
          file_size: number
          file_type: string
          file_url: string
          id?: string
          is_archived?: boolean
          related_entity_id?: string | null
          related_entity_type?: string | null
          tenant_id: string
          title: string
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          access_level?: string | null
          category?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          file_name?: string
          file_size?: number
          file_type?: string
          file_url?: string
          id?: string
          is_archived?: boolean
          related_entity_id?: string | null
          related_entity_type?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      dormitories: {
        Row: {
          assistant_warden_id: string | null
          building_number: string | null
          capacity: number
          code: string | null
          created_at: string
          current_occupancy: number | null
          description: string | null
          floor_count: number | null
          gender_restriction: string | null
          id: string
          is_active: boolean
          name: string
          organization_id: string
          tenant_id: string
          updated_at: string
          warden_id: string | null
        }
        Insert: {
          assistant_warden_id?: string | null
          building_number?: string | null
          capacity: number
          code?: string | null
          created_at?: string
          current_occupancy?: number | null
          description?: string | null
          floor_count?: number | null
          gender_restriction?: string | null
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          tenant_id: string
          updated_at?: string
          warden_id?: string | null
        }
        Update: {
          assistant_warden_id?: string | null
          building_number?: string | null
          capacity?: number
          code?: string | null
          created_at?: string
          current_occupancy?: number | null
          description?: string | null
          floor_count?: number | null
          gender_restriction?: string | null
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          tenant_id?: string
          updated_at?: string
          warden_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dormitories_assistant_warden_id_fkey"
            columns: ["assistant_warden_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dormitories_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dormitories_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dormitories_warden_id_fkey"
            columns: ["warden_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      dormitory_assignments: {
        Row: {
          academic_year_id: string | null
          assigned_date: string
          bed_number: string | null
          created_at: string | null
          dormitory_id: string | null
          id: string
          notes: string | null
          room_number: string | null
          status: string | null
          student_id: string | null
          tenant_id: string
          term_id: string | null
          updated_at: string | null
          vacated_date: string | null
        }
        Insert: {
          academic_year_id?: string | null
          assigned_date?: string
          bed_number?: string | null
          created_at?: string | null
          dormitory_id?: string | null
          id?: string
          notes?: string | null
          room_number?: string | null
          status?: string | null
          student_id?: string | null
          tenant_id: string
          term_id?: string | null
          updated_at?: string | null
          vacated_date?: string | null
        }
        Update: {
          academic_year_id?: string | null
          assigned_date?: string
          bed_number?: string | null
          created_at?: string | null
          dormitory_id?: string | null
          id?: string
          notes?: string | null
          room_number?: string | null
          status?: string | null
          student_id?: string | null
          tenant_id?: string
          term_id?: string | null
          updated_at?: string | null
          vacated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dormitory_assignments_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dormitory_assignments_dormitory_id_fkey"
            columns: ["dormitory_id"]
            isOneToOne: false
            referencedRelation: "dormitories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dormitory_assignments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dormitory_assignments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      dormitory_rooms: {
        Row: {
          capacity: number
          condition: string | null
          created_at: string
          current_occupancy: number | null
          dormitory_id: string
          floor_number: number | null
          has_bathroom: boolean | null
          id: string
          is_accessible: boolean | null
          is_active: boolean
          notes: string | null
          room_number: string
          room_type: string | null
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          capacity: number
          condition?: string | null
          created_at?: string
          current_occupancy?: number | null
          dormitory_id: string
          floor_number?: number | null
          has_bathroom?: boolean | null
          id?: string
          is_accessible?: boolean | null
          is_active?: boolean
          notes?: string | null
          room_number: string
          room_type?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          capacity?: number
          condition?: string | null
          created_at?: string
          current_occupancy?: number | null
          dormitory_id?: string
          floor_number?: number | null
          has_bathroom?: boolean | null
          id?: string
          is_accessible?: boolean | null
          is_active?: boolean
          notes?: string | null
          room_number?: string
          room_type?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dormitory_rooms_dormitory_id_fkey"
            columns: ["dormitory_id"]
            isOneToOne: false
            referencedRelation: "dormitories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dormitory_rooms_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_vehicle_assignments: {
        Row: {
          assignment_date: string
          created_at: string
          driver_id: string
          end_date: string | null
          id: string
          is_primary: boolean | null
          notes: string | null
          route_id: string | null
          tenant_id: string
          updated_at: string
          vehicle_id: string
        }
        Insert: {
          assignment_date?: string
          created_at?: string
          driver_id: string
          end_date?: string | null
          id?: string
          is_primary?: boolean | null
          notes?: string | null
          route_id?: string | null
          tenant_id: string
          updated_at?: string
          vehicle_id: string
        }
        Update: {
          assignment_date?: string
          created_at?: string
          driver_id?: string
          end_date?: string | null
          id?: string
          is_primary?: boolean | null
          notes?: string | null
          route_id?: string | null
          tenant_id?: string
          updated_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_vehicle_assignments_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "transport_drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_vehicle_assignments_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "transport_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_vehicle_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_vehicle_assignments_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "transport_vehicles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_vehicle_assignments_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      email_logs: {
        Row: {
          body: string | null
          clicked_at: string | null
          created_at: string | null
          delivered_at: string | null
          error_message: string | null
          external_id: string | null
          id: string
          metadata: Json | null
          opened_at: string | null
          provider: string | null
          recipient_email: string
          sent_at: string | null
          status: string | null
          subject: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          body?: string | null
          clicked_at?: string | null
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          metadata?: Json | null
          opened_at?: string | null
          provider?: string | null
          recipient_email: string
          sent_at?: string | null
          status?: string | null
          subject?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          body?: string | null
          clicked_at?: string | null
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          metadata?: Json | null
          opened_at?: string | null
          provider?: string | null
          recipient_email?: string
          sent_at?: string | null
          status?: string | null
          subject?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      email_verification_codes: {
        Row: {
          attempts: number
          code: string
          created_at: string
          email: string
          expires_at: string
          id: string
          ip_address: unknown
          user_agent: string | null
          user_id: string
          verified_at: string | null
        }
        Insert: {
          attempts?: number
          code: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          ip_address?: unknown
          user_agent?: string | null
          user_id: string
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          code?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          ip_address?: unknown
          user_agent?: string | null
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      email_whitelist: {
        Row: {
          created_at: string | null
          description: string | null
          email_pattern: string
          id: string
          is_active: boolean | null
          tenant_id: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          email_pattern: string
          id?: string
          is_active?: boolean | null
          tenant_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          email_pattern?: string
          id?: string
          is_active?: boolean | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_whitelist_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment_usage_log: {
        Row: {
          checkout_time: string
          condition_on_checkout: string | null
          condition_on_return: string | null
          created_at: string | null
          equipment_id: string
          id: string
          notes: string | null
          purpose: string | null
          return_time: string | null
          student_id: string | null
          user_id: string
        }
        Insert: {
          checkout_time: string
          condition_on_checkout?: string | null
          condition_on_return?: string | null
          created_at?: string | null
          equipment_id: string
          id?: string
          notes?: string | null
          purpose?: string | null
          return_time?: string | null
          student_id?: string | null
          user_id: string
        }
        Update: {
          checkout_time?: string
          condition_on_checkout?: string | null
          condition_on_return?: string | null
          created_at?: string | null
          equipment_id?: string
          id?: string
          notes?: string | null
          purpose?: string | null
          return_time?: string | null
          student_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_usage_log_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "workshop_equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_usage_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "equipment_usage_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      error_logs: {
        Row: {
          context: Json | null
          created_at: string
          error_code: string | null
          error_message: string
          error_stack: string | null
          id: string
          ip_address: unknown
          resolved: boolean | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string | null
          tenant_id: string | null
          updated_at: string
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          context?: Json | null
          created_at?: string
          error_code?: string | null
          error_message: string
          error_stack?: string | null
          id?: string
          ip_address?: unknown
          resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string | null
          tenant_id?: string | null
          updated_at?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          context?: Json | null
          created_at?: string
          error_code?: string | null
          error_message?: string
          error_stack?: string | null
          id?: string
          ip_address?: unknown
          resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string | null
          tenant_id?: string | null
          updated_at?: string
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "error_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_periods: {
        Row: {
          created_at: string
          end_date: string
          exam_period_name: string
          exam_type: string
          id: string
          organization_id: string
          registration_end: string
          registration_start: string
          semester_id: string
          start_date: string
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          end_date: string
          exam_period_name: string
          exam_type?: string
          id?: string
          organization_id: string
          registration_end: string
          registration_start: string
          semester_id: string
          start_date: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_date?: string
          exam_period_name?: string
          exam_type?: string
          id?: string
          organization_id?: string
          registration_end?: string
          registration_start?: string
          semester_id?: string
          start_date?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_periods_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_periods_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_periods_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_prep_modules: {
        Row: {
          content: string | null
          created_at: string
          difficulty: string | null
          exam_name: string
          id: string
          is_active: boolean | null
          organization_id: string | null
          resources: Json | null
          subject_id: string | null
          subtopic: string | null
          tenant_id: string
          topic: string
          updated_at: string
          year_applicable: number | null
        }
        Insert: {
          content?: string | null
          created_at?: string
          difficulty?: string | null
          exam_name: string
          id?: string
          is_active?: boolean | null
          organization_id?: string | null
          resources?: Json | null
          subject_id?: string | null
          subtopic?: string | null
          tenant_id: string
          topic: string
          updated_at?: string
          year_applicable?: number | null
        }
        Update: {
          content?: string | null
          created_at?: string
          difficulty?: string | null
          exam_name?: string
          id?: string
          is_active?: boolean | null
          organization_id?: string | null
          resources?: Json | null
          subject_id?: string | null
          subtopic?: string | null
          tenant_id?: string
          topic?: string
          updated_at?: string
          year_applicable?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_prep_modules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_prep_modules_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_prep_modules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_seating: {
        Row: {
          column_number: number | null
          created_at: string
          exam_timetable_entry_id: string
          id: string
          room: string
          row_number: number | null
          seat_number: string
          special_requirements: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          column_number?: number | null
          created_at?: string
          exam_timetable_entry_id: string
          id?: string
          room: string
          row_number?: number | null
          seat_number: string
          special_requirements?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          column_number?: number | null
          created_at?: string
          exam_timetable_entry_id?: string
          id?: string
          room?: string
          row_number?: number | null
          seat_number?: string
          special_requirements?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_seating_exam_timetable_entry_id_fkey"
            columns: ["exam_timetable_entry_id"]
            isOneToOne: false
            referencedRelation: "exam_timetable"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_seating_exam_timetable_entry_id_fkey"
            columns: ["exam_timetable_entry_id"]
            isOneToOne: false
            referencedRelation: "exam_timetable_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_seating_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_seating_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_sessions: {
        Row: {
          academic_year_id: string
          created_at: string
          created_by: string
          end_date: string
          exam_type: string | null
          id: string
          instructions: string | null
          name: string
          organization_id: string
          start_date: string
          status: string | null
          tenant_id: string
          term_id: string | null
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          created_at?: string
          created_by: string
          end_date: string
          exam_type?: string | null
          id?: string
          instructions?: string | null
          name: string
          organization_id: string
          start_date: string
          status?: string | null
          tenant_id: string
          term_id?: string | null
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          created_by?: string
          end_date?: string
          exam_type?: string | null
          id?: string
          instructions?: string | null
          name?: string
          organization_id?: string
          start_date?: string
          status?: string | null
          tenant_id?: string
          term_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_sessions_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_sessions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_sessions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_sessions_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_timetable_entries: {
        Row: {
          created_at: string
          duration_minutes: number
          end_time: string
          exam_date: string
          exam_session_id: string
          grade_level_id: string | null
          id: string
          max_candidates: number | null
          start_time: string
          subject_id: string
          tenant_id: string
          updated_at: string
          venue: string | null
        }
        Insert: {
          created_at?: string
          duration_minutes: number
          end_time: string
          exam_date: string
          exam_session_id: string
          grade_level_id?: string | null
          id?: string
          max_candidates?: number | null
          start_time: string
          subject_id: string
          tenant_id: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          created_at?: string
          duration_minutes?: number
          end_time?: string
          exam_date?: string
          exam_session_id?: string
          grade_level_id?: string | null
          id?: string
          max_candidates?: number | null
          start_time?: string
          subject_id?: string
          tenant_id?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_timetable_entries_exam_session_id_fkey"
            columns: ["exam_session_id"]
            isOneToOne: false
            referencedRelation: "exam_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_timetable_entries_grade_level_id_fkey"
            columns: ["grade_level_id"]
            isOneToOne: false
            referencedRelation: "grade_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_timetable_entries_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_timetable_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_venue_allocations: {
        Row: {
          created_at: string
          exam_venue_id: string
          id: string
          seat_arrangement: Json | null
          students_allocated: number
          tenant_id: string
          tertiary_exam_timetable_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          exam_venue_id: string
          id?: string
          seat_arrangement?: Json | null
          students_allocated: number
          tenant_id: string
          tertiary_exam_timetable_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          exam_venue_id?: string
          id?: string
          seat_arrangement?: Json | null
          students_allocated?: number
          tenant_id?: string
          tertiary_exam_timetable_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_venue_allocations_exam_venue_id_fkey"
            columns: ["exam_venue_id"]
            isOneToOne: false
            referencedRelation: "exam_venues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_venue_allocations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_venue_allocations_tertiary_exam_timetable_id_fkey"
            columns: ["tertiary_exam_timetable_id"]
            isOneToOne: false
            referencedRelation: "tertiary_exam_timetable"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_venues: {
        Row: {
          capacity: number
          created_at: string
          facilities: Json | null
          id: string
          is_active: boolean | null
          organization_id: string
          tenant_id: string
          updated_at: string
          venue_code: string
          venue_name: string
        }
        Insert: {
          capacity: number
          created_at?: string
          facilities?: Json | null
          id?: string
          is_active?: boolean | null
          organization_id: string
          tenant_id: string
          updated_at?: string
          venue_code: string
          venue_name: string
        }
        Update: {
          capacity?: number
          created_at?: string
          facilities?: Json | null
          id?: string
          is_active?: boolean | null
          organization_id?: string
          tenant_id?: string
          updated_at?: string
          venue_code?: string
          venue_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_venues_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_venues_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      exeat_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          destination: string | null
          guardian_contact: string | null
          id: string
          is_late_return: boolean | null
          leave_end: string
          leave_start: string
          notes: string | null
          pickup_person_name: string | null
          pickup_person_phone: string | null
          pickup_person_relationship: string | null
          reason: string
          rejection_reason: string | null
          requested_by: string
          sign_in_by: string | null
          sign_in_time: string | null
          sign_out_by: string | null
          sign_out_time: string | null
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          destination?: string | null
          guardian_contact?: string | null
          id?: string
          is_late_return?: boolean | null
          leave_end: string
          leave_start: string
          notes?: string | null
          pickup_person_name?: string | null
          pickup_person_phone?: string | null
          pickup_person_relationship?: string | null
          reason: string
          rejection_reason?: string | null
          requested_by: string
          sign_in_by?: string | null
          sign_in_time?: string | null
          sign_out_by?: string | null
          sign_out_time?: string | null
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          destination?: string | null
          guardian_contact?: string | null
          id?: string
          is_late_return?: boolean | null
          leave_end?: string
          leave_start?: string
          notes?: string | null
          pickup_person_name?: string | null
          pickup_person_phone?: string | null
          pickup_person_relationship?: string | null
          reason?: string
          rejection_reason?: string | null
          requested_by?: string
          sign_in_by?: string | null
          sign_in_time?: string | null
          sign_out_by?: string | null
          sign_out_time?: string | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exeat_requests_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exeat_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exeat_requests_sign_in_by_fkey"
            columns: ["sign_in_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exeat_requests_sign_out_by_fkey"
            columns: ["sign_out_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exeat_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exeat_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_approvals: {
        Row: {
          approved_at: string | null
          approver_id: string | null
          comments: string | null
          created_at: string | null
          expense_id: string
          id: string
          status: string | null
          tenant_id: string
        }
        Insert: {
          approved_at?: string | null
          approver_id?: string | null
          comments?: string | null
          created_at?: string | null
          expense_id: string
          id?: string
          status?: string | null
          tenant_id: string
        }
        Update: {
          approved_at?: string | null
          approver_id?: string | null
          comments?: string | null
          created_at?: string | null
          expense_id?: string
          id?: string
          status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expense_approvals_approver_id_fkey"
            columns: ["approver_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_approvals_approver_id_fkey"
            columns: ["approver_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "expense_approvals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      extra_curricular_activities: {
        Row: {
          academic_year_id: string | null
          activity_name: string
          activity_type: string
          coordinator_id: string | null
          created_at: string
          current_members_count: number | null
          description: string | null
          id: string
          location: string | null
          max_members: number | null
          meeting_schedule: string | null
          organization_id: string
          status: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id?: string | null
          activity_name: string
          activity_type: string
          coordinator_id?: string | null
          created_at?: string
          current_members_count?: number | null
          description?: string | null
          id?: string
          location?: string | null
          max_members?: number | null
          meeting_schedule?: string | null
          organization_id: string
          status?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          activity_name?: string
          activity_type?: string
          coordinator_id?: string | null
          created_at?: string
          current_members_count?: number | null
          description?: string | null
          id?: string
          location?: string | null
          max_members?: number | null
          meeting_schedule?: string | null
          organization_id?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "extra_curricular_activities_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_curricular_activities_coordinator_id_fkey"
            columns: ["coordinator_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_curricular_activities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_curricular_activities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      facilities: {
        Row: {
          capacity: number | null
          created_at: string
          floor_area_sqm: number | null
          id: string
          last_inspection: string | null
          location: string | null
          name: string
          next_inspection_due: string | null
          notes: string | null
          organization_id: string | null
          status: string | null
          tenant_id: string
          type: string
          updated_at: string
          year_built: number | null
        }
        Insert: {
          capacity?: number | null
          created_at?: string
          floor_area_sqm?: number | null
          id?: string
          last_inspection?: string | null
          location?: string | null
          name: string
          next_inspection_due?: string | null
          notes?: string | null
          organization_id?: string | null
          status?: string | null
          tenant_id: string
          type: string
          updated_at?: string
          year_built?: number | null
        }
        Update: {
          capacity?: number | null
          created_at?: string
          floor_area_sqm?: number | null
          id?: string
          last_inspection?: string | null
          location?: string | null
          name?: string
          next_inspection_due?: string | null
          notes?: string | null
          organization_id?: string | null
          status?: string | null
          tenant_id?: string
          type?: string
          updated_at?: string
          year_built?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "facilities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "facilities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      faculties: {
        Row: {
          created_at: string
          dean_id: string | null
          description: string | null
          established_year: number | null
          faculty_code: string
          faculty_name: string
          id: string
          is_active: boolean
          organization_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          dean_id?: string | null
          description?: string | null
          established_year?: number | null
          faculty_code: string
          faculty_name: string
          id?: string
          is_active?: boolean
          organization_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          dean_id?: string | null
          description?: string | null
          established_year?: number | null
          faculty_code?: string
          faculty_name?: string
          id?: string
          is_active?: boolean
          organization_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "faculties_dean_id_fkey"
            columns: ["dean_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faculties_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "faculties_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_assignments: {
        Row: {
          academic_year_id: string | null
          class_id: string | null
          created_at: string | null
          discount_percent: number | null
          fee_structure_id: string
          id: string
          is_active: boolean | null
          student_id: string | null
          tenant_id: string
          term_id: string | null
          updated_at: string | null
        }
        Insert: {
          academic_year_id?: string | null
          class_id?: string | null
          created_at?: string | null
          discount_percent?: number | null
          fee_structure_id: string
          id?: string
          is_active?: boolean | null
          student_id?: string | null
          tenant_id: string
          term_id?: string | null
          updated_at?: string | null
        }
        Update: {
          academic_year_id?: string | null
          class_id?: string | null
          created_at?: string | null
          discount_percent?: number | null
          fee_structure_id?: string
          id?: string
          is_active?: boolean | null
          student_id?: string | null
          tenant_id?: string
          term_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fee_assignments_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_assignments_fee_structure_id_fkey"
            columns: ["fee_structure_id"]
            isOneToOne: false
            referencedRelation: "fee_structures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_assignments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_assignments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_profiles: {
        Row: {
          created_at: string | null
          description: string | null
          discount_rules: Json | null
          fee_structures: Json | null
          id: string
          is_active: boolean | null
          name: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          discount_rules?: Json | null
          fee_structures?: Json | null
          id?: string
          is_active?: boolean | null
          name: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          discount_rules?: Json | null
          fee_structures?: Json | null
          id?: string
          is_active?: boolean | null
          name?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fee_profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_reminder_logs: {
        Row: {
          channel: string
          created_at: string | null
          guardian_id: string | null
          id: string
          invoice_id: string | null
          rule_id: string | null
          sent_at: string | null
          status: string | null
          student_id: string | null
          tenant_id: string
        }
        Insert: {
          channel: string
          created_at?: string | null
          guardian_id?: string | null
          id?: string
          invoice_id?: string | null
          rule_id?: string | null
          sent_at?: string | null
          status?: string | null
          student_id?: string | null
          tenant_id: string
        }
        Update: {
          channel?: string
          created_at?: string | null
          guardian_id?: string | null
          id?: string
          invoice_id?: string | null
          rule_id?: string | null
          sent_at?: string | null
          status?: string | null
          student_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_reminder_logs_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "fee_reminder_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_reminder_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_reminder_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_reminder_rules: {
        Row: {
          created_at: string | null
          days_after_due: number | null
          days_before_due: number | null
          id: string
          is_active: boolean | null
          name: string
          reminder_type: string | null
          template_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          days_after_due?: number | null
          days_before_due?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          reminder_type?: string | null
          template_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          days_after_due?: number | null
          days_before_due?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          reminder_type?: string | null
          template_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fee_reminder_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_structures: {
        Row: {
          academic_year_id: string
          amount: number
          billing_frequency: string
          category: string
          created_at: string
          fee_type: string | null
          grade_level_id: string | null
          id: string
          is_active: boolean
          is_mandatory: boolean
          name: string
          organization_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          amount: number
          billing_frequency: string
          category: string
          created_at?: string
          fee_type?: string | null
          grade_level_id?: string | null
          id?: string
          is_active?: boolean
          is_mandatory?: boolean
          name: string
          organization_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          amount?: number
          billing_frequency?: string
          category?: string
          created_at?: string
          fee_type?: string | null
          grade_level_id?: string | null
          id?: string
          is_active?: boolean
          is_mandatory?: boolean
          name?: string
          organization_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_structures_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_structures_grade_level_id_fkey"
            columns: ["grade_level_id"]
            isOneToOne: false
            referencedRelation: "grade_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_structures_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_structures_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      feeding_logs: {
        Row: {
          allergic_reaction: boolean | null
          ate_amount: string | null
          created_at: string
          food_items: string | null
          id: string
          log_date: string
          meal_time: string | null
          meal_type: string
          reaction_notes: string | null
          recorded_by: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          allergic_reaction?: boolean | null
          ate_amount?: string | null
          created_at?: string
          food_items?: string | null
          id?: string
          log_date: string
          meal_time?: string | null
          meal_type: string
          reaction_notes?: string | null
          recorded_by?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          allergic_reaction?: boolean | null
          ate_amount?: string | null
          created_at?: string
          food_items?: string | null
          id?: string
          log_date?: string
          meal_time?: string | null
          meal_type?: string
          reaction_notes?: string | null
          recorded_by?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feeding_logs_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feeding_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feeding_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      food_orders: {
        Row: {
          actual_delivery: string | null
          created_at: string
          created_by: string | null
          expected_delivery: string | null
          id: string
          notes: string | null
          order_date: string
          organization_id: string | null
          status: string | null
          supplier: string
          tenant_id: string
          total_amount: number | null
          updated_at: string
        }
        Insert: {
          actual_delivery?: string | null
          created_at?: string
          created_by?: string | null
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          organization_id?: string | null
          status?: string | null
          supplier: string
          tenant_id: string
          total_amount?: number | null
          updated_at?: string
        }
        Update: {
          actual_delivery?: string | null
          created_at?: string
          created_by?: string | null
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          organization_id?: string | null
          status?: string | null
          supplier?: string
          tenant_id?: string
          total_amount?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "food_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "food_orders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "food_orders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      form_ranking_history: {
        Row: {
          academic_year_id: string | null
          average_marks: number | null
          calculated_at: string | null
          form_level: number
          grade: string | null
          id: string
          rank_in_form: number | null
          rank_in_stream: number | null
          remarks: string | null
          stream_id: string | null
          student_id: string
          tenant_id: string
          term_id: string | null
          total_marks: number | null
        }
        Insert: {
          academic_year_id?: string | null
          average_marks?: number | null
          calculated_at?: string | null
          form_level: number
          grade?: string | null
          id?: string
          rank_in_form?: number | null
          rank_in_stream?: number | null
          remarks?: string | null
          stream_id?: string | null
          student_id: string
          tenant_id: string
          term_id?: string | null
          total_marks?: number | null
        }
        Update: {
          academic_year_id?: string | null
          average_marks?: number | null
          calculated_at?: string | null
          form_level?: number
          grade?: string | null
          id?: string
          rank_in_form?: number | null
          rank_in_stream?: number | null
          remarks?: string | null
          stream_id?: string | null
          student_id?: string
          tenant_id?: string
          term_id?: string | null
          total_marks?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "form_ranking_history_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_ranking_history_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_ranking_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_ranking_history_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      form_streams: {
        Row: {
          academic_year_id: string | null
          class_teacher_id: string | null
          created_at: string
          current_count: number | null
          description: string | null
          grade_level_id: string | null
          id: string
          max_capacity: number | null
          organization_id: string | null
          stream_name: string
          stream_type: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id?: string | null
          class_teacher_id?: string | null
          created_at?: string
          current_count?: number | null
          description?: string | null
          grade_level_id?: string | null
          id?: string
          max_capacity?: number | null
          organization_id?: string | null
          stream_name: string
          stream_type?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          class_teacher_id?: string | null
          created_at?: string
          current_count?: number | null
          description?: string | null
          grade_level_id?: string | null
          id?: string
          max_capacity?: number | null
          organization_id?: string | null
          stream_name?: string
          stream_type?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "form_streams_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_streams_class_teacher_id_fkey"
            columns: ["class_teacher_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_streams_grade_level_id_fkey"
            columns: ["grade_level_id"]
            isOneToOne: false
            referencedRelation: "grade_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_streams_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "form_streams_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_posts: {
        Row: {
          attachments: Json | null
          author_id: string
          content: string
          created_at: string
          forum_id: string
          id: string
          is_pinned: boolean
          parent_post_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          attachments?: Json | null
          author_id: string
          content: string
          created_at?: string
          forum_id: string
          id?: string
          is_pinned?: boolean
          parent_post_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          attachments?: Json | null
          author_id?: string
          content?: string
          created_at?: string
          forum_id?: string
          id?: string
          is_pinned?: boolean
          parent_post_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "forum_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_posts_forum_id_fkey"
            columns: ["forum_id"]
            isOneToOne: false
            referencedRelation: "discussion_forums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_posts_parent_post_id_fkey"
            columns: ["parent_post_id"]
            isOneToOne: false
            referencedRelation: "forum_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_posts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_replies: {
        Row: {
          content: string
          created_at: string
          created_by: string
          edited_at: string | null
          id: string
          is_best_answer: boolean | null
          is_edited: boolean | null
          likes_count: number | null
          parent_reply_id: string | null
          topic_id: string
          updated_at: string
        }
        Insert: {
          content: string
          created_at?: string
          created_by: string
          edited_at?: string | null
          id?: string
          is_best_answer?: boolean | null
          is_edited?: boolean | null
          likes_count?: number | null
          parent_reply_id?: string | null
          topic_id: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string
          edited_at?: string | null
          id?: string
          is_best_answer?: boolean | null
          is_edited?: boolean | null
          likes_count?: number | null
          parent_reply_id?: string | null
          topic_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "forum_replies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_replies_parent_reply_id_fkey"
            columns: ["parent_reply_id"]
            isOneToOne: false
            referencedRelation: "forum_replies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_replies_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "forum_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      forum_topics: {
        Row: {
          content: string
          created_at: string
          created_by: string
          forum_id: string
          id: string
          is_locked: boolean | null
          is_pinned: boolean | null
          is_resolved: boolean | null
          last_activity_at: string | null
          last_activity_by: string | null
          replies_count: number | null
          tags: string[] | null
          title: string
          updated_at: string
          views_count: number | null
        }
        Insert: {
          content: string
          created_at?: string
          created_by: string
          forum_id: string
          id?: string
          is_locked?: boolean | null
          is_pinned?: boolean | null
          is_resolved?: boolean | null
          last_activity_at?: string | null
          last_activity_by?: string | null
          replies_count?: number | null
          tags?: string[] | null
          title: string
          updated_at?: string
          views_count?: number | null
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string
          forum_id?: string
          id?: string
          is_locked?: boolean | null
          is_pinned?: boolean | null
          is_resolved?: boolean | null
          last_activity_at?: string | null
          last_activity_by?: string | null
          replies_count?: number | null
          tags?: string[] | null
          title?: string
          updated_at?: string
          views_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "forum_topics_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_topics_forum_id_fkey"
            columns: ["forum_id"]
            isOneToOne: false
            referencedRelation: "discussion_forums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forum_topics_last_activity_by_fkey"
            columns: ["last_activity_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      fuel_logs: {
        Row: {
          cost: number
          created_at: string
          date: string
          fuel_station: string | null
          id: string
          liters: number
          notes: string | null
          odometer_reading: number | null
          receipt_number: string | null
          recorded_by: string | null
          tenant_id: string
          vehicle_id: string
        }
        Insert: {
          cost: number
          created_at?: string
          date?: string
          fuel_station?: string | null
          id?: string
          liters: number
          notes?: string | null
          odometer_reading?: number | null
          receipt_number?: string | null
          recorded_by?: string | null
          tenant_id: string
          vehicle_id: string
        }
        Update: {
          cost?: number
          created_at?: string
          date?: string
          fuel_station?: string | null
          id?: string
          liters?: number
          notes?: string | null
          odometer_reading?: number | null
          receipt_number?: string | null
          recorded_by?: string | null
          tenant_id?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fuel_logs_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fuel_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fuel_logs_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "transport_vehicles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fuel_logs_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      gate_passes: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          destination: string | null
          exit_time: string | null
          guardian_name: string | null
          guardian_phone: string | null
          id: string
          pass_type: string
          reason: string
          requested_by: string | null
          return_time: string | null
          security_notes: string | null
          staff_id: string | null
          status: string
          student_id: string | null
          tenant_id: string
          updated_at: string
          valid_from: string
          valid_until: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          destination?: string | null
          exit_time?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          pass_type: string
          reason: string
          requested_by?: string | null
          return_time?: string | null
          security_notes?: string | null
          staff_id?: string | null
          status?: string
          student_id?: string | null
          tenant_id: string
          updated_at?: string
          valid_from: string
          valid_until: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          destination?: string | null
          exit_time?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          id?: string
          pass_type?: string
          reason?: string
          requested_by?: string | null
          return_time?: string | null
          security_notes?: string | null
          staff_id?: string | null
          status?: string
          student_id?: string | null
          tenant_id?: string
          updated_at?: string
          valid_from?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "gate_passes_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gate_passes_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gate_passes_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gate_passes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gate_passes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_levels: {
        Row: {
          code: string
          created_at: string
          education_level: string
          id: string
          is_active: boolean
          level: number
          name: string
          organization_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          education_level: string
          id?: string
          is_active?: boolean
          level: number
          name: string
          organization_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          education_level?: string
          id?: string
          is_active?: boolean
          level?: number
          name?: string
          organization_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "grade_levels_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_levels_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_scale_settings: {
        Row: {
          created_at: string | null
          id: string
          is_default: boolean | null
          name: string
          scale_definition: Json
          scale_type: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          scale_definition: Json
          scale_type?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          scale_definition?: Json
          scale_type?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grade_scale_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_trends: {
        Row: {
          academic_year_id: string | null
          average_grade: number | null
          calculated_at: string | null
          created_at: string | null
          grade_change: number | null
          id: string
          student_id: string
          subject_id: string | null
          tenant_id: string
          term_id: string | null
          trend_direction: string | null
        }
        Insert: {
          academic_year_id?: string | null
          average_grade?: number | null
          calculated_at?: string | null
          created_at?: string | null
          grade_change?: number | null
          id?: string
          student_id: string
          subject_id?: string | null
          tenant_id: string
          term_id?: string | null
          trend_direction?: string | null
        }
        Update: {
          academic_year_id?: string | null
          average_grade?: number | null
          calculated_at?: string | null
          created_at?: string | null
          grade_change?: number | null
          id?: string
          student_id?: string
          subject_id?: string | null
          tenant_id?: string
          term_id?: string | null
          trend_direction?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grade_trends_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_trends_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_trends_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_trends_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_trends_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      grades: {
        Row: {
          assessment_id: string
          class_section_id: string
          created_at: string
          entered_at: string
          entered_by: string
          id: string
          letter_grade: string | null
          marks_obtained: number
          max_marks: number
          percentage: number | null
          points: number | null
          remarks: string | null
          student_id: string
          subject_id: string
          tenant_id: string
          term_id: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          assessment_id: string
          class_section_id: string
          created_at?: string
          entered_at?: string
          entered_by: string
          id?: string
          letter_grade?: string | null
          marks_obtained: number
          max_marks: number
          percentage?: number | null
          points?: number | null
          remarks?: string | null
          student_id: string
          subject_id: string
          tenant_id: string
          term_id: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          assessment_id?: string
          class_section_id?: string
          created_at?: string
          entered_at?: string
          entered_by?: string
          id?: string
          letter_grade?: string | null
          marks_obtained?: number
          max_marks?: number
          percentage?: number | null
          points?: number | null
          remarks?: string | null
          student_id?: string
          subject_id?: string
          tenant_id?: string
          term_id?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grades_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_entered_by_fkey"
            columns: ["entered_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      grading_rubrics: {
        Row: {
          created_at: string | null
          created_by: string | null
          criteria: Json
          description: string | null
          id: string
          is_template: boolean | null
          max_points: number
          name: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          criteria?: Json
          description?: string | null
          id?: string
          is_template?: boolean | null
          max_points: number
          name: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          criteria?: Json
          description?: string | null
          id?: string
          is_template?: boolean | null
          max_points?: number
          name?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grading_rubrics_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      grading_scales: {
        Row: {
          created_at: string
          description: string | null
          description_text: string | null
          display_order: number
          grade_point: number | null
          id: string
          is_passing: boolean
          letter_grade: string | null
          max_percentage: number
          min_percentage: number
          name: string
          organization_id: string | null
          scale_type: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          description_text?: string | null
          display_order: number
          grade_point?: number | null
          id?: string
          is_passing?: boolean
          letter_grade?: string | null
          max_percentage: number
          min_percentage: number
          name: string
          organization_id?: string | null
          scale_type: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          description_text?: string | null
          display_order?: number
          grade_point?: number | null
          id?: string
          is_passing?: boolean
          letter_grade?: string | null
          max_percentage?: number
          min_percentage?: number
          name?: string
          organization_id?: string | null
          scale_type?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "grading_scales_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grading_scales_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      grading_systems: {
        Row: {
          created_at: string | null
          description: string | null
          grade_ranges: Json | null
          id: string
          is_active: boolean | null
          is_default: boolean | null
          max_score: number | null
          min_score: number | null
          passing_score: number | null
          system_type: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          grade_ranges?: Json | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          max_score?: number | null
          min_score?: number | null
          passing_score?: number | null
          system_type: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          grade_ranges?: Json | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          max_score?: number | null
          min_score?: number | null
          passing_score?: number | null
          system_type?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grading_systems_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      guardians: {
        Row: {
          address: string | null
          city: string | null
          created_at: string
          email: string | null
          email_opt_in: boolean
          employer: string | null
          first_name: string
          id: string
          last_name: string
          national_id: string | null
          occupation: string | null
          phone_primary: string
          phone_secondary: string | null
          photo_url: string | null
          postal_code: string | null
          preferred_contact_method: string | null
          preferred_language: string
          sms_opt_in: boolean
          tenant_id: string
          title: string | null
          updated_at: string
          user_id: string | null
          work_phone: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          email_opt_in?: boolean
          employer?: string | null
          first_name: string
          id?: string
          last_name: string
          national_id?: string | null
          occupation?: string | null
          phone_primary: string
          phone_secondary?: string | null
          photo_url?: string | null
          postal_code?: string | null
          preferred_contact_method?: string | null
          preferred_language?: string
          sms_opt_in?: boolean
          tenant_id: string
          title?: string | null
          updated_at?: string
          user_id?: string | null
          work_phone?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          email_opt_in?: boolean
          employer?: string | null
          first_name?: string
          id?: string
          last_name?: string
          national_id?: string | null
          occupation?: string | null
          phone_primary?: string
          phone_secondary?: string | null
          photo_url?: string | null
          postal_code?: string | null
          preferred_contact_method?: string | null
          preferred_language?: string
          sms_opt_in?: boolean
          tenant_id?: string
          title?: string | null
          updated_at?: string
          user_id?: string | null
          work_phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guardians_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guardians_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      hod_assignments: {
        Row: {
          created_at: string | null
          department_id: string
          end_date: string | null
          id: string
          is_acting: boolean | null
          start_date: string
          tenant_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          department_id: string
          end_date?: string | null
          id?: string
          is_acting?: boolean | null
          start_date: string
          tenant_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          department_id?: string
          end_date?: string | null
          id?: string
          is_acting?: boolean | null
          start_date?: string
          tenant_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hod_assignments_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hod_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      homework_assignments: {
        Row: {
          assigned_by: string | null
          assigned_date: string
          attachments: Json | null
          class_id: string | null
          created_at: string
          description: string | null
          due_date: string
          estimated_minutes: number | null
          id: string
          instructions: string | null
          max_points: number | null
          organization_id: string | null
          status: string | null
          subject_id: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_by?: string | null
          assigned_date?: string
          attachments?: Json | null
          class_id?: string | null
          created_at?: string
          description?: string | null
          due_date: string
          estimated_minutes?: number | null
          id?: string
          instructions?: string | null
          max_points?: number | null
          organization_id?: string | null
          status?: string | null
          subject_id?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_by?: string | null
          assigned_date?: string
          attachments?: Json | null
          class_id?: string | null
          created_at?: string
          description?: string | null
          due_date?: string
          estimated_minutes?: number | null
          id?: string
          instructions?: string | null
          max_points?: number | null
          organization_id?: string | null
          status?: string | null
          subject_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_assignments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      homework_submissions: {
        Row: {
          attachments: Json | null
          created_at: string
          feedback: string | null
          grade: number | null
          graded_at: string | null
          graded_by: string | null
          homework_id: string
          id: string
          status: string | null
          student_id: string
          submission_notes: string | null
          submitted_at: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          attachments?: Json | null
          created_at?: string
          feedback?: string | null
          grade?: number | null
          graded_at?: string | null
          graded_by?: string | null
          homework_id: string
          id?: string
          status?: string | null
          student_id: string
          submission_notes?: string | null
          submitted_at?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          attachments?: Json | null
          created_at?: string
          feedback?: string | null
          grade?: number | null
          graded_at?: string | null
          graded_by?: string | null
          homework_id?: string
          id?: string
          status?: string | null
          student_id?: string
          submission_notes?: string | null
          submitted_at?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "homework_submissions_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_submissions_homework_id_fkey"
            columns: ["homework_id"]
            isOneToOne: false
            referencedRelation: "homework_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "homework_submissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      hostel_allocations: {
        Row: {
          amount_due: number | null
          amount_paid: number | null
          bed_number: string | null
          check_in_date: string | null
          check_out_date: string | null
          created_at: string
          hostel_room_id: string
          id: string
          payment_status: string | null
          semester_id: string | null
          special_requirements: string | null
          status: string | null
          student_program_enrollment_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount_due?: number | null
          amount_paid?: number | null
          bed_number?: string | null
          check_in_date?: string | null
          check_out_date?: string | null
          created_at?: string
          hostel_room_id: string
          id?: string
          payment_status?: string | null
          semester_id?: string | null
          special_requirements?: string | null
          status?: string | null
          student_program_enrollment_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount_due?: number | null
          amount_paid?: number | null
          bed_number?: string | null
          check_in_date?: string | null
          check_out_date?: string | null
          created_at?: string
          hostel_room_id?: string
          id?: string
          payment_status?: string | null
          semester_id?: string | null
          special_requirements?: string | null
          status?: string | null
          student_program_enrollment_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hostel_allocations_hostel_room_id_fkey"
            columns: ["hostel_room_id"]
            isOneToOne: false
            referencedRelation: "hostel_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hostel_allocations_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hostel_allocations_student_program_enrollment_id_fkey"
            columns: ["student_program_enrollment_id"]
            isOneToOne: false
            referencedRelation: "student_program_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hostel_allocations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      hostel_rooms: {
        Row: {
          amenities: Json | null
          block: string | null
          capacity: number
          condition: string | null
          created_at: string
          current_occupants: number | null
          floor: number | null
          hostel_id: string
          id: string
          is_available: boolean | null
          room_number: string
          room_type: string | null
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          amenities?: Json | null
          block?: string | null
          capacity: number
          condition?: string | null
          created_at?: string
          current_occupants?: number | null
          floor?: number | null
          hostel_id: string
          id?: string
          is_available?: boolean | null
          room_number: string
          room_type?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          amenities?: Json | null
          block?: string | null
          capacity?: number
          condition?: string | null
          created_at?: string
          current_occupants?: number | null
          floor?: number | null
          hostel_id?: string
          id?: string
          is_available?: boolean | null
          room_number?: string
          room_type?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hostel_rooms_hostel_id_fkey"
            columns: ["hostel_id"]
            isOneToOne: false
            referencedRelation: "university_hostels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hostel_rooms_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      house_points: {
        Row: {
          academic_year_id: string | null
          awarded_by: string
          awarded_date: string
          category: string | null
          created_at: string
          house_id: string
          id: string
          points: number
          reason: string
          student_id: string | null
          tenant_id: string
        }
        Insert: {
          academic_year_id?: string | null
          awarded_by: string
          awarded_date?: string
          category?: string | null
          created_at?: string
          house_id: string
          id?: string
          points: number
          reason: string
          student_id?: string | null
          tenant_id: string
        }
        Update: {
          academic_year_id?: string | null
          awarded_by?: string
          awarded_date?: string
          category?: string | null
          created_at?: string
          house_id?: string
          id?: string
          points?: number
          reason?: string
          student_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "house_points_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "house_points_awarded_by_fkey"
            columns: ["awarded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "house_points_house_id_fkey"
            columns: ["house_id"]
            isOneToOne: false
            referencedRelation: "houses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "house_points_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "house_points_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          billing_email: string | null
          created_at: string | null
          id: string
          name: string | null
          primary_address: string | null
          primary_phone: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          billing_email?: string | null
          created_at?: string | null
          id?: string
          name?: string | null
          primary_address?: string | null
          primary_phone?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          billing_email?: string | null
          created_at?: string | null
          id?: string
          name?: string | null
          primary_address?: string | null
          primary_phone?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "households_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      houses: {
        Row: {
          color: string | null
          created_at: string
          house_master_id: string | null
          id: string
          motto: string | null
          name: string
          organization_id: string
          points_total: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          house_master_id?: string | null
          id?: string
          motto?: string | null
          name: string
          organization_id: string
          points_total?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          house_master_id?: string | null
          id?: string
          motto?: string | null
          name?: string
          organization_id?: string
          points_total?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "houses_house_master_id_fkey"
            columns: ["house_master_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "houses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "houses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      immunization_records: {
        Row: {
          administered_by: string | null
          administration_date: string
          batch_number: string | null
          clinic_facility: string | null
          created_at: string
          dose_number: number | null
          id: string
          next_dose_date: string | null
          side_effects: string | null
          student_id: string
          tenant_id: string
          updated_at: string
          vaccine_code: string | null
          vaccine_name: string
          verified: boolean | null
        }
        Insert: {
          administered_by?: string | null
          administration_date: string
          batch_number?: string | null
          clinic_facility?: string | null
          created_at?: string
          dose_number?: number | null
          id?: string
          next_dose_date?: string | null
          side_effects?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
          vaccine_code?: string | null
          vaccine_name: string
          verified?: boolean | null
        }
        Update: {
          administered_by?: string | null
          administration_date?: string
          batch_number?: string | null
          clinic_facility?: string | null
          created_at?: string
          dose_number?: number | null
          id?: string
          next_dose_date?: string | null
          side_effects?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
          vaccine_code?: string | null
          vaccine_name?: string
          verified?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "immunization_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "immunization_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      impersonation_logs: {
        Row: {
          actions_taken: Json | null
          admin_id: string
          created_at: string | null
          ended_at: string | null
          id: string
          ip_address: unknown
          reason: string
          started_at: string | null
          target_user_id: string
          tenant_id: string
          user_agent: string | null
        }
        Insert: {
          actions_taken?: Json | null
          admin_id: string
          created_at?: string | null
          ended_at?: string | null
          id?: string
          ip_address?: unknown
          reason: string
          started_at?: string | null
          target_user_id: string
          tenant_id: string
          user_agent?: string | null
        }
        Update: {
          actions_taken?: Json | null
          admin_id?: string
          created_at?: string | null
          ended_at?: string | null
          id?: string
          ip_address?: unknown
          reason?: string
          started_at?: string | null
          target_user_id?: string
          tenant_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "impersonation_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      industry_attachments: {
        Row: {
          approval_date: string | null
          approved_by: string | null
          company_address: string | null
          company_contact_email: string | null
          company_contact_person: string | null
          company_contact_phone: string | null
          company_name: string
          completion_report: string | null
          created_at: string
          end_date: string
          enrollment_id: string
          final_score: number | null
          id: string
          industry_supervisor_score: number | null
          institution_assessor_score: number | null
          start_date: string
          status: string
          student_id: string
          supervisor_name: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          approval_date?: string | null
          approved_by?: string | null
          company_address?: string | null
          company_contact_email?: string | null
          company_contact_person?: string | null
          company_contact_phone?: string | null
          company_name: string
          completion_report?: string | null
          created_at?: string
          end_date: string
          enrollment_id: string
          final_score?: number | null
          id?: string
          industry_supervisor_score?: number | null
          institution_assessor_score?: number | null
          start_date: string
          status?: string
          student_id: string
          supervisor_name?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          approval_date?: string | null
          approved_by?: string | null
          company_address?: string | null
          company_contact_email?: string | null
          company_contact_person?: string | null
          company_contact_phone?: string | null
          company_name?: string
          completion_report?: string | null
          created_at?: string
          end_date?: string
          enrollment_id?: string
          final_score?: number | null
          id?: string
          industry_supervisor_score?: number | null
          institution_assessor_score?: number | null
          start_date?: string
          status?: string
          student_id?: string
          supervisor_name?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "industry_attachments_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "industry_attachments_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "student_program_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "industry_attachments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "industry_attachments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      industry_partners: {
        Row: {
          address: string | null
          city: string | null
          company_name: string
          contact_email: string | null
          contact_person: string | null
          contact_phone: string | null
          country: string | null
          created_at: string | null
          current_attachments: number | null
          id: string
          industry_sector: string | null
          is_active: boolean | null
          max_attachment_slots: number | null
          metadata: Json | null
          mou_document_url: string | null
          notes: string | null
          partnership_end_date: string | null
          partnership_start_date: string | null
          partnership_type: string | null
          rating: number | null
          tenant_id: string
          updated_at: string | null
          website: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          company_name: string
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string | null
          current_attachments?: number | null
          id?: string
          industry_sector?: string | null
          is_active?: boolean | null
          max_attachment_slots?: number | null
          metadata?: Json | null
          mou_document_url?: string | null
          notes?: string | null
          partnership_end_date?: string | null
          partnership_start_date?: string | null
          partnership_type?: string | null
          rating?: number | null
          tenant_id: string
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          company_name?: string
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string | null
          current_attachments?: number | null
          id?: string
          industry_sector?: string | null
          is_active?: boolean | null
          max_attachment_slots?: number | null
          metadata?: Json | null
          mou_document_url?: string | null
          notes?: string | null
          partnership_end_date?: string | null
          partnership_start_date?: string | null
          partnership_type?: string | null
          rating?: number | null
          tenant_id?: string
          updated_at?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "industry_partners_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      instructor_unit_assignments: {
        Row: {
          academic_year_id: string | null
          assigned_date: string | null
          competency_unit_id: string
          created_at: string | null
          id: string
          instructor_id: string
          is_primary: boolean | null
          tenant_id: string
        }
        Insert: {
          academic_year_id?: string | null
          assigned_date?: string | null
          competency_unit_id: string
          created_at?: string | null
          id?: string
          instructor_id: string
          is_primary?: boolean | null
          tenant_id: string
        }
        Update: {
          academic_year_id?: string | null
          assigned_date?: string | null
          competency_unit_id?: string
          created_at?: string | null
          id?: string
          instructor_id?: string
          is_primary?: boolean | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "instructor_unit_assignments_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_unit_assignments_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_unit_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_settings: {
        Row: {
          config_encrypted: string | null
          created_at: string | null
          id: string
          integration_type: string
          is_active: boolean | null
          last_synced_at: string | null
          provider: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          config_encrypted?: string | null
          created_at?: string | null
          id?: string
          integration_type: string
          is_active?: boolean | null
          last_synced_at?: string | null
          provider: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          config_encrypted?: string | null
          created_at?: string | null
          id?: string
          integration_type?: string
          is_active?: boolean | null
          last_synced_at?: string | null
          provider?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integration_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          auto_sync: boolean | null
          config: Json | null
          created_at: string | null
          id: string
          is_active: boolean
          last_sync_at: string | null
          provider: string
          service: string
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          auto_sync?: boolean | null
          config?: Json | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          last_sync_at?: string | null
          provider: string
          service?: string
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          auto_sync?: boolean | null
          config?: Json | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          last_sync_at?: string | null
          provider?: string
          service?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integrations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          category: string
          created_at: string
          current_stock: number
          description: string | null
          id: string
          is_active: boolean
          item_code: string
          item_name: string
          organization_id: string
          reorder_level: number
          supplier: string | null
          tenant_id: string
          unit_cost: number | null
          unit_of_measure: string
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          current_stock?: number
          description?: string | null
          id?: string
          is_active?: boolean
          item_code: string
          item_name: string
          organization_id: string
          reorder_level?: number
          supplier?: string | null
          tenant_id: string
          unit_cost?: number | null
          unit_of_measure: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          current_stock?: number
          description?: string | null
          id?: string
          is_active?: boolean
          item_code?: string
          item_name?: string
          organization_id?: string
          reorder_level?: number
          supplier?: string | null
          tenant_id?: string
          unit_cost?: number | null
          unit_of_measure?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invigilator_assignments: {
        Row: {
          created_at: string
          exam_timetable_entry_id: string
          id: string
          notes: string | null
          role: string | null
          room: string
          staff_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          exam_timetable_entry_id: string
          id?: string
          notes?: string | null
          role?: string | null
          room: string
          staff_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          exam_timetable_entry_id?: string
          id?: string
          notes?: string | null
          role?: string | null
          room?: string
          staff_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invigilator_assignments_exam_timetable_entry_id_fkey"
            columns: ["exam_timetable_entry_id"]
            isOneToOne: false
            referencedRelation: "exam_timetable"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invigilator_assignments_exam_timetable_entry_id_fkey"
            columns: ["exam_timetable_entry_id"]
            isOneToOne: false
            referencedRelation: "exam_timetable_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invigilator_assignments_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invigilator_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          amount: number | null
          created_at: string
          description: string
          fee_structure_id: string | null
          id: string
          invoice_id: string
          quantity: number | null
          tenant_id: string
          unit_price: number
        }
        Insert: {
          amount?: number | null
          created_at?: string
          description: string
          fee_structure_id?: string | null
          id?: string
          invoice_id: string
          quantity?: number | null
          tenant_id: string
          unit_price: number
        }
        Update: {
          amount?: number | null
          created_at?: string
          description?: string
          fee_structure_id?: string | null
          id?: string
          invoice_id?: string
          quantity?: number | null
          tenant_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_fee_structure_id_fkey"
            columns: ["fee_structure_id"]
            isOneToOne: false
            referencedRelation: "fee_structures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          academic_year_id: string
          amount_paid: number | null
          balance: number | null
          created_at: string
          created_by: string
          currency: string | null
          discount_amount: number | null
          due_date: string
          id: string
          invoice_number: string
          issue_date: string
          issued_date: string | null
          notes: string | null
          organization_id: string | null
          status: string
          student_id: string
          subtotal: number
          tenant_id: string
          term_id: string | null
          total_amount: number
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          amount_paid?: number | null
          balance?: number | null
          created_at?: string
          created_by: string
          currency?: string | null
          discount_amount?: number | null
          due_date: string
          id?: string
          invoice_number: string
          issue_date: string
          issued_date?: string | null
          notes?: string | null
          organization_id?: string | null
          status?: string
          student_id: string
          subtotal?: number
          tenant_id: string
          term_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          amount_paid?: number | null
          balance?: number | null
          created_at?: string
          created_by?: string
          currency?: string | null
          discount_amount?: number | null
          due_date?: string
          id?: string
          invoice_number?: string
          issue_date?: string
          issued_date?: string | null
          notes?: string | null
          organization_id?: string | null
          status?: string
          student_id?: string
          subtotal?: number
          tenant_id?: string
          term_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      it_devices: {
        Row: {
          asset_tag: string | null
          assigned_to: string | null
          assigned_user_id: string | null
          created_at: string
          id: string
          ip_address: string | null
          location: string | null
          mac_address: string | null
          make: string | null
          model: string | null
          name: string
          notes: string | null
          organization_id: string | null
          os: string | null
          purchase_date: string | null
          serial_number: string | null
          status: string | null
          tenant_id: string
          type: string
          updated_at: string
          warranty_expiry: string | null
        }
        Insert: {
          asset_tag?: string | null
          assigned_to?: string | null
          assigned_user_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          location?: string | null
          mac_address?: string | null
          make?: string | null
          model?: string | null
          name: string
          notes?: string | null
          organization_id?: string | null
          os?: string | null
          purchase_date?: string | null
          serial_number?: string | null
          status?: string | null
          tenant_id: string
          type: string
          updated_at?: string
          warranty_expiry?: string | null
        }
        Update: {
          asset_tag?: string | null
          assigned_to?: string | null
          assigned_user_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          location?: string | null
          mac_address?: string | null
          make?: string | null
          model?: string | null
          name?: string
          notes?: string | null
          organization_id?: string | null
          os?: string | null
          purchase_date?: string | null
          serial_number?: string | null
          status?: string | null
          tenant_id?: string
          type?: string
          updated_at?: string
          warranty_expiry?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "it_devices_assigned_user_id_fkey"
            columns: ["assigned_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "it_devices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "it_devices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      it_tickets: {
        Row: {
          assigned_to: string | null
          category: string
          created_at: string
          description: string | null
          first_response_at: string | null
          id: string
          organization_id: string | null
          priority: string | null
          requested_by: string | null
          requester_id: string | null
          resolution: string | null
          resolved_at: string | null
          status: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          category: string
          created_at?: string
          description?: string | null
          first_response_at?: string | null
          id?: string
          organization_id?: string | null
          priority?: string | null
          requested_by?: string | null
          requester_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          status?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          description?: string | null
          first_response_at?: string | null
          id?: string
          organization_id?: string | null
          priority?: string | null
          requested_by?: string | null
          requester_id?: string | null
          resolution?: string | null
          resolved_at?: string | null
          status?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "it_tickets_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "it_tickets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "it_tickets_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "it_tickets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      jss_practical_assessments: {
        Row: {
          assessment_date: string
          assessment_name: string
          class_id: string | null
          created_at: string | null
          created_by: string
          description: string | null
          id: string
          max_score: number
          rubric: Json | null
          skills_assessed: string[] | null
          subject: string
          tenant_id: string
        }
        Insert: {
          assessment_date: string
          assessment_name: string
          class_id?: string | null
          created_at?: string | null
          created_by: string
          description?: string | null
          id?: string
          max_score: number
          rubric?: Json | null
          skills_assessed?: string[] | null
          subject: string
          tenant_id: string
        }
        Update: {
          assessment_date?: string
          assessment_name?: string
          class_id?: string | null
          created_at?: string | null
          created_by?: string
          description?: string | null
          id?: string
          max_score?: number
          rubric?: Json | null
          skills_assessed?: string[] | null
          subject?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jss_practical_assessments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jss_practical_assessments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jss_practical_assessments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "jss_practical_assessments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      jss_practical_scores: {
        Row: {
          assessment_id: string
          graded_at: string | null
          graded_by: string
          id: string
          score: number | null
          skill_breakdown: Json | null
          student_id: string
          teacher_comments: string | null
          tenant_id: string
        }
        Insert: {
          assessment_id: string
          graded_at?: string | null
          graded_by: string
          id?: string
          score?: number | null
          skill_breakdown?: Json | null
          student_id: string
          teacher_comments?: string | null
          tenant_id: string
        }
        Update: {
          assessment_id?: string
          graded_at?: string | null
          graded_by?: string
          id?: string
          score?: number | null
          skill_breakdown?: Json | null
          student_id?: string
          teacher_comments?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jss_practical_scores_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "jss_practical_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jss_practical_scores_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jss_practical_scores_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "jss_practical_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jss_practical_scores_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      kcpe_prep_modules: {
        Row: {
          content: Json | null
          created_at: string | null
          difficulty_level: string | null
          id: string
          is_active: boolean | null
          practice_questions: Json | null
          sequence_order: number | null
          subject: string
          subtopic: string | null
          tenant_id: string
          topic: string
        }
        Insert: {
          content?: Json | null
          created_at?: string | null
          difficulty_level?: string | null
          id?: string
          is_active?: boolean | null
          practice_questions?: Json | null
          sequence_order?: number | null
          subject: string
          subtopic?: string | null
          tenant_id: string
          topic: string
        }
        Update: {
          content?: Json | null
          created_at?: string | null
          difficulty_level?: string | null
          id?: string
          is_active?: boolean | null
          practice_questions?: Json | null
          sequence_order?: number | null
          subject?: string
          subtopic?: string | null
          tenant_id?: string
          topic?: string
        }
        Relationships: [
          {
            foreignKeyName: "kcpe_prep_modules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      kcpe_student_progress: {
        Row: {
          attempts: number | null
          completed_at: string | null
          created_at: string | null
          id: string
          last_accessed: string | null
          module_id: string
          score: number | null
          status: string | null
          student_id: string
          tenant_id: string
          time_spent_minutes: number | null
        }
        Insert: {
          attempts?: number | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          last_accessed?: string | null
          module_id: string
          score?: number | null
          status?: string | null
          student_id: string
          tenant_id: string
          time_spent_minutes?: number | null
        }
        Update: {
          attempts?: number | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          last_accessed?: string | null
          module_id?: string
          score?: number | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          time_spent_minutes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "kcpe_student_progress_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "kcpe_prep_modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kcpe_student_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kcpe_student_progress_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      kitchen_inventory: {
        Row: {
          category: string
          created_at: string
          expiry_date: string | null
          id: string
          name: string
          notes: string | null
          organization_id: string | null
          quantity: number
          reorder_level: number | null
          storage_location: string | null
          supplier: string | null
          tenant_id: string
          unit: string
          unit_cost: number | null
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          name: string
          notes?: string | null
          organization_id?: string | null
          quantity?: number
          reorder_level?: number | null
          storage_location?: string | null
          supplier?: string | null
          tenant_id: string
          unit: string
          unit_cost?: number | null
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          name?: string
          notes?: string | null
          organization_id?: string | null
          quantity?: number
          reorder_level?: number | null
          storage_location?: string | null
          supplier?: string | null
          tenant_id?: string
          unit?: string
          unit_cost?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kitchen_inventory_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kitchen_inventory_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_chemicals: {
        Row: {
          category: string | null
          created_at: string
          expiry_date: string | null
          formula: string | null
          hazard_class: string | null
          id: string
          location: string | null
          msds_available: boolean | null
          name: string
          notes: string | null
          organization_id: string | null
          quantity: number
          storage_requirements: string | null
          tenant_id: string
          unit: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          expiry_date?: string | null
          formula?: string | null
          hazard_class?: string | null
          id?: string
          location?: string | null
          msds_available?: boolean | null
          name: string
          notes?: string | null
          organization_id?: string | null
          quantity?: number
          storage_requirements?: string | null
          tenant_id: string
          unit?: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          expiry_date?: string | null
          formula?: string | null
          hazard_class?: string | null
          id?: string
          location?: string | null
          msds_available?: boolean | null
          name?: string
          notes?: string | null
          organization_id?: string | null
          quantity?: number
          storage_requirements?: string | null
          tenant_id?: string
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_chemicals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_chemicals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_equipment: {
        Row: {
          asset_code: string
          category: string | null
          created_at: string
          id: string
          last_maintenance: string | null
          location: string | null
          name: string
          next_maintenance_due: string | null
          notes: string | null
          organization_id: string | null
          purchase_date: string | null
          purchase_price: number | null
          status: string | null
          tenant_id: string
          updated_at: string
          warranty_expiry: string | null
        }
        Insert: {
          asset_code: string
          category?: string | null
          created_at?: string
          id?: string
          last_maintenance?: string | null
          location?: string | null
          name: string
          next_maintenance_due?: string | null
          notes?: string | null
          organization_id?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          status?: string | null
          tenant_id: string
          updated_at?: string
          warranty_expiry?: string | null
        }
        Update: {
          asset_code?: string
          category?: string | null
          created_at?: string
          id?: string
          last_maintenance?: string | null
          location?: string | null
          name?: string
          next_maintenance_due?: string | null
          notes?: string | null
          organization_id?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          status?: string | null
          tenant_id?: string
          updated_at?: string
          warranty_expiry?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lab_equipment_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_equipment_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_maintenance: {
        Row: {
          completed_at: string | null
          cost: number | null
          created_at: string
          description: string | null
          equipment_id: string
          id: string
          notes: string | null
          performed_by: string | null
          scheduled_date: string
          status: string | null
          tenant_id: string
          type: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          cost?: number | null
          created_at?: string
          description?: string | null
          equipment_id: string
          id?: string
          notes?: string | null
          performed_by?: string | null
          scheduled_date: string
          status?: string | null
          tenant_id: string
          type: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          cost?: number | null
          created_at?: string
          description?: string | null
          equipment_id?: string
          id?: string
          notes?: string | null
          performed_by?: string | null
          scheduled_date?: string
          status?: string | null
          tenant_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_maintenance_equipment_id_fkey"
            columns: ["equipment_id"]
            isOneToOne: false
            referencedRelation: "lab_equipment"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_maintenance_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_materials: {
        Row: {
          class_id: string | null
          created_at: string | null
          description: string | null
          file_url: string | null
          id: string
          is_public: boolean | null
          material_type: string | null
          subject_id: string | null
          tenant_id: string
          title: string
          updated_at: string | null
          uploaded_by: string | null
        }
        Insert: {
          class_id?: string | null
          created_at?: string | null
          description?: string | null
          file_url?: string | null
          id?: string
          is_public?: boolean | null
          material_type?: string | null
          subject_id?: string | null
          tenant_id: string
          title: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Update: {
          class_id?: string | null
          created_at?: string | null
          description?: string | null
          file_url?: string | null
          id?: string
          is_public?: boolean | null
          material_type?: string | null
          subject_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_materials_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_materials_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_materials_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_materials_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learning_materials_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
        ]
      }
      leave_balances: {
        Row: {
          academic_year_id: string | null
          carry_forward_days: number | null
          created_at: string | null
          id: string
          leave_type: string
          pending_days: number | null
          staff_id: string
          tenant_id: string
          total_days: number
          updated_at: string | null
          used_days: number | null
        }
        Insert: {
          academic_year_id?: string | null
          carry_forward_days?: number | null
          created_at?: string | null
          id?: string
          leave_type: string
          pending_days?: number | null
          staff_id: string
          tenant_id: string
          total_days: number
          updated_at?: string | null
          used_days?: number | null
        }
        Update: {
          academic_year_id?: string | null
          carry_forward_days?: number | null
          created_at?: string | null
          id?: string
          leave_type?: string
          pending_days?: number | null
          staff_id?: string
          tenant_id?: string
          total_days?: number
          updated_at?: string | null
          used_days?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "leave_balances_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_balances_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_balances_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      library_books: {
        Row: {
          author: string | null
          available_copies: number
          category: string
          condition: string | null
          cover_image_url: string | null
          created_at: string
          edition: string | null
          id: string
          is_active: boolean
          isbn: string | null
          language: string
          notes: string | null
          organization_id: string
          publication_year: number | null
          publisher: string | null
          purchase_date: string | null
          purchase_price: number | null
          shelf_location: string | null
          subject: string | null
          tenant_id: string
          title: string
          total_copies: number
          updated_at: string
        }
        Insert: {
          author?: string | null
          available_copies?: number
          category: string
          condition?: string | null
          cover_image_url?: string | null
          created_at?: string
          edition?: string | null
          id?: string
          is_active?: boolean
          isbn?: string | null
          language?: string
          notes?: string | null
          organization_id: string
          publication_year?: number | null
          publisher?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          shelf_location?: string | null
          subject?: string | null
          tenant_id: string
          title: string
          total_copies?: number
          updated_at?: string
        }
        Update: {
          author?: string | null
          available_copies?: number
          category?: string
          condition?: string | null
          cover_image_url?: string | null
          created_at?: string
          edition?: string | null
          id?: string
          is_active?: boolean
          isbn?: string | null
          language?: string
          notes?: string | null
          organization_id?: string
          publication_year?: number | null
          publisher?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          shelf_location?: string | null
          subject?: string | null
          tenant_id?: string
          title?: string
          total_copies?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_books_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_books_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      library_borrowings: {
        Row: {
          book_id: string
          borrowed_date: string
          borrower_id: string
          borrower_type: string
          condition_at_return: string | null
          created_at: string
          due_date: string
          fine_amount: number | null
          fine_paid: boolean
          id: string
          issued_by: string
          notes: string | null
          returned_date: string | null
          returned_to: string | null
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          book_id: string
          borrowed_date: string
          borrower_id: string
          borrower_type: string
          condition_at_return?: string | null
          created_at?: string
          due_date: string
          fine_amount?: number | null
          fine_paid?: boolean
          id?: string
          issued_by: string
          notes?: string | null
          returned_date?: string | null
          returned_to?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          book_id?: string
          borrowed_date?: string
          borrower_id?: string
          borrower_type?: string
          condition_at_return?: string | null
          created_at?: string
          due_date?: string
          fine_amount?: number | null
          fine_paid?: boolean
          id?: string
          issued_by?: string
          notes?: string | null
          returned_date?: string | null
          returned_to?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_borrowings_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_borrowings_issued_by_fkey"
            columns: ["issued_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_borrowings_returned_to_fkey"
            columns: ["returned_to"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_borrowings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      library_fines: {
        Row: {
          amount: number
          borrowing_id: string
          created_at: string
          days_overdue: number | null
          fine_type: string
          id: string
          notes: string | null
          paid_date: string | null
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string
          waived_by: string | null
          waived_reason: string | null
        }
        Insert: {
          amount: number
          borrowing_id: string
          created_at?: string
          days_overdue?: number | null
          fine_type: string
          id?: string
          notes?: string | null
          paid_date?: string | null
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
          waived_by?: string | null
          waived_reason?: string | null
        }
        Update: {
          amount?: number
          borrowing_id?: string
          created_at?: string
          days_overdue?: number | null
          fine_type?: string
          id?: string
          notes?: string | null
          paid_date?: string | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
          waived_by?: string | null
          waived_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "library_fines_borrowing_id_fkey"
            columns: ["borrowing_id"]
            isOneToOne: false
            referencedRelation: "library_borrowings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_fines_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_fines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_fines_waived_by_fkey"
            columns: ["waived_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      library_reservations: {
        Row: {
          book_id: string
          created_at: string
          expiry_date: string
          fulfilled_date: string | null
          id: string
          notes: string | null
          reservation_date: string
          staff_id: string | null
          status: string | null
          student_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          book_id: string
          created_at?: string
          expiry_date: string
          fulfilled_date?: string | null
          id?: string
          notes?: string | null
          reservation_date?: string
          staff_id?: string | null
          status?: string | null
          student_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          book_id?: string
          created_at?: string
          expiry_date?: string
          fulfilled_date?: string | null
          id?: string
          notes?: string | null
          reservation_date?: string
          staff_id?: string | null
          status?: string | null
          student_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_reservations_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_reservations_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_reservations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_reservations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      library_transactions: {
        Row: {
          book_id: string | null
          created_at: string | null
          details: Json | null
          id: string
          tenant_id: string
          transaction_date: string | null
          transaction_type: string
          user_id: string | null
        }
        Insert: {
          book_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          tenant_id: string
          transaction_date?: string | null
          transaction_type: string
          user_id?: string | null
        }
        Update: {
          book_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          tenant_id?: string
          transaction_date?: string | null
          transaction_type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "library_transactions_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_transactions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "library_transactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
        ]
      }
      lms_assignments: {
        Row: {
          allow_late_submission: boolean | null
          class_id: string | null
          course_id: string | null
          course_offering_id: string | null
          created_at: string
          created_by: string
          description: string
          due_date: string | null
          id: string
          instructions: string | null
          is_published: boolean
          late_penalty_percent: number | null
          max_score: number | null
          subject_id: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          allow_late_submission?: boolean | null
          class_id?: string | null
          course_id?: string | null
          course_offering_id?: string | null
          created_at?: string
          created_by: string
          description: string
          due_date?: string | null
          id?: string
          instructions?: string | null
          is_published?: boolean
          late_penalty_percent?: number | null
          max_score?: number | null
          subject_id?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          allow_late_submission?: boolean | null
          class_id?: string | null
          course_id?: string | null
          course_offering_id?: string | null
          created_at?: string
          created_by?: string
          description?: string
          due_date?: string | null
          id?: string
          instructions?: string | null
          is_published?: boolean
          late_penalty_percent?: number | null
          max_score?: number | null
          subject_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_assignments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_assignments_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_assignments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      logbook_entries: {
        Row: {
          arrival_time: string | null
          challenges_faced: string | null
          created_at: string | null
          day_of_week: string | null
          departure_time: string | null
          documents: Json | null
          entry_date: string
          hours_worked: number | null
          id: string
          instructor_comments: string | null
          instructor_verified: boolean | null
          instructor_verified_at: string | null
          observations: string | null
          photos: Json | null
          placement_id: string
          skills_learned: string | null
          status: string | null
          student_id: string
          supervisor_comments: string | null
          supervisor_verified: boolean | null
          supervisor_verified_at: string | null
          tasks_performed: string
          tenant_id: string
          updated_at: string | null
          week_number: number | null
        }
        Insert: {
          arrival_time?: string | null
          challenges_faced?: string | null
          created_at?: string | null
          day_of_week?: string | null
          departure_time?: string | null
          documents?: Json | null
          entry_date: string
          hours_worked?: number | null
          id?: string
          instructor_comments?: string | null
          instructor_verified?: boolean | null
          instructor_verified_at?: string | null
          observations?: string | null
          photos?: Json | null
          placement_id: string
          skills_learned?: string | null
          status?: string | null
          student_id: string
          supervisor_comments?: string | null
          supervisor_verified?: boolean | null
          supervisor_verified_at?: string | null
          tasks_performed: string
          tenant_id: string
          updated_at?: string | null
          week_number?: number | null
        }
        Update: {
          arrival_time?: string | null
          challenges_faced?: string | null
          created_at?: string | null
          day_of_week?: string | null
          departure_time?: string | null
          documents?: Json | null
          entry_date?: string
          hours_worked?: number | null
          id?: string
          instructor_comments?: string | null
          instructor_verified?: boolean | null
          instructor_verified_at?: string | null
          observations?: string | null
          photos?: Json | null
          placement_id?: string
          skills_learned?: string | null
          status?: string | null
          student_id?: string
          supervisor_comments?: string | null
          supervisor_verified?: boolean | null
          supervisor_verified_at?: string | null
          tasks_performed?: string
          tenant_id?: string
          updated_at?: string | null
          week_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "logbook_entries_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "attachment_placements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "logbook_entries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "logbook_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_requests: {
        Row: {
          actual_cost: number | null
          assigned_to: string | null
          category: string
          completed_at: string | null
          created_at: string
          description: string | null
          estimated_cost: number | null
          facility_id: string | null
          id: string
          location: string | null
          notes: string | null
          organization_id: string | null
          priority: string | null
          reported_by: string | null
          started_at: string | null
          status: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          actual_cost?: number | null
          assigned_to?: string | null
          category: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          estimated_cost?: number | null
          facility_id?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          organization_id?: string | null
          priority?: string | null
          reported_by?: string | null
          started_at?: string | null
          status?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          actual_cost?: number | null
          assigned_to?: string | null
          category?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          estimated_cost?: number | null
          facility_id?: string | null
          id?: string
          location?: string | null
          notes?: string | null
          organization_id?: string | null
          priority?: string | null
          reported_by?: string | null
          started_at?: string | null
          status?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_requests_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_requests_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_requests_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_plans: {
        Row: {
          actual_servings: number | null
          created_at: string
          created_by: string | null
          date: string
          dessert: string | null
          dietary_notes: string | null
          estimated_servings: number | null
          id: string
          main_course: string
          meal_type: string
          organization_id: string | null
          sides: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          actual_servings?: number | null
          created_at?: string
          created_by?: string | null
          date: string
          dessert?: string | null
          dietary_notes?: string | null
          estimated_servings?: number | null
          id?: string
          main_course: string
          meal_type: string
          organization_id?: string | null
          sides?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          actual_servings?: number | null
          created_at?: string
          created_by?: string | null
          date?: string
          dessert?: string | null
          dietary_notes?: string | null
          estimated_servings?: number | null
          id?: string
          main_course?: string
          meal_type?: string
          organization_id?: string | null
          sides?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "meal_plans_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_plans_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mean_score_cache: {
        Row: {
          academic_year_id: string | null
          calculated_at: string | null
          entity_id: string
          entity_type: string
          id: string
          mean_score: number
          sample_size: number
          subject_id: string | null
          tenant_id: string
          term_id: string | null
        }
        Insert: {
          academic_year_id?: string | null
          calculated_at?: string | null
          entity_id: string
          entity_type: string
          id?: string
          mean_score: number
          sample_size: number
          subject_id?: string | null
          tenant_id: string
          term_id?: string | null
        }
        Update: {
          academic_year_id?: string | null
          calculated_at?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          mean_score?: number
          sample_size?: number
          subject_id?: string | null
          tenant_id?: string
          term_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mean_score_cache_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mean_score_cache_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mean_score_cache_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mean_score_cache_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      medical_records: {
        Row: {
          blood_group: string | null
          created_at: string | null
          current_medications: string | null
          disabilities: string | null
          emergency_medical_contact: string | null
          genotype: string | null
          id: string
          insurance_policy_number: string | null
          insurance_provider: string | null
          known_allergies: string | null
          medical_conditions: string | null
          special_dietary_requirements: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          blood_group?: string | null
          created_at?: string | null
          current_medications?: string | null
          disabilities?: string | null
          emergency_medical_contact?: string | null
          genotype?: string | null
          id?: string
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          known_allergies?: string | null
          medical_conditions?: string | null
          special_dietary_requirements?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          blood_group?: string | null
          created_at?: string | null
          current_medications?: string | null
          disabilities?: string | null
          emergency_medical_contact?: string | null
          genotype?: string | null
          id?: string
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          known_allergies?: string | null
          medical_conditions?: string | null
          special_dietary_requirements?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "medical_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mess_bills: {
        Row: {
          amount_paid: number | null
          billing_period_end: string
          billing_period_start: string
          created_at: string
          due_date: string | null
          hostel_allocation_id: string
          id: string
          meal_plan_type: string | null
          meals_consumed: number | null
          notes: string | null
          payment_status: string | null
          tenant_id: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          amount_paid?: number | null
          billing_period_end: string
          billing_period_start: string
          created_at?: string
          due_date?: string | null
          hostel_allocation_id: string
          id?: string
          meal_plan_type?: string | null
          meals_consumed?: number | null
          notes?: string | null
          payment_status?: string | null
          tenant_id: string
          total_amount: number
          updated_at?: string
        }
        Update: {
          amount_paid?: number | null
          billing_period_end?: string
          billing_period_start?: string
          created_at?: string
          due_date?: string | null
          hostel_allocation_id?: string
          id?: string
          meal_plan_type?: string | null
          meals_consumed?: number | null
          notes?: string | null
          payment_status?: string | null
          tenant_id?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mess_bills_hostel_allocation_id_fkey"
            columns: ["hostel_allocation_id"]
            isOneToOne: false
            referencedRelation: "hostel_allocations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mess_bills_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      message_approvals: {
        Row: {
          created_at: string | null
          expires_at: string | null
          id: string
          message_id: string | null
          rejection_reason: string | null
          requested_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_id: string | null
          reviewer_role: string | null
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          message_id?: string | null
          rejection_reason?: string | null
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_id?: string | null
          reviewer_role?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          message_id?: string | null
          rejection_reason?: string | null
          requested_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_id?: string | null
          reviewer_role?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_approvals_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "communication_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_approvals_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_approvals_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_approvals_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_approvals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      message_channels: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          settings: Json | null
          tenant_id: string
          type: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          settings?: Json | null
          tenant_id: string
          type?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          settings?: Json | null
          tenant_id?: string
          type?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "message_channels_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      message_deliveries: {
        Row: {
          channel_id: string | null
          created_at: string | null
          delivered_at: string | null
          error_message: string | null
          id: string
          message_id: string | null
          recipient_address: string | null
          recipient_id: string | null
          sent_at: string | null
          status: string | null
          tenant_id: string
        }
        Insert: {
          channel_id?: string | null
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          message_id?: string | null
          recipient_address?: string | null
          recipient_id?: string | null
          sent_at?: string | null
          status?: string | null
          tenant_id: string
        }
        Update: {
          channel_id?: string | null
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          message_id?: string | null
          recipient_address?: string | null
          recipient_id?: string | null
          sent_at?: string | null
          status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_deliveries_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "message_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_deliveries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      message_opt_ins: {
        Row: {
          channel: string
          created_at: string | null
          id: string
          is_opted_in: boolean | null
          opted_in_at: string | null
          opted_out_at: string | null
          tenant_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          channel: string
          created_at?: string | null
          id?: string
          is_opted_in?: boolean | null
          opted_in_at?: string | null
          opted_out_at?: string | null
          tenant_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          channel?: string
          created_at?: string | null
          id?: string
          is_opted_in?: boolean | null
          opted_in_at?: string | null
          opted_out_at?: string | null
          tenant_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_opt_ins_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      message_recipients: {
        Row: {
          created_at: string
          deleted_at: string | null
          id: string
          message_id: string
          read_at: string | null
          recipient_id: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          message_id: string
          read_at?: string | null
          recipient_id: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          id?: string
          message_id?: string
          read_at?: string | null
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_recipients_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_recipients_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          body: string
          category: string
          channel: string[]
          created_at: string | null
          id: string
          is_active: boolean | null
          is_default: boolean | null
          language: string | null
          name: string
          subject: string | null
          tenant_id: string
          updated_at: string | null
          variables: string[]
        }
        Insert: {
          body: string
          category: string
          channel: string[]
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          language?: string | null
          name: string
          subject?: string | null
          tenant_id: string
          updated_at?: string | null
          variables: string[]
        }
        Update: {
          body?: string
          category?: string
          channel?: string[]
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          language?: string | null
          name?: string
          subject?: string | null
          tenant_id?: string
          updated_at?: string | null
          variables?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          parent_message_id: string | null
          sender_id: string
          sent_at: string
          subject: string
          tenant_id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          parent_message_id?: string | null
          sender_id: string
          sent_at: string
          subject: string
          tenant_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          parent_message_id?: string | null
          sender_id?: string
          sent_at?: string
          subject?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_parent_message_id_fkey"
            columns: ["parent_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mfa_settings: {
        Row: {
          backup_codes_hash: string | null
          created_at: string | null
          id: string
          is_enabled: boolean | null
          is_primary: boolean | null
          last_used_at: string | null
          method: string
          phone_number: string | null
          secret_encrypted: string | null
          tenant_id: string
          updated_at: string | null
          user_id: string
          verified_at: string | null
        }
        Insert: {
          backup_codes_hash?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          is_primary?: boolean | null
          last_used_at?: string | null
          method: string
          phone_number?: string | null
          secret_encrypted?: string | null
          tenant_id: string
          updated_at?: string | null
          user_id: string
          verified_at?: string | null
        }
        Update: {
          backup_codes_hash?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          is_primary?: boolean | null
          last_used_at?: string | null
          method?: string
          phone_number?: string | null
          secret_encrypted?: string | null
          tenant_id?: string
          updated_at?: string | null
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mfa_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mpesa_settings: {
        Row: {
          consumer_key: string
          consumer_secret: string
          created_at: string | null
          environment: string | null
          id: string
          passkey: string | null
          shortcode: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          consumer_key: string
          consumer_secret: string
          created_at?: string | null
          environment?: string | null
          id?: string
          passkey?: string | null
          shortcode?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          consumer_key?: string
          consumer_secret?: string
          created_at?: string | null
          environment?: string | null
          id?: string
          passkey?: string | null
          shortcode?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mpesa_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mtn_settings: {
        Row: {
          api_key_encrypted: string | null
          api_user_id: string | null
          callback_url: string | null
          created_at: string | null
          environment: string | null
          id: string
          is_active: boolean | null
          subscription_key: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          api_key_encrypted?: string | null
          api_user_id?: string | null
          callback_url?: string | null
          created_at?: string | null
          environment?: string | null
          id?: string
          is_active?: boolean | null
          subscription_key?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          api_key_encrypted?: string | null
          api_user_id?: string | null
          callback_url?: string | null
          created_at?: string | null
          environment?: string | null
          id?: string
          is_active?: boolean | null
          subscription_key?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mtn_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      nap_logs: {
        Row: {
          created_at: string
          duration_minutes: number | null
          id: string
          log_date: string
          nap_end: string | null
          nap_start: string
          notes: string | null
          quality: string | null
          recorded_by: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string
          duration_minutes?: number | null
          id?: string
          log_date: string
          nap_end?: string | null
          nap_start: string
          notes?: string | null
          quality?: string | null
          recorded_by?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string
          duration_minutes?: number | null
          id?: string
          log_date?: string
          nap_end?: string | null
          nap_start?: string
          notes?: string | null
          quality?: string | null
          recorded_by?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nap_logs_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nap_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nap_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          announcement_notifications: boolean | null
          attendance_notifications: boolean | null
          created_at: string | null
          email_enabled: boolean | null
          fee_notifications: boolean | null
          grade_notifications: boolean | null
          id: string
          push_enabled: boolean | null
          sms_enabled: boolean | null
          updated_at: string | null
          user_id: string
          whatsapp_enabled: boolean | null
        }
        Insert: {
          announcement_notifications?: boolean | null
          attendance_notifications?: boolean | null
          created_at?: string | null
          email_enabled?: boolean | null
          fee_notifications?: boolean | null
          grade_notifications?: boolean | null
          id?: string
          push_enabled?: boolean | null
          sms_enabled?: boolean | null
          updated_at?: string | null
          user_id: string
          whatsapp_enabled?: boolean | null
        }
        Update: {
          announcement_notifications?: boolean | null
          attendance_notifications?: boolean | null
          created_at?: string | null
          email_enabled?: boolean | null
          fee_notifications?: boolean | null
          grade_notifications?: boolean | null
          id?: string
          push_enabled?: boolean | null
          sms_enabled?: boolean | null
          updated_at?: string | null
          user_id?: string
          whatsapp_enabled?: boolean | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string
          channel: string | null
          created_at: string
          error: string | null
          id: string
          link_url: string | null
          metadata: Json | null
          read_at: string | null
          recipient_id: string
          sent_at: string | null
          status: string | null
          subject: string
          template_id: string | null
          tenant_id: string | null
          type: string
        }
        Insert: {
          body: string
          channel?: string | null
          created_at?: string
          error?: string | null
          id?: string
          link_url?: string | null
          metadata?: Json | null
          read_at?: string | null
          recipient_id: string
          sent_at?: string | null
          status?: string | null
          subject: string
          template_id?: string | null
          tenant_id?: string | null
          type: string
        }
        Update: {
          body?: string
          channel?: string | null
          created_at?: string
          error?: string | null
          id?: string
          link_url?: string | null
          metadata?: Json | null
          read_at?: string | null
          recipient_id?: string
          sent_at?: string | null
          status?: string | null
          subject?: string
          template_id?: string | null
          tenant_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      offline_pack_downloads: {
        Row: {
          created_at: string | null
          device_id: string | null
          downloaded_at: string | null
          id: string
          last_synced_at: string | null
          pack_id: string
          sync_status: string | null
          tenant_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_id?: string | null
          downloaded_at?: string | null
          id?: string
          last_synced_at?: string | null
          pack_id: string
          sync_status?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_id?: string | null
          downloaded_at?: string | null
          id?: string
          last_synced_at?: string | null
          pack_id?: string
          sync_status?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "offline_pack_downloads_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "offline_packs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offline_pack_downloads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      offline_packs: {
        Row: {
          created_at: string | null
          data_size_bytes: number | null
          id: string
          is_current: boolean | null
          manifest: Json
          name: string
          pack_type: string
          tenant_id: string
          version: string
        }
        Insert: {
          created_at?: string | null
          data_size_bytes?: number | null
          id?: string
          is_current?: boolean | null
          manifest: Json
          name: string
          pack_type: string
          tenant_id: string
          version: string
        }
        Update: {
          created_at?: string | null
          data_size_bytes?: number | null
          id?: string
          is_current?: boolean | null
          manifest?: Json
          name?: string
          pack_type?: string
          tenant_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "offline_packs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_analytics: {
        Row: {
          completed_at: string | null
          created_at: string
          event_type: string
          id: string
          metadata: Json | null
          started_at: string | null
          step_name: string | null
          tenant_id: string
          time_spent_seconds: number | null
          user_id: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: Json | null
          started_at?: string | null
          step_name?: string | null
          tenant_id: string
          time_spent_seconds?: number | null
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          started_at?: string | null
          step_name?: string | null
          tenant_id?: string
          time_spent_seconds?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_analytics_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_state: {
        Row: {
          completed_at: string | null
          completed_steps: string[] | null
          correlation_id: string | null
          created_at: string | null
          current_step: number | null
          id: string
          last_updated_at: string | null
          metadata: Json | null
          persona: string
          skipped_steps: Json | null
          started_at: string | null
          tenant_id: string | null
          total_steps: number | null
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          completed_steps?: string[] | null
          correlation_id?: string | null
          created_at?: string | null
          current_step?: number | null
          id?: string
          last_updated_at?: string | null
          metadata?: Json | null
          persona: string
          skipped_steps?: Json | null
          started_at?: string | null
          tenant_id?: string | null
          total_steps?: number | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          completed_steps?: string[] | null
          correlation_id?: string | null
          created_at?: string | null
          current_step?: number | null
          id?: string
          last_updated_at?: string | null
          metadata?: Json | null
          persona?: string
          skipped_steps?: Json | null
          started_at?: string | null
          tenant_id?: string | null
          total_steps?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_state_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      online_quizzes: {
        Row: {
          attempts_allowed: number | null
          available_from: string
          available_until: string
          class_id: string | null
          course_offering_id: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_published: boolean | null
          organization_id: string
          passing_marks: number | null
          quiz_type: string | null
          randomize_questions: boolean | null
          show_correct_answers: boolean | null
          subject_id: string | null
          tenant_id: string
          time_limit_minutes: number | null
          title: string
          total_marks: number
          updated_at: string
        }
        Insert: {
          attempts_allowed?: number | null
          available_from: string
          available_until: string
          class_id?: string | null
          course_offering_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_published?: boolean | null
          organization_id: string
          passing_marks?: number | null
          quiz_type?: string | null
          randomize_questions?: boolean | null
          show_correct_answers?: boolean | null
          subject_id?: string | null
          tenant_id: string
          time_limit_minutes?: number | null
          title: string
          total_marks: number
          updated_at?: string
        }
        Update: {
          attempts_allowed?: number | null
          available_from?: string
          available_until?: string
          class_id?: string | null
          course_offering_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_published?: boolean | null
          organization_id?: string
          passing_marks?: number | null
          quiz_type?: string | null
          randomize_questions?: boolean | null
          show_correct_answers?: boolean | null
          subject_id?: string | null
          tenant_id?: string
          time_limit_minutes?: number | null
          title?: string
          total_marks?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "online_quizzes_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_quizzes_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_quizzes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_quizzes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_quizzes_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_quizzes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      org_users: {
        Row: {
          created_at: string | null
          organization_id: string
          status: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          organization_id: string
          status?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          organization_id?: string
          status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      organization_billing_contacts: {
        Row: {
          contact_name: string
          created_at: string | null
          email: string
          id: string
          is_primary: boolean | null
          organization_id: string
          phone: string | null
          updated_at: string | null
        }
        Insert: {
          contact_name: string
          created_at?: string | null
          email: string
          id?: string
          is_primary?: boolean | null
          organization_id: string
          phone?: string | null
          updated_at?: string | null
        }
        Update: {
          contact_name?: string
          created_at?: string | null
          email?: string
          id?: string
          is_primary?: boolean | null
          organization_id?: string
          phone?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_billing_contacts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_institutions: {
        Row: {
          created_at: string | null
          id: string
          institution_type: string | null
          is_active: boolean | null
          joined_at: string | null
          organization_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          institution_type?: string | null
          is_active?: boolean | null
          joined_at?: string | null
          organization_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          institution_type?: string | null
          is_active?: boolean | null
          joined_at?: string | null
          organization_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_institutions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_institutions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          address: string | null
          city: string | null
          code: string | null
          created_at: string
          email: string | null
          established_year: number | null
          id: string
          is_active: boolean | null
          name: string
          parent_organization_id: string | null
          phone: string | null
          postal_code: string | null
          principal_name: string | null
          settings: Json | null
          tenant_id: string
          type: string
          updated_at: string
          website: string | null
        }
        Insert: {
          address?: string | null
          city?: string | null
          code?: string | null
          created_at?: string
          email?: string | null
          established_year?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          parent_organization_id?: string | null
          phone?: string | null
          postal_code?: string | null
          principal_name?: string | null
          settings?: Json | null
          tenant_id: string
          type: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          code?: string | null
          created_at?: string
          email?: string | null
          established_year?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          parent_organization_id?: string | null
          phone?: string | null
          postal_code?: string | null
          principal_name?: string | null
          settings?: Json | null
          tenant_id?: string
          type?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organizations_parent_organization_id_fkey"
            columns: ["parent_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      otp_codes: {
        Row: {
          code: string
          created_at: string | null
          expires_at: string
          id: string
          purpose: string
          used_at: string | null
          user_id: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          expires_at: string
          id?: string
          purpose: string
          used_at?: string | null
          user_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          purpose?: string
          used_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "otp_codes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "otp_codes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
        ]
      }
      parent_student_links: {
        Row: {
          can_pickup: boolean | null
          created_at: string | null
          id: string
          is_emergency_contact: boolean | null
          is_primary: boolean | null
          parent_id: string
          receives_financial: boolean | null
          receives_reports: boolean | null
          relationship: string
          student_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          can_pickup?: boolean | null
          created_at?: string | null
          id?: string
          is_emergency_contact?: boolean | null
          is_primary?: boolean | null
          parent_id: string
          receives_financial?: boolean | null
          receives_reports?: boolean | null
          relationship: string
          student_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          can_pickup?: boolean | null
          created_at?: string | null
          id?: string
          is_emergency_contact?: boolean | null
          is_primary?: boolean | null
          parent_id?: string
          receives_financial?: boolean | null
          receives_reports?: boolean | null
          relationship?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parent_student_links_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_student_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_teacher_conversations: {
        Row: {
          created_at: string | null
          id: string
          last_message_at: string | null
          parent_id: string
          status: string | null
          student_id: string | null
          subject: string | null
          teacher_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          last_message_at?: string | null
          parent_id: string
          status?: string | null
          student_id?: string | null
          subject?: string | null
          teacher_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          last_message_at?: string | null
          parent_id?: string
          status?: string | null
          student_id?: string | null
          subject?: string | null
          teacher_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parent_teacher_conversations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_teacher_conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_verifications: {
        Row: {
          created_at: string | null
          expires_at: string | null
          id: string
          parent_id: string
          status: string | null
          student_id: string
          tenant_id: string
          verification_code: string | null
          verified_at: string | null
        }
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          parent_id: string
          status?: string | null
          student_id: string
          tenant_id: string
          verification_code?: string | null
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          parent_id?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          verification_code?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parent_verifications_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_verifications_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "parent_verifications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_verifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      parental_consents: {
        Row: {
          consent_type: string
          created_at: string | null
          granted: boolean
          granted_at: string | null
          id: string
          notes: string | null
          parent_id: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          consent_type: string
          created_at?: string | null
          granted: boolean
          granted_at?: string | null
          id?: string
          notes?: string | null
          parent_id?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          consent_type?: string
          created_at?: string | null
          granted?: boolean
          granted_at?: string | null
          id?: string
          notes?: string | null
          parent_id?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "parental_consents_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parental_consents_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "parental_consents_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parental_consents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_contacts: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          is_primary: boolean | null
          name: string
          partner_id: string
          phone: string | null
          role: string | null
          title: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          id?: string
          is_primary?: boolean | null
          name: string
          partner_id: string
          phone?: string | null
          role?: string | null
          title?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          is_primary?: boolean | null
          name?: string
          partner_id?: string
          phone?: string | null
          role?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_contacts_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "industry_partners"
            referencedColumns: ["id"]
          },
        ]
      }
      patrol_rounds: {
        Row: {
          checkpoints: Json | null
          completed_at: string | null
          created_at: string
          guard_id: string
          id: string
          issues_found: string | null
          route_name: string | null
          started_at: string
          status: string
          tenant_id: string
        }
        Insert: {
          checkpoints?: Json | null
          completed_at?: string | null
          created_at?: string
          guard_id: string
          id?: string
          issues_found?: string | null
          route_name?: string | null
          started_at?: string
          status?: string
          tenant_id: string
        }
        Update: {
          checkpoints?: Json | null
          completed_at?: string | null
          created_at?: string
          guard_id?: string
          id?: string
          issues_found?: string | null
          route_name?: string | null
          started_at?: string
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patrol_rounds_guard_id_fkey"
            columns: ["guard_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patrol_rounds_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_allocations: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_id: string
          payment_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          invoice_id: string
          payment_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          payment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_allocations_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_gateway_settings: {
        Row: {
          created_at: string | null
          gateway: string
          id: string
          is_active: boolean | null
          settings: Json
          tenant_id: string
          test_mode: boolean | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          gateway: string
          id?: string
          is_active?: boolean | null
          settings?: Json
          tenant_id: string
          test_mode?: boolean | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          gateway?: string
          id?: string
          is_active?: boolean | null
          settings?: Json
          tenant_id?: string
          test_mode?: boolean | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_gateway_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_gateways: {
        Row: {
          config_encrypted: string | null
          created_at: string | null
          environment: string | null
          id: string
          is_active: boolean | null
          is_default: boolean | null
          name: string
          provider: string
          supported_currencies: string[] | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          config_encrypted?: string | null
          created_at?: string | null
          environment?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          name: string
          provider: string
          supported_currencies?: string[] | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          config_encrypted?: string | null
          created_at?: string | null
          environment?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          name?: string
          provider?: string
          supported_currencies?: string[] | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_gateways_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_history: {
        Row: {
          action: string
          amount: number | null
          created_at: string | null
          id: string
          new_status: string | null
          notes: string | null
          old_status: string | null
          payment_id: string | null
          performed_by: string | null
          tenant_id: string
        }
        Insert: {
          action: string
          amount?: number | null
          created_at?: string | null
          id?: string
          new_status?: string | null
          notes?: string | null
          old_status?: string | null
          payment_id?: string | null
          performed_by?: string | null
          tenant_id: string
        }
        Update: {
          action?: string
          amount?: number | null
          created_at?: string | null
          id?: string
          new_status?: string | null
          notes?: string | null
          old_status?: string | null
          payment_id?: string | null
          performed_by?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_history_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_history_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_history_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "payment_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_installments: {
        Row: {
          amount: number
          created_at: string
          discount: number | null
          due_date: string
          id: string
          installment_number: number
          late_fee: number | null
          paid_amount: number
          paid_date: string | null
          payment_id: string | null
          payment_plan_id: string
          status: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          discount?: number | null
          due_date: string
          id?: string
          installment_number: number
          late_fee?: number | null
          paid_amount?: number
          paid_date?: string | null
          payment_id?: string | null
          payment_plan_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          discount?: number | null
          due_date?: string
          id?: string
          installment_number?: number
          late_fee?: number | null
          paid_amount?: number
          paid_date?: string | null
          payment_id?: string | null
          payment_plan_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_installments_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_installments_payment_plan_id_fkey"
            columns: ["payment_plan_id"]
            isOneToOne: false
            referencedRelation: "payment_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_plans: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          early_payment_discount: number | null
          end_date: string
          frequency: string
          id: string
          installments_count: number
          invoice_id: string | null
          late_fee_percentage: number | null
          start_date: string
          status: string
          student_id: string
          tenant_id: string
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          currency?: string
          early_payment_discount?: number | null
          end_date: string
          frequency: string
          id?: string
          installments_count: number
          invoice_id?: string | null
          late_fee_percentage?: number | null
          start_date: string
          status?: string
          student_id: string
          tenant_id: string
          total_amount: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          early_payment_discount?: number | null
          end_date?: string
          frequency?: string
          id?: string
          installments_count?: number
          invoice_id?: string | null
          late_fee_percentage?: number | null
          start_date?: string
          status?: string
          student_id?: string
          tenant_id?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_plans_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_plans_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount: number
          completed_at: string | null
          created_at: string | null
          currency: string | null
          error_message: string | null
          external_ref: string | null
          gateway_id: string | null
          id: string
          metadata: Json | null
          status: string | null
          tenant_id: string
          transaction_ref: string
          type: string
        }
        Insert: {
          amount: number
          completed_at?: string | null
          created_at?: string | null
          currency?: string | null
          error_message?: string | null
          external_ref?: string | null
          gateway_id?: string | null
          id?: string
          metadata?: Json | null
          status?: string | null
          tenant_id: string
          transaction_ref: string
          type: string
        }
        Update: {
          amount?: number
          completed_at?: string | null
          created_at?: string | null
          currency?: string | null
          error_message?: string | null
          external_ref?: string | null
          gateway_id?: string | null
          id?: string
          metadata?: Json | null
          status?: string | null
          tenant_id?: string
          transaction_ref?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_gateway_id_fkey"
            columns: ["gateway_id"]
            isOneToOne: false
            referencedRelation: "payment_gateways"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_transactions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string | null
          guardian_id: string | null
          id: string
          invoice_id: string | null
          metadata: Json | null
          notes: string | null
          organization_id: string | null
          payment_date: string
          payment_method: string
          payment_reference: string | null
          phone_number: string | null
          processed_by: string | null
          receipt_number: string
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string | null
          guardian_id?: string | null
          id?: string
          invoice_id?: string | null
          metadata?: Json | null
          notes?: string | null
          organization_id?: string | null
          payment_date: string
          payment_method: string
          payment_reference?: string | null
          phone_number?: string | null
          processed_by?: string | null
          receipt_number: string
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string | null
          guardian_id?: string | null
          id?: string
          invoice_id?: string | null
          metadata?: Json | null
          notes?: string | null
          organization_id?: string | null
          payment_date?: string
          payment_method?: string
          payment_reference?: string | null
          phone_number?: string | null
          processed_by?: string | null
          receipt_number?: string
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_processed_by_fkey"
            columns: ["processed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_parent_accounts: {
        Row: {
          activated_at: string | null
          activation_sent_at: string | null
          activation_token: string
          created_at: string
          email: string
          expires_at: string
          full_name: string | null
          id: string
          phone: string | null
          relationship_to_student: string | null
          student_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          activated_at?: string | null
          activation_sent_at?: string | null
          activation_token: string
          created_at?: string
          email: string
          expires_at: string
          full_name?: string | null
          id?: string
          phone?: string | null
          relationship_to_student?: string | null
          student_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          activation_sent_at?: string | null
          activation_token?: string
          created_at?: string
          email?: string
          expires_at?: string
          full_name?: string | null
          id?: string
          phone?: string | null
          relationship_to_student?: string | null
          student_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_parent_accounts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_parent_accounts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      performance_metrics: {
        Row: {
          context: Json | null
          id: string
          metric_name: string
          metric_type: string
          recorded_at: string | null
          tenant_id: string
          unit: string | null
          value: number
        }
        Insert: {
          context?: Json | null
          id?: string
          metric_name: string
          metric_type: string
          recorded_at?: string | null
          tenant_id: string
          unit?: string | null
          value: number
        }
        Update: {
          context?: Json | null
          id?: string
          metric_name?: string
          metric_type?: string
          recorded_at?: string | null
          tenant_id?: string
          unit?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "performance_metrics_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          action: string
          created_at: string
          description: string | null
          display_name: string
          id: string
          name: string
          resource: string
        }
        Insert: {
          action: string
          created_at?: string
          description?: string | null
          display_name: string
          id?: string
          name: string
          resource: string
        }
        Update: {
          action?: string
          created_at?: string
          description?: string | null
          display_name?: string
          id?: string
          name?: string
          resource?: string
        }
        Relationships: []
      }
      plan_catalog: {
        Row: {
          created_at: string | null
          display_name: string
          features: Json | null
          id: string
          is_active: boolean | null
          monthly_price_cents: number
          name: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          display_name: string
          features?: Json | null
          id?: string
          is_active?: boolean | null
          monthly_price_cents?: number
          name: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          display_name?: string
          features?: Json | null
          id?: string
          is_active?: boolean | null
          monthly_price_cents?: number
          name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      plan_definitions: {
        Row: {
          created_at: string
          description: string | null
          features: Json | null
          id: string
          limits: Json | null
          metadata: Json | null
          monthly_price: number
          name: string
          status: string
          tier: string
          updated_at: string
          version: number
          yearly_price: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          features?: Json | null
          id?: string
          limits?: Json | null
          metadata?: Json | null
          monthly_price?: number
          name: string
          status?: string
          tier: string
          updated_at?: string
          version?: number
          yearly_price?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          features?: Json | null
          id?: string
          limits?: Json | null
          metadata?: Json | null
          monthly_price?: number
          name?: string
          status?: string
          tier?: string
          updated_at?: string
          version?: number
          yearly_price?: number
        }
        Relationships: []
      }
      plan_entitlements: {
        Row: {
          created_at: string
          description: string | null
          feature_key: string
          id: string
          is_enabled: boolean
          limit_value: number | null
          plan_tier: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          feature_key: string
          id?: string
          is_enabled?: boolean
          limit_value?: number | null
          plan_tier: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          feature_key?: string
          id?: string
          is_enabled?: boolean
          limit_value?: number | null
          plan_tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_entitlements_plan_tier_fkey"
            columns: ["plan_tier"]
            isOneToOne: false
            referencedRelation: "plan_definitions"
            referencedColumns: ["tier"]
          },
        ]
      }
      plan_features: {
        Row: {
          created_at: string | null
          description: string | null
          feature_key: string
          feature_name: string
          id: string
          is_enabled: boolean | null
          limit_value: number | null
          plan_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          feature_key: string
          feature_name: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          plan_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          feature_key?: string
          feature_name?: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          plan_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plan_features_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_instances: {
        Row: {
          billing_cycle: string | null
          created_at: string | null
          expires_at: string | null
          id: string
          next_billing_date: string | null
          plan_definition_id: string | null
          started_at: string | null
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          billing_cycle?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          next_billing_date?: string | null
          plan_definition_id?: string | null
          started_at?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          billing_cycle?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          next_billing_date?: string | null
          plan_definition_id?: string | null
          started_at?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plan_instances_plan_definition_id_fkey"
            columns: ["plan_definition_id"]
            isOneToOne: false
            referencedRelation: "plan_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plan_instances_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_templates: {
        Row: {
          created_at: string
          features: Json | null
          id: string
          metadata: Json | null
          name: string
          parameters: Json | null
          pricing: Json | null
          status: string
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          features?: Json | null
          id?: string
          metadata?: Json | null
          name: string
          parameters?: Json | null
          pricing?: Json | null
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          features?: Json | null
          id?: string
          metadata?: Json | null
          name?: string
          parameters?: Json | null
          pricing?: Json | null
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      platform_payment_settings: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          provider: string
          settings: Json
          test_mode: boolean | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          provider: string
          settings?: Json
          test_mode?: boolean | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          provider?: string
          settings?: Json
          test_mode?: boolean | null
          updated_at?: string | null
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          id: string
          is_sensitive: boolean | null
          key: string
          updated_at: string | null
          value: Json | null
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_sensitive?: boolean | null
          key: string
          updated_at?: string | null
          value?: Json | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_sensitive?: boolean | null
          key?: string
          updated_at?: string | null
          value?: Json | null
        }
        Relationships: []
      }
      policy_templates: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          organization_id: string | null
          policy_key: string
          policy_type: string
          policy_value: Json | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          organization_id?: string | null
          policy_key: string
          policy_type: string
          policy_value?: Json | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          organization_id?: string | null
          policy_key?: string
          policy_type?: string
          policy_value?: Json | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "policy_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      practical_assessment_scores: {
        Row: {
          assessed_at: string | null
          assessed_by: string | null
          assessment_id: string
          comments: string | null
          created_at: string
          evidence_urls: string[] | null
          id: string
          rubric_scores: Json | null
          score: number | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          assessed_at?: string | null
          assessed_by?: string | null
          assessment_id: string
          comments?: string | null
          created_at?: string
          evidence_urls?: string[] | null
          id?: string
          rubric_scores?: Json | null
          score?: number | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assessed_at?: string | null
          assessed_by?: string | null
          assessment_id?: string
          comments?: string | null
          created_at?: string
          evidence_urls?: string[] | null
          id?: string
          rubric_scores?: Json | null
          score?: number | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "practical_assessment_scores_assessed_by_fkey"
            columns: ["assessed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practical_assessment_scores_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "practical_assessments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practical_assessment_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practical_assessment_scores_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      practical_assessments: {
        Row: {
          assessment_type: string | null
          class_id: string | null
          created_at: string
          created_by: string | null
          date_scheduled: string | null
          description: string | null
          id: string
          materials_required: string | null
          max_score: number
          organization_id: string | null
          rubric: Json | null
          safety_notes: string | null
          subject_id: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          assessment_type?: string | null
          class_id?: string | null
          created_at?: string
          created_by?: string | null
          date_scheduled?: string | null
          description?: string | null
          id?: string
          materials_required?: string | null
          max_score: number
          organization_id?: string | null
          rubric?: Json | null
          safety_notes?: string | null
          subject_id: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          assessment_type?: string | null
          class_id?: string | null
          created_at?: string
          created_by?: string | null
          date_scheduled?: string | null
          description?: string | null
          id?: string
          materials_required?: string | null
          max_score?: number
          organization_id?: string | null
          rubric?: Json | null
          safety_notes?: string | null
          subject_id?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "practical_assessments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practical_assessments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practical_assessments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practical_assessments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practical_assessments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      prefect_board: {
        Row: {
          academic_year_id: string
          appointed_by: string | null
          appointed_date: string
          category: string | null
          created_at: string | null
          end_date: string | null
          house_name: string | null
          id: string
          is_active: boolean | null
          notes: string | null
          position: string
          responsibilities: string[] | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          academic_year_id: string
          appointed_by?: string | null
          appointed_date: string
          category?: string | null
          created_at?: string | null
          end_date?: string | null
          house_name?: string | null
          id?: string
          is_active?: boolean | null
          notes?: string | null
          position: string
          responsibilities?: string[] | null
          student_id: string
          tenant_id: string
        }
        Update: {
          academic_year_id?: string
          appointed_by?: string | null
          appointed_date?: string
          category?: string | null
          created_at?: string | null
          end_date?: string | null
          house_name?: string | null
          id?: string
          is_active?: boolean | null
          notes?: string | null
          position?: string
          responsibilities?: string[] | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prefect_board_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prefect_board_appointed_by_fkey"
            columns: ["appointed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prefect_board_appointed_by_fkey"
            columns: ["appointed_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "prefect_board_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prefect_board_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      prefect_duty_roster: {
        Row: {
          created_at: string | null
          duty_date: string
          duty_type: string
          id: string
          location: string | null
          notes: string | null
          prefect_id: string
          tenant_id: string
          time_slot: string | null
        }
        Insert: {
          created_at?: string | null
          duty_date: string
          duty_type: string
          id?: string
          location?: string | null
          notes?: string | null
          prefect_id: string
          tenant_id: string
          time_slot?: string | null
        }
        Update: {
          created_at?: string | null
          duty_date?: string
          duty_type?: string
          id?: string
          location?: string | null
          notes?: string | null
          prefect_id?: string
          tenant_id?: string
          time_slot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prefect_duty_roster_prefect_id_fkey"
            columns: ["prefect_id"]
            isOneToOne: false
            referencedRelation: "prefect_board"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prefect_duty_roster_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_tiers: {
        Row: {
          base_price: number | null
          created_at: string | null
          description: string | null
          features: Json | null
          id: string
          is_active: boolean | null
          max_students: number | null
          min_students: number | null
          name: string
          price_per_student: number | null
          updated_at: string | null
        }
        Insert: {
          base_price?: number | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          max_students?: number | null
          min_students?: number | null
          name: string
          price_per_student?: number | null
          updated_at?: string | null
        }
        Update: {
          base_price?: number | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          max_students?: number | null
          min_students?: number | null
          name?: string
          price_per_student?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      principal_transfer_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          effective_date: string
          from_principal_id: string
          id: string
          reason: string
          status: string | null
          tenant_id: string
          to_principal_id: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          effective_date: string
          from_principal_id: string
          id?: string
          reason: string
          status?: string | null
          tenant_id: string
          to_principal_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          effective_date?: string
          from_principal_id?: string
          id?: string
          reason?: string
          status?: string | null
          tenant_id?: string
          to_principal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "principal_transfer_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          archived_at: string | null
          avatar_url: string | null
          consents: Json | null
          created_at: string | null
          email: string | null
          email_verified: boolean | null
          full_name: string | null
          gender: string | null
          id: string
          must_change_password: boolean | null
          onboarding_complete: boolean | null
          phone: string | null
          school_id: string | null
          status: string | null
          tenant_id: string | null
          updated_at: string | null
        }
        Insert: {
          archived_at?: string | null
          avatar_url?: string | null
          consents?: Json | null
          created_at?: string | null
          email?: string | null
          email_verified?: boolean | null
          full_name?: string | null
          gender?: string | null
          id: string
          must_change_password?: boolean | null
          onboarding_complete?: boolean | null
          phone?: string | null
          school_id?: string | null
          status?: string | null
          tenant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          archived_at?: string | null
          avatar_url?: string | null
          consents?: Json | null
          created_at?: string | null
          email?: string | null
          email_verified?: boolean | null
          full_name?: string | null
          gender?: string | null
          id?: string
          must_change_password?: boolean | null
          onboarding_complete?: boolean | null
          phone?: string | null
          school_id?: string | null
          status?: string | null
          tenant_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      program_courses: {
        Row: {
          course_id: string
          created_at: string
          id: string
          is_core: boolean
          program_id: string
          semester: number
          year_level: number
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          is_core?: boolean
          program_id: string
          semester: number
          year_level: number
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          is_core?: boolean
          program_id?: string
          semester?: number
          year_level?: number
        }
        Relationships: [
          {
            foreignKeyName: "program_courses_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_courses_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
        ]
      }
      program_credit_requirements: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          max_credits: number | null
          min_credits: number
          program_id: string
          requirement_type: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          max_credits?: number | null
          min_credits: number
          program_id: string
          requirement_type: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          max_credits?: number | null
          min_credits?: number
          program_id?: string
          requirement_type?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "program_credit_requirements_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "program_credit_requirements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      programs: {
        Row: {
          admission_requirements: string | null
          created_at: string
          credit_hours_required: number | null
          department: string | null
          description: string | null
          duration_years: number
          faculty: string | null
          id: string
          is_active: boolean
          organization_id: string
          program_code: string
          program_name: string
          program_type: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          admission_requirements?: string | null
          created_at?: string
          credit_hours_required?: number | null
          department?: string | null
          description?: string | null
          duration_years: number
          faculty?: string | null
          id?: string
          is_active?: boolean
          organization_id: string
          program_code: string
          program_name: string
          program_type: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          admission_requirements?: string | null
          created_at?: string
          credit_hours_required?: number | null
          department?: string | null
          description?: string | null
          duration_years?: number
          faculty?: string | null
          id?: string
          is_active?: boolean
          organization_id?: string
          program_code?: string
          program_name?: string
          program_type?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "programs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "programs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          created_at: string
          created_by: string | null
          delivery_date: string | null
          expected_delivery: string | null
          id: string
          notes: string | null
          order_date: string
          organization_id: string | null
          payment_status: string | null
          po_number: string
          requisition_id: string | null
          status: string | null
          supplier_id: string | null
          tenant_id: string
          terms: string | null
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          delivery_date?: string | null
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          organization_id?: string | null
          payment_status?: string | null
          po_number: string
          requisition_id?: string | null
          status?: string | null
          supplier_id?: string | null
          tenant_id: string
          terms?: string | null
          total_amount: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          delivery_date?: string | null
          expected_delivery?: string | null
          id?: string
          notes?: string | null
          order_date?: string
          organization_id?: string | null
          payment_status?: string | null
          po_number?: string
          requisition_id?: string | null
          status?: string | null
          supplier_id?: string | null
          tenant_id?: string
          terms?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_requisition_id_fkey"
            columns: ["requisition_id"]
            isOneToOne: false
            referencedRelation: "purchase_requisitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_requisitions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          category: string
          created_at: string
          description: string | null
          estimated_cost: number | null
          id: string
          notes: string | null
          organization_id: string | null
          priority: string | null
          requested_by: string | null
          status: string | null
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          category: string
          created_at?: string
          description?: string | null
          estimated_cost?: number | null
          id?: string
          notes?: string | null
          organization_id?: string | null
          priority?: string | null
          requested_by?: string | null
          status?: string | null
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          category?: string
          created_at?: string
          description?: string | null
          estimated_cost?: number | null
          id?: string
          notes?: string | null
          organization_id?: string | null
          priority?: string | null
          requested_by?: string | null
          status?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_requisitions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requisitions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requisitions_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_requisitions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pwa_installations: {
        Row: {
          browser: string | null
          created_at: string | null
          device_id: string | null
          id: string
          installed_at: string | null
          is_active: boolean | null
          last_used_at: string | null
          platform: string | null
          push_subscription: Json | null
          tenant_id: string
          user_id: string
        }
        Insert: {
          browser?: string | null
          created_at?: string | null
          device_id?: string | null
          id?: string
          installed_at?: string | null
          is_active?: boolean | null
          last_used_at?: string | null
          platform?: string | null
          push_subscription?: Json | null
          tenant_id: string
          user_id: string
        }
        Update: {
          browser?: string | null
          created_at?: string | null
          device_id?: string | null
          id?: string
          installed_at?: string | null
          is_active?: boolean | null
          last_used_at?: string | null
          platform?: string | null
          push_subscription?: Json | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pwa_installations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          answers: Json
          attempt_number: number
          created_at: string
          feedback: string | null
          graded_at: string | null
          graded_by: string | null
          id: string
          passed: boolean | null
          percentage: number | null
          quiz_id: string
          score: number | null
          started_at: string
          status: string | null
          student_id: string
          submitted_at: string | null
          time_spent_seconds: number | null
          updated_at: string
        }
        Insert: {
          answers?: Json
          attempt_number: number
          created_at?: string
          feedback?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          passed?: boolean | null
          percentage?: number | null
          quiz_id: string
          score?: number | null
          started_at?: string
          status?: string | null
          student_id: string
          submitted_at?: string | null
          time_spent_seconds?: number | null
          updated_at?: string
        }
        Update: {
          answers?: Json
          attempt_number?: number
          created_at?: string
          feedback?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          passed?: boolean | null
          percentage?: number | null
          quiz_id?: string
          score?: number | null
          started_at?: string
          status?: string | null
          student_id?: string
          submitted_at?: string | null
          time_spent_seconds?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "online_quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          correct_answer: Json
          created_at: string
          display_order: number
          explanation: string | null
          id: string
          is_required: boolean | null
          options: Json | null
          points: number
          question_text: string
          question_type: string
          quiz_id: string
          updated_at: string
        }
        Insert: {
          correct_answer: Json
          created_at?: string
          display_order: number
          explanation?: string | null
          id?: string
          is_required?: boolean | null
          options?: Json | null
          points: number
          question_text: string
          question_type: string
          quiz_id: string
          updated_at?: string
        }
        Update: {
          correct_answer?: Json
          created_at?: string
          display_order?: number
          explanation?: string | null
          id?: string
          is_required?: boolean | null
          options?: Json | null
          points?: number
          question_text?: string
          question_type?: string
          quiz_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "online_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_configs: {
        Row: {
          created_at: string | null
          description: string | null
          endpoint_key: string
          id: string
          is_active: boolean | null
          max_requests: number
          scope: string
          tenant_id: string | null
          time_window_seconds: number
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          endpoint_key: string
          id?: string
          is_active?: boolean | null
          max_requests?: number
          scope?: string
          tenant_id?: string | null
          time_window_seconds?: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          endpoint_key?: string
          id?: string
          is_active?: boolean | null
          max_requests?: number
          scope?: string
          tenant_id?: string | null
          time_window_seconds?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rate_limit_configs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_levels: {
        Row: {
          accuracy_percent: number | null
          assessed_by: string | null
          assessment_date: string
          assessment_type: string | null
          comprehension_score: number | null
          created_at: string
          fluency_wpm: number | null
          id: string
          next_target_level: string | null
          notes: string | null
          reading_level: string
          student_id: string
          tenant_id: string
        }
        Insert: {
          accuracy_percent?: number | null
          assessed_by?: string | null
          assessment_date: string
          assessment_type?: string | null
          comprehension_score?: number | null
          created_at?: string
          fluency_wpm?: number | null
          id?: string
          next_target_level?: string | null
          notes?: string | null
          reading_level: string
          student_id: string
          tenant_id: string
        }
        Update: {
          accuracy_percent?: number | null
          assessed_by?: string | null
          assessment_date?: string
          assessment_type?: string | null
          comprehension_score?: number | null
          created_at?: string
          fluency_wpm?: number | null
          id?: string
          next_target_level?: string | null
          notes?: string | null
          reading_level?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_levels_assessed_by_fkey"
            columns: ["assessed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reading_levels_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reading_levels_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      reconciliation_records: {
        Row: {
          bank_account_id: string | null
          created_at: string | null
          difference: number | null
          id: string
          notes: string | null
          reconciled_at: string | null
          reconciled_by: string | null
          statement_balance: number | null
          statement_date: string
          status: string | null
          system_balance: number | null
          tenant_id: string
        }
        Insert: {
          bank_account_id?: string | null
          created_at?: string | null
          difference?: number | null
          id?: string
          notes?: string | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          statement_balance?: number | null
          statement_date: string
          status?: string | null
          system_balance?: number | null
          tenant_id: string
        }
        Update: {
          bank_account_id?: string | null
          created_at?: string | null
          difference?: number | null
          id?: string
          notes?: string | null
          reconciled_at?: string | null
          reconciled_by?: string | null
          statement_balance?: number | null
          statement_date?: string
          status?: string | null
          system_balance?: number | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reconciliation_records_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconciliation_records_reconciled_by_fkey"
            columns: ["reconciled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconciliation_records_reconciled_by_fkey"
            columns: ["reconciled_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "reconciliation_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      refunds: {
        Row: {
          amount: number
          approved_by: string | null
          created_at: string
          currency: string
          id: string
          payment_id: string
          processed_date: string | null
          reason: string | null
          refund_method: string | null
          requested_by: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount: number
          approved_by?: string | null
          created_at?: string
          currency?: string
          id?: string
          payment_id: string
          processed_date?: string | null
          reason?: string | null
          refund_method?: string | null
          requested_by?: string | null
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          approved_by?: string | null
          created_at?: string
          currency?: string
          id?: string
          payment_id?: string
          processed_date?: string | null
          reason?: string | null
          refund_method?: string | null
          requested_by?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "refunds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refunds_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      reminder_schedule: {
        Row: {
          channels: string[] | null
          created_at: string | null
          entity_id: string
          entity_type: string
          id: string
          reminder_type: string
          scheduled_for: string
          sent_at: string | null
          status: string | null
          tenant_id: string
        }
        Insert: {
          channels?: string[] | null
          created_at?: string | null
          entity_id: string
          entity_type: string
          id?: string
          reminder_type: string
          scheduled_for: string
          sent_at?: string | null
          status?: string | null
          tenant_id: string
        }
        Update: {
          channels?: string[] | null
          created_at?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          reminder_type?: string
          scheduled_for?: string
          sent_at?: string | null
          status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_schedule_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      report_templates: {
        Row: {
          created_at: string | null
          created_by: string | null
          id: string
          is_active: boolean | null
          name: string
          settings: Json | null
          template_content: string | null
          tenant_id: string
          type: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          settings?: Json | null
          template_content?: string | null
          tenant_id: string
          type: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          settings?: Json | null
          template_content?: string | null
          tenant_id?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      research_members: {
        Row: {
          created_at: string | null
          id: string
          joined_date: string | null
          left_date: string | null
          member_id: string
          project_id: string
          role: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          joined_date?: string | null
          left_date?: string | null
          member_id: string
          project_id: string
          role?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          joined_date?: string | null
          left_date?: string | null
          member_id?: string
          project_id?: string
          role?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "research_members_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "research_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      research_projects: {
        Row: {
          abstract: string | null
          approval_date: string | null
          co_supervisor_id: string | null
          created_at: string
          defense_date: string | null
          document_url: string | null
          id: string
          keywords: string[] | null
          proposal_date: string | null
          research_type: string
          status: string | null
          student_program_enrollment_id: string
          submission_date: string | null
          supervisor_id: string
          tenant_id: string
          title: string
          updated_at: string
        }
        Insert: {
          abstract?: string | null
          approval_date?: string | null
          co_supervisor_id?: string | null
          created_at?: string
          defense_date?: string | null
          document_url?: string | null
          id?: string
          keywords?: string[] | null
          proposal_date?: string | null
          research_type: string
          status?: string | null
          student_program_enrollment_id: string
          submission_date?: string | null
          supervisor_id: string
          tenant_id: string
          title: string
          updated_at?: string
        }
        Update: {
          abstract?: string | null
          approval_date?: string | null
          co_supervisor_id?: string | null
          created_at?: string
          defense_date?: string | null
          document_url?: string | null
          id?: string
          keywords?: string[] | null
          proposal_date?: string | null
          research_type?: string
          status?: string | null
          student_program_enrollment_id?: string
          submission_date?: string | null
          supervisor_id?: string
          tenant_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_projects_co_supervisor_id_fkey"
            columns: ["co_supervisor_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_projects_student_program_enrollment_id_fkey"
            columns: ["student_program_enrollment_id"]
            isOneToOne: false
            referencedRelation: "student_program_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_projects_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "research_projects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_permissions: {
        Row: {
          created_at: string | null
          expires_at: string | null
          granted_by: string | null
          id: string
          permission: string
          resource_id: string | null
          resource_type: string
          role_id: string | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          permission: string
          resource_id?: string | null
          resource_type: string
          role_id?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          permission?: string
          resource_id?: string | null
          resource_type?: string
          role_id?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resource_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_permissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_usage_log: {
        Row: {
          action: string
          created_at: string | null
          details: Json | null
          id: string
          ip_address: unknown
          resource_id: string | null
          resource_type: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          action: string
          created_at?: string | null
          details?: Json | null
          id?: string
          ip_address?: unknown
          resource_id?: string | null
          resource_type: string
          tenant_id: string
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string | null
          details?: Json | null
          id?: string
          ip_address?: unknown
          resource_id?: string | null
          resource_type?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_usage_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      risk_alerts: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          alert_type: string
          created_at: string | null
          description: string | null
          id: string
          is_acknowledged: boolean | null
          is_resolved: boolean | null
          resolved_at: string | null
          severity: string
          student_id: string
          tenant_id: string
          title: string
        }
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          alert_type: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_acknowledged?: boolean | null
          is_resolved?: boolean | null
          resolved_at?: string | null
          severity: string
          student_id: string
          tenant_id: string
          title: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          alert_type?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_acknowledged?: boolean | null
          is_resolved?: boolean | null
          resolved_at?: string | null
          severity?: string
          student_id?: string
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_alerts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_alerts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          created_at: string
          id: string
          permission_id: string
          role_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          permission_id: string
          role_id: string
        }
        Update: {
          created_at?: string
          id?: string
          permission_id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          created_at: string
          description: string | null
          display_name: string
          id: string
          is_default: boolean
          level: number
          name: string
          tenant_id: string | null
          type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          display_name: string
          id?: string
          is_default?: boolean
          level?: number
          name: string
          tenant_id?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_name?: string
          id?: string
          is_default?: boolean
          level?: number
          name?: string
          tenant_id?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          building: string | null
          capacity: number | null
          created_at: string | null
          facilities: string[] | null
          floor: string | null
          id: string
          is_active: boolean | null
          name: string
          room_type: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          building?: string | null
          capacity?: number | null
          created_at?: string | null
          facilities?: string[] | null
          floor?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          room_type?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          building?: string | null
          capacity?: number | null
          created_at?: string | null
          facilities?: string[] | null
          floor?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          room_type?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rooms_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      route_stops: {
        Row: {
          created_at: string
          dropoff_time: string | null
          id: string
          location_description: string | null
          pickup_time: string | null
          route_id: string
          stop_name: string
          stop_order: number
          tenant_id: string | null
        }
        Insert: {
          created_at?: string
          dropoff_time?: string | null
          id?: string
          location_description?: string | null
          pickup_time?: string | null
          route_id: string
          stop_name: string
          stop_order: number
          tenant_id?: string | null
        }
        Update: {
          created_at?: string
          dropoff_time?: string | null
          id?: string
          location_description?: string | null
          pickup_time?: string | null
          route_id?: string
          stop_name?: string
          stop_order?: number
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "route_stops_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "transport_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_stops_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      rubric_criteria: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          max_points: number
          name: string
          order_index: number | null
          rubric_id: string
          tenant_id: string
          weight: number | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          max_points: number
          name: string
          order_index?: number | null
          rubric_id: string
          tenant_id: string
          weight?: number | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          max_points?: number
          name?: string
          order_index?: number | null
          rubric_id?: string
          tenant_id?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rubric_criteria_rubric_id_fkey"
            columns: ["rubric_id"]
            isOneToOne: false
            referencedRelation: "grading_rubrics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_criteria_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      rubric_levels: {
        Row: {
          created_at: string | null
          criteria_id: string
          description: string | null
          id: string
          name: string
          order_index: number | null
          points: number
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          criteria_id: string
          description?: string | null
          id?: string
          name: string
          order_index?: number | null
          points: number
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          criteria_id?: string
          description?: string | null
          id?: string
          name?: string
          order_index?: number | null
          points?: number
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rubric_levels_criteria_id_fkey"
            columns: ["criteria_id"]
            isOneToOne: false
            referencedRelation: "rubric_criteria"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rubric_levels_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_jobs: {
        Row: {
          config: Json | null
          created_at: string | null
          error_message: string | null
          id: string
          job_type: string
          last_run: string | null
          name: string
          next_run: string | null
          schedule: string
          status: string | null
          tenant_id: string | null
          updated_at: string | null
        }
        Insert: {
          config?: Json | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          job_type: string
          last_run?: string | null
          name: string
          next_run?: string | null
          schedule: string
          status?: string | null
          tenant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          config?: Json | null
          created_at?: string | null
          error_message?: string | null
          id?: string
          job_type?: string
          last_run?: string | null
          name?: string
          next_run?: string | null
          schedule?: string
          status?: string | null
          tenant_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_jobs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      scholarships: {
        Row: {
          academic_year_id: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          tenant_id: string
          type: string
          updated_at: string
          value: number
        }
        Insert: {
          academic_year_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          tenant_id: string
          type: string
          updated_at?: string
          value: number
        }
        Update: {
          academic_year_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          tenant_id?: string
          type?: string
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "scholarships_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scholarships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          academic_calendar: string | null
          accreditation_body: string | null
          accreditation_status: string | null
          address: string | null
          archived_at: string | null
          city: string | null
          code: string | null
          country: string | null
          created_at: string | null
          curriculum: string | null
          email: string | null
          founded_year: number | null
          grading_system: string | null
          id: string
          is_active: boolean | null
          language_of_instruction: string | null
          level: string | null
          logo_url: string | null
          motto: string | null
          name: string
          organization_id: string | null
          phone: string | null
          postal_code: string | null
          principal_id: string | null
          settings: Json | null
          state_province: string | null
          tenant_id: string
          type: string | null
          updated_at: string | null
          website: string | null
        }
        Insert: {
          academic_calendar?: string | null
          accreditation_body?: string | null
          accreditation_status?: string | null
          address?: string | null
          archived_at?: string | null
          city?: string | null
          code?: string | null
          country?: string | null
          created_at?: string | null
          curriculum?: string | null
          email?: string | null
          founded_year?: number | null
          grading_system?: string | null
          id?: string
          is_active?: boolean | null
          language_of_instruction?: string | null
          level?: string | null
          logo_url?: string | null
          motto?: string | null
          name: string
          organization_id?: string | null
          phone?: string | null
          postal_code?: string | null
          principal_id?: string | null
          settings?: Json | null
          state_province?: string | null
          tenant_id: string
          type?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Update: {
          academic_calendar?: string | null
          accreditation_body?: string | null
          accreditation_status?: string | null
          address?: string | null
          archived_at?: string | null
          city?: string | null
          code?: string | null
          country?: string | null
          created_at?: string | null
          curriculum?: string | null
          email?: string | null
          founded_year?: number | null
          grading_system?: string | null
          id?: string
          is_active?: boolean | null
          language_of_instruction?: string | null
          level?: string | null
          logo_url?: string | null
          motto?: string | null
          name?: string
          organization_id?: string | null
          phone?: string | null
          postal_code?: string | null
          principal_id?: string | null
          settings?: Json | null
          state_province?: string | null
          tenant_id?: string
          type?: string | null
          updated_at?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schools_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schools_principal_id_fkey"
            columns: ["principal_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schools_principal_id_fkey"
            columns: ["principal_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "schools_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      section_instructors: {
        Row: {
          created_at: string | null
          id: string
          instructor_id: string
          role: string | null
          section_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          instructor_id: string
          role?: string | null
          section_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          instructor_id?: string
          role?: string | null
          section_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "section_instructors_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "section_instructors_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "course_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      security_audit_log: {
        Row: {
          created_at: string | null
          description: string | null
          event_type: string
          id: string
          ip_address: string | null
          metadata: Json | null
          resolved: boolean | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          event_type: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          event_type?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_audit_log_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "security_audit_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "security_audit_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      security_events: {
        Row: {
          created_at: string | null
          description: string | null
          event_type: string
          id: string
          ip_address: unknown
          metadata: Json | null
          severity: string | null
          tenant_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          event_type: string
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          severity?: string | null
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          event_type?: string
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          severity?: string | null
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      security_incidents: {
        Row: {
          action_taken: string | null
          attachments: Json | null
          created_at: string
          description: string
          id: string
          incident_type: string
          location: string
          occurred_at: string
          persons_involved: string[] | null
          reported_by: string | null
          resolution: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          status: string
          tenant_id: string
          title: string
          updated_at: string
          witnesses: string[] | null
        }
        Insert: {
          action_taken?: string | null
          attachments?: Json | null
          created_at?: string
          description: string
          id?: string
          incident_type: string
          location: string
          occurred_at: string
          persons_involved?: string[] | null
          reported_by?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          status?: string
          tenant_id: string
          title: string
          updated_at?: string
          witnesses?: string[] | null
        }
        Update: {
          action_taken?: string | null
          attachments?: Json | null
          created_at?: string
          description?: string
          id?: string
          incident_type?: string
          location?: string
          occurred_at?: string
          persons_involved?: string[] | null
          reported_by?: string | null
          resolution?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
          witnesses?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "security_incidents_reported_by_fkey"
            columns: ["reported_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "security_incidents_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "security_incidents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      semesters: {
        Row: {
          academic_year_id: string
          add_drop_deadline: string
          created_at: string
          end_date: string
          id: string
          is_current: boolean
          registration_end: string
          registration_start: string
          semester_name: string
          semester_number: number
          start_date: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          add_drop_deadline: string
          created_at?: string
          end_date: string
          id?: string
          is_current?: boolean
          registration_end: string
          registration_start: string
          semester_name: string
          semester_number: number
          start_date: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          add_drop_deadline?: string
          created_at?: string
          end_date?: string
          id?: string
          is_current?: boolean
          registration_end?: string
          registration_start?: string
          semester_name?: string
          semester_number?: number
          start_date?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "semesters_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "semesters_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_logs: {
        Row: {
          created_at: string | null
          error: string | null
          external_id: string | null
          id: string
          message: string
          phone_number: string
          provider: string | null
          status: string | null
          tenant_id: string | null
        }
        Insert: {
          created_at?: string | null
          error?: string | null
          external_id?: string | null
          id?: string
          message: string
          phone_number: string
          provider?: string | null
          status?: string | null
          tenant_id?: string | null
        }
        Update: {
          created_at?: string | null
          error?: string | null
          external_id?: string | null
          id?: string
          message?: string
          phone_number?: string
          provider?: string | null
          status?: string | null
          tenant_id?: string | null
        }
        Relationships: []
      }
      sms_messages: {
        Row: {
          content: string
          created_at: string | null
          delivered_at: string | null
          error_message: string | null
          id: string
          provider_message_id: string | null
          recipient_phone: string
          sent_at: string | null
          status: string | null
          template_id: string | null
          tenant_id: string
        }
        Insert: {
          content: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          provider_message_id?: string | null
          recipient_phone: string
          sent_at?: string | null
          status?: string | null
          template_id?: string | null
          tenant_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          provider_message_id?: string | null
          recipient_phone?: string
          sent_at?: string | null
          status?: string | null
          template_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_messages_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "sms_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_settings: {
        Row: {
          api_key_encrypted: string | null
          created_at: string | null
          daily_limit: number | null
          id: string
          is_active: boolean | null
          provider: string
          sender_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          api_key_encrypted?: string | null
          created_at?: string | null
          daily_limit?: number | null
          id?: string
          is_active?: boolean | null
          provider: string
          sender_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          api_key_encrypted?: string | null
          created_at?: string | null
          daily_limit?: number | null
          id?: string
          is_active?: boolean | null
          provider?: string
          sender_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_templates: {
        Row: {
          category: string | null
          content: string
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          tenant_id: string
          updated_at: string | null
          variables: string[] | null
        }
        Insert: {
          category?: string | null
          content: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          tenant_id: string
          updated_at?: string | null
          variables?: string[] | null
        }
        Update: {
          category?: string | null
          content?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          tenant_id?: string
          updated_at?: string | null
          variables?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_events: {
        Row: {
          created_at: string | null
          event_date: string | null
          id: string
          location: string | null
          name: string
          notes: string | null
          opponent: string | null
          result: string | null
          score: string | null
          sport: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          event_date?: string | null
          id?: string
          location?: string | null
          name: string
          notes?: string | null
          opponent?: string | null
          result?: string | null
          score?: string | null
          sport: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          event_date?: string | null
          id?: string
          location?: string | null
          name?: string
          notes?: string | null
          opponent?: string | null
          result?: string | null
          score?: string | null
          sport?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sports_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_team_members: {
        Row: {
          created_at: string | null
          id: string
          jersey_number: number | null
          joined_date: string | null
          position: string | null
          status: string | null
          student_id: string
          team_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          jersey_number?: number | null
          joined_date?: string | null
          position?: string | null
          status?: string | null
          student_id: string
          team_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          jersey_number?: number | null
          joined_date?: string | null
          position?: string | null
          status?: string | null
          student_id?: string
          team_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sports_team_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "sports_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_team_members_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sports_teams: {
        Row: {
          captain_id: string | null
          category: string | null
          coach_id: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          sport: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          captain_id?: string | null
          category?: string | null
          coach_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          sport: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          captain_id?: string | null
          category?: string | null
          coach_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          sport?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sports_teams_captain_id_fkey"
            columns: ["captain_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_teams_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sports_teams_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          address: string | null
          bank_account_number: string | null
          bank_branch: string | null
          bank_name: string | null
          contract_end_date: string | null
          created_at: string
          date_of_birth: string
          deleted_at: string | null
          department: string | null
          designation: string
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relationship: string | null
          employee_type: string
          employment_status: string
          gender: string
          hire_date: string
          id: string
          national_id: string | null
          nhif_number: string | null
          nssf_number: string | null
          organization_id: string
          phone: string
          phone_secondary: string | null
          probation_end_date: string | null
          profile_id: string | null
          qualifications: Json | null
          resignation_date: string | null
          salary: number | null
          staff_number: string
          tax_pin: string | null
          tenant_id: string
          termination_date: string | null
          termination_reason: string | null
          tsc_number: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          address?: string | null
          bank_account_number?: string | null
          bank_branch?: string | null
          bank_name?: string | null
          contract_end_date?: string | null
          created_at?: string
          date_of_birth: string
          deleted_at?: string | null
          department?: string | null
          designation: string
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          employee_type: string
          employment_status?: string
          gender: string
          hire_date: string
          id?: string
          national_id?: string | null
          nhif_number?: string | null
          nssf_number?: string | null
          organization_id: string
          phone: string
          phone_secondary?: string | null
          probation_end_date?: string | null
          profile_id?: string | null
          qualifications?: Json | null
          resignation_date?: string | null
          salary?: number | null
          staff_number: string
          tax_pin?: string | null
          tenant_id: string
          termination_date?: string | null
          termination_reason?: string | null
          tsc_number?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          bank_account_number?: string | null
          bank_branch?: string | null
          bank_name?: string | null
          contract_end_date?: string | null
          created_at?: string
          date_of_birth?: string
          deleted_at?: string | null
          department?: string | null
          designation?: string
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          employee_type?: string
          employment_status?: string
          gender?: string
          hire_date?: string
          id?: string
          national_id?: string | null
          nhif_number?: string | null
          nssf_number?: string | null
          organization_id?: string
          phone?: string
          phone_secondary?: string | null
          probation_end_date?: string | null
          profile_id?: string | null
          qualifications?: Json | null
          resignation_date?: string | null
          salary?: number | null
          staff_number?: string
          tax_pin?: string | null
          tenant_id?: string
          termination_date?: string | null
          termination_reason?: string | null
          tsc_number?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "staff_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_class_assignments: {
        Row: {
          class_id: string
          created_at: string
          end_date: string | null
          id: string
          is_active: boolean
          role: string
          staff_id: string
          start_date: string
          subject_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          class_id: string
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          role: string
          staff_id: string
          start_date: string
          subject_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          role?: string
          staff_id?: string
          start_date?: string
          subject_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_class_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_class_assignments_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_class_assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_class_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_departments: {
        Row: {
          created_at: string | null
          department_id: string
          id: string
          is_primary: boolean | null
          joined_at: string | null
          left_at: string | null
          role_in_dept: string | null
          staff_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          department_id: string
          id?: string
          is_primary?: boolean | null
          joined_at?: string | null
          left_at?: string | null
          role_in_dept?: string | null
          staff_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          department_id?: string
          id?: string
          is_primary?: boolean | null
          joined_at?: string | null
          left_at?: string | null
          role_in_dept?: string | null
          staff_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_departments_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_departments_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_departments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_leave_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          end_date: string
          handover_notes: string | null
          id: string
          leave_type: string
          reason: string
          rejection_reason: string | null
          staff_id: string
          start_date: string
          status: string | null
          supporting_document_url: string | null
          tenant_id: string
          total_days: number
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          end_date: string
          handover_notes?: string | null
          id?: string
          leave_type: string
          reason: string
          rejection_reason?: string | null
          staff_id: string
          start_date: string
          status?: string | null
          supporting_document_url?: string | null
          tenant_id: string
          total_days: number
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          end_date?: string
          handover_notes?: string | null
          id?: string
          leave_type?: string
          reason?: string
          rejection_reason?: string | null
          staff_id?: string
          start_date?: string
          status?: string | null
          supporting_document_url?: string | null
          tenant_id?: string
          total_days?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_leave_requests_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_leave_requests_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_leave_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_performance_reviews: {
        Row: {
          areas_for_improvement: string | null
          created_at: string
          goals_achieved: string | null
          goals_next_period: string | null
          id: string
          overall_rating: number | null
          performance_criteria: Json | null
          review_date: string
          review_period_end: string
          review_period_start: string
          reviewer_comments: string | null
          reviewer_id: string
          staff_acknowledged_at: string | null
          staff_comments: string | null
          staff_id: string
          status: string | null
          strengths: string | null
          tenant_id: string
          training_recommendations: string | null
          updated_at: string
        }
        Insert: {
          areas_for_improvement?: string | null
          created_at?: string
          goals_achieved?: string | null
          goals_next_period?: string | null
          id?: string
          overall_rating?: number | null
          performance_criteria?: Json | null
          review_date: string
          review_period_end: string
          review_period_start: string
          reviewer_comments?: string | null
          reviewer_id: string
          staff_acknowledged_at?: string | null
          staff_comments?: string | null
          staff_id: string
          status?: string | null
          strengths?: string | null
          tenant_id: string
          training_recommendations?: string | null
          updated_at?: string
        }
        Update: {
          areas_for_improvement?: string | null
          created_at?: string
          goals_achieved?: string | null
          goals_next_period?: string | null
          id?: string
          overall_rating?: number | null
          performance_criteria?: Json | null
          review_date?: string
          review_period_end?: string
          review_period_start?: string
          reviewer_comments?: string | null
          reviewer_id?: string
          staff_acknowledged_at?: string | null
          staff_comments?: string | null
          staff_id?: string
          status?: string | null
          strengths?: string | null
          tenant_id?: string
          training_recommendations?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_performance_reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_performance_reviews_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_performance_reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_subject_assignments: {
        Row: {
          academic_year_id: string | null
          class_id: string | null
          created_at: string | null
          id: string
          is_primary: boolean | null
          staff_id: string
          subject_id: string
          tenant_id: string
        }
        Insert: {
          academic_year_id?: string | null
          class_id?: string | null
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          staff_id: string
          subject_id: string
          tenant_id: string
        }
        Update: {
          academic_year_id?: string | null
          class_id?: string | null
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          staff_id?: string
          subject_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_subject_assignments_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_subject_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_subject_assignments_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_subject_assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_subject_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_items: {
        Row: {
          category: string
          created_at: string
          current_quantity: number
          description: string | null
          id: string
          is_active: boolean | null
          location: string | null
          max_stock_level: number | null
          min_stock_level: number | null
          name: string
          organization_id: string | null
          sku: string
          tenant_id: string
          unit: string
          unit_cost: number | null
          updated_at: string
        }
        Insert: {
          category: string
          created_at?: string
          current_quantity?: number
          description?: string | null
          id?: string
          is_active?: boolean | null
          location?: string | null
          max_stock_level?: number | null
          min_stock_level?: number | null
          name: string
          organization_id?: string | null
          sku: string
          tenant_id: string
          unit?: string
          unit_cost?: number | null
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          current_quantity?: number
          description?: string | null
          id?: string
          is_active?: boolean | null
          location?: string | null
          max_stock_level?: number | null
          min_stock_level?: number | null
          name?: string
          organization_id?: string | null
          sku?: string
          tenant_id?: string
          unit?: string
          unit_cost?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_requisitions: {
        Row: {
          created_at: string
          department: string | null
          id: string
          item_id: string | null
          item_name: string
          notes: string | null
          organization_id: string | null
          processed_at: string | null
          processed_by: string | null
          quantity: number
          requested_by: string | null
          requester_id: string | null
          status: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          department?: string | null
          id?: string
          item_id?: string | null
          item_name: string
          notes?: string | null
          organization_id?: string | null
          processed_at?: string | null
          processed_by?: string | null
          quantity: number
          requested_by?: string | null
          requester_id?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          department?: string | null
          id?: string
          item_id?: string | null
          item_name?: string
          notes?: string | null
          organization_id?: string | null
          processed_at?: string | null
          processed_by?: string | null
          quantity?: number
          requested_by?: string | null
          requester_id?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_requisitions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "store_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_requisitions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_requisitions_processed_by_fkey"
            columns: ["processed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_requisitions_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_requisitions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      store_transactions: {
        Row: {
          created_at: string
          id: string
          item_id: string
          notes: string | null
          performed_by: string | null
          quantity: number
          reason: string | null
          reference: string | null
          tenant_id: string
          type: string
        }
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          notes?: string | null
          performed_by?: string | null
          quantity: number
          reason?: string | null
          reference?: string | null
          tenant_id: string
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          notes?: string | null
          performed_by?: string | null
          quantity?: number
          reason?: string | null
          reference?: string | null
          tenant_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_transactions_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "store_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_transactions_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_transactions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_settings: {
        Row: {
          created_at: string | null
          environment: string | null
          id: string
          is_active: boolean | null
          publishable_key: string | null
          secret_key_encrypted: string | null
          tenant_id: string
          updated_at: string | null
          webhook_secret_encrypted: string | null
        }
        Insert: {
          created_at?: string | null
          environment?: string | null
          id?: string
          is_active?: boolean | null
          publishable_key?: string | null
          secret_key_encrypted?: string | null
          tenant_id: string
          updated_at?: string | null
          webhook_secret_encrypted?: string | null
        }
        Update: {
          created_at?: string | null
          environment?: string | null
          id?: string
          is_active?: boolean | null
          publishable_key?: string | null
          secret_key_encrypted?: string | null
          tenant_id?: string
          updated_at?: string | null
          webhook_secret_encrypted?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stripe_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_achievements: {
        Row: {
          academic_year_id: string | null
          achievement_date: string
          achievement_type: string
          award_name: string | null
          awarded_by: string | null
          certificate_url: string | null
          competition_level: string | null
          created_at: string
          description: string | null
          id: string
          is_public: boolean | null
          points_earned: number | null
          position: string | null
          student_id: string
          tenant_id: string
          term_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          academic_year_id?: string | null
          achievement_date: string
          achievement_type: string
          award_name?: string | null
          awarded_by?: string | null
          certificate_url?: string | null
          competition_level?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean | null
          points_earned?: number | null
          position?: string | null
          student_id: string
          tenant_id: string
          term_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          achievement_date?: string
          achievement_type?: string
          award_name?: string | null
          awarded_by?: string | null
          certificate_url?: string | null
          competition_level?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean | null
          points_earned?: number | null
          position?: string | null
          student_id?: string
          tenant_id?: string
          term_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_achievements_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_achievements_awarded_by_fkey"
            columns: ["awarded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_achievements_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_achievements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_achievements_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_career_interests: {
        Row: {
          career_cluster: string
          discovered_through: string | null
          id: string
          interest_level: string | null
          notes: string | null
          recorded_at: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          career_cluster: string
          discovered_through?: string | null
          id?: string
          interest_level?: string | null
          notes?: string | null
          recorded_at?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          career_cluster?: string
          discovered_through?: string | null
          id?: string
          interest_level?: string | null
          notes?: string | null
          recorded_at?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_career_interests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_career_interests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_certificates: {
        Row: {
          certificate_number: string | null
          certificate_type: string
          certificate_url: string | null
          created_at: string
          description: string | null
          id: string
          is_verified: boolean | null
          issued_by: string | null
          issued_date: string
          metadata: Json | null
          student_id: string
          tenant_id: string
          title: string
          updated_at: string
          valid_until: string | null
          verification_code: string | null
        }
        Insert: {
          certificate_number?: string | null
          certificate_type: string
          certificate_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_verified?: boolean | null
          issued_by?: string | null
          issued_date: string
          metadata?: Json | null
          student_id: string
          tenant_id: string
          title: string
          updated_at?: string
          valid_until?: string | null
          verification_code?: string | null
        }
        Update: {
          certificate_number?: string | null
          certificate_type?: string
          certificate_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_verified?: boolean | null
          issued_by?: string | null
          issued_date?: string
          metadata?: Json | null
          student_id?: string
          tenant_id?: string
          title?: string
          updated_at?: string
          valid_until?: string | null
          verification_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_certificates_issued_by_fkey"
            columns: ["issued_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_certificates_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_certificates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_clubs: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: string
          is_active: boolean | null
          max_members: number | null
          meeting_location: string | null
          meeting_schedule: string | null
          name: string
          organization_id: string | null
          patron_id: string | null
          requirements: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          max_members?: number | null
          meeting_location?: string | null
          meeting_schedule?: string | null
          name: string
          organization_id?: string | null
          patron_id?: string | null
          requirements?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          max_members?: number | null
          meeting_location?: string | null
          meeting_schedule?: string | null
          name?: string
          organization_id?: string | null
          patron_id?: string | null
          requirements?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_clubs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_clubs_patron_id_fkey"
            columns: ["patron_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_clubs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_course_enrollments: {
        Row: {
          course_id: string
          created_at: string | null
          credits_earned: number | null
          enrollment_date: string | null
          grade: string | null
          id: string
          semester_id: string | null
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          course_id: string
          created_at?: string | null
          credits_earned?: number | null
          enrollment_date?: string | null
          grade?: string | null
          id?: string
          semester_id?: string | null
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string | null
          credits_earned?: number | null
          enrollment_date?: string | null
          grade?: string | null
          id?: string
          semester_id?: string | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_course_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_course_enrollments_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_course_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_course_enrollments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_course_registrations: {
        Row: {
          course_offering_id: string
          created_at: string
          enrollment_id: string
          grade: string | null
          grade_points: number | null
          id: string
          marks: number | null
          registration_date: string
          remarks: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          course_offering_id: string
          created_at?: string
          enrollment_id: string
          grade?: string | null
          grade_points?: number | null
          id?: string
          marks?: number | null
          registration_date: string
          remarks?: string | null
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          course_offering_id?: string
          created_at?: string
          enrollment_id?: string
          grade?: string | null
          grade_points?: number | null
          id?: string
          marks?: number | null
          registration_date?: string
          remarks?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_course_registrations_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_course_registrations_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "student_program_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_course_registrations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_course_registrations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_enrollments: {
        Row: {
          academic_year_id: string
          class_section_id: string
          completion_date: string | null
          created_at: string
          enrollment_date: string
          grade_level_id: string
          id: string
          promoted_to: string | null
          status: string
          student_id: string
          tenant_id: string
          term_id: string | null
          transfer_details: Json | null
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          class_section_id: string
          completion_date?: string | null
          created_at?: string
          enrollment_date: string
          grade_level_id: string
          id?: string
          promoted_to?: string | null
          status?: string
          student_id: string
          tenant_id: string
          term_id?: string | null
          transfer_details?: Json | null
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          class_section_id?: string
          completion_date?: string | null
          created_at?: string
          enrollment_date?: string
          grade_level_id?: string
          id?: string
          promoted_to?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          term_id?: string | null
          transfer_details?: Json | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_enrollments_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrollments_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrollments_grade_level_id_fkey"
            columns: ["grade_level_id"]
            isOneToOne: false
            referencedRelation: "grade_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrollments_promoted_to_fkey"
            columns: ["promoted_to"]
            isOneToOne: false
            referencedRelation: "student_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrollments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_enrollments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_exam_registrations: {
        Row: {
          created_at: string
          exam_fee: number | null
          exam_period_id: string
          id: string
          payment_status: string | null
          registration_date: string
          special_arrangements: Json | null
          status: string | null
          student_course_registration_id: string
          student_program_enrollment_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          exam_fee?: number | null
          exam_period_id: string
          id?: string
          payment_status?: string | null
          registration_date?: string
          special_arrangements?: Json | null
          status?: string | null
          student_course_registration_id: string
          student_program_enrollment_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          exam_fee?: number | null
          exam_period_id?: string
          id?: string
          payment_status?: string | null
          registration_date?: string
          special_arrangements?: Json | null
          status?: string | null
          student_course_registration_id?: string
          student_program_enrollment_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_exam_registrations_exam_period_id_fkey"
            columns: ["exam_period_id"]
            isOneToOne: false
            referencedRelation: "exam_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_exam_registrations_student_course_registration_id_fkey"
            columns: ["student_course_registration_id"]
            isOneToOne: false
            referencedRelation: "student_course_registrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_exam_registrations_student_program_enrollment_id_fkey"
            columns: ["student_program_enrollment_id"]
            isOneToOne: false
            referencedRelation: "student_program_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_exam_registrations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_fees: {
        Row: {
          academic_year_id: string | null
          amount: number
          created_at: string | null
          due_date: string | null
          fee_structure_id: string | null
          id: string
          status: string | null
          student_id: string
          tenant_id: string
          term_id: string | null
          updated_at: string | null
        }
        Insert: {
          academic_year_id?: string | null
          amount: number
          created_at?: string | null
          due_date?: string | null
          fee_structure_id?: string | null
          id?: string
          status?: string | null
          student_id: string
          tenant_id: string
          term_id?: string | null
          updated_at?: string | null
        }
        Update: {
          academic_year_id?: string | null
          amount?: number
          created_at?: string | null
          due_date?: string | null
          fee_structure_id?: string | null
          id?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          term_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_fees_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_fees_fee_structure_id_fkey"
            columns: ["fee_structure_id"]
            isOneToOne: false
            referencedRelation: "fee_structures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_fees_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_fees_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_fees_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_gpa_records: {
        Row: {
          academic_year_id: string | null
          calculated_at: string | null
          created_at: string | null
          credits_attempted: number | null
          credits_earned: number | null
          cumulative_gpa: number | null
          id: string
          semester_gpa: number | null
          semester_id: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          academic_year_id?: string | null
          calculated_at?: string | null
          created_at?: string | null
          credits_attempted?: number | null
          credits_earned?: number | null
          cumulative_gpa?: number | null
          id?: string
          semester_gpa?: number | null
          semester_id?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          academic_year_id?: string | null
          calculated_at?: string | null
          created_at?: string | null
          credits_attempted?: number | null
          credits_earned?: number | null
          cumulative_gpa?: number | null
          id?: string
          semester_gpa?: number | null
          semester_id?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_gpa_records_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_gpa_records_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_gpa_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_gpa_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_guardians: {
        Row: {
          can_pickup: boolean
          created_at: string
          custody_rights: string | null
          guardian_id: string
          id: string
          is_emergency_contact: boolean
          is_primary_contact: boolean
          notes: string | null
          relationship: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          can_pickup?: boolean
          created_at?: string
          custody_rights?: string | null
          guardian_id: string
          id?: string
          is_emergency_contact?: boolean
          is_primary_contact?: boolean
          notes?: string | null
          relationship: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          can_pickup?: boolean
          created_at?: string
          custody_rights?: string | null
          guardian_id?: string
          id?: string
          is_emergency_contact?: boolean
          is_primary_contact?: boolean
          notes?: string | null
          relationship?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_guardians_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_guardians_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_guardians_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_house_assignments: {
        Row: {
          academic_year_id: string
          created_at: string
          end_date: string | null
          house_id: string
          id: string
          is_active: boolean | null
          role: string | null
          start_date: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          academic_year_id: string
          created_at?: string
          end_date?: string | null
          house_id: string
          id?: string
          is_active?: boolean | null
          role?: string | null
          start_date?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          end_date?: string | null
          house_id?: string
          id?: string
          is_active?: boolean | null
          role?: string | null
          start_date?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_house_assignments_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_house_assignments_house_id_fkey"
            columns: ["house_id"]
            isOneToOne: false
            referencedRelation: "houses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_house_assignments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_house_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_medical_records: {
        Row: {
          blood_group: string | null
          created_at: string
          current_medications: string | null
          disabilities: string | null
          emergency_medical_contact: string | null
          genotype: string | null
          id: string
          immunization_status: Json | null
          insurance_policy_number: string | null
          insurance_provider: string | null
          known_allergies: string | null
          medical_conditions: string | null
          special_dietary_requirements: string | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          blood_group?: string | null
          created_at?: string
          current_medications?: string | null
          disabilities?: string | null
          emergency_medical_contact?: string | null
          genotype?: string | null
          id?: string
          immunization_status?: Json | null
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          known_allergies?: string | null
          medical_conditions?: string | null
          special_dietary_requirements?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          blood_group?: string | null
          created_at?: string
          current_medications?: string | null
          disabilities?: string | null
          emergency_medical_contact?: string | null
          genotype?: string | null
          id?: string
          immunization_status?: Json | null
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          known_allergies?: string | null
          medical_conditions?: string | null
          special_dietary_requirements?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_medical_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_medical_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_pathway_selections: {
        Row: {
          academic_year_id: string | null
          approved: boolean | null
          approved_at: string | null
          approved_by: string | null
          created_at: string
          id: string
          notes: string | null
          pathway_id: string
          selected_subjects: string[] | null
          selection_date: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id?: string | null
          approved?: boolean | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          pathway_id: string
          selected_subjects?: string[] | null
          selection_date?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          approved?: boolean | null
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          pathway_id?: string
          selected_subjects?: string[] | null
          selection_date?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_pathway_selections_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_pathway_selections_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_pathway_selections_pathway_id_fkey"
            columns: ["pathway_id"]
            isOneToOne: false
            referencedRelation: "subject_pathways"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_pathway_selections_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_pathway_selections_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_prefects: {
        Row: {
          academic_year_id: string | null
          appointed_by: string | null
          appointed_date: string
          created_at: string
          duties: string | null
          end_date: string | null
          house_id: string | null
          id: string
          is_active: boolean | null
          level: string | null
          organization_id: string | null
          position: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id?: string | null
          appointed_by?: string | null
          appointed_date: string
          created_at?: string
          duties?: string | null
          end_date?: string | null
          house_id?: string | null
          id?: string
          is_active?: boolean | null
          level?: string | null
          organization_id?: string | null
          position: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          appointed_by?: string | null
          appointed_date?: string
          created_at?: string
          duties?: string | null
          end_date?: string | null
          house_id?: string | null
          id?: string
          is_active?: boolean | null
          level?: string | null
          organization_id?: string | null
          position?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_prefects_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_prefects_appointed_by_fkey"
            columns: ["appointed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_prefects_house_id_fkey"
            columns: ["house_id"]
            isOneToOne: false
            referencedRelation: "houses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_prefects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_prefects_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_prefects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_program_enrollments: {
        Row: {
          admission_year: number
          created_at: string
          cumulative_gpa: number | null
          current_semester: number | null
          current_year_level: number | null
          expected_completion_year: number
          id: string
          program_id: string
          registration_number: string
          status: string
          student_id: string
          tenant_id: string
          total_credits_earned: number | null
          updated_at: string
        }
        Insert: {
          admission_year: number
          created_at?: string
          cumulative_gpa?: number | null
          current_semester?: number | null
          current_year_level?: number | null
          expected_completion_year: number
          id?: string
          program_id: string
          registration_number: string
          status?: string
          student_id: string
          tenant_id: string
          total_credits_earned?: number | null
          updated_at?: string
        }
        Update: {
          admission_year?: number
          created_at?: string
          cumulative_gpa?: number | null
          current_semester?: number | null
          current_year_level?: number | null
          expected_completion_year?: number
          id?: string
          program_id?: string
          registration_number?: string
          status?: string
          student_id?: string
          tenant_id?: string
          total_credits_earned?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_program_enrollments_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_program_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_program_enrollments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_report_cards: {
        Row: {
          attendance_summary: Json | null
          class_id: string
          class_position: number | null
          class_teacher_comment: string | null
          conduct_grade: string | null
          created_at: string
          days_absent: number | null
          days_present: number | null
          days_total: number | null
          generated_at: string
          id: string
          out_of: number | null
          overall_mean_grade: string | null
          overall_percentage: number | null
          pdf_url: string | null
          principal_comment: string | null
          published_at: string | null
          student_id: string
          tenant_id: string
          term_id: string
          total_earned_points: number | null
          total_possible_points: number | null
          updated_at: string
        }
        Insert: {
          attendance_summary?: Json | null
          class_id: string
          class_position?: number | null
          class_teacher_comment?: string | null
          conduct_grade?: string | null
          created_at?: string
          days_absent?: number | null
          days_present?: number | null
          days_total?: number | null
          generated_at?: string
          id?: string
          out_of?: number | null
          overall_mean_grade?: string | null
          overall_percentage?: number | null
          pdf_url?: string | null
          principal_comment?: string | null
          published_at?: string | null
          student_id: string
          tenant_id: string
          term_id: string
          total_earned_points?: number | null
          total_possible_points?: number | null
          updated_at?: string
        }
        Update: {
          attendance_summary?: Json | null
          class_id?: string
          class_position?: number | null
          class_teacher_comment?: string | null
          conduct_grade?: string | null
          created_at?: string
          days_absent?: number | null
          days_present?: number | null
          days_total?: number | null
          generated_at?: string
          id?: string
          out_of?: number | null
          overall_mean_grade?: string | null
          overall_percentage?: number | null
          pdf_url?: string | null
          principal_comment?: string | null
          published_at?: string | null
          student_id?: string
          tenant_id?: string
          term_id?: string
          total_earned_points?: number | null
          total_possible_points?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_report_cards_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_report_cards_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_report_cards_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_report_cards_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_risk_scores: {
        Row: {
          calculated_at: string | null
          created_at: string | null
          id: string
          recommendations: Json | null
          risk_category: string
          risk_factors: Json | null
          risk_level: string | null
          risk_score: number
          student_id: string
          tenant_id: string
        }
        Insert: {
          calculated_at?: string | null
          created_at?: string | null
          id?: string
          recommendations?: Json | null
          risk_category: string
          risk_factors?: Json | null
          risk_level?: string | null
          risk_score: number
          student_id: string
          tenant_id: string
        }
        Update: {
          calculated_at?: string | null
          created_at?: string | null
          id?: string
          recommendations?: Json | null
          risk_category?: string
          risk_factors?: Json | null
          risk_level?: string | null
          risk_score?: number
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_risk_scores_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_risk_scores_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_scholarships: {
        Row: {
          academic_year_id: string
          approval_date: string | null
          approved_by: string | null
          created_at: string
          id: string
          notes: string | null
          scholarship_id: string
          student_id: string
        }
        Insert: {
          academic_year_id: string
          approval_date?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          scholarship_id: string
          student_id: string
        }
        Update: {
          academic_year_id?: string
          approval_date?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          notes?: string | null
          scholarship_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_scholarships_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_scholarships_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_scholarships_scholarship_id_fkey"
            columns: ["scholarship_id"]
            isOneToOne: false
            referencedRelation: "scholarships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_scholarships_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_subject_combinations: {
        Row: {
          academic_year_id: string | null
          approved_by: string | null
          change_reason: string | null
          combination_id: string
          created_at: string
          enrolled_date: string
          id: string
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id?: string | null
          approved_by?: string | null
          change_reason?: string | null
          combination_id: string
          created_at?: string
          enrolled_date?: string
          id?: string
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string | null
          approved_by?: string | null
          change_reason?: string | null
          combination_id?: string
          created_at?: string
          enrolled_date?: string
          id?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_subject_combinations_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_combinations_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_combinations_combination_id_fkey"
            columns: ["combination_id"]
            isOneToOne: false
            referencedRelation: "subject_combinations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_combinations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_combinations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_transport: {
        Row: {
          created_at: string | null
          dropoff_stop_id: string | null
          end_date: string | null
          id: string
          is_active: boolean | null
          pickup_stop_id: string | null
          route_id: string
          start_date: string
          student_id: string
          tenant_id: string
          updated_at: string | null
          uses_afternoon: boolean | null
          uses_morning: boolean | null
        }
        Insert: {
          created_at?: string | null
          dropoff_stop_id?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean | null
          pickup_stop_id?: string | null
          route_id: string
          start_date?: string
          student_id: string
          tenant_id: string
          updated_at?: string | null
          uses_afternoon?: boolean | null
          uses_morning?: boolean | null
        }
        Update: {
          created_at?: string | null
          dropoff_stop_id?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean | null
          pickup_stop_id?: string | null
          route_id?: string
          start_date?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
          uses_afternoon?: boolean | null
          uses_morning?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "student_transport_dropoff_stop_id_fkey"
            columns: ["dropoff_stop_id"]
            isOneToOne: false
            referencedRelation: "route_stops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_transport_pickup_stop_id_fkey"
            columns: ["pickup_stop_id"]
            isOneToOne: false
            referencedRelation: "route_stops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_transport_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "transport_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_transport_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_transport_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_welfare_records: {
        Row: {
          created_at: string | null
          details: string | null
          follow_up_date: string | null
          follow_up_required: boolean | null
          id: string
          is_confidential: boolean | null
          record_date: string
          record_type: string
          recorded_by: string | null
          student_id: string
          summary: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          details?: string | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          is_confidential?: boolean | null
          record_date: string
          record_type: string
          recorded_by?: string | null
          student_id: string
          summary: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          details?: string | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string
          is_confidential?: boolean | null
          record_date?: string
          record_type?: string
          recorded_by?: string | null
          student_id?: string
          summary?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_welfare_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_welfare_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          admission_number: string
          created_at: string
          current_status: string
          date_of_birth: string
          deleted_at: string | null
          enrollment_date: string
          first_name: string
          gender: string
          graduation_date: string | null
          guardian_email: string | null
          guardian_name: string | null
          guardian_phone: string | null
          guardian_relationship: string | null
          id: string
          last_name: string
          middle_name: string | null
          national_id: string | null
          nationality: string | null
          notes: string | null
          organization_id: string
          photo_url: string | null
          preferred_name: string | null
          profile_id: string | null
          special_needs: string | null
          tenant_id: string
          updated_at: string
          withdrawal_date: string | null
          withdrawal_reason: string | null
        }
        Insert: {
          admission_number: string
          created_at?: string
          current_status?: string
          date_of_birth: string
          deleted_at?: string | null
          enrollment_date: string
          first_name: string
          gender: string
          graduation_date?: string | null
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          guardian_relationship?: string | null
          id?: string
          last_name: string
          middle_name?: string | null
          national_id?: string | null
          nationality?: string | null
          notes?: string | null
          organization_id: string
          photo_url?: string | null
          preferred_name?: string | null
          profile_id?: string | null
          special_needs?: string | null
          tenant_id: string
          updated_at?: string
          withdrawal_date?: string | null
          withdrawal_reason?: string | null
        }
        Update: {
          admission_number?: string
          created_at?: string
          current_status?: string
          date_of_birth?: string
          deleted_at?: string | null
          enrollment_date?: string
          first_name?: string
          gender?: string
          graduation_date?: string | null
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          guardian_relationship?: string | null
          id?: string
          last_name?: string
          middle_name?: string | null
          national_id?: string | null
          nationality?: string | null
          notes?: string | null
          organization_id?: string
          photo_url?: string | null
          preferred_name?: string | null
          profile_id?: string | null
          special_needs?: string | null
          tenant_id?: string
          updated_at?: string
          withdrawal_date?: string | null
          withdrawal_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "students_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "students_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subject_assignments: {
        Row: {
          academic_year_id: string
          assigned_at: string
          class_id: string
          created_at: string
          id: string
          is_active: boolean | null
          subject_id: string
          teacher_user_id: string
          tenant_id: string
          term_id: string | null
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          assigned_at?: string
          class_id: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          subject_id: string
          teacher_user_id: string
          tenant_id: string
          term_id?: string | null
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          assigned_at?: string
          class_id?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          subject_id?: string
          teacher_user_id?: string
          tenant_id?: string
          term_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subject_assignments_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_assignments_teacher_user_id_fkey"
            columns: ["teacher_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_assignments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      subject_combinations: {
        Row: {
          career_paths: string | null
          combination_code: string
          combination_name: string
          created_at: string
          id: string
          is_active: boolean | null
          max_capacity: number | null
          organization_id: string | null
          requirements: string | null
          stream: string | null
          subjects: string[]
          tenant_id: string
          updated_at: string
        }
        Insert: {
          career_paths?: string | null
          combination_code: string
          combination_name: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          max_capacity?: number | null
          organization_id?: string | null
          requirements?: string | null
          stream?: string | null
          subjects: string[]
          tenant_id: string
          updated_at?: string
        }
        Update: {
          career_paths?: string | null
          combination_code?: string
          combination_name?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          max_capacity?: number | null
          organization_id?: string | null
          requirements?: string | null
          stream?: string | null
          subjects?: string[]
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subject_combinations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_combinations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subject_pathways: {
        Row: {
          compulsory_subjects: string[] | null
          created_at: string
          description: string | null
          elective_groups: Json | null
          grade_levels: number[] | null
          id: string
          is_active: boolean | null
          max_subjects: number | null
          min_subjects: number | null
          organization_id: string | null
          pathway_name: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          compulsory_subjects?: string[] | null
          created_at?: string
          description?: string | null
          elective_groups?: Json | null
          grade_levels?: number[] | null
          id?: string
          is_active?: boolean | null
          max_subjects?: number | null
          min_subjects?: number | null
          organization_id?: string | null
          pathway_name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          compulsory_subjects?: string[] | null
          created_at?: string
          description?: string | null
          elective_groups?: Json | null
          grade_levels?: number[] | null
          id?: string
          is_active?: boolean | null
          max_subjects?: number | null
          min_subjects?: number | null
          organization_id?: string | null
          pathway_name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subject_pathways_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_pathways_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subjects: {
        Row: {
          category: string | null
          code: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          category?: string | null
          code: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subjects_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_files: {
        Row: {
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          submission_id: string
          tenant_id: string
          uploaded_at: string | null
        }
        Insert: {
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          submission_id: string
          tenant_id: string
          uploaded_at?: string | null
        }
        Update: {
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          submission_id?: string
          tenant_id?: string
          uploaded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "submission_files_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "assignment_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_files_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_rubric_scores: {
        Row: {
          created_at: string | null
          criteria_id: string
          feedback: string | null
          graded_at: string | null
          graded_by: string | null
          id: string
          level_id: string | null
          points_awarded: number | null
          submission_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          criteria_id: string
          feedback?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          level_id?: string | null
          points_awarded?: number | null
          submission_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          criteria_id?: string
          feedback?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          level_id?: string | null
          points_awarded?: number | null
          submission_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_rubric_scores_criteria_id_fkey"
            columns: ["criteria_id"]
            isOneToOne: false
            referencedRelation: "rubric_criteria"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_rubric_scores_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "rubric_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_rubric_scores_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "assignment_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_rubric_scores_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_addons: {
        Row: {
          code: string
          created_at: string | null
          description: string | null
          features: Json | null
          id: string
          is_active: boolean | null
          name: string
          price_monthly: number
          unit_type: string | null
          updated_at: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          name: string
          price_monthly: number
          unit_type?: string | null
          updated_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          name?: string
          price_monthly?: number
          unit_type?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      subscription_invoices: {
        Row: {
          amount: number
          billing_period_end: string
          billing_period_start: string
          created_at: string | null
          currency: string | null
          due_date: string
          id: string
          invoice_number: string
          line_items: Json
          paid_at: string | null
          status: string | null
          tax_amount: number | null
          tenant_id: string
          total_amount: number
          updated_at: string | null
        }
        Insert: {
          amount: number
          billing_period_end: string
          billing_period_start: string
          created_at?: string | null
          currency?: string | null
          due_date: string
          id?: string
          invoice_number: string
          line_items?: Json
          paid_at?: string | null
          status?: string | null
          tax_amount?: number | null
          tenant_id: string
          total_amount: number
          updated_at?: string | null
        }
        Update: {
          amount?: number
          billing_period_end?: string
          billing_period_start?: string
          created_at?: string | null
          currency?: string | null
          due_date?: string
          id?: string
          invoice_number?: string
          line_items?: Json
          paid_at?: string | null
          status?: string | null
          tax_amount?: number | null
          tenant_id?: string
          total_amount?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount: number
          created_at: string | null
          currency: string | null
          id: string
          invoice_id: string | null
          payment_method: string
          payment_reference: string | null
          processed_at: string | null
          status: string | null
          tenant_id: string
        }
        Insert: {
          amount: number
          created_at?: string | null
          currency?: string | null
          id?: string
          invoice_id?: string | null
          payment_method: string
          payment_reference?: string | null
          processed_at?: string | null
          status?: string | null
          tenant_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          currency?: string | null
          id?: string
          invoice_id?: string | null
          payment_method?: string
          payment_reference?: string | null
          processed_at?: string | null
          status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "subscription_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          code: string
          created_at: string | null
          description: string | null
          features: Json
          id: string
          is_active: boolean | null
          max_staff: number | null
          max_students: number | null
          name: string
          price_annually: number | null
          price_monthly: number | null
          tier: string
          updated_at: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          description?: string | null
          features?: Json
          id?: string
          is_active?: boolean | null
          max_staff?: number | null
          max_students?: number | null
          name: string
          price_annually?: number | null
          price_monthly?: number | null
          tier: string
          updated_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          description?: string | null
          features?: Json
          id?: string
          is_active?: boolean | null
          max_staff?: number | null
          max_students?: number | null
          name?: string
          price_annually?: number | null
          price_monthly?: number | null
          tier?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      supervisor_evaluations: {
        Row: {
          additional_comments: string | null
          areas_for_improvement: string | null
          attendance_rating: number | null
          communication_rating: number | null
          created_at: string | null
          evaluation_date: string
          evaluation_type: string
          evaluator_name: string | null
          evaluator_role: string | null
          id: string
          initiative_rating: number | null
          overall_rating: number | null
          placement_id: string
          punctuality_rating: number | null
          recommendation: string | null
          safety_compliance_rating: number | null
          strengths: string | null
          supervisor_signature_url: string | null
          teamwork_rating: number | null
          technical_skills_rating: number | null
          tenant_id: string
          updated_at: string | null
          work_quality_rating: number | null
        }
        Insert: {
          additional_comments?: string | null
          areas_for_improvement?: string | null
          attendance_rating?: number | null
          communication_rating?: number | null
          created_at?: string | null
          evaluation_date: string
          evaluation_type: string
          evaluator_name?: string | null
          evaluator_role?: string | null
          id?: string
          initiative_rating?: number | null
          overall_rating?: number | null
          placement_id: string
          punctuality_rating?: number | null
          recommendation?: string | null
          safety_compliance_rating?: number | null
          strengths?: string | null
          supervisor_signature_url?: string | null
          teamwork_rating?: number | null
          technical_skills_rating?: number | null
          tenant_id: string
          updated_at?: string | null
          work_quality_rating?: number | null
        }
        Update: {
          additional_comments?: string | null
          areas_for_improvement?: string | null
          attendance_rating?: number | null
          communication_rating?: number | null
          created_at?: string | null
          evaluation_date?: string
          evaluation_type?: string
          evaluator_name?: string | null
          evaluator_role?: string | null
          id?: string
          initiative_rating?: number | null
          overall_rating?: number | null
          placement_id?: string
          punctuality_rating?: number | null
          recommendation?: string | null
          safety_compliance_rating?: number | null
          strengths?: string | null
          supervisor_signature_url?: string | null
          teamwork_rating?: number | null
          technical_skills_rating?: number | null
          tenant_id?: string
          updated_at?: string | null
          work_quality_rating?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "supervisor_evaluations_placement_id_fkey"
            columns: ["placement_id"]
            isOneToOne: false
            referencedRelation: "attachment_placements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supervisor_evaluations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          category: string | null
          contact_email: string | null
          contact_person: string | null
          contact_phone: string | null
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          notes: string | null
          organization_id: string | null
          payment_terms: string | null
          rating: number | null
          tax_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          category?: string | null
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          notes?: string | null
          organization_id?: string | null
          payment_terms?: string | null
          rating?: number | null
          tax_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          category?: string | null
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          notes?: string | null
          organization_id?: string | null
          payment_terms?: string | null
          rating?: number | null
          tax_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suppliers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          category: string | null
          created_at: string | null
          description: string | null
          id: string
          priority: string | null
          resolution: string | null
          resolved_at: string | null
          status: string | null
          subject: string
          tenant_id: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          assigned_to?: string | null
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          priority?: string | null
          resolution?: string | null
          resolved_at?: string | null
          status?: string | null
          subject: string
          tenant_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          priority?: string | null
          resolution?: string | null
          resolved_at?: string | null
          status?: string | null
          subject?: string
          tenant_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
        ]
      }
      supported_locales: {
        Row: {
          code: string
          created_at: string | null
          id: string
          is_active: boolean | null
          is_rtl: boolean | null
          name: string
          native_name: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_rtl?: boolean | null
          name: string
          native_name?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_rtl?: boolean | null
          name?: string
          native_name?: string | null
        }
        Relationships: []
      }
      system_health_metrics: {
        Row: {
          id: string
          metric_type: string
          recorded_at: string | null
          tags: Json | null
          unit: string | null
          value: number
        }
        Insert: {
          id?: string
          metric_type: string
          recorded_at?: string | null
          tags?: Json | null
          unit?: string | null
          value: number
        }
        Update: {
          id?: string
          metric_type?: string
          recorded_at?: string | null
          tags?: Json | null
          unit?: string | null
          value?: number
        }
        Relationships: []
      }
      system_notifications: {
        Row: {
          created_at: string | null
          created_by: string | null
          end_at: string | null
          id: string
          is_dismissible: boolean | null
          message: string
          start_at: string | null
          target_audience: string | null
          title: string
          type: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          end_at?: string | null
          id?: string
          is_dismissible?: boolean | null
          message: string
          start_at?: string | null
          target_audience?: string | null
          title: string
          type?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          end_at?: string | null
          id?: string
          is_dismissible?: boolean | null
          message?: string
          start_at?: string | null
          target_audience?: string | null
          title?: string
          type?: string | null
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          is_encrypted: boolean
          key: string
          tenant_id: string | null
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          category: string
          created_at?: string
          description?: string | null
          id?: string
          is_encrypted?: boolean
          key: string
          tenant_id?: string | null
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          is_encrypted?: boolean
          key?: string
          tenant_id?: string | null
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "system_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "system_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_config: {
        Row: {
          config_key: string
          config_value: Json
          created_at: string | null
          description: string | null
          id: string
          is_sensitive: boolean | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          config_key: string
          config_value: Json
          created_at?: string | null
          description?: string | null
          id?: string
          is_sensitive?: boolean | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          config_key?: string
          config_value?: Json
          created_at?: string | null
          description?: string | null
          id?: string
          is_sensitive?: boolean | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_config_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_feature_flags: {
        Row: {
          configuration: Json | null
          created_at: string | null
          created_by: string | null
          disabled_at: string | null
          enabled_at: string | null
          feature_key: string
          id: string
          is_enabled: boolean
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          configuration?: Json | null
          created_at?: string | null
          created_by?: string | null
          disabled_at?: string | null
          enabled_at?: string | null
          feature_key: string
          id?: string
          is_enabled?: boolean
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          configuration?: Json | null
          created_at?: string | null
          created_by?: string | null
          disabled_at?: string | null
          enabled_at?: string | null
          feature_key?: string
          id?: string
          is_enabled?: boolean
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_feature_flags_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_feature_overrides: {
        Row: {
          created_at: string | null
          feature_key: string
          id: string
          is_enabled: boolean
          overridden_by: string | null
          override_reason: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          feature_key: string
          id?: string
          is_enabled: boolean
          overridden_by?: string | null
          override_reason?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          feature_key?: string
          id?: string
          is_enabled?: boolean
          overridden_by?: string | null
          override_reason?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_feature_overrides_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_plans: {
        Row: {
          addons: Json | null
          cancelled_at: string | null
          created_at: string | null
          expires_at: string | null
          id: string
          plan_id: string | null
          started_at: string | null
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          addons?: Json | null
          cancelled_at?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          plan_id?: string | null
          started_at?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          addons?: Json | null
          cancelled_at?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          plan_id?: string | null
          started_at?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_plans_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_plans_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_security_settings: {
        Row: {
          created_at: string | null
          id: string
          ip_whitelist: string[] | null
          lockout_duration_minutes: number | null
          max_login_attempts: number | null
          password_min_length: number | null
          password_require_special: boolean | null
          require_mfa: boolean | null
          session_timeout_minutes: number | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          ip_whitelist?: string[] | null
          lockout_duration_minutes?: number | null
          max_login_attempts?: number | null
          password_min_length?: number | null
          password_require_special?: boolean | null
          require_mfa?: boolean | null
          session_timeout_minutes?: number | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          ip_whitelist?: string[] | null
          lockout_duration_minutes?: number | null
          max_login_attempts?: number | null
          password_min_length?: number | null
          password_require_special?: boolean | null
          require_mfa?: boolean | null
          session_timeout_minutes?: number | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_security_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_settings: {
        Row: {
          created_at: string | null
          id: string
          setting_category: string
          settings: Json
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          setting_category: string
          settings?: Json
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          setting_category?: string
          settings?: Json
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_subscription: {
        Row: {
          cancel_at_period_end: boolean | null
          cancelled_at: string | null
          created_at: string | null
          current_period_end: string | null
          current_period_start: string | null
          id: string
          plan_id: string | null
          status: string
          tenant_id: string
          trial_ends_at: string | null
          updated_at: string | null
        }
        Insert: {
          cancel_at_period_end?: boolean | null
          cancelled_at?: string | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_id?: string | null
          status: string
          tenant_id: string
          trial_ends_at?: string | null
          updated_at?: string | null
        }
        Update: {
          cancel_at_period_end?: boolean | null
          cancelled_at?: string | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_id?: string | null
          status?: string
          tenant_id?: string
          trial_ends_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_subscription_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plan_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_subscription_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          country_code: string
          country_preset_id: string | null
          created_at: string
          currency: string
          domain: string | null
          features: Json | null
          id: string
          is_active: boolean | null
          max_schools: number | null
          max_staff: number | null
          max_students: number | null
          name: string
          settings: Json | null
          slug: string
          status: string
          subscription_id: string | null
          subscription_status: string | null
          subscription_tier: string | null
          timezone: string
          type: string
          updated_at: string
        }
        Insert: {
          country_code: string
          country_preset_id?: string | null
          created_at?: string
          currency?: string
          domain?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          max_schools?: number | null
          max_staff?: number | null
          max_students?: number | null
          name: string
          settings?: Json | null
          slug: string
          status?: string
          subscription_id?: string | null
          subscription_status?: string | null
          subscription_tier?: string | null
          timezone?: string
          type: string
          updated_at?: string
        }
        Update: {
          country_code?: string
          country_preset_id?: string | null
          created_at?: string
          currency?: string
          domain?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          max_schools?: number | null
          max_staff?: number | null
          max_students?: number | null
          name?: string
          settings?: Json | null
          slug?: string
          status?: string
          subscription_id?: string | null
          subscription_status?: string | null
          subscription_tier?: string | null
          timezone?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      term_grade_summaries: {
        Row: {
          calculated_at: string
          class_position: number | null
          created_at: string
          hod_comment: string | null
          id: string
          letter_grade: string | null
          out_of: number | null
          percentage: number | null
          points: number | null
          student_id: string
          subject_id: string
          teacher_comment: string | null
          tenant_id: string
          term_id: string
          total_possible: number
          total_score: number
          updated_at: string
        }
        Insert: {
          calculated_at?: string
          class_position?: number | null
          created_at?: string
          hod_comment?: string | null
          id?: string
          letter_grade?: string | null
          out_of?: number | null
          percentage?: number | null
          points?: number | null
          student_id: string
          subject_id: string
          teacher_comment?: string | null
          tenant_id: string
          term_id: string
          total_possible?: number
          total_score: number
          updated_at?: string
        }
        Update: {
          calculated_at?: string
          class_position?: number | null
          created_at?: string
          hod_comment?: string | null
          id?: string
          letter_grade?: string | null
          out_of?: number | null
          percentage?: number | null
          points?: number | null
          student_id?: string
          subject_id?: string
          teacher_comment?: string | null
          tenant_id?: string
          term_id?: string
          total_possible?: number
          total_score?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "term_grade_summaries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "term_grade_summaries_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "term_grade_summaries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "term_grade_summaries_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      terms: {
        Row: {
          academic_year_id: string
          created_at: string
          end_date: string
          id: string
          is_current: boolean
          name: string
          number: number
          start_date: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          created_at?: string
          end_date: string
          id?: string
          is_current?: boolean
          name: string
          number: number
          start_date: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          end_date?: string
          id?: string
          is_current?: boolean
          name?: string
          number?: number
          start_date?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "terms_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "terms_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tertiary_exam_invigilators: {
        Row: {
          assigned_date: string
          created_at: string
          exam_venue_id: string | null
          id: string
          invigilator_role: string
          staff_id: string
          status: string | null
          tenant_id: string
          tertiary_exam_timetable_id: string
          updated_at: string
        }
        Insert: {
          assigned_date?: string
          created_at?: string
          exam_venue_id?: string | null
          id?: string
          invigilator_role: string
          staff_id: string
          status?: string | null
          tenant_id: string
          tertiary_exam_timetable_id: string
          updated_at?: string
        }
        Update: {
          assigned_date?: string
          created_at?: string
          exam_venue_id?: string | null
          id?: string
          invigilator_role?: string
          staff_id?: string
          status?: string | null
          tenant_id?: string
          tertiary_exam_timetable_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tertiary_exam_invigilators_exam_venue_id_fkey"
            columns: ["exam_venue_id"]
            isOneToOne: false
            referencedRelation: "exam_venues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tertiary_exam_invigilators_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tertiary_exam_invigilators_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tertiary_exam_invigilators_tertiary_exam_timetable_id_fkey"
            columns: ["tertiary_exam_timetable_id"]
            isOneToOne: false
            referencedRelation: "tertiary_exam_timetable"
            referencedColumns: ["id"]
          },
        ]
      }
      tertiary_exam_timetable: {
        Row: {
          course_offering_id: string
          created_at: string
          duration_minutes: number
          end_time: string
          exam_code: string | null
          exam_date: string
          exam_period_id: string
          id: string
          instructions: string | null
          start_time: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          course_offering_id: string
          created_at?: string
          duration_minutes: number
          end_time: string
          exam_code?: string | null
          exam_date: string
          exam_period_id: string
          id?: string
          instructions?: string | null
          start_time: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          course_offering_id?: string
          created_at?: string
          duration_minutes?: number
          end_time?: string
          exam_code?: string | null
          exam_date?: string
          exam_period_id?: string
          id?: string
          instructions?: string | null
          start_time?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tertiary_exam_timetable_course_offering_id_fkey"
            columns: ["course_offering_id"]
            isOneToOne: false
            referencedRelation: "course_offerings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tertiary_exam_timetable_exam_period_id_fkey"
            columns: ["exam_period_id"]
            isOneToOne: false
            referencedRelation: "exam_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tertiary_exam_timetable_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      thesis_examiners: {
        Row: {
          comments: string | null
          created_at: string | null
          examiner_id: string
          examiner_type: string | null
          id: string
          recommendation: string | null
          submitted_at: string | null
          thesis_id: string
        }
        Insert: {
          comments?: string | null
          created_at?: string | null
          examiner_id: string
          examiner_type?: string | null
          id?: string
          recommendation?: string | null
          submitted_at?: string | null
          thesis_id: string
        }
        Update: {
          comments?: string | null
          created_at?: string | null
          examiner_id?: string
          examiner_type?: string | null
          id?: string
          recommendation?: string | null
          submitted_at?: string | null
          thesis_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "thesis_examiners_examiner_id_fkey"
            columns: ["examiner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thesis_examiners_thesis_id_fkey"
            columns: ["thesis_id"]
            isOneToOne: false
            referencedRelation: "thesis_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      thesis_submissions: {
        Row: {
          abstract: string | null
          co_supervisor_id: string | null
          created_at: string | null
          defense_date: string | null
          document_url: string | null
          examiner_comments: string | null
          grade: string | null
          id: string
          metadata: Json | null
          program_id: string
          status: string | null
          student_id: string
          submission_date: string | null
          supervisor_id: string
          tenant_id: string
          thesis_type: string
          title: string
          updated_at: string | null
        }
        Insert: {
          abstract?: string | null
          co_supervisor_id?: string | null
          created_at?: string | null
          defense_date?: string | null
          document_url?: string | null
          examiner_comments?: string | null
          grade?: string | null
          id?: string
          metadata?: Json | null
          program_id: string
          status?: string | null
          student_id: string
          submission_date?: string | null
          supervisor_id: string
          tenant_id: string
          thesis_type: string
          title: string
          updated_at?: string | null
        }
        Update: {
          abstract?: string | null
          co_supervisor_id?: string | null
          created_at?: string | null
          defense_date?: string | null
          document_url?: string | null
          examiner_comments?: string | null
          grade?: string | null
          id?: string
          metadata?: Json | null
          program_id?: string
          status?: string | null
          student_id?: string
          submission_date?: string | null
          supervisor_id?: string
          tenant_id?: string
          thesis_type?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "thesis_submissions_co_supervisor_id_fkey"
            columns: ["co_supervisor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thesis_submissions_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "academic_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thesis_submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thesis_submissions_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "thesis_submissions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_entries: {
        Row: {
          class_section_id: string
          created_at: string
          day_of_week: string
          end_time: string
          id: string
          notes: string | null
          period_number: number
          room: string | null
          start_time: string
          subject_id: string
          teacher_id: string | null
          tenant_id: string
          timetable_id: string
          updated_at: string
        }
        Insert: {
          class_section_id: string
          created_at?: string
          day_of_week: string
          end_time: string
          id?: string
          notes?: string | null
          period_number: number
          room?: string | null
          start_time: string
          subject_id: string
          teacher_id?: string | null
          tenant_id: string
          timetable_id: string
          updated_at?: string
        }
        Update: {
          class_section_id?: string
          created_at?: string
          day_of_week?: string
          end_time?: string
          id?: string
          notes?: string | null
          period_number?: number
          room?: string | null
          start_time?: string
          subject_id?: string
          teacher_id?: string | null
          tenant_id?: string
          timetable_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "timetable_entries_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_entries_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_entries_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_entries_timetable_id_fkey"
            columns: ["timetable_id"]
            isOneToOne: false
            referencedRelation: "timetables"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_slots: {
        Row: {
          created_at: string | null
          day_of_week: number | null
          end_time: string
          id: string
          is_active: boolean | null
          name: string
          order_index: number | null
          slot_type: string | null
          start_time: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          day_of_week?: number | null
          end_time: string
          id?: string
          is_active?: boolean | null
          name: string
          order_index?: number | null
          slot_type?: string | null
          start_time: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          day_of_week?: number | null
          end_time?: string
          id?: string
          is_active?: boolean | null
          name?: string
          order_index?: number | null
          slot_type?: string | null
          start_time?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "timetable_slots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      timetables: {
        Row: {
          academic_year_id: string
          created_at: string
          effective_from: string
          effective_to: string | null
          id: string
          is_active: boolean
          name: string
          organization_id: string
          tenant_id: string
          term_id: string | null
          type: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          created_at?: string
          effective_from: string
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          tenant_id: string
          term_id?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          tenant_id?: string
          term_id?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "timetables_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetables_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetables_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetables_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      toilet_training_logs: {
        Row: {
          created_at: string
          id: string
          location: string | null
          log_date: string
          log_time: string
          notes: string | null
          prompted: boolean | null
          recorded_by: string | null
          student_id: string
          success: boolean
          tenant_id: string
          type: string
        }
        Insert: {
          created_at?: string
          id?: string
          location?: string | null
          log_date: string
          log_time: string
          notes?: string | null
          prompted?: boolean | null
          recorded_by?: string | null
          student_id: string
          success: boolean
          tenant_id: string
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          location?: string | null
          log_date?: string
          log_time?: string
          notes?: string | null
          prompted?: boolean | null
          recorded_by?: string | null
          student_id?: string
          success?: boolean
          tenant_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "toilet_training_logs_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "toilet_training_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "toilet_training_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_departments: {
        Row: {
          certification_body: string | null
          code: string
          created_at: string | null
          description: string | null
          equipment_requirements: string | null
          hod_id: string | null
          id: string
          is_active: boolean | null
          max_capacity: number | null
          metadata: Json | null
          name: string
          tenant_id: string
          trade_category: string | null
          updated_at: string | null
          workshop_location: string | null
        }
        Insert: {
          certification_body?: string | null
          code: string
          created_at?: string | null
          description?: string | null
          equipment_requirements?: string | null
          hod_id?: string | null
          id?: string
          is_active?: boolean | null
          max_capacity?: number | null
          metadata?: Json | null
          name: string
          tenant_id: string
          trade_category?: string | null
          updated_at?: string | null
          workshop_location?: string | null
        }
        Update: {
          certification_body?: string | null
          code?: string
          created_at?: string | null
          description?: string | null
          equipment_requirements?: string | null
          hod_id?: string | null
          id?: string
          is_active?: boolean | null
          max_capacity?: number | null
          metadata?: Json | null
          name?: string
          tenant_id?: string
          trade_category?: string | null
          updated_at?: string | null
          workshop_location?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trade_departments_hod_id_fkey"
            columns: ["hod_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_departments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      transcript_requests: {
        Row: {
          created_at: string | null
          destination: string | null
          fee_paid: boolean | null
          id: string
          processed_at: string | null
          processed_by: string | null
          purpose: string | null
          request_type: string | null
          requested_by: string
          status: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          destination?: string | null
          fee_paid?: boolean | null
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          purpose?: string | null
          request_type?: string | null
          requested_by: string
          status?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          destination?: string | null
          fee_paid?: boolean | null
          id?: string
          processed_at?: string | null
          processed_by?: string | null
          purpose?: string | null
          request_type?: string | null
          requested_by?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transcript_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transcript_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      transcripts: {
        Row: {
          academic_year_id: string
          created_at: string
          credits_attempted: number | null
          credits_earned: number | null
          cumulative_gpa: number | null
          enrollment_id: string
          id: string
          is_finalized: boolean
          semester: number
          semester_gpa: number | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          created_at?: string
          credits_attempted?: number | null
          credits_earned?: number | null
          cumulative_gpa?: number | null
          enrollment_id: string
          id?: string
          is_finalized?: boolean
          semester: number
          semester_gpa?: number | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          credits_attempted?: number | null
          credits_earned?: number | null
          cumulative_gpa?: number | null
          enrollment_id?: string
          id?: string
          is_finalized?: boolean
          semester?: number
          semester_gpa?: number | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transcripts_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transcripts_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "student_program_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transcripts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      translations: {
        Row: {
          created_at: string | null
          id: string
          is_custom: boolean | null
          key: string
          locale_code: string
          namespace: string
          tenant_id: string | null
          updated_at: string | null
          value: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_custom?: boolean | null
          key: string
          locale_code: string
          namespace: string
          tenant_id?: string | null
          updated_at?: string | null
          value: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_custom?: boolean | null
          key?: string
          locale_code?: string
          namespace?: string
          tenant_id?: string | null
          updated_at?: string | null
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "translations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_assignments: {
        Row: {
          academic_year_id: string
          created_at: string
          end_date: string | null
          id: string
          is_active: boolean
          route_id: string
          start_date: string
          stop_id: string | null
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          academic_year_id: string
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          route_id: string
          start_date: string
          stop_id?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          route_id?: string
          start_date?: string
          stop_id?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_assignments_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_assignments_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "transport_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_assignments_stop_id_fkey"
            columns: ["stop_id"]
            isOneToOne: false
            referencedRelation: "route_stops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_assignments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_drivers: {
        Row: {
          created_at: string
          date_of_birth: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          first_name: string
          hire_date: string | null
          id: string
          last_name: string
          license_class: string | null
          license_expiry: string
          license_number: string
          national_id: string | null
          notes: string | null
          organization_id: string
          phone: string
          staff_id: string | null
          status: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          date_of_birth?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          first_name: string
          hire_date?: string | null
          id?: string
          last_name: string
          license_class?: string | null
          license_expiry: string
          license_number: string
          national_id?: string | null
          notes?: string | null
          organization_id: string
          phone: string
          staff_id?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_of_birth?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          first_name?: string
          hire_date?: string | null
          id?: string
          last_name?: string
          license_class?: string | null
          license_expiry?: string
          license_number?: string
          national_id?: string | null
          notes?: string | null
          organization_id?: string
          phone?: string
          staff_id?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_drivers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_drivers_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_drivers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_routes: {
        Row: {
          capacity: number | null
          created_at: string
          description: string | null
          driver_name: string | null
          driver_phone: string | null
          id: string
          is_active: boolean
          monthly_fee: number | null
          organization_id: string
          route_code: string | null
          route_name: string
          tenant_id: string
          updated_at: string
          vehicle_registration: string | null
        }
        Insert: {
          capacity?: number | null
          created_at?: string
          description?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          id?: string
          is_active?: boolean
          monthly_fee?: number | null
          organization_id: string
          route_code?: string | null
          route_name: string
          tenant_id: string
          updated_at?: string
          vehicle_registration?: string | null
        }
        Update: {
          capacity?: number | null
          created_at?: string
          description?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          id?: string
          is_active?: boolean
          monthly_fee?: number | null
          organization_id?: string
          route_code?: string | null
          route_name?: string
          tenant_id?: string
          updated_at?: string
          vehicle_registration?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_routes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_routes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_stops: {
        Row: {
          address: string | null
          created_at: string | null
          description: string | null
          dropoff_time: string | null
          id: string
          is_active: boolean | null
          landmark: string | null
          latitude: number | null
          longitude: number | null
          name: string
          pickup_time: string | null
          route_id: string | null
          sequence_order: number | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          address?: string | null
          created_at?: string | null
          description?: string | null
          dropoff_time?: string | null
          id?: string
          is_active?: boolean | null
          landmark?: string | null
          latitude?: number | null
          longitude?: number | null
          name: string
          pickup_time?: string | null
          route_id?: string | null
          sequence_order?: number | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string | null
          description?: string | null
          dropoff_time?: string | null
          id?: string
          is_active?: boolean | null
          landmark?: string | null
          latitude?: number | null
          longitude?: number | null
          name?: string
          pickup_time?: string | null
          route_id?: string | null
          sequence_order?: number | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_stops_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "transport_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_trips: {
        Row: {
          arrival_time: string | null
          created_at: string
          departure_time: string | null
          driver_id: string | null
          id: string
          notes: string | null
          passenger_count: number | null
          purpose: string | null
          route_id: string | null
          status: string | null
          tenant_id: string
          trip_date: string
          updated_at: string
          vehicle_id: string | null
        }
        Insert: {
          arrival_time?: string | null
          created_at?: string
          departure_time?: string | null
          driver_id?: string | null
          id?: string
          notes?: string | null
          passenger_count?: number | null
          purpose?: string | null
          route_id?: string | null
          status?: string | null
          tenant_id: string
          trip_date: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          arrival_time?: string | null
          created_at?: string
          departure_time?: string | null
          driver_id?: string | null
          id?: string
          notes?: string | null
          passenger_count?: number | null
          purpose?: string | null
          route_id?: string | null
          status?: string | null
          tenant_id?: string
          trip_date?: string
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_trips_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "transport_drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_trips_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "transport_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_trips_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_trips_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "transport_vehicles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_trips_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_vehicles: {
        Row: {
          capacity: number
          condition: string | null
          created_at: string
          current_mileage: number | null
          fuel_type: string | null
          id: string
          insurance_expiry: string | null
          insurance_policy: string | null
          last_service_date: string | null
          make: string | null
          model: string | null
          next_service_due: string | null
          notes: string | null
          organization_id: string
          status: string | null
          tenant_id: string
          updated_at: string
          vehicle_registration: string
          vehicle_type: string
          year: number | null
        }
        Insert: {
          capacity: number
          condition?: string | null
          created_at?: string
          current_mileage?: number | null
          fuel_type?: string | null
          id?: string
          insurance_expiry?: string | null
          insurance_policy?: string | null
          last_service_date?: string | null
          make?: string | null
          model?: string | null
          next_service_due?: string | null
          notes?: string | null
          organization_id: string
          status?: string | null
          tenant_id: string
          updated_at?: string
          vehicle_registration: string
          vehicle_type: string
          year?: number | null
        }
        Update: {
          capacity?: number
          condition?: string | null
          created_at?: string
          current_mileage?: number | null
          fuel_type?: string | null
          id?: string
          insurance_expiry?: string | null
          insurance_policy?: string | null
          last_service_date?: string | null
          make?: string | null
          model?: string | null
          next_service_due?: string | null
          notes?: string | null
          organization_id?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string
          vehicle_registration?: string
          vehicle_type?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_vehicles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_vehicles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      university_applications: {
        Row: {
          application_date: string | null
          application_type: string | null
          counselor_id: string | null
          country: string | null
          created_at: string
          deadline: string | null
          documents_submitted: Json | null
          id: string
          notes: string | null
          offer_type: string | null
          program_applied: string
          scholarship_amount: number | null
          status: string | null
          student_id: string
          tenant_id: string
          university_name: string
          updated_at: string
        }
        Insert: {
          application_date?: string | null
          application_type?: string | null
          counselor_id?: string | null
          country?: string | null
          created_at?: string
          deadline?: string | null
          documents_submitted?: Json | null
          id?: string
          notes?: string | null
          offer_type?: string | null
          program_applied: string
          scholarship_amount?: number | null
          status?: string | null
          student_id: string
          tenant_id: string
          university_name: string
          updated_at?: string
        }
        Update: {
          application_date?: string | null
          application_type?: string | null
          counselor_id?: string | null
          country?: string | null
          created_at?: string
          deadline?: string | null
          documents_submitted?: Json | null
          id?: string
          notes?: string | null
          offer_type?: string | null
          program_applied?: string
          scholarship_amount?: number | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          university_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "university_applications_counselor_id_fkey"
            columns: ["counselor_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "university_applications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "university_applications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      university_courses: {
        Row: {
          code: string
          corequisites: Json | null
          course_level: string | null
          created_at: string | null
          credits: number
          department_id: string
          description: string | null
          id: string
          is_active: boolean | null
          is_elective: boolean | null
          lab_hours: number | null
          lecture_hours: number | null
          metadata: Json | null
          name: string
          prerequisites: Json | null
          syllabus_url: string | null
          tenant_id: string
          tutorial_hours: number | null
          updated_at: string | null
        }
        Insert: {
          code: string
          corequisites?: Json | null
          course_level?: string | null
          created_at?: string | null
          credits?: number
          department_id: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_elective?: boolean | null
          lab_hours?: number | null
          lecture_hours?: number | null
          metadata?: Json | null
          name: string
          prerequisites?: Json | null
          syllabus_url?: string | null
          tenant_id: string
          tutorial_hours?: number | null
          updated_at?: string | null
        }
        Update: {
          code?: string
          corequisites?: Json | null
          course_level?: string | null
          created_at?: string | null
          credits?: number
          department_id?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_elective?: boolean | null
          lab_hours?: number | null
          lecture_hours?: number | null
          metadata?: Json | null
          name?: string
          prerequisites?: Json | null
          syllabus_url?: string | null
          tenant_id?: string
          tutorial_hours?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "university_courses_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "academic_departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "university_courses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      university_hostels: {
        Row: {
          created_at: string
          current_occupancy: number | null
          facilities: Json | null
          fee_per_semester: number | null
          hostel_code: string
          hostel_name: string
          hostel_type: string | null
          id: string
          is_active: boolean
          location: string | null
          mess_attached: boolean | null
          organization_id: string
          tenant_id: string
          total_capacity: number
          total_rooms: number
          updated_at: string
          warden_id: string | null
        }
        Insert: {
          created_at?: string
          current_occupancy?: number | null
          facilities?: Json | null
          fee_per_semester?: number | null
          hostel_code: string
          hostel_name: string
          hostel_type?: string | null
          id?: string
          is_active?: boolean
          location?: string | null
          mess_attached?: boolean | null
          organization_id: string
          tenant_id: string
          total_capacity: number
          total_rooms: number
          updated_at?: string
          warden_id?: string | null
        }
        Update: {
          created_at?: string
          current_occupancy?: number | null
          facilities?: Json | null
          fee_per_semester?: number | null
          hostel_code?: string
          hostel_name?: string
          hostel_type?: string | null
          id?: string
          is_active?: boolean
          location?: string | null
          mess_attached?: boolean | null
          organization_id?: string
          tenant_id?: string
          total_capacity?: number
          total_rooms?: number
          updated_at?: string
          warden_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "university_hostels_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "university_hostels_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "university_hostels_warden_id_fkey"
            columns: ["warden_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_snapshots_daily: {
        Row: {
          active_staff: number | null
          active_students: number | null
          api_calls: number | null
          created_at: string | null
          emails_sent: number | null
          id: string
          sms_sent: number | null
          snapshot_date: string
          storage_used_mb: number | null
          tenant_id: string
          total_logins: number | null
        }
        Insert: {
          active_staff?: number | null
          active_students?: number | null
          api_calls?: number | null
          created_at?: string | null
          emails_sent?: number | null
          id?: string
          sms_sent?: number | null
          snapshot_date: string
          storage_used_mb?: number | null
          tenant_id: string
          total_logins?: number | null
        }
        Update: {
          active_staff?: number | null
          active_students?: number | null
          api_calls?: number | null
          created_at?: string | null
          emails_sent?: number | null
          id?: string
          sms_sent?: number | null
          snapshot_date?: string
          storage_used_mb?: number | null
          tenant_id?: string
          total_logins?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "usage_snapshots_daily_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_2fa: {
        Row: {
          backup_codes: string[] | null
          created_at: string | null
          id: string
          is_enabled: boolean | null
          method: string
          secret: string | null
          updated_at: string | null
          user_id: string
          verified_at: string | null
        }
        Insert: {
          backup_codes?: string[] | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          method: string
          secret?: string | null
          updated_at?: string | null
          user_id: string
          verified_at?: string | null
        }
        Update: {
          backup_codes?: string[] | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          method?: string
          secret?: string | null
          updated_at?: string | null
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_2fa_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_2fa_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_accessibility_preferences: {
        Row: {
          created_at: string | null
          font_size: string | null
          high_contrast: boolean | null
          id: string
          keyboard_navigation: boolean | null
          reduce_motion: boolean | null
          screen_reader_optimized: boolean | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          font_size?: string | null
          high_contrast?: boolean | null
          id?: string
          keyboard_navigation?: boolean | null
          reduce_motion?: boolean | null
          screen_reader_optimized?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          font_size?: string | null
          high_contrast?: boolean | null
          id?: string
          keyboard_navigation?: boolean | null
          reduce_motion?: boolean | null
          screen_reader_optimized?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_identity: {
        Row: {
          canonical_username: string | null
          created_at: string | null
          display_name: string | null
          id: string
          last_reauth_at: string | null
          tenant_id: string | null
          updated_at: string | null
          user_id: string
          username: string
        }
        Insert: {
          canonical_username?: string | null
          created_at?: string | null
          display_name?: string | null
          id?: string
          last_reauth_at?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          user_id: string
          username: string
        }
        Update: {
          canonical_username?: string | null
          created_at?: string | null
          display_name?: string | null
          id?: string
          last_reauth_at?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_identity_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string | null
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          role: string
          status: string | null
          tenant_id: string
          token: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string | null
          email: string
          expires_at: string
          id?: string
          invited_by?: string | null
          role: string
          status?: string | null
          tenant_id: string
          token: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role?: string
          status?: string | null
          tenant_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "user_engagement_metrics"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_invitations_v2: {
        Row: {
          accepted_at: string | null
          class_id: string | null
          created_at: string
          department_id: string | null
          display_name: string
          email: string
          expires_at: string
          id: string
          invitation_token: string
          invited_by: string
          phone: string | null
          role: string
          school_id: string | null
          status: string
          tenant_id: string
          tenant_note: string | null
          updated_at: string
          username: string
        }
        Insert: {
          accepted_at?: string | null
          class_id?: string | null
          created_at?: string
          department_id?: string | null
          display_name: string
          email: string
          expires_at: string
          id?: string
          invitation_token: string
          invited_by: string
          phone?: string | null
          role: string
          school_id?: string | null
          status?: string
          tenant_id: string
          tenant_note?: string | null
          updated_at?: string
          username: string
        }
        Update: {
          accepted_at?: string | null
          class_id?: string | null
          created_at?: string
          department_id?: string | null
          display_name?: string
          email?: string
          expires_at?: string
          id?: string
          invitation_token?: string
          invited_by?: string
          phone?: string | null
          role?: string
          school_id?: string | null
          status?: string
          tenant_id?: string
          tenant_note?: string | null
          updated_at?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_invitations_v2_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_invitations_v2_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_invitations_v2_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_locale_preferences: {
        Row: {
          created_at: string | null
          date_format: string | null
          id: string
          locale_code: string
          time_format: string | null
          timezone: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          date_format?: string | null
          id?: string
          locale_code?: string
          time_format?: string | null
          timezone?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          date_format?: string | null
          id?: string
          locale_code?: string
          time_format?: string | null
          timezone?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_mfa: {
        Row: {
          backup_codes_encrypted: string | null
          created_at: string | null
          id: string
          is_enabled: boolean | null
          last_used_at: string | null
          method: string
          secret_encrypted: string | null
          user_id: string
          verified_at: string | null
        }
        Insert: {
          backup_codes_encrypted?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          last_used_at?: string | null
          method: string
          secret_encrypted?: string | null
          user_id: string
          verified_at?: string | null
        }
        Update: {
          backup_codes_encrypted?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          last_used_at?: string | null
          method?: string
          secret_encrypted?: string | null
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      user_mfa_settings: {
        Row: {
          created_at: string | null
          id: string
          preferred_method: string | null
          recovery_email: string | null
          recovery_phone: string | null
          require_mfa: boolean | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          preferred_method?: string | null
          recovery_email?: string | null
          recovery_phone?: string | null
          require_mfa?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          preferred_method?: string | null
          recovery_email?: string | null
          recovery_phone?: string | null
          require_mfa?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: string
          school_id: string | null
          tenant_id: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: string
          school_id?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: string
          school_id?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_new_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_new_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_security_settings: {
        Row: {
          analytics_tracking_enabled: boolean | null
          auto_logout_enabled: boolean | null
          backup_codes: Json | null
          created_at: string | null
          data_sharing_enabled: boolean | null
          id: string
          login_alerts_enabled: boolean | null
          otp_channels: Json | null
          password_change_alerts_enabled: boolean | null
          profile_visibility: string | null
          remember_device_enabled: boolean | null
          security_alerts_enabled: boolean | null
          session_timeout_minutes: number | null
          tenant_id: string
          two_factor_enabled: boolean | null
          two_factor_method: string | null
          two_factor_phone: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          analytics_tracking_enabled?: boolean | null
          auto_logout_enabled?: boolean | null
          backup_codes?: Json | null
          created_at?: string | null
          data_sharing_enabled?: boolean | null
          id?: string
          login_alerts_enabled?: boolean | null
          otp_channels?: Json | null
          password_change_alerts_enabled?: boolean | null
          profile_visibility?: string | null
          remember_device_enabled?: boolean | null
          security_alerts_enabled?: boolean | null
          session_timeout_minutes?: number | null
          tenant_id: string
          two_factor_enabled?: boolean | null
          two_factor_method?: string | null
          two_factor_phone?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          analytics_tracking_enabled?: boolean | null
          auto_logout_enabled?: boolean | null
          backup_codes?: Json | null
          created_at?: string | null
          data_sharing_enabled?: boolean | null
          id?: string
          login_alerts_enabled?: boolean | null
          otp_channels?: Json | null
          password_change_alerts_enabled?: boolean | null
          profile_visibility?: string | null
          remember_device_enabled?: boolean | null
          security_alerts_enabled?: boolean | null
          session_timeout_minutes?: number | null
          tenant_id?: string
          two_factor_enabled?: boolean | null
          two_factor_method?: string | null
          two_factor_phone?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_security_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_security_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_sessions: {
        Row: {
          device_info: Json | null
          ended_at: string | null
          expires_at: string
          id: string
          ip_address: unknown
          is_active: boolean | null
          last_active_at: string | null
          session_token: string
          started_at: string | null
          tenant_id: string | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          device_info?: Json | null
          ended_at?: string | null
          expires_at: string
          id?: string
          ip_address?: unknown
          is_active?: boolean | null
          last_active_at?: string | null
          session_token: string
          started_at?: string | null
          tenant_id?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          device_info?: Json | null
          ended_at?: string | null
          expires_at?: string
          id?: string
          ip_address?: unknown
          is_active?: boolean | null
          last_active_at?: string | null
          session_token?: string
          started_at?: string | null
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_url: string | null
          created_at: string
          deleted_at: string | null
          email: string
          email_verified_at: string | null
          first_name: string
          id: string
          last_login_at: string | null
          last_name: string
          password_hash: string | null
          phone: string | null
          phone_verified_at: string | null
          preferred_language: string
          preferred_name: string | null
          settings: Json | null
          status: string
          tenant_id: string | null
          timezone: string | null
          two_factor_enabled: boolean
          two_factor_secret: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          email: string
          email_verified_at?: string | null
          first_name: string
          id?: string
          last_login_at?: string | null
          last_name: string
          password_hash?: string | null
          phone?: string | null
          phone_verified_at?: string | null
          preferred_language?: string
          preferred_name?: string | null
          settings?: Json | null
          status?: string
          tenant_id?: string | null
          timezone?: string | null
          two_factor_enabled?: boolean
          two_factor_secret?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string
          email_verified_at?: string | null
          first_name?: string
          id?: string
          last_login_at?: string | null
          last_name?: string
          password_hash?: string | null
          phone?: string | null
          phone_verified_at?: string | null
          preferred_language?: string
          preferred_name?: string | null
          settings?: Json | null
          status?: string
          tenant_id?: string | null
          timezone?: string | null
          two_factor_enabled?: boolean
          two_factor_secret?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "users_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      visitor_logs: {
        Row: {
          badge_number: string | null
          check_in_time: string
          check_out_time: string | null
          company_name: string | null
          created_at: string
          escorted_by: string | null
          id: string
          notes: string | null
          purpose: string
          status: string
          tenant_id: string
          updated_at: string
          vehicle_registration: string | null
          visiting: string
          visitor_email: string | null
          visitor_id_number: string | null
          visitor_id_type: string | null
          visitor_name: string
          visitor_phone: string | null
        }
        Insert: {
          badge_number?: string | null
          check_in_time?: string
          check_out_time?: string | null
          company_name?: string | null
          created_at?: string
          escorted_by?: string | null
          id?: string
          notes?: string | null
          purpose: string
          status?: string
          tenant_id: string
          updated_at?: string
          vehicle_registration?: string | null
          visiting: string
          visitor_email?: string | null
          visitor_id_number?: string | null
          visitor_id_type?: string | null
          visitor_name: string
          visitor_phone?: string | null
        }
        Update: {
          badge_number?: string | null
          check_in_time?: string
          check_out_time?: string | null
          company_name?: string | null
          created_at?: string
          escorted_by?: string | null
          id?: string
          notes?: string | null
          purpose?: string
          status?: string
          tenant_id?: string
          updated_at?: string
          vehicle_registration?: string | null
          visiting?: string
          visitor_email?: string | null
          visitor_id_number?: string | null
          visitor_id_type?: string | null
          visitor_name?: string
          visitor_phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "visitor_logs_escorted_by_fkey"
            columns: ["escorted_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visitor_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_deliveries: {
        Row: {
          attempts: number | null
          created_at: string | null
          endpoint_id: string
          event_type: string
          id: string
          payload: Json
          response_body: string | null
          response_code: number | null
          sent_at: string | null
          status: string | null
          tenant_id: string
        }
        Insert: {
          attempts?: number | null
          created_at?: string | null
          endpoint_id: string
          event_type: string
          id?: string
          payload: Json
          response_body?: string | null
          response_code?: number | null
          sent_at?: string | null
          status?: string | null
          tenant_id: string
        }
        Update: {
          attempts?: number | null
          created_at?: string | null
          endpoint_id?: string
          event_type?: string
          id?: string
          payload?: Json
          response_body?: string | null
          response_code?: number | null
          sent_at?: string | null
          status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "webhook_endpoints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_deliveries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_endpoints: {
        Row: {
          created_at: string | null
          events: string[]
          failure_count: number | null
          id: string
          is_active: boolean | null
          last_triggered_at: string | null
          name: string
          secret: string | null
          tenant_id: string
          updated_at: string | null
          url: string
        }
        Insert: {
          created_at?: string | null
          events: string[]
          failure_count?: number | null
          id?: string
          is_active?: boolean | null
          last_triggered_at?: string | null
          name: string
          secret?: string | null
          tenant_id: string
          updated_at?: string | null
          url: string
        }
        Update: {
          created_at?: string | null
          events?: string[]
          failure_count?: number | null
          id?: string
          is_active?: boolean | null
          last_triggered_at?: string | null
          name?: string
          secret?: string | null
          tenant_id?: string
          updated_at?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_endpoints_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_settings: {
        Row: {
          api_key_encrypted: string | null
          business_account_id: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          phone_number_id: string | null
          provider: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          api_key_encrypted?: string | null
          business_account_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          phone_number_id?: string | null
          provider?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          api_key_encrypted?: string | null
          business_account_id?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          phone_number_id?: string | null
          provider?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      workflow_executions: {
        Row: {
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          execution_log: Json | null
          id: string
          started_at: string | null
          status: string | null
          tenant_id: string
          trigger_data: Json | null
          workflow_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          execution_log?: Json | null
          id?: string
          started_at?: string | null
          status?: string | null
          tenant_id: string
          trigger_data?: Json | null
          workflow_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          execution_log?: Json | null
          id?: string
          started_at?: string | null
          status?: string | null
          tenant_id?: string
          trigger_data?: Json | null
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_executions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workflow_executions_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "automation_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
      workshop_equipment: {
        Row: {
          brand: string | null
          category: string | null
          condition: string | null
          created_at: string | null
          description: string | null
          equipment_code: string | null
          id: string
          last_maintenance_date: string | null
          location: string | null
          maintenance_notes: string | null
          manual_url: string | null
          metadata: Json | null
          model: string | null
          name: string
          next_maintenance_date: string | null
          photo_url: string | null
          purchase_date: string | null
          purchase_price: number | null
          serial_number: string | null
          status: string | null
          supplier: string | null
          tenant_id: string
          trade_department_id: string | null
          updated_at: string | null
          usage_count: number | null
          warranty_expiry: string | null
        }
        Insert: {
          brand?: string | null
          category?: string | null
          condition?: string | null
          created_at?: string | null
          description?: string | null
          equipment_code?: string | null
          id?: string
          last_maintenance_date?: string | null
          location?: string | null
          maintenance_notes?: string | null
          manual_url?: string | null
          metadata?: Json | null
          model?: string | null
          name: string
          next_maintenance_date?: string | null
          photo_url?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          serial_number?: string | null
          status?: string | null
          supplier?: string | null
          tenant_id: string
          trade_department_id?: string | null
          updated_at?: string | null
          usage_count?: number | null
          warranty_expiry?: string | null
        }
        Update: {
          brand?: string | null
          category?: string | null
          condition?: string | null
          created_at?: string | null
          description?: string | null
          equipment_code?: string | null
          id?: string
          last_maintenance_date?: string | null
          location?: string | null
          maintenance_notes?: string | null
          manual_url?: string | null
          metadata?: Json | null
          model?: string | null
          name?: string
          next_maintenance_date?: string | null
          photo_url?: string | null
          purchase_date?: string | null
          purchase_price?: number | null
          serial_number?: string | null
          status?: string | null
          supplier?: string | null
          tenant_id?: string
          trade_department_id?: string | null
          updated_at?: string | null
          usage_count?: number | null
          warranty_expiry?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workshop_equipment_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workshop_equipment_trade_department_id_fkey"
            columns: ["trade_department_id"]
            isOneToOne: false
            referencedRelation: "trade_departments"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      exam_timetable: {
        Row: {
          created_at: string | null
          duration_minutes: number | null
          end_time: string | null
          exam_date: string | null
          exam_session_id: string | null
          grade_level_id: string | null
          id: string | null
          max_candidates: number | null
          start_time: string | null
          subject_id: string | null
          tenant_id: string | null
          updated_at: string | null
          venue: string | null
        }
        Insert: {
          created_at?: string | null
          duration_minutes?: number | null
          end_time?: string | null
          exam_date?: string | null
          exam_session_id?: string | null
          grade_level_id?: string | null
          id?: string | null
          max_candidates?: number | null
          start_time?: string | null
          subject_id?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          venue?: string | null
        }
        Update: {
          created_at?: string | null
          duration_minutes?: number | null
          end_time?: string | null
          exam_date?: string | null
          exam_session_id?: string | null
          grade_level_id?: string | null
          id?: string | null
          max_candidates?: number | null
          start_time?: string | null
          subject_id?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exam_timetable_entries_exam_session_id_fkey"
            columns: ["exam_session_id"]
            isOneToOne: false
            referencedRelation: "exam_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_timetable_entries_grade_level_id_fkey"
            columns: ["grade_level_id"]
            isOneToOne: false
            referencedRelation: "grade_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_timetable_entries_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_timetable_entries_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      gpa_records: {
        Row: {
          academic_year_id: string | null
          calculated_at: string | null
          created_at: string | null
          credits_attempted: number | null
          credits_earned: number | null
          cumulative_gpa: number | null
          id: string | null
          semester_gpa: number | null
          semester_id: string | null
          student_id: string | null
          tenant_id: string | null
        }
        Insert: {
          academic_year_id?: string | null
          calculated_at?: string | null
          created_at?: string | null
          credits_attempted?: number | null
          credits_earned?: number | null
          cumulative_gpa?: number | null
          id?: string | null
          semester_gpa?: number | null
          semester_id?: string | null
          student_id?: string | null
          tenant_id?: string | null
        }
        Update: {
          academic_year_id?: string | null
          calculated_at?: string | null
          created_at?: string | null
          credits_attempted?: number | null
          credits_earned?: number | null
          cumulative_gpa?: number | null
          id?: string | null
          semester_gpa?: number | null
          semester_id?: string | null
          student_id?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_gpa_records_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_gpa_records_semester_id_fkey"
            columns: ["semester_id"]
            isOneToOne: false
            referencedRelation: "semesters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_gpa_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_gpa_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          class_id: string | null
          course_id: string | null
          created_at: string | null
          description: string | null
          display_order: number | null
          duration_seconds: number | null
          external_url: string | null
          file_size: number | null
          file_url: string | null
          id: string | null
          organization_id: string | null
          subject_id: string | null
          tenant_id: string | null
          title: string | null
          type: string | null
          updated_at: string | null
          uploaded_by: string | null
          visibility: string | null
        }
        Insert: {
          class_id?: string | null
          course_id?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          duration_seconds?: number | null
          external_url?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string | null
          organization_id?: string | null
          subject_id?: string | null
          tenant_id?: string | null
          title?: string | null
          type?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
          visibility?: string | null
        }
        Update: {
          class_id?: string | null
          course_id?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          duration_seconds?: number | null
          external_url?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string | null
          organization_id?: string | null
          subject_id?: string | null
          tenant_id?: string | null
          title?: string | null
          type?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_materials_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      mv_student_statistics: {
        Row: {
          active_students: number | null
          female_students: number | null
          last_updated: string | null
          male_students: number | null
          tenant_id: string | null
          total_students: number | null
        }
        Relationships: [
          {
            foreignKeyName: "students_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_engagement_metrics: {
        Row: {
          account_created: string | null
          email: string | null
          full_name: string | null
          last_activity: string | null
          tenant_id: string | null
          total_actions: number | null
          user_id: string | null
        }
        Insert: {
          account_created?: string | null
          email?: string | null
          full_name?: string | null
          last_activity?: never
          tenant_id?: string | null
          total_actions?: never
          user_id?: string | null
        }
        Update: {
          account_created?: string | null
          email?: string | null
          full_name?: string | null
          last_activity?: never
          tenant_id?: string | null
          total_actions?: never
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          capacity: number | null
          condition: string | null
          created_at: string | null
          current_mileage: number | null
          fuel_type: string | null
          id: string | null
          last_service: string | null
          make: string | null
          model: string | null
          next_service_due: string | null
          organization_id: string | null
          registration_number: string | null
          service_due: boolean | null
          status: string | null
          tenant_id: string | null
          type: string | null
          updated_at: string | null
        }
        Insert: {
          capacity?: number | null
          condition?: string | null
          created_at?: string | null
          current_mileage?: number | null
          fuel_type?: string | null
          id?: string | null
          last_service?: string | null
          make?: string | null
          model?: string | null
          next_service_due?: string | null
          organization_id?: string | null
          registration_number?: string | null
          service_due?: never
          status?: string | null
          tenant_id?: string | null
          type?: string | null
          updated_at?: string | null
        }
        Update: {
          capacity?: number | null
          condition?: string | null
          created_at?: string | null
          current_mileage?: number | null
          fuel_type?: string | null
          id?: string | null
          last_service?: string | null
          make?: string | null
          model?: string | null
          next_service_due?: string | null
          organization_id?: string | null
          registration_number?: string | null
          service_due?: never
          status?: string | null
          tenant_id?: string | null
          type?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_vehicles_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_vehicles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      welfare_records: {
        Row: {
          created_at: string | null
          details: string | null
          follow_up_date: string | null
          follow_up_required: boolean | null
          id: string | null
          is_confidential: boolean | null
          record_date: string | null
          record_type: string | null
          recorded_by: string | null
          student_id: string | null
          summary: string | null
          tenant_id: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          details?: string | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string | null
          is_confidential?: boolean | null
          record_date?: string | null
          record_type?: string | null
          recorded_by?: string | null
          student_id?: string | null
          summary?: string | null
          tenant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          details?: string | null
          follow_up_date?: string | null
          follow_up_required?: boolean | null
          id?: string | null
          is_confidential?: boolean | null
          record_date?: string | null
          record_type?: string | null
          recorded_by?: string | null
          student_id?: string | null
          summary?: string | null
          tenant_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_welfare_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_welfare_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_user_invitation: {
        Args: { p_invitation_token: string; p_user_id: string }
        Returns: Json
      }
      cleanup_expired_verification_codes: { Args: never; Returns: number }
      create_payment_plan_with_installments: {
        Args: {
          p_currency?: string
          p_frequency: string
          p_installments_count: number
          p_start_date: string
          p_student_id: string
          p_total_amount: number
        }
        Returns: string
      }
      create_user_invitation: {
        Args: {
          p_class_id?: string
          p_department_id?: string
          p_display_name: string
          p_email: string
          p_expires_in_days?: number
          p_note?: string
          p_phone?: string
          p_role?: string
          p_school_id: string
          p_tenant_id: string
          p_username: string
        }
        Returns: Json
      }
      debug_get_user_roles: {
        Args: { p_user_id?: string }
        Returns: {
          created_at: string
          role: string
          school_id: string
          tenant_id: string
          user_id: string
        }[]
      }
      decrement_route_passengers: {
        Args: { p_route_id: string }
        Returns: undefined
      }
      generate_invitation_token: { Args: never; Returns: string }
      generate_unique_slug: { Args: { base_name: string }; Returns: string }
      generate_verification_code: {
        Args: { p_email: string; p_user_id: string }
        Returns: Json
      }
      get_imported_staff_without_auth: {
        Args: { p_tenant_id: string }
        Returns: {
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
          role: string
        }[]
      }
      get_network_overview: { Args: { network_org_id: string }; Returns: Json }
      get_onboarding_funnel_data: {
        Args: {
          p_end_date?: string
          p_start_date?: string
          p_tenant_id: string
        }
        Returns: Json
      }
      get_student_statistics: {
        Args: { p_tenant_id?: string }
        Returns: {
          active_students: number
          graduated_students: number
          inactive_students: number
          tenant_id: string
          total_students: number
        }[]
      }
      get_tenant_entitlements_v2: {
        Args: { p_tenant_id: string }
        Returns: {
          feature_key: string
          is_enabled: boolean
          limit_value: number
        }[]
      }
      get_user_entitlements_v2: { Args: { p_user_id?: string }; Returns: Json }
      get_user_tenant_ids: { Args: never; Returns: string[] }
      get_user_tenants: { Args: never; Returns: string[] }
      get_vendor_metrics: { Args: never; Returns: Json }
      increment_route_passengers: {
        Args: { p_route_id: string }
        Returns: undefined
      }
      initialize_tenant_for_group_signup: {
        Args: {
          p_country_code?: string
          p_currency?: string
          p_email?: string
          p_full_name?: string
          p_organization_name: string
        }
        Returns: Json
      }
      initialize_tenant_for_signup: {
        Args: {
          p_country_code?: string
          p_currency?: string
          p_email?: string
          p_full_name?: string
          p_school_name: string
          p_school_type?: string
        }
        Returns: Json
      }
      is_platform_admin: { Args: never; Returns: boolean }
      reorder_level: { Args: never; Returns: number }
      resend_verification_code: {
        Args: { p_email: string; p_user_id: string }
        Returns: Json
      }
      send_parent_activation_email: {
        Args: { p_pending_id: string }
        Returns: Json
      }
      track_onboarding_event: {
        Args: {
          p_completed_at?: string
          p_event_type: string
          p_metadata?: Json
          p_started_at?: string
          p_step_name?: string
        }
        Returns: string
      }
      user_has_tenant_access: {
        Args: { check_tenant_id: string }
        Returns: boolean
      }
      verify_email_code: {
        Args: { p_code: string; p_email: string; p_user_id: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

