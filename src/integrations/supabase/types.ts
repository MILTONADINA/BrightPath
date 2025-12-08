export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      academic_years: {
        Row: {
          actual_enrollment: number | null
          actual_expenses: number | null
          actual_revenue: number | null
          budget: number | null
          configuration: Json | null
          created_at: string
          description: string | null
          end_date: string
          enrollment_target: number | null
          graduation_date: string | null
          id: string
          is_current: boolean | null
          name: string
          school_id: string
          start_date: string
          status: string | null
          tenant_id: string
          year_code: string | null
        }
        Insert: {
          actual_enrollment?: number | null
          actual_expenses?: number | null
          actual_revenue?: number | null
          budget?: number | null
          configuration?: Json | null
          created_at?: string
          description?: string | null
          end_date: string
          enrollment_target?: number | null
          graduation_date?: string | null
          id?: string
          is_current?: boolean | null
          name: string
          school_id: string
          start_date: string
          status?: string | null
          tenant_id: string
          year_code?: string | null
        }
        Update: {
          actual_enrollment?: number | null
          actual_expenses?: number | null
          actual_revenue?: number | null
          budget?: number | null
          configuration?: Json | null
          created_at?: string
          description?: string | null
          end_date?: string
          enrollment_target?: number | null
          graduation_date?: string | null
          id?: string
          is_current?: boolean | null
          name?: string
          school_id?: string
          start_date?: string
          status?: string | null
          tenant_id?: string
          year_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academic_years_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "academic_years_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      accessibility_preferences: {
        Row: {
          created_at: string
          dark_mode_style: string | null
          focus_indicators: boolean | null
          high_contrast: boolean | null
          id: string
          keyboard_navigation: boolean | null
          large_text: boolean | null
          reduce_motion: boolean | null
          screen_reader_mode: boolean | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dark_mode_style?: string | null
          focus_indicators?: boolean | null
          high_contrast?: boolean | null
          id?: string
          keyboard_navigation?: boolean | null
          large_text?: boolean | null
          reduce_motion?: boolean | null
          screen_reader_mode?: boolean | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dark_mode_style?: string | null
          focus_indicators?: boolean | null
          high_contrast?: boolean | null
          id?: string
          keyboard_navigation?: boolean | null
          large_text?: boolean | null
          reduce_motion?: boolean | null
          screen_reader_mode?: boolean | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "accessibility_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      activities: {
        Row: {
          action: string
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      addon_catalog: {
        Row: {
          created_at: string
          description: string | null
          id: string
          key: string
          name: string
          price: number
          unit: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          key: string
          name: string
          price: number
          unit?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          name?: string
          price?: number
          unit?: string | null
        }
        Relationships: []
      }
      admission_counters: {
        Row: {
          format_id: string | null
          id: string
          last_number: number | null
          level: string | null
          year: number
        }
        Insert: {
          format_id?: string | null
          id?: string
          last_number?: number | null
          level?: string | null
          year: number
        }
        Update: {
          format_id?: string | null
          id?: string
          last_number?: number | null
          level?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "admission_counters_format_id_fkey"
            columns: ["format_id"]
            isOneToOne: false
            referencedRelation: "admission_number_formats"
            referencedColumns: ["id"]
          },
        ]
      }
      admission_number_formats: {
        Row: {
          counter_current: number | null
          counter_start: number | null
          created_at: string
          format_pattern: string
          id: string
          level_prefix: Json | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          counter_current?: number | null
          counter_start?: number | null
          created_at?: string
          format_pattern: string
          id?: string
          level_prefix?: Json | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          counter_current?: number | null
          counter_start?: number | null
          created_at?: string
          format_pattern?: string
          id?: string
          level_prefix?: Json | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admission_number_formats_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_events: {
        Row: {
          correlation_id: string | null
          created_at: string
          event_name: string
          event_properties: Json | null
          id: string
          session_id: string | null
          tenant_id: string | null
          user_id: string | null
        }
        Insert: {
          correlation_id?: string | null
          created_at?: string
          event_name: string
          event_properties?: Json | null
          id?: string
          session_id?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Update: {
          correlation_id?: string | null
          created_at?: string
          event_name?: string
          event_properties?: Json | null
          id?: string
          session_id?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          is_active: boolean
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          permissions: Json
          rate_limit: number | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          permissions?: Json
          rate_limit?: number | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          permissions?: Json
          rate_limit?: number | null
          tenant_id?: string
        }
        Relationships: []
      }
      assessment_coverage: {
        Row: {
          completed_assessments: number | null
          coverage_percentage: number | null
          created_at: string
          department_id: string
          id: string
          planned_assessments: number | null
          subject_code: string
          tenant_id: string
          term_id: string
          updated_at: string
        }
        Insert: {
          completed_assessments?: number | null
          coverage_percentage?: number | null
          created_at?: string
          department_id: string
          id?: string
          planned_assessments?: number | null
          subject_code: string
          tenant_id: string
          term_id: string
          updated_at?: string
        }
        Update: {
          completed_assessments?: number | null
          coverage_percentage?: number | null
          created_at?: string
          department_id?: string
          id?: string
          planned_assessments?: number | null
          subject_code?: string
          tenant_id?: string
          term_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assessment_coverage_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_coverage_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assessment_coverage_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      assessments: {
        Row: {
          assessment_type: string
          class_section_id: string
          course_id: string | null
          created_at: string
          created_by: string | null
          date: string | null
          description: string | null
          duration_minutes: number | null
          id: string
          instructions: string | null
          name: string
          passing_marks: number | null
          status: Database["public"]["Enums"]["assessment_status"] | null
          term_id: string
          total_marks: number | null
          updated_at: string
          weight: number | null
          workflow_status: string | null
        }
        Insert: {
          assessment_type: string
          class_section_id: string
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          date?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          instructions?: string | null
          name: string
          passing_marks?: number | null
          status?: Database["public"]["Enums"]["assessment_status"] | null
          term_id: string
          total_marks?: number | null
          updated_at?: string
          weight?: number | null
          workflow_status?: string | null
        }
        Update: {
          assessment_type?: string
          class_section_id?: string
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          date?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          instructions?: string | null
          name?: string
          passing_marks?: number | null
          status?: Database["public"]["Enums"]["assessment_status"] | null
          term_id?: string
          total_marks?: number | null
          updated_at?: string
          weight?: number | null
          workflow_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assessments_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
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
            foreignKeyName: "assessments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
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
      attendance_records: {
        Row: {
          attendance_mode: string | null
          biometric_id: string | null
          card_number: string | null
          check_in_time: string | null
          check_out_time: string | null
          created_at: string
          device_info: Json | null
          geolocation: unknown
          gps_coordinates: unknown
          health_screening_notes: string | null
          health_screening_passed: boolean | null
          id: string
          ip_address: string | null
          late_minutes: number | null
          marked_by: string | null
          notes: string | null
          photo_url: string | null
          session_id: string
          status: string
          student_id: string
          temperature: number | null
          tenant_id: string
          user_agent: string | null
          verified: boolean | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          attendance_mode?: string | null
          biometric_id?: string | null
          card_number?: string | null
          check_in_time?: string | null
          check_out_time?: string | null
          created_at?: string
          device_info?: Json | null
          geolocation?: unknown
          gps_coordinates?: unknown
          health_screening_notes?: string | null
          health_screening_passed?: boolean | null
          id?: string
          ip_address?: string | null
          late_minutes?: number | null
          marked_by?: string | null
          notes?: string | null
          photo_url?: string | null
          session_id: string
          status: string
          student_id: string
          temperature?: number | null
          tenant_id: string
          user_agent?: string | null
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          attendance_mode?: string | null
          biometric_id?: string | null
          card_number?: string | null
          check_in_time?: string | null
          check_out_time?: string | null
          created_at?: string
          device_info?: Json | null
          geolocation?: unknown
          gps_coordinates?: unknown
          health_screening_notes?: string | null
          health_screening_passed?: boolean | null
          id?: string
          ip_address?: string | null
          late_minutes?: number | null
          marked_by?: string | null
          notes?: string | null
          photo_url?: string | null
          session_id?: string
          status?: string
          student_id?: string
          temperature?: number | null
          tenant_id?: string
          user_agent?: string | null
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "attendance_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_sessions: {
        Row: {
          absent_count: number | null
          attendance_type: string | null
          class_section_id: string
          course_id: string | null
          created_at: string
          created_by: string | null
          date: string
          end_time: string | null
          excused_count: number | null
          id: string
          late_count: number | null
          location: string | null
          notes: string | null
          period_number: number | null
          present_count: number | null
          school_id: string | null
          session_type: string | null
          start_time: string | null
          submitted: boolean | null
          submitted_at: string | null
          taken_by: string | null
          tenant_id: string | null
          total_students: number | null
          updated_at: string
        }
        Insert: {
          absent_count?: number | null
          attendance_type?: string | null
          class_section_id: string
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          date: string
          end_time?: string | null
          excused_count?: number | null
          id?: string
          late_count?: number | null
          location?: string | null
          notes?: string | null
          period_number?: number | null
          present_count?: number | null
          school_id?: string | null
          session_type?: string | null
          start_time?: string | null
          submitted?: boolean | null
          submitted_at?: string | null
          taken_by?: string | null
          tenant_id?: string | null
          total_students?: number | null
          updated_at?: string
        }
        Update: {
          absent_count?: number | null
          attendance_type?: string | null
          class_section_id?: string
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          end_time?: string | null
          excused_count?: number | null
          id?: string
          late_count?: number | null
          location?: string | null
          notes?: string | null
          period_number?: number | null
          present_count?: number | null
          school_id?: string | null
          session_type?: string | null
          start_time?: string | null
          submitted?: boolean | null
          submitted_at?: string | null
          taken_by?: string | null
          tenant_id?: string | null
          total_students?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_sessions_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sessions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sessions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sessions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sessions_taken_by_fkey"
            columns: ["taken_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_sessions_tenant_id_fkey"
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
          created_at: string | null
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: string | null
          metadata: Json | null
          new_values: Json | null
          old_values: Json | null
          tenant_id: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          new_values?: Json | null
          old_values?: Json | null
          tenant_id: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          new_values?: Json | null
          old_values?: Json | null
          tenant_id?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      automation_workflows: {
        Row: {
          actions: Json
          conditions: Json | null
          created_at: string
          created_by: string | null
          description: string | null
          execution_count: number | null
          id: string
          is_active: boolean
          last_executed_at: string | null
          name: string
          tenant_id: string
          trigger_config: Json
          trigger_type: string
          updated_at: string
        }
        Insert: {
          actions: Json
          conditions?: Json | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          execution_count?: number | null
          id?: string
          is_active?: boolean
          last_executed_at?: string | null
          name: string
          tenant_id: string
          trigger_config: Json
          trigger_type: string
          updated_at?: string
        }
        Update: {
          actions?: Json
          conditions?: Json | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          execution_count?: number | null
          id?: string
          is_active?: boolean
          last_executed_at?: string | null
          name?: string
          tenant_id?: string
          trigger_config?: Json
          trigger_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      backup_logs: {
        Row: {
          backup_type: string
          completed_at: string | null
          created_at: string
          error_message: string | null
          file_path: string | null
          file_size: number | null
          id: string
          started_at: string
          status: string
          tenant_id: string | null
        }
        Insert: {
          backup_type: string
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          started_at?: string
          status: string
          tenant_id?: string | null
        }
        Update: {
          backup_type?: string
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          started_at?: string
          status?: string
          tenant_id?: string | null
        }
        Relationships: []
      }
      bank_accounts: {
        Row: {
          account_name: string
          account_number: string
          account_type: string | null
          bank_name: string
          branch: string | null
          created_at: string | null
          currency: string | null
          id: string
          is_active: boolean | null
          is_primary: boolean | null
          name: string | null
          swift_code: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          account_name: string
          account_number: string
          account_type?: string | null
          bank_name: string
          branch?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          is_active?: boolean | null
          is_primary?: boolean | null
          name?: string | null
          swift_code?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          account_name?: string
          account_number?: string
          account_type?: string | null
          bank_name?: string
          branch?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          is_active?: boolean | null
          is_primary?: boolean | null
          name?: string | null
          swift_code?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      bank_transactions: {
        Row: {
          amount: number
          balance_after: number | null
          bank_account_id: string
          created_at: string
          description: string | null
          id: string
          reference_number: string | null
          tenant_id: string
          transaction_date: string
          transaction_type: string
          updated_at: string
        }
        Insert: {
          amount: number
          balance_after?: number | null
          bank_account_id: string
          created_at?: string
          description?: string | null
          id?: string
          reference_number?: string | null
          tenant_id: string
          transaction_date: string
          transaction_type: string
          updated_at?: string
        }
        Update: {
          amount?: number
          balance_after?: number | null
          bank_account_id?: string
          created_at?: string
          description?: string | null
          id?: string
          reference_number?: string | null
          tenant_id?: string
          transaction_date?: string
          transaction_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_transactions_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_transfers: {
        Row: {
          amount: number
          bank_account_id: string | null
          created_at: string
          currency: string
          id: string
          notes: string | null
          payment_id: string | null
          reference_number: string
          status: string
          tenant_id: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          amount: number
          bank_account_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          notes?: string | null
          payment_id?: string | null
          reference_number: string
          status?: string
          tenant_id: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          bank_account_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          notes?: string | null
          payment_id?: string | null
          reference_number?: string
          status?: string
          tenant_id?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_transfers_bank_account_id_fkey"
            columns: ["bank_account_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_operations: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string | null
          entity_type: string
          error_log: Json | null
          failed_records: number
          id: string
          operation_type: string
          parameters: Json
          processed_records: number
          results: Json | null
          started_at: string | null
          status: string
          tenant_id: string
          total_records: number
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          entity_type: string
          error_log?: Json | null
          failed_records?: number
          id?: string
          operation_type: string
          parameters: Json
          processed_records?: number
          results?: Json | null
          started_at?: string | null
          status: string
          tenant_id: string
          total_records: number
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          entity_type?: string
          error_log?: Json | null
          failed_records?: number
          id?: string
          operation_type?: string
          parameters?: Json
          processed_records?: number
          results?: Json | null
          started_at?: string | null
          status?: string
          tenant_id?: string
          total_records?: number
        }
        Relationships: []
      }
      billing_history: {
        Row: {
          created_at: string
          description: string
          entity_id: string | null
          entity_type: string
          event_type: string
          id: string
          metadata: Json | null
          organization_id: string | null
          tenant_id: string | null
        }
        Insert: {
          created_at?: string
          description: string
          entity_id?: string | null
          entity_type: string
          event_type: string
          id?: string
          metadata?: Json | null
          organization_id?: string | null
          tenant_id?: string | null
        }
        Update: {
          created_at?: string
          description?: string
          entity_id?: string | null
          entity_type?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          organization_id?: string | null
          tenant_id?: string | null
        }
        Relationships: []
      }
      broadcast_logs: {
        Row: {
          broadcast_type: string | null
          created_at: string
          created_by: string | null
          id: string
          message_id: string
          message_preview: string | null
          organization_id: string | null
          recipient_count: number
          rejection_reason: string | null
          sent_at: string | null
          status: string
          template_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          broadcast_type?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          message_id: string
          message_preview?: string | null
          organization_id?: string | null
          recipient_count?: number
          rejection_reason?: string | null
          sent_at?: string | null
          status: string
          template_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          broadcast_type?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          message_id?: string
          message_preview?: string | null
          organization_id?: string | null
          recipient_count?: number
          rejection_reason?: string | null
          sent_at?: string | null
          status?: string
          template_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_logs_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "communication_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_event_attendees: {
        Row: {
          attendee_type: string
          class_section_id: string | null
          created_at: string | null
          department_id: string | null
          event_id: string
          id: string
          status: string | null
          tenant_id: string
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          attendee_type: string
          class_section_id?: string | null
          created_at?: string | null
          department_id?: string | null
          event_id: string
          id?: string
          status?: string | null
          tenant_id: string
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          attendee_type?: string
          class_section_id?: string | null
          created_at?: string | null
          department_id?: string | null
          event_id?: string
          id?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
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
        ]
      }
      calendar_event_reminders: {
        Row: {
          created_at: string | null
          event_id: string
          id: string
          reminder_sent_at: string | null
          status: string | null
          tenant_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          event_id: string
          id?: string
          reminder_sent_at?: string | null
          status?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          event_id?: string
          id?: string
          reminder_sent_at?: string | null
          status?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_event_reminders_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          all_day: boolean | null
          attendee_count: number | null
          cancellation_reason: string | null
          cancelled: boolean | null
          cancelled_at: string | null
          class_section_id: string | null
          color: string | null
          country_code: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          end_date: string
          event_type: string
          id: string
          is_public_holiday: boolean | null
          is_recurring: boolean | null
          location: string | null
          max_attendees: number | null
          meeting_platform: string | null
          meeting_url: string | null
          organizer_id: string | null
          recurrence_end_date: string | null
          recurrence_rule: string | null
          registration_deadline: string | null
          registration_required: boolean | null
          reminder_enabled: boolean | null
          reminder_hours_before: number | null
          start_date: string
          sync_to_calendar: boolean | null
          tenant_id: string
          timezone: string | null
          title: string
          updated_at: string | null
        }
        Insert: {
          all_day?: boolean | null
          attendee_count?: number | null
          cancellation_reason?: string | null
          cancelled?: boolean | null
          cancelled_at?: string | null
          class_section_id?: string | null
          color?: string | null
          country_code?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          end_date: string
          event_type: string
          id?: string
          is_public_holiday?: boolean | null
          is_recurring?: boolean | null
          location?: string | null
          max_attendees?: number | null
          meeting_platform?: string | null
          meeting_url?: string | null
          organizer_id?: string | null
          recurrence_end_date?: string | null
          recurrence_rule?: string | null
          registration_deadline?: string | null
          registration_required?: boolean | null
          reminder_enabled?: boolean | null
          reminder_hours_before?: number | null
          start_date: string
          sync_to_calendar?: boolean | null
          tenant_id: string
          timezone?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          all_day?: boolean | null
          attendee_count?: number | null
          cancellation_reason?: string | null
          cancelled?: boolean | null
          cancelled_at?: string | null
          class_section_id?: string | null
          color?: string | null
          country_code?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          end_date?: string
          event_type?: string
          id?: string
          is_public_holiday?: boolean | null
          is_recurring?: boolean | null
          location?: string | null
          max_attendees?: number | null
          meeting_platform?: string | null
          meeting_url?: string | null
          organizer_id?: string | null
          recurrence_end_date?: string | null
          recurrence_rule?: string | null
          registration_deadline?: string | null
          registration_required?: boolean | null
          reminder_enabled?: boolean | null
          reminder_hours_before?: number | null
          start_date?: string
          sync_to_calendar?: boolean | null
          tenant_id?: string
          timezone?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      certificate_templates: {
        Row: {
          created_at: string | null
          created_by: string | null
          id: string
          is_default: boolean | null
          name: string
          orientation: string | null
          page_size: string | null
          template_html: string
          template_type: string
          tenant_id: string
          updated_at: string | null
          variables: Json | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          orientation?: string | null
          page_size?: string | null
          template_html: string
          template_type: string
          tenant_id: string
          updated_at?: string | null
          variables?: Json | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          orientation?: string | null
          page_size?: string | null
          template_html?: string
          template_type?: string
          tenant_id?: string
          updated_at?: string | null
          variables?: Json | null
        }
        Relationships: []
      }
      class_sections: {
        Row: {
          academic_level: string | null
          academic_year_id: string | null
          average_age: number | null
          building: string | null
          capacity: number | null
          class_teacher_id: string | null
          created_at: string
          equipment: Json | null
          floor: string | null
          gender_ratio: Json | null
          id: string
          name: string
          program_id: string
          room_number: string | null
          school_id: string | null
          section_code: string | null
          shift: string | null
          status: string | null
          stream: string | null
          subjects_offered: string[] | null
          tenant_id: string | null
          timetable_id: string | null
        }
        Insert: {
          academic_level?: string | null
          academic_year_id?: string | null
          average_age?: number | null
          building?: string | null
          capacity?: number | null
          class_teacher_id?: string | null
          created_at?: string
          equipment?: Json | null
          floor?: string | null
          gender_ratio?: Json | null
          id?: string
          name: string
          program_id: string
          room_number?: string | null
          school_id?: string | null
          section_code?: string | null
          shift?: string | null
          status?: string | null
          stream?: string | null
          subjects_offered?: string[] | null
          tenant_id?: string | null
          timetable_id?: string | null
        }
        Update: {
          academic_level?: string | null
          academic_year_id?: string | null
          average_age?: number | null
          building?: string | null
          capacity?: number | null
          class_teacher_id?: string | null
          created_at?: string
          equipment?: Json | null
          floor?: string | null
          gender_ratio?: Json | null
          id?: string
          name?: string
          program_id?: string
          room_number?: string | null
          school_id?: string | null
          section_code?: string | null
          shift?: string | null
          status?: string | null
          stream?: string | null
          subjects_offered?: string[] | null
          tenant_id?: string | null
          timetable_id?: string | null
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
            foreignKeyName: "class_sections_class_teacher_id_fkey"
            columns: ["class_teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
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
            foreignKeyName: "class_sections_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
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
      clubs: {
        Row: {
          category: string | null
          code: string
          created_at: string | null
          current_members: number | null
          description: string | null
          id: string
          max_members: number | null
          meeting_schedule: string | null
          name: string
          patron_id: string | null
          school_id: string
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          category?: string | null
          code: string
          created_at?: string | null
          current_members?: number | null
          description?: string | null
          id?: string
          max_members?: number | null
          meeting_schedule?: string | null
          name: string
          patron_id?: string | null
          school_id: string
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          code?: string
          created_at?: string | null
          current_members?: number | null
          description?: string | null
          id?: string
          max_members?: number | null
          meeting_schedule?: string | null
          name?: string
          patron_id?: string | null
          school_id?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      communication_permissions: {
        Row: {
          can_send_bulk: boolean | null
          can_send_direct: boolean | null
          created_at: string | null
          id: string
          recipient_role: string | null
          requires_approval: boolean | null
          scope_restriction: string | null
          sender_role: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          can_send_bulk?: boolean | null
          can_send_direct?: boolean | null
          created_at?: string | null
          id?: string
          recipient_role?: string | null
          requires_approval?: boolean | null
          scope_restriction?: string | null
          sender_role?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          can_send_bulk?: boolean | null
          can_send_direct?: boolean | null
          created_at?: string | null
          id?: string
          recipient_role?: string | null
          requires_approval?: boolean | null
          scope_restriction?: string | null
          sender_role?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      communication_quota_usage: {
        Row: {
          channel: string
          created_at: string | null
          id: string
          overage_count: number | null
          period_end: string
          period_start: string
          period_type: string | null
          quota_limit: number | null
          tenant_id: string
          updated_at: string | null
          usage_count: number | null
        }
        Insert: {
          channel: string
          created_at?: string | null
          id?: string
          overage_count?: number | null
          period_end: string
          period_start: string
          period_type?: string | null
          quota_limit?: number | null
          tenant_id: string
          updated_at?: string | null
          usage_count?: number | null
        }
        Update: {
          channel?: string
          created_at?: string | null
          id?: string
          overage_count?: number | null
          period_end?: string
          period_start?: string
          period_type?: string | null
          quota_limit?: number | null
          tenant_id?: string
          updated_at?: string | null
          usage_count?: number | null
        }
        Relationships: []
      }
      communication_recipients: {
        Row: {
          communication_id: string
          created_at: string
          delivered_at: string | null
          error_message: string | null
          id: string
          read_at: string | null
          recipient_id: string
          status: string
        }
        Insert: {
          communication_id: string
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          read_at?: string | null
          recipient_id: string
          status?: string
        }
        Update: {
          communication_id?: string
          created_at?: string
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          read_at?: string | null
          recipient_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "communication_recipients_communication_id_fkey"
            columns: ["communication_id"]
            isOneToOne: false
            referencedRelation: "communications"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_settings: {
        Row: {
          allow_class_teacher_to_parents: boolean | null
          allow_cross_department_communication: boolean | null
          allow_parent_to_parent: boolean | null
          allow_parents_to_class_teacher: boolean | null
          allow_parents_to_teachers: boolean | null
          allow_student_messaging: boolean | null
          allow_teacher_to_parents: boolean | null
          approval_threshold: number | null
          created_at: string | null
          email_enabled: boolean | null
          enable_email: boolean | null
          enable_sms: boolean | null
          enable_whatsapp: boolean | null
          hod_can_broadcast_department: boolean | null
          id: string
          principal_can_broadcast: boolean | null
          push_enabled: boolean | null
          require_approval_for_mass_messages: boolean | null
          require_principal_approval: boolean | null
          sms_enabled: boolean | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          allow_class_teacher_to_parents?: boolean | null
          allow_cross_department_communication?: boolean | null
          allow_parent_to_parent?: boolean | null
          allow_parents_to_class_teacher?: boolean | null
          allow_parents_to_teachers?: boolean | null
          allow_student_messaging?: boolean | null
          allow_teacher_to_parents?: boolean | null
          approval_threshold?: number | null
          created_at?: string | null
          email_enabled?: boolean | null
          enable_email?: boolean | null
          enable_sms?: boolean | null
          enable_whatsapp?: boolean | null
          hod_can_broadcast_department?: boolean | null
          id?: string
          principal_can_broadcast?: boolean | null
          push_enabled?: boolean | null
          require_approval_for_mass_messages?: boolean | null
          require_principal_approval?: boolean | null
          sms_enabled?: boolean | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          allow_class_teacher_to_parents?: boolean | null
          allow_cross_department_communication?: boolean | null
          allow_parent_to_parent?: boolean | null
          allow_parents_to_class_teacher?: boolean | null
          allow_parents_to_teachers?: boolean | null
          allow_student_messaging?: boolean | null
          allow_teacher_to_parents?: boolean | null
          approval_threshold?: number | null
          created_at?: string | null
          email_enabled?: boolean | null
          enable_email?: boolean | null
          enable_sms?: boolean | null
          enable_whatsapp?: boolean | null
          hod_can_broadcast_department?: boolean | null
          id?: string
          principal_can_broadcast?: boolean | null
          push_enabled?: boolean | null
          require_approval_for_mass_messages?: boolean | null
          require_principal_approval?: boolean | null
          sms_enabled?: boolean | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      communication_templates: {
        Row: {
          category: string
          content: string
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean | null
          name: string
          organization_id: string | null
          subject: string | null
          tenant_id: string
          updated_at: string
          variables: Json | null
        }
        Insert: {
          category: string
          content: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          organization_id?: string | null
          subject?: string | null
          tenant_id: string
          updated_at?: string
          variables?: Json | null
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          organization_id?: string | null
          subject?: string | null
          tenant_id?: string
          updated_at?: string
          variables?: Json | null
        }
        Relationships: []
      }
      communications: {
        Row: {
          approval_requested_at: string | null
          approval_status: string | null
          approved_at: string | null
          approved_by: string | null
          attachment_urls: string[] | null
          body: string
          cancellation_reason: string | null
          cancelled: boolean | null
          cancelled_at: string | null
          cancelled_by: string | null
          channel: string
          created_at: string
          delivery_count: number | null
          failed_count: number | null
          id: string
          last_retry_at: string | null
          metadata: Json | null
          parent_communication_id: string | null
          priority: string | null
          read_count: number | null
          recurrence_pattern: string | null
          recurring: boolean | null
          rejection_reason: string | null
          retry_count: number | null
          scheduled_at: string | null
          scheduled_by: string | null
          scheduled_for: string | null
          send_immediately: boolean | null
          sender_id: string | null
          sent_at: string | null
          status: string
          subject: string | null
          template_id: string | null
          tenant_id: string
          type: string | null
          updated_at: string
        }
        Insert: {
          approval_requested_at?: string | null
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          attachment_urls?: string[] | null
          body: string
          cancellation_reason?: string | null
          cancelled?: boolean | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          channel: string
          created_at?: string
          delivery_count?: number | null
          failed_count?: number | null
          id?: string
          last_retry_at?: string | null
          metadata?: Json | null
          parent_communication_id?: string | null
          priority?: string | null
          read_count?: number | null
          recurrence_pattern?: string | null
          recurring?: boolean | null
          rejection_reason?: string | null
          retry_count?: number | null
          scheduled_at?: string | null
          scheduled_by?: string | null
          scheduled_for?: string | null
          send_immediately?: boolean | null
          sender_id?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          template_id?: string | null
          tenant_id: string
          type?: string | null
          updated_at?: string
        }
        Update: {
          approval_requested_at?: string | null
          approval_status?: string | null
          approved_at?: string | null
          approved_by?: string | null
          attachment_urls?: string[] | null
          body?: string
          cancellation_reason?: string | null
          cancelled?: boolean | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          channel?: string
          created_at?: string
          delivery_count?: number | null
          failed_count?: number | null
          id?: string
          last_retry_at?: string | null
          metadata?: Json | null
          parent_communication_id?: string | null
          priority?: string | null
          read_count?: number | null
          recurrence_pattern?: string | null
          recurring?: boolean | null
          rejection_reason?: string | null
          retry_count?: number | null
          scheduled_at?: string | null
          scheduled_by?: string | null
          scheduled_for?: string | null
          send_immediately?: boolean | null
          sender_id?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          template_id?: string | null
          tenant_id?: string
          type?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      consents: {
        Row: {
          channel: string
          created_at: string
          id: string
          opted_in: boolean
          opted_in_at: string | null
          opted_out_at: string | null
          source: string | null
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          channel: string
          created_at?: string
          id?: string
          opted_in?: boolean
          opted_in_at?: string | null
          opted_out_at?: string | null
          source?: string | null
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          id?: string
          opted_in?: boolean
          opted_in_at?: string | null
          opted_out_at?: string | null
          source?: string | null
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      contract_overrides: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          feature_key: string
          id: string
          is_enabled: boolean | null
          override_value: number | null
          reason: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          feature_key: string
          id?: string
          is_enabled?: boolean | null
          override_value?: number | null
          reason?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          feature_key?: string
          id?: string
          is_enabled?: boolean | null
          override_value?: number | null
          reason?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      country_calendar_settings: {
        Row: {
          academic_year_start_month: number | null
          country_code: string
          created_at: string | null
          id: string
          tenant_id: string
          updated_at: string | null
          weekend_days: number[] | null
          work_week_start: number | null
        }
        Insert: {
          academic_year_start_month?: number | null
          country_code: string
          created_at?: string | null
          id?: string
          tenant_id: string
          updated_at?: string | null
          weekend_days?: number[] | null
          work_week_start?: number | null
        }
        Update: {
          academic_year_start_month?: number | null
          country_code?: string
          created_at?: string | null
          id?: string
          tenant_id?: string
          updated_at?: string | null
          weekend_days?: number[] | null
          work_week_start?: number | null
        }
        Relationships: []
      }
      country_presets: {
        Row: {
          created_at: string
          currency: Json
          education: Json
          formats: Json
          id: string
          messaging: Json
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency: Json
          education: Json
          formats: Json
          id: string
          messaging: Json
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: Json
          education?: Json
          formats?: Json
          id?: string
          messaging?: Json
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      course_materials: {
        Row: {
          category: string | null
          class_section_id: string | null
          course_id: string
          created_at: string
          description: string | null
          file_name: string | null
          file_size: number | null
          file_type: string | null
          file_url: string | null
          id: string
          is_published: boolean | null
          title: string
          type: string
          uploaded_by: string | null
        }
        Insert: {
          category?: string | null
          class_section_id?: string | null
          course_id: string
          created_at?: string
          description?: string | null
          file_name?: string | null
          file_size?: number | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          is_published?: boolean | null
          title: string
          type: string
          uploaded_by?: string | null
        }
        Update: {
          category?: string | null
          class_section_id?: string | null
          course_id?: string
          created_at?: string
          description?: string | null
          file_name?: string | null
          file_size?: number | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          is_published?: boolean | null
          title?: string
          type?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_materials_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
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
            foreignKeyName: "course_materials_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      course_units: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          id: string
          name: string
          unit_number: number
        }
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          unit_number: number
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          unit_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "course_units_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          code: string
          created_at: string
          credits: number | null
          department_id: string | null
          description: string | null
          id: string
          name: string
          program_id: string | null
          school_id: string
        }
        Insert: {
          code: string
          created_at?: string
          credits?: number | null
          department_id?: string | null
          description?: string | null
          id?: string
          name: string
          program_id?: string | null
          school_id: string
        }
        Update: {
          code?: string
          created_at?: string
          credits?: number | null
          department_id?: string | null
          description?: string | null
          id?: string
          name?: string
          program_id?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      department_delegations: {
        Row: {
          created_at: string
          delegated_by: string
          delegated_to: string
          department_id: string
          expires_at: string | null
          id: string
          permission: Database["public"]["Enums"]["delegation_permission"]
        }
        Insert: {
          created_at?: string
          delegated_by: string
          delegated_to: string
          department_id: string
          expires_at?: string | null
          id?: string
          permission: Database["public"]["Enums"]["delegation_permission"]
        }
        Update: {
          created_at?: string
          delegated_by?: string
          delegated_to?: string
          department_id?: string
          expires_at?: string | null
          id?: string
          permission?: Database["public"]["Enums"]["delegation_permission"]
        }
        Relationships: [
          {
            foreignKeyName: "department_delegations_delegated_by_fkey"
            columns: ["delegated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_delegations_delegated_to_fkey"
            columns: ["delegated_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "department_delegations_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      department_presets: {
        Row: {
          code: string
          created_at: string | null
          description: string | null
          id: string
          institution_level: string
          name: string
          sort_order: number | null
          tags: string[] | null
          type: string
          updated_at: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          description?: string | null
          id?: string
          institution_level: string
          name: string
          sort_order?: number | null
          tags?: string[] | null
          type: string
          updated_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          description?: string | null
          id?: string
          institution_level?: string
          name?: string
          sort_order?: number | null
          tags?: string[] | null
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      departments: {
        Row: {
          code: string | null
          created_at: string
          description: string | null
          hod_id: string | null
          id: string
          name: string
          school_id: string
          tenant_id: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          description?: string | null
          hod_id?: string | null
          id?: string
          name: string
          school_id: string
          tenant_id: string
        }
        Update: {
          code?: string | null
          created_at?: string
          description?: string | null
          hod_id?: string | null
          id?: string
          name?: string
          school_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "departments_hod_id_fkey"
            columns: ["hod_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "departments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "departments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      deployments: {
        Row: {
          completed_at: string | null
          created_at: string
          deployed_by: string | null
          environment: string
          id: string
          metadata: Json | null
          release_notes: string | null
          started_at: string
          status: string
          version: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          deployed_by?: string | null
          environment: string
          id?: string
          metadata?: Json | null
          release_notes?: string | null
          started_at?: string
          status: string
          version: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          deployed_by?: string | null
          environment?: string
          id?: string
          metadata?: Json | null
          release_notes?: string | null
          started_at?: string
          status?: string
          version?: string
        }
        Relationships: []
      }
      email_settings: {
        Row: {
          created_at: string | null
          from_email: string | null
          from_name: string | null
          id: string
          is_enabled: boolean | null
          provider: string | null
          smtp_host: string | null
          smtp_password: string | null
          smtp_port: number | null
          smtp_username: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          is_enabled?: boolean | null
          provider?: string | null
          smtp_host?: string | null
          smtp_password?: string | null
          smtp_port?: number | null
          smtp_username?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          is_enabled?: boolean | null
          provider?: string | null
          smtp_host?: string | null
          smtp_password?: string | null
          smtp_port?: number | null
          smtp_username?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      email_whitelist: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          email: string
          expires_at: string | null
          first_name: string
          id: string
          last_name: string
          school_id: string | null
          tenant_id: string
          used: boolean | null
          used_at: string | null
          user_type: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          email: string
          expires_at?: string | null
          first_name: string
          id?: string
          last_name: string
          school_id?: string | null
          tenant_id: string
          used?: boolean | null
          used_at?: string | null
          user_type: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          email?: string
          expires_at?: string | null
          first_name?: string
          id?: string
          last_name?: string
          school_id?: string | null
          tenant_id?: string
          used?: boolean | null
          used_at?: string | null
          user_type?: string
        }
        Relationships: []
      }
      enrollment_history: {
        Row: {
          class_section_id: string
          created_at: string
          enrolled_at: string
          exit_reason: string | null
          exited_at: string | null
          house: string | null
          id: string
          is_repeat: boolean
          is_transfer: boolean
          student_id: string
          tenant_id: string
          transfer_from_class_id: string | null
          updated_at: string
        }
        Insert: {
          class_section_id: string
          created_at?: string
          enrolled_at?: string
          exit_reason?: string | null
          exited_at?: string | null
          house?: string | null
          id?: string
          is_repeat?: boolean
          is_transfer?: boolean
          student_id: string
          tenant_id: string
          transfer_from_class_id?: string | null
          updated_at?: string
        }
        Update: {
          class_section_id?: string
          created_at?: string
          enrolled_at?: string
          exit_reason?: string | null
          exited_at?: string | null
          house?: string | null
          id?: string
          is_repeat?: boolean
          is_transfer?: boolean
          student_id?: string
          tenant_id?: string
          transfer_from_class_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      enrollments: {
        Row: {
          academic_year_id: string
          class_section_id: string
          created_at: string
          enrollment_date: string
          id: string
          status: string | null
          student_id: string
        }
        Insert: {
          academic_year_id: string
          class_section_id: string
          created_at?: string
          enrollment_date: string
          id?: string
          status?: string | null
          student_id: string
        }
        Update: {
          academic_year_id?: string
          class_section_id?: string
          created_at?: string
          enrollment_date?: string
          id?: string
          status?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      entitlement_denials: {
        Row: {
          created_at: string
          denial_reason: string
          feature_key: string
          id: string
          metadata: Json | null
          requested_action: string | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          denial_reason: string
          feature_key: string
          id?: string
          metadata?: Json | null
          requested_action?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          denial_reason?: string
          feature_key?: string
          id?: string
          metadata?: Json | null
          requested_action?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      error_logs: {
        Row: {
          context: Json | null
          created_at: string
          error_type: string
          id: string
          message: string
          resolved: boolean | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          stack_trace: string | null
          tenant_id: string | null
          user_id: string | null
        }
        Insert: {
          context?: Json | null
          created_at?: string
          error_type: string
          id?: string
          message: string
          resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity: string
          stack_trace?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Update: {
          context?: Json | null
          created_at?: string
          error_type?: string
          id?: string
          message?: string
          resolved?: boolean | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          stack_trace?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      exam_papers: {
        Row: {
          assessment_id: string
          created_at: string | null
          created_by: string | null
          file_path: string | null
          id: string
          instructions: string | null
          paper_number: string | null
          tenant_id: string
          title: string
          updated_at: string | null
        }
        Insert: {
          assessment_id: string
          created_at?: string | null
          created_by?: string | null
          file_path?: string | null
          id?: string
          instructions?: string | null
          paper_number?: string | null
          tenant_id: string
          title: string
          updated_at?: string | null
        }
        Update: {
          assessment_id?: string
          created_at?: string | null
          created_by?: string | null
          file_path?: string | null
          id?: string
          instructions?: string | null
          paper_number?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      expense_categories: {
        Row: {
          code: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          parent_category_id: string | null
          requires_approval: boolean | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          code?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          parent_category_id?: string | null
          requires_approval?: boolean | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          code?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          parent_category_id?: string | null
          requires_approval?: boolean | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_categories_parent_category_id_fkey"
            columns: ["parent_category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          category_id: string | null
          created_at: string | null
          created_by: string | null
          date: string
          description: string
          id: string
          payment_method: string | null
          receipt_url: string | null
          school_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          category_id?: string | null
          created_at?: string | null
          created_by?: string | null
          date: string
          description: string
          id?: string
          payment_method?: string | null
          receipt_url?: string | null
          school_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          category_id?: string | null
          created_at?: string | null
          created_by?: string | null
          date?: string
          description?: string
          id?: string
          payment_method?: string | null
          receipt_url?: string | null
          school_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_catalog: {
        Row: {
          base_price: number | null
          created_at: string
          dependencies: string[] | null
          description: string | null
          id: string
          key: string
          name: string
        }
        Insert: {
          base_price?: number | null
          created_at?: string
          dependencies?: string[] | null
          description?: string | null
          id?: string
          key: string
          name: string
        }
        Update: {
          base_price?: number | null
          created_at?: string
          dependencies?: string[] | null
          description?: string | null
          id?: string
          key?: string
          name?: string
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          created_at: string
          description: string | null
          key: string
          notes: string | null
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          created_at?: string
          description?: string | null
          key: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          created_at?: string
          description?: string | null
          key?: string
          notes?: string | null
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "feature_flags_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_levels: {
        Row: {
          capabilities: Json | null
          created_at: string | null
          description: string | null
          feature_key: string
          id: string
          level: string
        }
        Insert: {
          capabilities?: Json | null
          created_at?: string | null
          description?: string | null
          feature_key: string
          id?: string
          level: string
        }
        Update: {
          capabilities?: Json | null
          created_at?: string | null
          description?: string | null
          feature_key?: string
          id?: string
          level?: string
        }
        Relationships: []
      }
      fee_profiles: {
        Row: {
          amount: number
          billing_cycle: Database["public"]["Enums"]["billing_cycle"] | null
          created_at: string
          currency: string | null
          description: string | null
          frequency: string | null
          id: string
          is_active: boolean | null
          name: string
          school_id: string
          tenant_id: string
        }
        Insert: {
          amount: number
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          created_at?: string
          currency?: string | null
          description?: string | null
          frequency?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          school_id: string
          tenant_id: string
        }
        Update: {
          amount?: number
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          created_at?: string
          currency?: string | null
          description?: string | null
          frequency?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          school_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_profiles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_structures: {
        Row: {
          academic_year_id: string | null
          amount: number
          billing_frequency: string | null
          created_at: string | null
          currency: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          program_id: string | null
          school_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          academic_year_id?: string | null
          amount: number
          billing_frequency?: string | null
          created_at?: string | null
          currency?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          program_id?: string | null
          school_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          academic_year_id?: string | null
          amount?: number
          billing_frequency?: string | null
          created_at?: string | null
          currency?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          program_id?: string | null
          school_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      fee_types: {
        Row: {
          applies_to_levels: string[] | null
          category: string | null
          code: string
          created_at: string | null
          default_amount: number | null
          description: string | null
          id: string
          is_mandatory: boolean | null
          is_recurring: boolean | null
          name: string
          school_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          applies_to_levels?: string[] | null
          category?: string | null
          code: string
          created_at?: string | null
          default_amount?: number | null
          description?: string | null
          id?: string
          is_mandatory?: boolean | null
          is_recurring?: boolean | null
          name: string
          school_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          applies_to_levels?: string[] | null
          category?: string | null
          code?: string
          created_at?: string | null
          default_amount?: number | null
          description?: string | null
          id?: string
          is_mandatory?: boolean | null
          is_recurring?: boolean | null
          name?: string
          school_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      fee_waivers: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          fee_type_id: string | null
          id: string
          reason: string
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
          valid_from: string
          valid_until: string | null
          waiver_amount: number | null
          waiver_percentage: number | null
          waiver_type: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          fee_type_id?: string | null
          id?: string
          reason: string
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
          valid_from: string
          valid_until?: string | null
          waiver_amount?: number | null
          waiver_percentage?: number | null
          waiver_type: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          fee_type_id?: string | null
          id?: string
          reason?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
          valid_from?: string
          valid_until?: string | null
          waiver_amount?: number | null
          waiver_percentage?: number | null
          waiver_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_waivers_fee_type_id_fkey"
            columns: ["fee_type_id"]
            isOneToOne: false
            referencedRelation: "fee_types"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_audits: {
        Row: {
          changed_by: string
          created_at: string
          grade_id: string
          id: string
          new_grade: string | null
          new_score: number | null
          old_grade: string | null
          old_score: number | null
          reason: string | null
        }
        Insert: {
          changed_by: string
          created_at?: string
          grade_id: string
          id?: string
          new_grade?: string | null
          new_score?: number | null
          old_grade?: string | null
          old_score?: number | null
          reason?: string | null
        }
        Update: {
          changed_by?: string
          created_at?: string
          grade_id?: string
          id?: string
          new_grade?: string | null
          new_score?: number | null
          old_grade?: string | null
          old_score?: number | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grade_audits_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grade_audits_grade_id_fkey"
            columns: ["grade_id"]
            isOneToOne: false
            referencedRelation: "grades"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_distribution: {
        Row: {
          assessment_id: string
          created_at: string | null
          grade_letter: string
          id: string
          percentage: number | null
          student_count: number | null
          tenant_id: string
        }
        Insert: {
          assessment_id: string
          created_at?: string | null
          grade_letter: string
          id?: string
          percentage?: number | null
          student_count?: number | null
          tenant_id: string
        }
        Update: {
          assessment_id?: string
          created_at?: string | null
          grade_letter?: string
          id?: string
          percentage?: number | null
          student_count?: number | null
          tenant_id?: string
        }
        Relationships: []
      }
      grade_scale_definitions: {
        Row: {
          created_at: string | null
          description: string | null
          gpa_value: number | null
          grade_letter: string
          id: string
          max_score: number
          min_score: number
          school_id: string | null
          sort_order: number | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          gpa_value?: number | null
          grade_letter: string
          id?: string
          max_score: number
          min_score: number
          school_id?: string | null
          sort_order?: number | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          gpa_value?: number | null
          grade_letter?: string
          id?: string
          max_score?: number
          min_score?: number
          school_id?: string | null
          sort_order?: number | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      grade_scale_settings: {
        Row: {
          created_at: string
          id: string
          is_default: boolean | null
          name: string
          scale_data: Json
          tenant_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean | null
          name: string
          scale_data: Json
          tenant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean | null
          name?: string
          scale_data?: Json
          tenant_id?: string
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
      grades: {
        Row: {
          assessment_id: string
          created_at: string
          grade: string | null
          id: string
          recorded_at: string
          recorded_by: string | null
          remarks: string | null
          score: number | null
          student_id: string
        }
        Insert: {
          assessment_id: string
          created_at?: string
          grade?: string | null
          id?: string
          recorded_at?: string
          recorded_by?: string | null
          remarks?: string | null
          score?: number | null
          student_id: string
        }
        Update: {
          assessment_id?: string
          created_at?: string
          grade?: string | null
          id?: string
          recorded_at?: string
          recorded_by?: string | null
          remarks?: string | null
          score?: number | null
          student_id?: string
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
            foreignKeyName: "grades_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      grading_rubrics: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          max_points: number | null
          name: string
          rubric_data: Json
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          max_points?: number | null
          name: string
          rubric_data: Json
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          max_points?: number | null
          name?: string
          rubric_data?: Json
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      grading_systems: {
        Row: {
          applies_to: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          min_pass_percentage: number | null
          name: string
          school_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          applies_to?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          min_pass_percentage?: number | null
          name: string
          school_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          applies_to?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          min_pass_percentage?: number | null
          name?: string
          school_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      guardians: {
        Row: {
          address: string | null
          alternate_email: string | null
          city: string | null
          country: string | null
          created_at: string | null
          email: string | null
          employer: string | null
          full_name: string
          id: string
          is_primary: boolean | null
          occupation: string | null
          phone: string | null
          postal_code: string | null
          profile_id: string | null
          relationship: string
          student_id: string
          tenant_id: string
          updated_at: string | null
          work_phone: string | null
        }
        Insert: {
          address?: string | null
          alternate_email?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          email?: string | null
          employer?: string | null
          full_name: string
          id?: string
          is_primary?: boolean | null
          occupation?: string | null
          phone?: string | null
          postal_code?: string | null
          profile_id?: string | null
          relationship: string
          student_id: string
          tenant_id: string
          updated_at?: string | null
          work_phone?: string | null
        }
        Update: {
          address?: string | null
          alternate_email?: string | null
          city?: string | null
          country?: string | null
          created_at?: string | null
          email?: string | null
          employer?: string | null
          full_name?: string
          id?: string
          is_primary?: boolean | null
          occupation?: string | null
          phone?: string | null
          postal_code?: string | null
          profile_id?: string | null
          relationship?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
          work_phone?: string | null
        }
        Relationships: []
      }
      hod_assignments: {
        Row: {
          assigned_at: string | null
          assigned_by: string
          created_at: string | null
          department_id: string
          id: string
          new_hod_id: string
          old_hod_id: string | null
          reason: string | null
          school_id: string
          tenant_id: string
        }
        Insert: {
          assigned_at?: string | null
          assigned_by: string
          created_at?: string | null
          department_id: string
          id?: string
          new_hod_id: string
          old_hod_id?: string | null
          reason?: string | null
          school_id: string
          tenant_id: string
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string
          created_at?: string | null
          department_id?: string
          id?: string
          new_hod_id?: string
          old_hod_id?: string | null
          reason?: string | null
          school_id?: string
          tenant_id?: string
        }
        Relationships: []
      }
      hostel_blocks: {
        Row: {
          block_code: string
          block_name: string
          capacity: number
          created_at: string | null
          facilities: string[] | null
          gender: string | null
          id: string
          occupied: number | null
          school_id: string
          status: string | null
          tenant_id: string
          updated_at: string | null
          warden_name: string | null
          warden_phone: string | null
        }
        Insert: {
          block_code: string
          block_name: string
          capacity: number
          created_at?: string | null
          facilities?: string[] | null
          gender?: string | null
          id?: string
          occupied?: number | null
          school_id: string
          status?: string | null
          tenant_id: string
          updated_at?: string | null
          warden_name?: string | null
          warden_phone?: string | null
        }
        Update: {
          block_code?: string
          block_name?: string
          capacity?: number
          created_at?: string | null
          facilities?: string[] | null
          gender?: string | null
          id?: string
          occupied?: number | null
          school_id?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
          warden_name?: string | null
          warden_phone?: string | null
        }
        Relationships: []
      }
      hostel_rooms: {
        Row: {
          amenities: string[] | null
          block_id: string
          capacity: number
          created_at: string | null
          floor_number: number | null
          id: string
          occupied: number | null
          room_number: string
          room_type: string | null
          status: string | null
          updated_at: string | null
        }
        Insert: {
          amenities?: string[] | null
          block_id: string
          capacity: number
          created_at?: string | null
          floor_number?: number | null
          id?: string
          occupied?: number | null
          room_number: string
          room_type?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          amenities?: string[] | null
          block_id?: string
          capacity?: number
          created_at?: string | null
          floor_number?: number | null
          id?: string
          occupied?: number | null
          room_number?: string
          room_type?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hostel_rooms_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "hostel_blocks"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          address: string | null
          created_at: string | null
          household_name: string
          id: string
          notes: string | null
          primary_contact_email: string | null
          primary_contact_name: string | null
          primary_contact_phone: string | null
          school_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          address?: string | null
          created_at?: string | null
          household_name: string
          id?: string
          notes?: string | null
          primary_contact_email?: string | null
          primary_contact_name?: string | null
          primary_contact_phone?: string | null
          school_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string | null
          household_name?: string
          id?: string
          notes?: string | null
          primary_contact_email?: string | null
          primary_contact_name?: string | null
          primary_contact_phone?: string | null
          school_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      idempotency_keys: {
        Row: {
          created_at: string
          expires_at: string
          key: string
          response_data: Json | null
          status: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          key: string
          response_data?: Json | null
          status: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          key?: string
          response_data?: Json | null
          status?: string
        }
        Relationships: []
      }
      impersonation_sessions: {
        Row: {
          admin_user_id: string
          created_at: string
          ended_at: string | null
          expires_at: string
          id: string
          metadata: Json | null
          reason: string
          started_at: string
          target_tenant_id: string
          target_user_id: string
        }
        Insert: {
          admin_user_id: string
          created_at?: string
          ended_at?: string | null
          expires_at: string
          id?: string
          metadata?: Json | null
          reason: string
          started_at?: string
          target_tenant_id: string
          target_user_id: string
        }
        Update: {
          admin_user_id?: string
          created_at?: string
          ended_at?: string | null
          expires_at?: string
          id?: string
          metadata?: Json | null
          reason?: string
          started_at?: string
          target_tenant_id?: string
          target_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "impersonation_sessions_admin_user_id_fkey"
            columns: ["admin_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "impersonation_sessions_target_tenant_id_fkey"
            columns: ["target_tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "impersonation_sessions_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      import_audit_log: {
        Row: {
          completed_at: string | null
          created_at: string
          entity_type: string
          file_hash: string | null
          id: string
          imported_by: string
          rows_created: number | null
          rows_failed: number | null
          rows_updated: number | null
          school_id: string
          started_at: string
          status: string
          tenant_id: string
          total_rows: number
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          entity_type: string
          file_hash?: string | null
          id?: string
          imported_by: string
          rows_created?: number | null
          rows_failed?: number | null
          rows_updated?: number | null
          school_id: string
          started_at?: string
          status: string
          tenant_id: string
          total_rows: number
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          entity_type?: string
          file_hash?: string | null
          id?: string
          imported_by?: string
          rows_created?: number | null
          rows_failed?: number | null
          rows_updated?: number | null
          school_id?: string
          started_at?: string
          status?: string
          tenant_id?: string
          total_rows?: number
        }
        Relationships: []
      }
      import_history: {
        Row: {
          completed_at: string | null
          created_at: string
          error_details: Json | null
          file_name: string
          id: string
          import_type: string
          records_duplicates: number
          records_failed: number
          records_success: number
          records_total: number
          school_id: string | null
          started_at: string
          status: string
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_details?: Json | null
          file_name: string
          id?: string
          import_type: string
          records_duplicates?: number
          records_failed?: number
          records_success?: number
          records_total?: number
          school_id?: string | null
          started_at?: string
          status?: string
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_details?: Json | null
          file_name?: string
          id?: string
          import_type?: string
          records_duplicates?: number
          records_failed?: number
          records_success?: number
          records_total?: number
          school_id?: string | null
          started_at?: string
          status?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      import_idempotency_keys: {
        Row: {
          created_at: string
          entity_type: string
          id: string
          idempotency_key: string
          result: Json
          tenant_id: string
        }
        Insert: {
          created_at?: string
          entity_type: string
          id?: string
          idempotency_key: string
          result: Json
          tenant_id: string
        }
        Update: {
          created_at?: string
          entity_type?: string
          id?: string
          idempotency_key?: string
          result?: Json
          tenant_id?: string
        }
        Relationships: []
      }
      import_locks: {
        Row: {
          entity_type: string
          expires_at: string
          id: string
          locked_at: string
          locked_by: string
          tenant_id: string
        }
        Insert: {
          entity_type: string
          expires_at?: string
          id?: string
          locked_at?: string
          locked_by: string
          tenant_id: string
        }
        Update: {
          entity_type?: string
          expires_at?: string
          id?: string
          locked_at?: string
          locked_by?: string
          tenant_id?: string
        }
        Relationships: []
      }
      institutional_domains: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          domain: string
          id: string
          is_active: boolean | null
          school_id: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          domain: string
          id?: string
          is_active?: boolean | null
          school_id?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          domain?: string
          id?: string
          is_active?: boolean | null
          school_id?: string | null
          tenant_id?: string
        }
        Relationships: []
      }
      integration_logs: {
        Row: {
          created_at: string
          direction: string
          duration_ms: number | null
          endpoint: string | null
          error_message: string | null
          id: string
          integration_type: string
          method: string | null
          request_body: Json | null
          response_body: Json | null
          status_code: number | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          direction: string
          duration_ms?: number | null
          endpoint?: string | null
          error_message?: string | null
          id?: string
          integration_type: string
          method?: string | null
          request_body?: Json | null
          response_body?: Json | null
          status_code?: number | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          direction?: string
          duration_ms?: number | null
          endpoint?: string | null
          error_message?: string | null
          id?: string
          integration_type?: string
          method?: string | null
          request_body?: Json | null
          response_body?: Json | null
          status_code?: number | null
          tenant_id?: string
        }
        Relationships: []
      }
      integration_settings: {
        Row: {
          configuration: Json | null
          created_at: string | null
          credentials_encrypted: string | null
          id: string
          integration_type: string
          is_enabled: boolean | null
          last_sync_at: string | null
          tenant_id: string
          test_mode: boolean | null
          updated_at: string | null
        }
        Insert: {
          configuration?: Json | null
          created_at?: string | null
          credentials_encrypted?: string | null
          id?: string
          integration_type: string
          is_enabled?: boolean | null
          last_sync_at?: string | null
          tenant_id: string
          test_mode?: boolean | null
          updated_at?: string | null
        }
        Update: {
          configuration?: Json | null
          created_at?: string | null
          credentials_encrypted?: string | null
          id?: string
          integration_type?: string
          is_enabled?: boolean | null
          last_sync_at?: string | null
          tenant_id?: string
          test_mode?: boolean | null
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
      invoice_items: {
        Row: {
          amount: number
          created_at: string
          description: string
          fee_profile_id: string | null
          id: string
          invoice_id: string
          quantity: number | null
        }
        Insert: {
          amount: number
          created_at?: string
          description: string
          fee_profile_id?: string | null
          id?: string
          invoice_id: string
          quantity?: number | null
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          fee_profile_id?: string | null
          id?: string
          invoice_id?: string
          quantity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_fee_profile_id_fkey"
            columns: ["fee_profile_id"]
            isOneToOne: false
            referencedRelation: "fee_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_templates: {
        Row: {
          created_at: string | null
          footer_text: string | null
          id: string
          is_default: boolean | null
          logo_url: string | null
          name: string
          template_html: string
          tenant_id: string
          terms_and_conditions: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          footer_text?: string | null
          id?: string
          is_default?: boolean | null
          logo_url?: string | null
          name: string
          template_html: string
          tenant_id: string
          terms_and_conditions?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          footer_text?: string | null
          id?: string
          is_default?: boolean | null
          logo_url?: string | null
          name?: string
          template_html?: string
          tenant_id?: string
          terms_and_conditions?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      invoices: {
        Row: {
          created_at: string
          created_by: string | null
          due_date: string | null
          id: string
          invoice_date: string | null
          invoice_number: string
          notes: string | null
          paid_amount: number | null
          school_id: string
          status: Database["public"]["Enums"]["invoice_status"] | null
          student_id: string
          tenant_id: string
          term_id: string | null
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number: string
          notes?: string | null
          paid_amount?: number | null
          school_id: string
          status?: Database["public"]["Enums"]["invoice_status"] | null
          student_id: string
          tenant_id: string
          term_id?: string | null
          total_amount: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string
          notes?: string | null
          paid_amount?: number | null
          school_id?: string
          status?: Database["public"]["Enums"]["invoice_status"] | null
          student_id?: string
          tenant_id?: string
          term_id?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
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
      library_books: {
        Row: {
          author: string
          available_copies: number
          category: string
          cover_url: string | null
          created_at: string
          description: string | null
          id: string
          isbn: string | null
          location: string | null
          publication_year: number | null
          publisher: string | null
          school_id: string
          tenant_id: string
          title: string
          total_copies: number
          updated_at: string
        }
        Insert: {
          author: string
          available_copies?: number
          category: string
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          isbn?: string | null
          location?: string | null
          publication_year?: number | null
          publisher?: string | null
          school_id: string
          tenant_id: string
          title: string
          total_copies?: number
          updated_at?: string
        }
        Update: {
          author?: string
          available_copies?: number
          category?: string
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          isbn?: string | null
          location?: string | null
          publication_year?: number | null
          publisher?: string | null
          school_id?: string
          tenant_id?: string
          title?: string
          total_copies?: number
          updated_at?: string
        }
        Relationships: []
      }
      library_checkouts: {
        Row: {
          book_id: string
          checkout_date: string
          created_at: string | null
          due_date: string
          id: string
          return_date: string | null
          staff_id: string | null
          status: string | null
          student_id: string | null
          tenant_id: string
        }
        Insert: {
          book_id: string
          checkout_date: string
          created_at?: string | null
          due_date: string
          id?: string
          return_date?: string | null
          staff_id?: string | null
          status?: string | null
          student_id?: string | null
          tenant_id: string
        }
        Update: {
          book_id?: string
          checkout_date?: string
          created_at?: string | null
          due_date?: string
          id?: string
          return_date?: string | null
          staff_id?: string | null
          status?: string | null
          student_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_checkouts_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      library_transactions: {
        Row: {
          book_id: string
          created_at: string
          due_date: string
          fine_amount: number | null
          id: string
          issue_date: string
          issued_by: string | null
          notes: string | null
          return_date: string | null
          returned_by: string | null
          status: string
          student_id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          book_id: string
          created_at?: string
          due_date: string
          fine_amount?: number | null
          id?: string
          issue_date?: string
          issued_by?: string | null
          notes?: string | null
          return_date?: string | null
          returned_by?: string | null
          status?: string
          student_id: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          book_id?: string
          created_at?: string
          due_date?: string
          fine_amount?: number | null
          id?: string
          issue_date?: string
          issued_by?: string | null
          notes?: string | null
          return_date?: string | null
          returned_by?: string | null
          status?: string
          student_id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_transactions_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
        ]
      }
      mean_score_cache: {
        Row: {
          assessment_id: string
          calculated_at: string
          id: string
          mean_score: number
          student_count: number
        }
        Insert: {
          assessment_id: string
          calculated_at?: string
          id?: string
          mean_score: number
          student_count: number
        }
        Update: {
          assessment_id?: string
          calculated_at?: string
          id?: string
          mean_score?: number
          student_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "mean_score_cache_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: true
            referencedRelation: "assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      message_approvals: {
        Row: {
          created_at: string | null
          id: string
          message_id: string
          message_preview: string | null
          recipient_count: number
          rejection_reason: string | null
          requested_by: string
          requested_by_profile: Json | null
          reviewed_at: string | null
          reviewed_by: string | null
          reviewed_by_profile: Json | null
          reviewer_role: string | null
          status: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          message_id: string
          message_preview?: string | null
          recipient_count: number
          rejection_reason?: string | null
          requested_by: string
          requested_by_profile?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewed_by_profile?: Json | null
          reviewer_role?: string | null
          status?: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          message_id?: string
          message_preview?: string | null
          recipient_count?: number
          rejection_reason?: string | null
          requested_by?: string
          requested_by_profile?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewed_by_profile?: Json | null
          reviewer_role?: string | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_approvals_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: true
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      message_channels: {
        Row: {
          channel_type: string
          configuration: Json | null
          created_at: string | null
          id: string
          is_active: boolean | null
          provider: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          channel_type: string
          configuration?: Json | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          provider?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          channel_type?: string
          configuration?: Json | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          provider?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      message_deliveries: {
        Row: {
          channel_type: string
          created_at: string | null
          delivered_at: string | null
          error_message: string | null
          id: string
          message_id: string
          recipient_id: string
          sent_at: string | null
          status: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          channel_type: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          message_id: string
          recipient_id: string
          sent_at?: string | null
          status: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          channel_type?: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          message_id?: string
          recipient_id?: string
          sent_at?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      message_opt_ins: {
        Row: {
          channel_type: string
          consented_at: string | null
          created_at: string | null
          id: string
          opted_in: boolean | null
          revoked_at: string | null
          tenant_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          channel_type: string
          consented_at?: string | null
          created_at?: string | null
          id?: string
          opted_in?: boolean | null
          revoked_at?: string | null
          tenant_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          channel_type?: string
          consented_at?: string | null
          created_at?: string | null
          id?: string
          opted_in?: boolean | null
          revoked_at?: string | null
          tenant_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          created_at: string
          id: string
          priority: string
          read: boolean
          recipient_ids: string[]
          sender_id: string
          subject: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          priority?: string
          read?: boolean
          recipient_ids: string[]
          sender_id: string
          subject: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          priority?: string
          read?: boolean
          recipient_ids?: string[]
          sender_id?: string
          subject?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      mfa_settings: {
        Row: {
          created_at: string | null
          id: string
          is_enabled: boolean | null
          method: string
          phone_number: string | null
          tenant_id: string
          updated_at: string | null
          user_id: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          method: string
          phone_number?: string | null
          tenant_id: string
          updated_at?: string | null
          user_id: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          method?: string
          phone_number?: string | null
          tenant_id?: string
          updated_at?: string | null
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      mpesa_settings: {
        Row: {
          consumer_key: string
          consumer_secret: string
          created_at: string
          environment: string | null
          id: string
          is_active: boolean | null
          passkey: string
          shortcode: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          consumer_key: string
          consumer_secret: string
          created_at?: string
          environment?: string | null
          id?: string
          is_active?: boolean | null
          passkey: string
          shortcode: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          consumer_key?: string
          consumer_secret?: string
          created_at?: string
          environment?: string | null
          id?: string
          is_active?: boolean | null
          passkey?: string
          shortcode?: string
          tenant_id?: string
          updated_at?: string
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
      network_users: {
        Row: {
          created_at: string
          id: string
          network_id: string
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          network_id: string
          role: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          network_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "network_users_network_id_fkey"
            columns: ["network_id"]
            isOneToOne: false
            referencedRelation: "networks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "network_users_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      networks: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          organization_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          organization_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "networks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          announcement_notifications: boolean | null
          attendance_notifications: boolean | null
          created_at: string
          email_enabled: boolean | null
          fee_notifications: boolean | null
          grades_notifications: boolean | null
          id: string
          push_enabled: boolean | null
          quiet_hours_enabled: boolean | null
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          sms_enabled: boolean | null
          tenant_id: string
          updated_at: string
          user_id: string
          whatsapp_enabled: boolean | null
        }
        Insert: {
          announcement_notifications?: boolean | null
          attendance_notifications?: boolean | null
          created_at?: string
          email_enabled?: boolean | null
          fee_notifications?: boolean | null
          grades_notifications?: boolean | null
          id?: string
          push_enabled?: boolean | null
          quiet_hours_enabled?: boolean | null
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          sms_enabled?: boolean | null
          tenant_id: string
          updated_at?: string
          user_id: string
          whatsapp_enabled?: boolean | null
        }
        Update: {
          announcement_notifications?: boolean | null
          attendance_notifications?: boolean | null
          created_at?: string
          email_enabled?: boolean | null
          fee_notifications?: boolean | null
          grades_notifications?: boolean | null
          id?: string
          push_enabled?: boolean | null
          quiet_hours_enabled?: boolean | null
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          sms_enabled?: boolean | null
          tenant_id?: string
          updated_at?: string
          user_id?: string
          whatsapp_enabled?: boolean | null
        }
        Relationships: []
      }
      notification_templates: {
        Row: {
          body: string
          channel: string
          created_at: string
          id: string
          name: string
          subject: string | null
          tenant_id: string
          variables: Json | null
        }
        Insert: {
          body: string
          channel: string
          created_at?: string
          id?: string
          name: string
          subject?: string | null
          tenant_id: string
          variables?: Json | null
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          id?: string
          name?: string
          subject?: string | null
          tenant_id?: string
          variables?: Json | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_completed: boolean | null
          action_completed_at: string | null
          action_required: boolean | null
          action_url: string | null
          body: string
          category: string | null
          channel: string
          click_count: number | null
          created_at: string
          dismissed: boolean | null
          dismissed_at: string | null
          error: string | null
          expires_at: string | null
          first_clicked_at: string | null
          group_key: string | null
          grouped_notification_id: string | null
          id: string
          image_url: string | null
          is_read: boolean | null
          last_clicked_at: string | null
          metadata: Json | null
          notification_type: string | null
          priority: string | null
          read_at: string | null
          recipient_id: string
          recipient_profile: Json | null
          sent_at: string | null
          sound: string | null
          status: string | null
          subject: string | null
          template_id: string | null
          tenant_id: string
          vibrate: boolean | null
        }
        Insert: {
          action_completed?: boolean | null
          action_completed_at?: string | null
          action_required?: boolean | null
          action_url?: string | null
          body: string
          category?: string | null
          channel: string
          click_count?: number | null
          created_at?: string
          dismissed?: boolean | null
          dismissed_at?: string | null
          error?: string | null
          expires_at?: string | null
          first_clicked_at?: string | null
          group_key?: string | null
          grouped_notification_id?: string | null
          id?: string
          image_url?: string | null
          is_read?: boolean | null
          last_clicked_at?: string | null
          metadata?: Json | null
          notification_type?: string | null
          priority?: string | null
          read_at?: string | null
          recipient_id: string
          recipient_profile?: Json | null
          sent_at?: string | null
          sound?: string | null
          status?: string | null
          subject?: string | null
          template_id?: string | null
          tenant_id: string
          vibrate?: boolean | null
        }
        Update: {
          action_completed?: boolean | null
          action_completed_at?: string | null
          action_required?: boolean | null
          action_url?: string | null
          body?: string
          category?: string | null
          channel?: string
          click_count?: number | null
          created_at?: string
          dismissed?: boolean | null
          dismissed_at?: string | null
          error?: string | null
          expires_at?: string | null
          first_clicked_at?: string | null
          group_key?: string | null
          grouped_notification_id?: string | null
          id?: string
          image_url?: string | null
          is_read?: boolean | null
          last_clicked_at?: string | null
          metadata?: Json | null
          notification_type?: string | null
          priority?: string | null
          read_at?: string | null
          recipient_id?: string
          recipient_profile?: Json | null
          sent_at?: string | null
          sound?: string | null
          status?: string | null
          subject?: string | null
          template_id?: string | null
          tenant_id?: string
          vibrate?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "notifications_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "notification_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      offline_packs: {
        Row: {
          course_id: string | null
          created_at: string | null
          created_by: string | null
          department_id: string | null
          description: string | null
          id: string
          manifest: Json
          name: string
          size_bytes: number | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          course_id?: string | null
          created_at?: string | null
          created_by?: string | null
          department_id?: string | null
          description?: string | null
          id?: string
          manifest: Json
          name: string
          size_bytes?: number | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          course_id?: string | null
          created_at?: string | null
          created_by?: string | null
          department_id?: string | null
          description?: string | null
          id?: string
          manifest?: Json
          name?: string
          size_bytes?: number | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      offline_sync_queue: {
        Row: {
          attempts: number
          created_at: string
          entity_id: string | null
          entity_type: string
          error_message: string | null
          id: string
          max_attempts: number
          operation_type: string
          payload: Json
          processed_at: string | null
          status: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          entity_id?: string | null
          entity_type: string
          error_message?: string | null
          id?: string
          max_attempts?: number
          operation_type: string
          payload: Json
          processed_at?: string | null
          status?: string
          tenant_id: string
          user_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          error_message?: string | null
          id?: string
          max_attempts?: number
          operation_type?: string
          payload?: Json
          processed_at?: string | null
          status?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: []
      }
      onboarding_state: {
        Row: {
          completed_at: string | null
          created_at: string
          current_step: string | null
          id: string
          steps_completed: Json | null
          tenant_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          current_step?: string | null
          id?: string
          steps_completed?: Json | null
          tenant_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          current_step?: string | null
          id?: string
          steps_completed?: Json | null
          tenant_id?: string | null
          updated_at?: string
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
          {
            foreignKeyName: "onboarding_state_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      org_users: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_users_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_users_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_billing_contacts: {
        Row: {
          billing_contact_name: string | null
          billing_email: string | null
          billing_phone: string | null
          created_at: string
          id: string
          organization_id: string | null
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          billing_contact_name?: string | null
          billing_email?: string | null
          billing_phone?: string | null
          created_at?: string
          id?: string
          organization_id?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          billing_contact_name?: string | null
          billing_email?: string | null
          billing_phone?: string | null
          created_at?: string
          id?: string
          organization_id?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      organization_institutions: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          created_at: string
          id: string
          institution_id: string
          notes: string | null
          organization_id: string
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          created_at?: string
          id?: string
          institution_id: string
          notes?: string | null
          organization_id: string
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          created_at?: string
          id?: string
          institution_id?: string
          notes?: string | null
          organization_id?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      organizations: {
        Row: {
          country_code: string | null
          created_at: string
          currency: string | null
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          country_code?: string | null
          created_at?: string
          currency?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          country_code?: string | null
          created_at?: string
          currency?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      otp_attempts: {
        Row: {
          attempt_time: string
          created_at: string
          id: string
          ip_address: string | null
          parent_id: string
          success: boolean
          verification_method: string
        }
        Insert: {
          attempt_time?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          parent_id: string
          success?: boolean
          verification_method: string
        }
        Update: {
          attempt_time?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          parent_id?: string
          success?: boolean
          verification_method?: string
        }
        Relationships: []
      }
      otp_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          parent_id: string
          used: boolean
          verification_method: string
        }
        Insert: {
          code: string
          created_at?: string
          expires_at: string
          id?: string
          parent_id: string
          used?: boolean
          verification_method: string
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          parent_id?: string
          used?: boolean
          verification_method?: string
        }
        Relationships: []
      }
      otp_verifications: {
        Row: {
          attempts: number
          code: string | null
          code_hash: string
          created_at: string | null
          expires_at: string
          id: string
          phone: string | null
          phone_number: string
          provider: string | null
          verification_id: string | null
          verified: boolean | null
          verified_at: string | null
        }
        Insert: {
          attempts?: number
          code?: string | null
          code_hash?: string
          created_at?: string | null
          expires_at: string
          id?: string
          phone?: string | null
          phone_number?: string
          provider?: string | null
          verification_id?: string | null
          verified?: boolean | null
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          code?: string | null
          code_hash?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          phone?: string | null
          phone_number?: string
          provider?: string | null
          verification_id?: string | null
          verified?: boolean | null
          verified_at?: string | null
        }
        Relationships: []
      }
      parameter_catalog: {
        Row: {
          created_at: string
          description: string | null
          id: string
          key: string
          name: string
          pricing_tiers: Json | null
          unit: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          key: string
          name: string
          pricing_tiers?: Json | null
          unit?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          key?: string
          name?: string
          pricing_tiers?: Json | null
          unit?: string | null
        }
        Relationships: []
      }
      parent_verifications: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          parent_id: string
          student_id: string
          verification_code: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          parent_id: string
          student_id: string
          verification_code: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          parent_id?: string
          student_id?: string
          verification_code?: string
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
        ]
      }
      payment_gateways: {
        Row: {
          configuration: Json | null
          created_at: string
          id: string
          is_active: boolean | null
          provider: string
          supported_currencies: string[] | null
          tenant_id: string
          test_mode: boolean | null
          updated_at: string
        }
        Insert: {
          configuration?: Json | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          provider: string
          supported_currencies?: string[] | null
          tenant_id: string
          test_mode?: boolean | null
          updated_at?: string
        }
        Update: {
          configuration?: Json | null
          created_at?: string
          id?: string
          is_active?: boolean | null
          provider?: string
          supported_currencies?: string[] | null
          tenant_id?: string
          test_mode?: boolean | null
          updated_at?: string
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
      payment_reconciliation: {
        Row: {
          bank_reference: string | null
          bank_statement_date: string | null
          created_at: string | null
          discrepancy_amount: number | null
          discrepancy_notes: string | null
          id: string
          payment_id: string
          reconciled_at: string | null
          reconciled_by: string | null
          status: string | null
          tenant_id: string
        }
        Insert: {
          bank_reference?: string | null
          bank_statement_date?: string | null
          created_at?: string | null
          discrepancy_amount?: number | null
          discrepancy_notes?: string | null
          id?: string
          payment_id: string
          reconciled_at?: string | null
          reconciled_by?: string | null
          status?: string | null
          tenant_id: string
        }
        Update: {
          bank_reference?: string | null
          bank_statement_date?: string | null
          created_at?: string | null
          discrepancy_amount?: number | null
          discrepancy_notes?: string | null
          id?: string
          payment_id?: string
          reconciled_at?: string | null
          reconciled_by?: string | null
          status?: string | null
          tenant_id?: string
        }
        Relationships: []
      }
      payment_schedules: {
        Row: {
          amount: number
          auto_charge: boolean | null
          created_at: string | null
          due_date: string
          id: string
          invoice_id: string
          paid_amount: number | null
          reminder_sent: boolean | null
          reminder_sent_at: string | null
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          amount: number
          auto_charge?: boolean | null
          created_at?: string | null
          due_date: string
          id?: string
          invoice_id: string
          paid_amount?: number | null
          reminder_sent?: boolean | null
          reminder_sent_at?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          auto_charge?: boolean | null
          created_at?: string | null
          due_date?: string
          id?: string
          invoice_id?: string
          paid_amount?: number | null
          reminder_sent?: boolean | null
          reminder_sent_at?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      payment_transactions: {
        Row: {
          amount: number
          created_at: string
          currency: string | null
          id: string
          payment_id: string
          provider: string
          provider_transaction_id: string | null
          response_data: Json | null
          status: string
          tenant_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency?: string | null
          id?: string
          payment_id: string
          provider: string
          provider_transaction_id?: string | null
          response_data?: Json | null
          status: string
          tenant_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string | null
          id?: string
          payment_id?: string
          provider?: string
          provider_transaction_id?: string | null
          response_data?: Json | null
          status?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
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
      payment_webhooks: {
        Row: {
          created_at: string
          error_message: string | null
          event_type: string
          id: string
          payload: Json
          processed: boolean | null
          processed_at: string | null
          provider: string
          signature: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          event_type: string
          id?: string
          payload: Json
          processed?: boolean | null
          processed_at?: string | null
          provider: string
          signature?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          event_type?: string
          id?: string
          payload?: Json
          processed?: boolean | null
          processed_at?: string | null
          provider?: string
          signature?: string | null
          tenant_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_id: string
          metadata: Json | null
          payment_date: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          reference: string | null
          status: Database["public"]["Enums"]["payment_status"] | null
          tenant_id: string
          transaction_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          invoice_id: string
          metadata?: Json | null
          payment_date?: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          reference?: string | null
          status?: Database["public"]["Enums"]["payment_status"] | null
          tenant_id: string
          transaction_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          metadata?: Json | null
          payment_date?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          reference?: string | null
          status?: Database["public"]["Enums"]["payment_status"] | null
          tenant_id?: string
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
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
      performance_metrics: {
        Row: {
          created_at: string
          device_type: string | null
          id: string
          metric_name: string
          page_route: string
          tenant_id: string | null
          user_agent: string | null
          value: number
        }
        Insert: {
          created_at?: string
          device_type?: string | null
          id?: string
          metric_name: string
          page_route: string
          tenant_id?: string | null
          user_agent?: string | null
          value: number
        }
        Update: {
          created_at?: string
          device_type?: string | null
          id?: string
          metric_name?: string
          page_route?: string
          tenant_id?: string | null
          user_agent?: string | null
          value?: number
        }
        Relationships: []
      }
      plan_builder_catalog: {
        Row: {
          addon_keys: string[] | null
          created_at: string
          display_order: number
          feature_keys: string[] | null
          id: string
          parameter_keys: string[] | null
          section_name: string
        }
        Insert: {
          addon_keys?: string[] | null
          created_at?: string
          display_order?: number
          feature_keys?: string[] | null
          id?: string
          parameter_keys?: string[] | null
          section_name: string
        }
        Update: {
          addon_keys?: string[] | null
          created_at?: string
          display_order?: number
          feature_keys?: string[] | null
          id?: string
          parameter_keys?: string[] | null
          section_name?: string
        }
        Relationships: []
      }
      plan_catalog: {
        Row: {
          annual_price: number
          created_at: string
          description: string | null
          display_name: string
          id: string
          is_active: boolean
          metadata: Json | null
          monthly_price: number
          sort_order: number
          tier_name: string
          trial_days: number
          updated_at: string
        }
        Insert: {
          annual_price?: number
          created_at?: string
          description?: string | null
          display_name: string
          id?: string
          is_active?: boolean
          metadata?: Json | null
          monthly_price?: number
          sort_order?: number
          tier_name: string
          trial_days?: number
          updated_at?: string
        }
        Update: {
          annual_price?: number
          created_at?: string
          description?: string | null
          display_name?: string
          id?: string
          is_active?: boolean
          metadata?: Json | null
          monthly_price?: number
          sort_order?: number
          tier_name?: string
          trial_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      plan_definitions: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_group_plan: boolean | null
          metadata: Json | null
          monthly_price: number | null
          name: string
          updated_at: string
          yearly_price: number | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_group_plan?: boolean | null
          metadata?: Json | null
          monthly_price?: number | null
          name: string
          updated_at?: string
          yearly_price?: number | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_group_plan?: boolean | null
          metadata?: Json | null
          monthly_price?: number | null
          name?: string
          updated_at?: string
          yearly_price?: number | null
        }
        Relationships: []
      }
      plan_entitlements: {
        Row: {
          created_at: string
          feature_key: string
          id: string
          is_enabled: boolean | null
          limit_value: number | null
          metadata: Json | null
        }
        Insert: {
          created_at?: string
          feature_key: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          metadata?: Json | null
        }
        Update: {
          created_at?: string
          feature_key?: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          metadata?: Json | null
        }
        Relationships: []
      }
      plan_features: {
        Row: {
          created_at: string
          feature_key: string
          id: string
          is_enabled: boolean
          limit_value: number | null
          metadata: Json | null
          plan_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          feature_key: string
          id?: string
          is_enabled?: boolean
          limit_value?: number | null
          metadata?: Json | null
          plan_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          feature_key?: string
          id?: string
          is_enabled?: boolean
          limit_value?: number | null
          metadata?: Json | null
          plan_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_features_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plan_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_instances: {
        Row: {
          annual_price: number | null
          created_at: string
          effective_date: string
          end_date: string | null
          id: string
          monthly_price: number
          organization_id: string
          template_id: string | null
          template_snapshot: Json
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          annual_price?: number | null
          created_at?: string
          effective_date?: string
          end_date?: string | null
          id?: string
          monthly_price: number
          organization_id: string
          template_id?: string | null
          template_snapshot: Json
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          annual_price?: number | null
          created_at?: string
          effective_date?: string
          end_date?: string | null
          id?: string
          monthly_price?: number
          organization_id?: string
          template_id?: string | null
          template_snapshot?: Json
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_instances_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "plan_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_templates: {
        Row: {
          created_at: string
          features: Json
          id: string
          name: string
          parameters: Json
          pricing: Json
          updated_at: string
          version: number
        }
        Insert: {
          created_at?: string
          features?: Json
          id?: string
          name: string
          parameters?: Json
          pricing?: Json
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          features?: Json
          id?: string
          name?: string
          parameters?: Json
          pricing?: Json
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      pricing_rules: {
        Row: {
          config: Json
          created_at: string
          effective_date: string
          end_date: string | null
          id: string
          name: string
        }
        Insert: {
          config: Json
          created_at?: string
          effective_date?: string
          end_date?: string | null
          id?: string
          name: string
        }
        Update: {
          config?: Json
          created_at?: string
          effective_date?: string
          end_date?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      pricing_tiers: {
        Row: {
          created_at: string
          currency: string
          display_name: string
          display_order: number
          features: Json
          id: string
          is_active: boolean
          max_students: number | null
          name: string
          price_annual: number | null
          price_monthly: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency?: string
          display_name: string
          display_order?: number
          features?: Json
          id?: string
          is_active?: boolean
          max_students?: number | null
          name: string
          price_annual?: number | null
          price_monthly: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          display_name?: string
          display_order?: number
          features?: Json
          id?: string
          is_active?: boolean
          max_students?: number | null
          name?: string
          price_annual?: number | null
          price_monthly?: number
          updated_at?: string
        }
        Relationships: []
      }
      principal_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          expires_at: string
          id: string
          invitation_token: string
          invited_at: string
          invited_by: string | null
          metadata: Json | null
          principal_email: string
          principal_name: string
          principal_phone: string
          school_country: string
          school_level: string
          school_name: string
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invitation_token: string
          invited_at?: string
          invited_by?: string | null
          metadata?: Json | null
          principal_email: string
          principal_name: string
          principal_phone: string
          school_country: string
          school_level: string
          school_name: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          invitation_token?: string
          invited_at?: string
          invited_by?: string | null
          metadata?: Json | null
          principal_email?: string
          principal_name?: string
          principal_phone?: string
          school_country?: string
          school_level?: string
          school_name?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      principal_transfer_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          new_email: string
          reason: string | null
          requested_by: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          new_email: string
          reason?: string | null
          requested_by: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          new_email?: string
          reason?: string | null
          requested_by?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          full_name: string | null
          gender: string | null
          id: string
          metadata: Json | null
          must_change_password: boolean | null
          phone: string | null
          school_id: string | null
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          full_name?: string | null
          gender?: string | null
          id: string
          metadata?: Json | null
          must_change_password?: boolean | null
          phone?: string | null
          school_id?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          full_name?: string | null
          gender?: string | null
          id?: string
          metadata?: Json | null
          must_change_password?: boolean | null
          phone?: string | null
          school_id?: string | null
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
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
      programs: {
        Row: {
          created_at: string
          description: string | null
          duration_years: number | null
          id: string
          level: string
          name: string
          school_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          duration_years?: number | null
          id?: string
          level: string
          name: string
          school_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_years?: number | null
          id?: string
          level?: string
          name?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "programs_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_configs: {
        Row: {
          created_at: string
          enabled: boolean
          endpoint_key: string
          id: string
          max_requests: number
          scope: string
          updated_at: string
          window_seconds: number
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          endpoint_key: string
          id?: string
          max_requests: number
          scope?: string
          updated_at?: string
          window_seconds?: number
        }
        Update: {
          created_at?: string
          enabled?: boolean
          endpoint_key?: string
          id?: string
          max_requests?: number
          scope?: string
          updated_at?: string
          window_seconds?: number
        }
        Relationships: []
      }
      rate_limit_log: {
        Row: {
          created_at: string
          id: string
          ip_address: string | null
          operation_key: string
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          ip_address?: string | null
          operation_key: string
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          ip_address?: string | null
          operation_key?: string
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      rate_limit_usage: {
        Row: {
          created_at: string
          endpoint_key: string
          id: string
          last_request_at: string
          request_count: number
          scope_id: string
          scope_type: string
          window_end: string
          window_start: string
        }
        Insert: {
          created_at?: string
          endpoint_key: string
          id?: string
          last_request_at?: string
          request_count?: number
          scope_id: string
          scope_type: string
          window_end: string
          window_start: string
        }
        Update: {
          created_at?: string
          endpoint_key?: string
          id?: string
          last_request_at?: string
          request_count?: number
          scope_id?: string
          scope_type?: string
          window_end?: string
          window_start?: string
        }
        Relationships: []
      }
      reauth_sessions: {
        Row: {
          completed: boolean | null
          created_at: string | null
          expires_at: string
          id: string
          ip_address: string | null
          metadata: Json | null
          reason: string | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          completed?: boolean | null
          created_at?: string | null
          expires_at: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          reason?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          completed?: boolean | null
          created_at?: string | null
          expires_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          reason?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      receipt_templates: {
        Row: {
          created_at: string | null
          footer_text: string | null
          id: string
          include_barcode: boolean | null
          include_qr_code: boolean | null
          is_default: boolean | null
          logo_url: string | null
          name: string
          template_html: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          footer_text?: string | null
          id?: string
          include_barcode?: boolean | null
          include_qr_code?: boolean | null
          is_default?: boolean | null
          logo_url?: string | null
          name: string
          template_html: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          footer_text?: string | null
          id?: string
          include_barcode?: boolean | null
          include_qr_code?: boolean | null
          is_default?: boolean | null
          logo_url?: string | null
          name?: string
          template_html?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      receipts: {
        Row: {
          created_at: string
          id: string
          issued_at: string
          issued_by: string | null
          issued_to: string | null
          payment_id: string
          receipt_number: string
        }
        Insert: {
          created_at?: string
          id?: string
          issued_at?: string
          issued_by?: string | null
          issued_to?: string | null
          payment_id: string
          receipt_number: string
        }
        Update: {
          created_at?: string
          id?: string
          issued_at?: string
          issued_by?: string | null
          issued_to?: string | null
          payment_id?: string
          receipt_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipts_issued_by_fkey"
            columns: ["issued_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      reminder_schedule: {
        Row: {
          created_at: string
          id: string
          invoice_id: string
          reminder_type: string
          scheduled_at: string
          sent_at: string | null
          status: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invoice_id: string
          reminder_type: string
          scheduled_at: string
          sent_at?: string | null
          status?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invoice_id?: string
          reminder_type?: string
          scheduled_at?: string
          sent_at?: string | null
          status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_schedule_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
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
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          layout: string | null
          name: string
          organization_id: string | null
          template_data: Json
          template_type: string
          tenant_id: string
          updated_at: string
          variables: Json | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          layout?: string | null
          name: string
          organization_id?: string | null
          template_data?: Json
          template_type: string
          tenant_id: string
          updated_at?: string
          variables?: Json | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          layout?: string | null
          name?: string
          organization_id?: string | null
          template_data?: Json
          template_type?: string
          tenant_id?: string
          updated_at?: string
          variables?: Json | null
        }
        Relationships: []
      }
      role_descriptions: {
        Row: {
          created_at: string
          description: string
          display_name: string
          hierarchy_level: number
          permissions: Json | null
          role: string
        }
        Insert: {
          created_at?: string
          description: string
          display_name: string
          hierarchy_level: number
          permissions?: Json | null
          role: string
        }
        Update: {
          created_at?: string
          description?: string
          display_name?: string
          hierarchy_level?: number
          permissions?: Json | null
          role?: string
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          action: string
          created_at: string
          id: string
          resource: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          resource: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          resource?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      scholarships: {
        Row: {
          coverage_amount: number | null
          coverage_percentage: number | null
          created_at: string | null
          criteria: Json | null
          description: string | null
          id: string
          name: string
          scholarship_type: string
          school_id: string
          slots_available: number | null
          slots_awarded: number | null
          status: string | null
          tenant_id: string
          updated_at: string | null
          valid_from: string
          valid_until: string | null
        }
        Insert: {
          coverage_amount?: number | null
          coverage_percentage?: number | null
          created_at?: string | null
          criteria?: Json | null
          description?: string | null
          id?: string
          name: string
          scholarship_type: string
          school_id: string
          slots_available?: number | null
          slots_awarded?: number | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
          valid_from: string
          valid_until?: string | null
        }
        Update: {
          coverage_amount?: number | null
          coverage_percentage?: number | null
          created_at?: string | null
          criteria?: Json | null
          description?: string | null
          id?: string
          name?: string
          scholarship_type?: string
          school_id?: string
          slots_available?: number | null
          slots_awarded?: number | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      schools: {
        Row: {
          code: string | null
          created_at: string
          id: string
          institution_level:
            | Database["public"]["Enums"]["institution_level"]
            | null
          motto: string | null
          name: string
          tenant_id: string
          type: string | null
          updated_at: string
          website: string | null
        }
        Insert: {
          code?: string | null
          created_at?: string
          id?: string
          institution_level?:
            | Database["public"]["Enums"]["institution_level"]
            | null
          motto?: string | null
          name: string
          tenant_id: string
          type?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          code?: string | null
          created_at?: string
          id?: string
          institution_level?:
            | Database["public"]["Enums"]["institution_level"]
            | null
          motto?: string | null
          name?: string
          tenant_id?: string
          type?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schools_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      security_audit_log: {
        Row: {
          created_at: string | null
          description: string
          event_type: string
          id: string
          ip_address: string | null
          metadata: Json | null
          screen_resolution: string | null
          severity: string
          tenant_id: string | null
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          description: string
          event_type: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          screen_resolution?: string | null
          severity?: string
          tenant_id?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string
          event_type?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          screen_resolution?: string | null
          severity?: string
          tenant_id?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      security_settings: {
        Row: {
          created_at: string
          id: string
          login_notifications: boolean | null
          security_questions: Json | null
          session_timeout: number | null
          two_factor_enabled: boolean | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          login_notifications?: boolean | null
          security_questions?: Json | null
          session_timeout?: number | null
          two_factor_enabled?: boolean | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          login_notifications?: boolean | null
          security_questions?: Json | null
          session_timeout?: number | null
          two_factor_enabled?: boolean | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      signup_intents: {
        Row: {
          choice: string
          created_at: string | null
          email: string
          expires_at: string
          full_name: string
          id: string
          password_hash: string
          status: string | null
          token: string
          updated_at: string | null
        }
        Insert: {
          choice: string
          created_at?: string | null
          email: string
          expires_at: string
          full_name: string
          id?: string
          password_hash: string
          status?: string | null
          token: string
          updated_at?: string | null
        }
        Update: {
          choice?: string
          created_at?: string | null
          email?: string
          expires_at?: string
          full_name?: string
          id?: string
          password_hash?: string
          status?: string | null
          token?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      sms_settings: {
        Row: {
          account_sid: string | null
          api_key: string | null
          auth_token: string | null
          callback_url: string | null
          created_at: string
          id: string
          is_enabled: boolean
          is_sandbox: boolean
          provider: string
          sender_id: string | null
          tenant_id: string
          updated_at: string
          username: string | null
        }
        Insert: {
          account_sid?: string | null
          api_key?: string | null
          auth_token?: string | null
          callback_url?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          is_sandbox?: boolean
          provider?: string
          sender_id?: string | null
          tenant_id: string
          updated_at?: string
          username?: string | null
        }
        Update: {
          account_sid?: string | null
          api_key?: string | null
          auth_token?: string | null
          callback_url?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          is_sandbox?: boolean
          provider?: string
          sender_id?: string | null
          tenant_id?: string
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      sso_settings: {
        Row: {
          attribute_mapping: Json | null
          certificate: string | null
          client_id: string | null
          client_secret: string | null
          created_at: string
          entity_id: string | null
          id: string
          is_enabled: boolean
          provider: string | null
          provider_type: string
          redirect_uri: string | null
          sso_url: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          attribute_mapping?: Json | null
          certificate?: string | null
          client_id?: string | null
          client_secret?: string | null
          created_at?: string
          entity_id?: string | null
          id?: string
          is_enabled?: boolean
          provider?: string | null
          provider_type: string
          redirect_uri?: string | null
          sso_url?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          attribute_mapping?: Json | null
          certificate?: string | null
          client_id?: string | null
          client_secret?: string | null
          created_at?: string
          entity_id?: string | null
          id?: string
          is_enabled?: boolean
          provider?: string | null
          provider_type?: string
          redirect_uri?: string | null
          sso_url?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      staff: {
        Row: {
          created_at: string
          email: string | null
          employee_id: string
          first_name: string
          hire_date: string | null
          id: string
          last_name: string
          phone: string | null
          profile_id: string
          school_id: string
          status: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          employee_id: string
          first_name: string
          hire_date?: string | null
          id?: string
          last_name: string
          phone?: string | null
          profile_id: string
          school_id: string
          status?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          employee_id?: string
          first_name?: string
          hire_date?: string | null
          id?: string
          last_name?: string
          phone?: string | null
          profile_id?: string
          school_id?: string
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_departments: {
        Row: {
          created_at: string
          department_id: string
          id: string
          is_primary: boolean | null
          staff_id: string
        }
        Insert: {
          created_at?: string
          department_id: string
          id?: string
          is_primary?: boolean | null
          staff_id: string
        }
        Update: {
          created_at?: string
          department_id?: string
          id?: string
          is_primary?: boolean | null
          staff_id?: string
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
        ]
      }
      staff_documents: {
        Row: {
          created_at: string | null
          document_type: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          staff_id: string
          tenant_id: string
          title: string
          uploaded_at: string | null
          uploaded_by: string | null
          verified: boolean | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          created_at?: string | null
          document_type: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          staff_id: string
          tenant_id: string
          title: string
          uploaded_at?: string | null
          uploaded_by?: string | null
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string | null
          document_type?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          staff_id?: string
          tenant_id?: string
          title?: string
          uploaded_at?: string | null
          uploaded_by?: string | null
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      staff_qualifications: {
        Row: {
          certificate_url: string | null
          created_at: string | null
          id: string
          institution: string
          qualification_type: string
          staff_id: string
          updated_at: string | null
          verified: boolean | null
          year_obtained: number | null
        }
        Insert: {
          certificate_url?: string | null
          created_at?: string | null
          id?: string
          institution: string
          qualification_type: string
          staff_id: string
          updated_at?: string | null
          verified?: boolean | null
          year_obtained?: number | null
        }
        Update: {
          certificate_url?: string | null
          created_at?: string | null
          id?: string
          institution?: string
          qualification_type?: string
          staff_id?: string
          updated_at?: string | null
          verified?: boolean | null
          year_obtained?: number | null
        }
        Relationships: []
      }
      stripe_settings: {
        Row: {
          created_at: string
          environment: string | null
          id: string
          is_active: boolean | null
          publishable_key: string
          secret_key: string
          tenant_id: string
          updated_at: string
          webhook_secret: string | null
        }
        Insert: {
          created_at?: string
          environment?: string | null
          id?: string
          is_active?: boolean | null
          publishable_key: string
          secret_key: string
          tenant_id: string
          updated_at?: string
          webhook_secret?: string | null
        }
        Update: {
          created_at?: string
          environment?: string | null
          id?: string
          is_active?: boolean | null
          publishable_key?: string
          secret_key?: string
          tenant_id?: string
          updated_at?: string
          webhook_secret?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stripe_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_webhook_events: {
        Row: {
          created_at: string
          event_id: string
          event_type: string
          id: string
          processed_at: string
        }
        Insert: {
          created_at?: string
          event_id: string
          event_type: string
          id?: string
          processed_at?: string
        }
        Update: {
          created_at?: string
          event_id?: string
          event_type?: string
          id?: string
          processed_at?: string
        }
        Relationships: []
      }
      student_attendance_summary: {
        Row: {
          absent_days: number | null
          attendance_rate: number | null
          created_at: string | null
          excused_days: number | null
          id: string
          late_days: number | null
          present_days: number | null
          student_id: string
          tenant_id: string
          term_id: string
          total_days: number | null
          updated_at: string | null
        }
        Insert: {
          absent_days?: number | null
          attendance_rate?: number | null
          created_at?: string | null
          excused_days?: number | null
          id?: string
          late_days?: number | null
          present_days?: number | null
          student_id: string
          tenant_id: string
          term_id: string
          total_days?: number | null
          updated_at?: string | null
        }
        Update: {
          absent_days?: number | null
          attendance_rate?: number | null
          created_at?: string | null
          excused_days?: number | null
          id?: string
          late_days?: number | null
          present_days?: number | null
          student_id?: string
          tenant_id?: string
          term_id?: string
          total_days?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      student_clubs: {
        Row: {
          club_id: string
          created_at: string | null
          id: string
          join_date: string
          position: string | null
          status: string | null
          student_id: string
          updated_at: string | null
        }
        Insert: {
          club_id: string
          created_at?: string | null
          id?: string
          join_date: string
          position?: string | null
          status?: string | null
          student_id: string
          updated_at?: string | null
        }
        Update: {
          club_id?: string
          created_at?: string | null
          id?: string
          join_date?: string
          position?: string | null
          status?: string | null
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_clubs_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
        ]
      }
      student_documents: {
        Row: {
          created_at: string | null
          document_type: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          student_id: string
          tenant_id: string
          title: string
          uploaded_at: string | null
          uploaded_by: string | null
          verified: boolean | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          created_at?: string | null
          document_type: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          student_id: string
          tenant_id: string
          title: string
          uploaded_at?: string | null
          uploaded_by?: string | null
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string | null
          document_type?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          student_id?: string
          tenant_id?: string
          title?: string
          uploaded_at?: string | null
          uploaded_by?: string | null
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      student_fees: {
        Row: {
          academic_year_id: string | null
          amount: number
          created_at: string | null
          discount_amount: number | null
          fee_type_id: string
          id: string
          status: string | null
          student_id: string
          term_id: string | null
          updated_at: string | null
        }
        Insert: {
          academic_year_id?: string | null
          amount: number
          created_at?: string | null
          discount_amount?: number | null
          fee_type_id: string
          id?: string
          status?: string | null
          student_id: string
          term_id?: string | null
          updated_at?: string | null
        }
        Update: {
          academic_year_id?: string | null
          amount?: number
          created_at?: string | null
          discount_amount?: number | null
          fee_type_id?: string
          id?: string
          status?: string | null
          student_id?: string
          term_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_fees_fee_type_id_fkey"
            columns: ["fee_type_id"]
            isOneToOne: false
            referencedRelation: "fee_types"
            referencedColumns: ["id"]
          },
        ]
      }
      student_guardians: {
        Row: {
          can_pickup: boolean | null
          created_at: string | null
          emergency_contact: boolean | null
          guardian_id: string
          id: string
          is_primary: boolean | null
          relationship: string | null
          student_id: string
          updated_at: string | null
        }
        Insert: {
          can_pickup?: boolean | null
          created_at?: string | null
          emergency_contact?: boolean | null
          guardian_id: string
          id?: string
          is_primary?: boolean | null
          relationship?: string | null
          student_id: string
          updated_at?: string | null
        }
        Update: {
          can_pickup?: boolean | null
          created_at?: string | null
          emergency_contact?: boolean | null
          guardian_id?: string
          id?: string
          is_primary?: boolean | null
          relationship?: string | null
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_guardians_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
        ]
      }
      student_hostel: {
        Row: {
          bed_number: string | null
          check_in_date: string
          check_out_date: string | null
          created_at: string | null
          id: string
          room_id: string
          status: string | null
          student_id: string
          updated_at: string | null
        }
        Insert: {
          bed_number?: string | null
          check_in_date: string
          check_out_date?: string | null
          created_at?: string | null
          id?: string
          room_id: string
          status?: string | null
          student_id: string
          updated_at?: string | null
        }
        Update: {
          bed_number?: string | null
          check_in_date?: string
          check_out_date?: string | null
          created_at?: string | null
          id?: string
          room_id?: string
          status?: string | null
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_hostel_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "hostel_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_pin_verification: {
        Row: {
          created_at: string
          date_of_birth: string
          failed_attempts: number
          id: string
          last_verified_at: string | null
          locked_until: string | null
          pin_hash: string
          student_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          date_of_birth: string
          failed_attempts?: number
          id?: string
          last_verified_at?: string | null
          locked_until?: string | null
          pin_hash: string
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_of_birth?: string
          failed_attempts?: number
          id?: string
          last_verified_at?: string | null
          locked_until?: string | null
          pin_hash?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      student_scholarships: {
        Row: {
          awarded_by: string | null
          awarded_date: string
          created_at: string | null
          end_date: string | null
          id: string
          notes: string | null
          scholarship_id: string
          start_date: string
          status: string | null
          student_id: string
          updated_at: string | null
        }
        Insert: {
          awarded_by?: string | null
          awarded_date: string
          created_at?: string | null
          end_date?: string | null
          id?: string
          notes?: string | null
          scholarship_id: string
          start_date: string
          status?: string | null
          student_id: string
          updated_at?: string | null
        }
        Update: {
          awarded_by?: string | null
          awarded_date?: string
          created_at?: string | null
          end_date?: string | null
          id?: string
          notes?: string | null
          scholarship_id?: string
          start_date?: string
          status?: string | null
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_scholarships_scholarship_id_fkey"
            columns: ["scholarship_id"]
            isOneToOne: false
            referencedRelation: "scholarships"
            referencedColumns: ["id"]
          },
        ]
      }
      student_transfers: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          from_school_id: string | null
          id: string
          reason: string | null
          reason_category: string | null
          status: string | null
          student_id: string
          tenant_id: string
          to_school_id: string | null
          transfer_date: string
          transfer_documents: Json | null
          updated_at: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          from_school_id?: string | null
          id?: string
          reason?: string | null
          reason_category?: string | null
          status?: string | null
          student_id: string
          tenant_id: string
          to_school_id?: string | null
          transfer_date: string
          transfer_documents?: Json | null
          updated_at?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          from_school_id?: string | null
          id?: string
          reason?: string | null
          reason_category?: string | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          to_school_id?: string | null
          transfer_date?: string
          transfer_documents?: Json | null
          updated_at?: string | null
        }
        Relationships: []
      }
      student_transport: {
        Row: {
          created_at: string | null
          end_date: string | null
          id: string
          pickup_point: string
          route_id: string
          start_date: string
          status: string | null
          student_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          end_date?: string | null
          id?: string
          pickup_point: string
          route_id: string
          start_date: string
          status?: string | null
          student_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          end_date?: string | null
          id?: string
          pickup_point?: string
          route_id?: string
          start_date?: string
          status?: string | null
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_transport_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "transport_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          address: string | null
          admission_number: string
          created_at: string
          date_of_birth: string | null
          enrollment_date: string | null
          first_name: string
          gender: string | null
          graduation_date: string | null
          guardian_email: string | null
          guardian_name: string | null
          guardian_phone: string | null
          household_id: string | null
          id: string
          last_name: string
          medical_info: string | null
          metadata: Json | null
          profile_id: string | null
          school_id: string
          status: Database["public"]["Enums"]["student_status"] | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          admission_number: string
          created_at?: string
          date_of_birth?: string | null
          enrollment_date?: string | null
          first_name: string
          gender?: string | null
          graduation_date?: string | null
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          household_id?: string | null
          id?: string
          last_name: string
          medical_info?: string | null
          metadata?: Json | null
          profile_id?: string | null
          school_id: string
          status?: Database["public"]["Enums"]["student_status"] | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          admission_number?: string
          created_at?: string
          date_of_birth?: string | null
          enrollment_date?: string | null
          first_name?: string
          gender?: string | null
          graduation_date?: string | null
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          household_id?: string | null
          id?: string
          last_name?: string
          medical_info?: string | null
          metadata?: Json | null
          profile_id?: string | null
          school_id?: string
          status?: Database["public"]["Enums"]["student_status"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "students_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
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
            foreignKeyName: "students_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_addons: {
        Row: {
          addon_key: string
          created_at: string
          ends_at: string | null
          id: string
          is_active: boolean
          limit_value: number | null
          starts_at: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          addon_key: string
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          limit_value?: number | null
          starts_at?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          addon_key?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          limit_value?: number | null
          starts_at?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscription_assignments: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          created_at: string
          id: string
          institution_id: string
          notes: string | null
          status: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          created_at?: string
          id?: string
          institution_id: string
          notes?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          created_at?: string
          id?: string
          institution_id?: string
          notes?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      subscription_invoices: {
        Row: {
          billing_period_end: string
          billing_period_start: string
          created_at: string
          currency: string
          due_date: string | null
          id: string
          invoice_number: string
          issued_at: string | null
          last_reminder_sent_at: string | null
          line_items: Json | null
          organization_id: string
          paid_amount: number | null
          paid_at: string | null
          plan_instance_id: string | null
          reminder_count: number | null
          status: string
          subtotal: number | null
          tax_amount: number | null
          tenant_id: string | null
          total_amount: number
          updated_at: string
          usage_snapshot: Json | null
        }
        Insert: {
          billing_period_end: string
          billing_period_start: string
          created_at?: string
          currency?: string
          due_date?: string | null
          id?: string
          invoice_number: string
          issued_at?: string | null
          last_reminder_sent_at?: string | null
          line_items?: Json | null
          organization_id: string
          paid_amount?: number | null
          paid_at?: string | null
          plan_instance_id?: string | null
          reminder_count?: number | null
          status?: string
          subtotal?: number | null
          tax_amount?: number | null
          tenant_id?: string | null
          total_amount?: number
          updated_at?: string
          usage_snapshot?: Json | null
        }
        Update: {
          billing_period_end?: string
          billing_period_start?: string
          created_at?: string
          currency?: string
          due_date?: string | null
          id?: string
          invoice_number?: string
          issued_at?: string | null
          last_reminder_sent_at?: string | null
          line_items?: Json | null
          organization_id?: string
          paid_amount?: number | null
          paid_at?: string | null
          plan_instance_id?: string | null
          reminder_count?: number | null
          status?: string
          subtotal?: number | null
          tax_amount?: number | null
          tenant_id?: string | null
          total_amount?: number
          updated_at?: string
          usage_snapshot?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_invoices_plan_instance_id_fkey"
            columns: ["plan_instance_id"]
            isOneToOne: false
            referencedRelation: "plan_instances"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_line_items: {
        Row: {
          amount: number
          category: string
          created_at: string
          description: string
          id: string
          invoice_id: string
          quantity: number | null
          tenant_id: string | null
          unit_price: number
        }
        Insert: {
          amount: number
          category: string
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          quantity?: number | null
          tenant_id?: string | null
          unit_price: number
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          quantity?: number | null
          tenant_id?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "subscription_line_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "subscription_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          paid_at: string | null
          payment_method: string
          payment_reference: string
          phone_number: string | null
          status: string
          subscription_invoice_id: string | null
          transaction_ref: string | null
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          paid_at?: string | null
          payment_method: string
          payment_reference: string
          phone_number?: string | null
          status?: string
          subscription_invoice_id?: string | null
          transaction_ref?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          paid_at?: string | null
          payment_method?: string
          payment_reference?: string
          phone_number?: string | null
          status?: string
          subscription_invoice_id?: string | null
          transaction_ref?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_subscription_invoice_id_fkey"
            columns: ["subscription_invoice_id"]
            isOneToOne: false
            referencedRelation: "subscription_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          annual_price: number
          billing_cadence: Database["public"]["Enums"]["billing_cadence"] | null
          billing_cycle: string
          created_at: string | null
          currency: string
          features: Json | null
          id: string
          is_active: boolean | null
          limits: Json | null
          max_classes: number
          max_storage_gb: number | null
          max_students: number
          max_teachers: number
          monthly_price: number
          name: string
          plan_name: string
          plan_tier: string
          price: number
          tenant_id: string | null
          tier: string
          trial_days: number | null
          updated_at: string | null
        }
        Insert: {
          annual_price?: number
          billing_cadence?:
            | Database["public"]["Enums"]["billing_cadence"]
            | null
          billing_cycle?: string
          created_at?: string | null
          currency?: string
          features?: Json | null
          id?: string
          is_active?: boolean | null
          limits?: Json | null
          max_classes?: number
          max_storage_gb?: number | null
          max_students?: number
          max_teachers?: number
          monthly_price?: number
          name?: string
          plan_name: string
          plan_tier: string
          price?: number
          tenant_id?: string | null
          tier?: string
          trial_days?: number | null
          updated_at?: string | null
        }
        Update: {
          annual_price?: number
          billing_cadence?:
            | Database["public"]["Enums"]["billing_cadence"]
            | null
          billing_cycle?: string
          created_at?: string | null
          currency?: string
          features?: Json | null
          id?: string
          is_active?: boolean | null
          limits?: Json | null
          max_classes?: number
          max_storage_gb?: number | null
          max_students?: number
          max_teachers?: number
          monthly_price?: number
          name?: string
          plan_name?: string
          plan_tier?: string
          price?: number
          tenant_id?: string | null
          tier?: string
          trial_days?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      supported_locales: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean | null
          name: string
          native_name: string | null
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          name: string
          native_name?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean | null
          name?: string
          native_name?: string | null
        }
        Relationships: []
      }
      system_health_metrics: {
        Row: {
          created_at: string
          id: string
          metadata: Json | null
          metric_type: string
          recorded_at: string
          tenant_id: string
          unit: string
          value: number
        }
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json | null
          metric_type: string
          recorded_at?: string
          tenant_id: string
          unit: string
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json | null
          metric_type?: string
          recorded_at?: string
          tenant_id?: string
          unit?: string
          value?: number
        }
        Relationships: []
      }
      system_metrics: {
        Row: {
          created_at: string
          id: string
          metadata: Json | null
          metric_type: string
          recorded_at: string
          tenant_id: string | null
          unit: string
          value: number
        }
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json | null
          metric_type: string
          recorded_at?: string
          tenant_id?: string | null
          unit?: string
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json | null
          metric_type?: string
          recorded_at?: string
          tenant_id?: string | null
          unit?: string
          value?: number
        }
        Relationships: []
      }
      system_notifications: {
        Row: {
          action_url: string | null
          created_at: string
          expires_at: string | null
          id: string
          is_read: boolean | null
          message: string
          metadata: Json | null
          notification_type: string
          priority: string
          tenant_id: string | null
          title: string
        }
        Insert: {
          action_url?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          metadata?: Json | null
          notification_type: string
          priority: string
          tenant_id?: string | null
          title: string
        }
        Update: {
          action_url?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          metadata?: Json | null
          notification_type?: string
          priority?: string
          tenant_id?: string | null
          title?: string
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          created_at: string
          id: string
          setting_key: string
          setting_type: string | null
          setting_value: Json
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          setting_key: string
          setting_type?: string | null
          setting_value: Json
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          setting_key?: string
          setting_type?: string | null
          setting_value?: Json
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      tenant_addons: {
        Row: {
          addon_key: string
          created_at: string
          ends_at: string | null
          id: string
          is_active: boolean
          limit_value: number
          metadata: Json | null
          price: number
          starts_at: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          addon_key: string
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          limit_value?: number
          metadata?: Json | null
          price?: number
          starts_at?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          addon_key?: string
          created_at?: string
          ends_at?: string | null
          id?: string
          is_active?: boolean
          limit_value?: number
          metadata?: Json | null
          price?: number
          starts_at?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      tenant_config: {
        Row: {
          config: Json
          config_value: string | null
          created_at: string
          id: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          config?: Json
          config_value?: string | null
          created_at?: string
          id?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          config?: Json
          config_value?: string | null
          created_at?: string
          id?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      tenant_feature_flags: {
        Row: {
          created_at: string
          feature_key: string
          id: string
          is_enabled: boolean
          metadata: Json | null
          rollout_percentage: number | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          feature_key: string
          id?: string
          is_enabled?: boolean
          metadata?: Json | null
          rollout_percentage?: number | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          feature_key?: string
          id?: string
          is_enabled?: boolean
          metadata?: Json | null
          rollout_percentage?: number | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      tenant_feature_overrides: {
        Row: {
          created_at: string
          enabled: boolean
          feature_key: string
          id: string
          parameter_value: Json | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          feature_key: string
          id?: string
          parameter_value?: Json | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          feature_key?: string
          id?: string
          parameter_value?: Json | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      tenant_plans: {
        Row: {
          billing_cycle: string | null
          created_at: string
          expires_at: string | null
          id: string
          metadata: Json | null
          started_at: string
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          billing_cycle?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          metadata?: Json | null
          started_at?: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          billing_cycle?: string | null
          created_at?: string
          expires_at?: string | null
          id?: string
          metadata?: Json | null
          started_at?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      tenant_subscription: {
        Row: {
          cancel_at_period_end: boolean
          cancelled_at: string | null
          created_at: string
          current_period_end: string
          current_period_start: string
          grace_period_ends_at: string | null
          id: string
          metadata: Json | null
          plan_id: string
          status: string
          tenant_id: string
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          created_at?: string
          current_period_end: string
          current_period_start?: string
          grace_period_ends_at?: string | null
          id?: string
          metadata?: Json | null
          plan_id: string
          status?: string
          tenant_id: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          grace_period_ends_at?: string | null
          id?: string
          metadata?: Json | null
          plan_id?: string
          status?: string
          tenant_id?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_subscription_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plan_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          country_code: string | null
          country_preset_id: string | null
          created_at: string
          currency: string | null
          id: string
          institution_level:
            | Database["public"]["Enums"]["institution_level"]
            | null
          name: string
          organization_id: string | null
          updated_at: string
        }
        Insert: {
          country_code?: string | null
          country_preset_id?: string | null
          created_at?: string
          currency?: string | null
          id?: string
          institution_level?:
            | Database["public"]["Enums"]["institution_level"]
            | null
          name: string
          organization_id?: string | null
          updated_at?: string
        }
        Update: {
          country_code?: string | null
          country_preset_id?: string | null
          created_at?: string
          currency?: string | null
          id?: string
          institution_level?:
            | Database["public"]["Enums"]["institution_level"]
            | null
          name?: string
          organization_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenants_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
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
          is_current: boolean | null
          name: string
          start_date: string
          term_number: number
        }
        Insert: {
          academic_year_id: string
          created_at?: string
          end_date: string
          id?: string
          is_current?: boolean | null
          name: string
          start_date: string
          term_number: number
        }
        Update: {
          academic_year_id?: string
          created_at?: string
          end_date?: string
          id?: string
          is_current?: boolean | null
          name?: string
          start_date?: string
          term_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "terms_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_slots: {
        Row: {
          class_section_id: string
          course_id: string
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          room: string | null
          start_time: string
          teacher_id: string | null
          tenant_id: string | null
          term_id: string
        }
        Insert: {
          class_section_id: string
          course_id: string
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          room?: string | null
          start_time: string
          teacher_id?: string | null
          tenant_id?: string | null
          term_id: string
        }
        Update: {
          class_section_id?: string
          course_id?: string
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          room?: string | null
          start_time?: string
          teacher_id?: string | null
          tenant_id?: string | null
          term_id?: string
        }
        Relationships: []
      }
      timetable_templates: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          template_data: Json
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          template_data?: Json
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          template_data?: Json
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      translations: {
        Row: {
          context: string | null
          created_at: string
          id: string
          locale_code: string
          tenant_id: string
          translation_key: string
          translation_value: string
          updated_at: string
        }
        Insert: {
          context?: string | null
          created_at?: string
          id?: string
          locale_code: string
          tenant_id: string
          translation_key: string
          translation_value: string
          updated_at?: string
        }
        Update: {
          context?: string | null
          created_at?: string
          id?: string
          locale_code?: string
          tenant_id?: string
          translation_key?: string
          translation_value?: string
          updated_at?: string
        }
        Relationships: []
      }
      transport_routes: {
        Row: {
          created_at: string | null
          description: string | null
          driver_name: string | null
          driver_phone: string | null
          id: string
          monthly_fee: number | null
          pickup_points: Json | null
          route_code: string
          route_name: string
          school_id: string
          status: string | null
          tenant_id: string
          updated_at: string | null
          vehicle_capacity: number | null
          vehicle_number: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          id?: string
          monthly_fee?: number | null
          pickup_points?: Json | null
          route_code: string
          route_name: string
          school_id: string
          status?: string | null
          tenant_id: string
          updated_at?: string | null
          vehicle_capacity?: number | null
          vehicle_number?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          id?: string
          monthly_fee?: number | null
          pickup_points?: Json | null
          route_code?: string
          route_name?: string
          school_id?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
          vehicle_capacity?: number | null
          vehicle_number?: string | null
        }
        Relationships: []
      }
      upgrade_requests: {
        Row: {
          created_at: string
          current_plan_id: string | null
          decided_at: string | null
          decided_by: string | null
          id: string
          reason: string | null
          requested_by: string
          requested_features: Json | null
          requested_template_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_plan_id?: string | null
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          reason?: string | null
          requested_by: string
          requested_features?: Json | null
          requested_template_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_plan_id?: string | null
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          reason?: string | null
          requested_by?: string
          requested_features?: Json | null
          requested_template_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "upgrade_requests_current_plan_id_fkey"
            columns: ["current_plan_id"]
            isOneToOne: false
            referencedRelation: "plan_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "upgrade_requests_requested_template_id_fkey"
            columns: ["requested_template_id"]
            isOneToOne: false
            referencedRelation: "plan_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_counters: {
        Row: {
          counter_key: string
          created_at: string
          current_value: number
          id: string
          metadata: Json | null
          period_end: string
          period_start: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          counter_key: string
          created_at?: string
          current_value?: number
          id?: string
          metadata?: Json | null
          period_end: string
          period_start: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          counter_key?: string
          created_at?: string
          current_value?: number
          id?: string
          metadata?: Json | null
          period_end?: string
          period_start?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      usage_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          metadata: Json | null
          quantity: number
          tenant_id: string
        }
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          metadata?: Json | null
          quantity?: number
          tenant_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          quantity?: number
          tenant_id?: string
        }
        Relationships: []
      }
      usage_snapshots_daily: {
        Row: {
          api_calls: number | null
          created_at: string
          id: string
          seats_used: number | null
          sms_sent: number | null
          snapshot_date: string
          storage_gb: number | null
          tenant_id: string
          whatsapp_sent: number | null
        }
        Insert: {
          api_calls?: number | null
          created_at?: string
          id?: string
          seats_used?: number | null
          sms_sent?: number | null
          snapshot_date: string
          storage_gb?: number | null
          tenant_id: string
          whatsapp_sent?: number | null
        }
        Update: {
          api_calls?: number | null
          created_at?: string
          id?: string
          seats_used?: number | null
          sms_sent?: number | null
          snapshot_date?: string
          storage_gb?: number | null
          tenant_id?: string
          whatsapp_sent?: number | null
        }
        Relationships: []
      }
      user_accessibility_preferences: {
        Row: {
          created_at: string
          dark_mode_style: string | null
          focus_indicators: boolean | null
          high_contrast: boolean | null
          id: string
          keyboard_navigation: boolean | null
          large_text: boolean | null
          reduce_motion: boolean | null
          screen_reader_mode: boolean | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          dark_mode_style?: string | null
          focus_indicators?: boolean | null
          high_contrast?: boolean | null
          id?: string
          keyboard_navigation?: boolean | null
          large_text?: boolean | null
          reduce_motion?: boolean | null
          screen_reader_mode?: boolean | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dark_mode_style?: string | null
          focus_indicators?: boolean | null
          high_contrast?: boolean | null
          id?: string
          keyboard_navigation?: boolean | null
          large_text?: boolean | null
          reduce_motion?: boolean | null
          screen_reader_mode?: boolean | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_accessibility_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_invitations_v2: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by: string
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          role?: Database["public"]["Enums"]["app_role"]
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_invitations_v2_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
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
          created_at: string
          date_format: string | null
          id: string
          locale_code: string
          time_format: string | null
          timezone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date_format?: string | null
          id?: string
          locale_code: string
          time_format?: string | null
          timezone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date_format?: string | null
          id?: string
          locale_code?: string
          time_format?: string | null
          timezone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_locale_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_mfa: {
        Row: {
          created_at: string | null
          id: string
          is_verified: boolean | null
          method: string
          phone_number: string | null
          secret: string | null
          tenant_id: string
          updated_at: string | null
          user_id: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_verified?: boolean | null
          method: string
          phone_number?: string | null
          secret?: string | null
          tenant_id: string
          updated_at?: string | null
          user_id: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_verified?: boolean | null
          method?: string
          phone_number?: string | null
          secret?: string | null
          tenant_id?: string
          updated_at?: string | null
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          department_id: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          school_id: string | null
          tenant_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          department_id?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          school_id?: string | null
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          department_id?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          school_id?: string | null
          tenant_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_schools: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean | null
          school_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean | null
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean | null
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_schools_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_schools_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_sessions: {
        Row: {
          created_at: string
          device_info: Json | null
          expires_at: string
          id: string
          last_activity_at: string | null
          revoked_at: string | null
          started_at: string
          tenant_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          device_info?: Json | null
          expires_at: string
          id?: string
          last_activity_at?: string | null
          revoked_at?: string | null
          started_at?: string
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_info?: Json | null
          expires_at?: string
          id?: string
          last_activity_at?: string | null
          revoked_at?: string | null
          started_at?: string
          tenant_id?: string | null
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
          {
            foreignKeyName: "user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      username_identities: {
        Row: {
          canonical_username: string | null
          created_at: string
          id: string
          user_id: string
          username: string
        }
        Insert: {
          canonical_username?: string | null
          created_at?: string
          id?: string
          user_id: string
          username: string
        }
        Update: {
          canonical_username?: string | null
          created_at?: string
          id?: string
          user_id?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "username_identities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_deliveries: {
        Row: {
          attempts: number
          created_at: string
          delivered_at: string | null
          event_type: string
          id: string
          next_retry_at: string | null
          payload: Json
          response_body: string | null
          response_code: number | null
          status: string
          webhook_endpoint_id: string
        }
        Insert: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          event_type: string
          id?: string
          next_retry_at?: string | null
          payload: Json
          response_body?: string | null
          response_code?: number | null
          status: string
          webhook_endpoint_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          event_type?: string
          id?: string
          next_retry_at?: string | null
          payload?: Json
          response_body?: string | null
          response_code?: number | null
          status?: string
          webhook_endpoint_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_webhook_endpoint_id_fkey"
            columns: ["webhook_endpoint_id"]
            isOneToOne: false
            referencedRelation: "webhook_endpoints"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_endpoints: {
        Row: {
          created_at: string
          event_types: string[] | null
          events: string[]
          id: string
          is_active: boolean
          name: string
          retry_config: Json | null
          secret: string
          tenant_id: string
          updated_at: string
          url: string
        }
        Insert: {
          created_at?: string
          event_types?: string[] | null
          events: string[]
          id?: string
          is_active?: boolean
          name: string
          retry_config?: Json | null
          secret: string
          tenant_id: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          event_types?: string[] | null
          events?: string[]
          id?: string
          is_active?: boolean
          name?: string
          retry_config?: Json | null
          secret?: string
          tenant_id?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      webhook_logs: {
        Row: {
          created_at: string | null
          event_type: string
          id: string
          payload: Json
          processed: boolean | null
          provider: string
          tenant_id: string | null
        }
        Insert: {
          created_at?: string | null
          event_type: string
          id?: string
          payload: Json
          processed?: boolean | null
          provider: string
          tenant_id?: string | null
        }
        Update: {
          created_at?: string | null
          event_type?: string
          id?: string
          payload?: Json
          processed?: boolean | null
          provider?: string
          tenant_id?: string | null
        }
        Relationships: []
      }
      whatsapp_settings: {
        Row: {
          access_token: string | null
          business_account_id: string | null
          created_at: string
          id: string
          is_enabled: boolean
          is_sandbox: boolean
          phone_number_id: string | null
          provider: string
          tenant_id: string
          updated_at: string
          webhook_verify_token: string | null
        }
        Insert: {
          access_token?: string | null
          business_account_id?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          is_sandbox?: boolean
          phone_number_id?: string | null
          provider?: string
          tenant_id: string
          updated_at?: string
          webhook_verify_token?: string | null
        }
        Update: {
          access_token?: string | null
          business_account_id?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          is_sandbox?: boolean
          phone_number_id?: string | null
          provider?: string
          tenant_id?: string
          updated_at?: string
          webhook_verify_token?: string | null
        }
        Relationships: []
      }
      workflow_executions: {
        Row: {
          created_at: string
          duration_ms: number | null
          error_message: string | null
          execution_log: Json
          id: string
          status: string
          trigger_data: Json | null
          workflow_id: string
        }
        Insert: {
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          execution_log: Json
          id?: string
          status: string
          trigger_data?: Json | null
          workflow_id: string
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          execution_log?: Json
          id?: string
          status?: string
          trigger_data?: Json | null
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workflow_executions_workflow_id_fkey"
            columns: ["workflow_id"]
            isOneToOne: false
            referencedRelation: "automation_workflows"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      acquire_import_lock: {
        Args: { p_entity_type: string; p_tenant_id: string; p_user_id: string }
        Returns: Json
      }
      archive_expired_invitations: { Args: never; Returns: undefined }
      assign_hod: {
        Args: {
          p_department_id: string
          p_new_hod_id: string
          p_reason?: string
        }
        Returns: Json
      }
      check_quota_available: {
        Args: {
          p_counter_key: string
          p_increment?: number
          p_tenant_id: string
        }
        Returns: Json
      }
      check_and_increment_quota_atomic: {
        Args: {
          p_tenant_id: string
          p_counter_key: string
          p_increment?: number
        }
        Returns: Json
      }
      check_rate_limit: {
        Args: {
          p_endpoint_key: string
          p_scope_id: string
          p_scope_type: string
        }
        Returns: Json
      }
      cleanup_old_audit_logs: { Args: never; Returns: undefined }
      cleanup_old_rate_limits: { Args: never; Returns: undefined }
      cleanup_old_webhook_events: { Args: never; Returns: undefined }
      compute_mean_scores: { Args: { p_term_id: string }; Returns: undefined }
      increment_resource_download: {
        Args: { p_resource_id: string }
        Returns: undefined
      }
      increment_usage_counter: {
        Args: {
          p_tenant_id: string
          p_counter_key: string
          p_increment?: number
        }
        Returns: Json
      }
      assign_hod: {
        Args: {
          p_user_id: string
          p_department_id: string
          p_tenant_id: string
        }
        Returns: Json
      }
      verify_receipt_uniqueness: {
        Args: {
          p_receipt_number: string
          p_tenant_id: string
        }
        Returns: boolean
      }
      revoke_user_session: {
        Args: {
          p_session_id: string
          p_user_id: string
        }
        Returns: boolean
      }
      revoke_all_other_sessions: {
        Args: {
          p_current_session_id: string
          p_user_id: string
        }
        Returns: number
      }
      create_invoice_with_items: {
        Args: {
          p_due_date: string
          p_items: Json
          p_notes: string
          p_student_id: string
          p_term_id: string
        }
        Returns: Json
      }
      create_staff_with_profile: {
        Args: {
          p_department_id: string
          p_email: string
          p_full_name: string
          p_hire_date: string
          p_phone: string
        }
        Returns: {
          profile_id: string
          staff_id: string
        }[]
      }
      create_student_with_profile: {
        Args: {
          p_admission_date: string
          p_admission_number: string
          p_date_of_birth: string
          p_email: string
          p_full_name: string
          p_gender: string
          p_guardian_email: string
          p_guardian_name: string
          p_guardian_phone: string
          p_guardian_relationship: string
          p_medical_info: string
          p_phone: string
        }
        Returns: {
          profile_id: string
          student_id: string
        }[]
      }
      generate_receipt_number: {
        Args: { p_tenant_id: string }
        Returns: string
      }
      get_current_class: { Args: { p_student_id: string }; Returns: string }
      get_event_attendees: {
        Args: { p_event_id: string }
        Returns: {
          email: string
          full_name: string
          phone: string
          user_id: string
        }[]
      }
      get_overdue_invoices: {
        Args: { days_overdue?: number }
        Returns: {
          balance: number
          days_past_due: number
          due_date: string
          guardian_email: string
          guardian_phone: string
          invoice_id: string
          paid_amount: number
          student_id: string
          student_name: string
          tenant_id: string
          total_amount: number
        }[]
      }
      get_staff_departments: {
        Args: { p_staff_id: string }
        Returns: {
          department_code: string
          department_id: string
          department_name: string
          is_primary: boolean
        }[]
      }
      get_tenant_entitlements: {
        Args: { p_tenant_id: string }
        Returns: {
          feature_key: string
          is_enabled: boolean
          limit_value: number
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
      get_user_organizations: {
        Args: { _user_id: string }
        Returns: {
          org_id: string
        }[]
      }
      get_user_tenant: { Args: { _user_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_role_in_department: {
        Args: { p_department_id: string; p_role: string; p_user_id: string }
        Returns: boolean
      }
      initialize_communication_permissions: {
        Args: { p_tenant_id: string }
        Returns: undefined
      }
      initialize_tenant_for_signup: {
        Args: {
          p_country_code: string
          p_currency: string
          p_email: string
          p_full_name: string
          p_school_name: string
          p_school_type: string
        }
        Returns: {
          school_id: string
          tenant_id: string
        }[]
      }
      initialize_tenant_for_group_signup: {
        Args: {
          p_country_code: string
          p_currency: string
          p_email: string
          p_full_name: string
          p_org_name: string
        }
        Returns: {
          tenant_id: string
        }[]
      }
      is_email_whitelisted: {
        Args: { p_email: string; p_user_type: string }
        Returns: Json
      }
      is_network_admin: {
        Args: { p_network_id: string; p_user_id: string }
        Returns: boolean
      }
      is_org_admin: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_org_billing: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_org_member: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      mark_email_used: { Args: { p_email: string }; Returns: undefined }
      notify_hod_assignment: {
        Args: {
          p_assigned_by_name: string
          p_department_id: string
          p_department_name: string
          p_new_hod_id: string
          p_old_hod_id: string
          p_school_id: string
          p_tenant_id: string
        }
        Returns: undefined
      }
      record_payment_atomic: {
        Args: {
          p_invoice_id: string
          p_amount: number
          p_payment_method: string
          p_payment_reference: string
          p_transaction_id?: string
          p_phone_number?: string
          p_idempotency_key?: string
          p_tenant_id?: string
        }
        Returns: Json
      }
      release_import_lock: {
        Args: { p_entity_type: string; p_tenant_id: string; p_user_id: string }
        Returns: boolean
      }
      username_exists: { Args: { p_username: string }; Returns: boolean }
      validate_username: { Args: { p_username: string }; Returns: Json }
      verify_invitation_and_setup: {
        Args: {
          p_email: string
          p_new_password: string
          p_temporary_password: string
        }
        Returns: Json
      }
      verify_receipt_uniqueness: {
        Args: { p_receipt_number: string }
        Returns: boolean
      }
      verify_student_pin: {
        Args: {
          p_admission_number: string
          p_date_of_birth: string
          p_pin: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role:
        | "vendor"
        | "platform_admin"
        | "owner"
        | "admin"
        | "principal"
        | "exam_officer"
        | "finance"
        | "hod"
        | "teacher"
        | "parent"
        | "student"
        | "school_admin"
      assessment_status:
        | "draft"
        | "published"
        | "submitted"
        | "verified"
        | "released"
        | "hod_verified"
        | "exam_verified"
      billing_cadence: "monthly" | "annual"
      billing_cycle: "weekly" | "monthly" | "yearly"
      delegation_permission:
        | "verify_grades"
        | "approve_courses"
        | "send_communications"
        | "view_reports"
        | "manage_staff"
      feature_type: "capability" | "parameter" | "addon"
      institution_level: "primary" | "secondary" | "tvet" | "university"
      invoice_status:
        | "draft"
        | "pending"
        | "paid"
        | "overdue"
        | "cancelled"
        | "partial"
      org_role: "org_admin" | "org_billing"
      payment_method:
        | "mpesa"
        | "mtn_momo"
        | "airtel_money"
        | "cash"
        | "card"
        | "bank_transfer"
      payment_method_enum:
        | "mpesa"
        | "airtel_money"
        | "airtel"
        | "mtn_momo"
        | "mtn"
        | "stripe"
        | "card"
        | "cash"
        | "bank_transfer"
      payment_status: "pending" | "completed" | "failed" | "refunded"
      plan_status: "active" | "archived" | "draft"
      plan_tier:
        | "free"
        | "basic"
        | "standard"
        | "advanced"
        | "starter"
        | "growth"
        | "enterprise"
        | "custom"
      pricing_rule_type:
        | "multi_school"
        | "annual_prepay"
        | "institution_multiplier"
        | "custom"
      request_status: "pending" | "approved" | "rejected" | "cancelled"
      student_status: "active" | "suspended" | "graduated" | "withdrawn"
      subscription_status: "active" | "cancelled" | "suspended" | "trial"
      tenant_tier:
        | "free"
        | "silver"
        | "gold"
        | "platinum"
        | "diamond"
        | "custom"
      transfer_status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED"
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
  public: {
    Enums: {
      app_role: [
        "vendor",
        "platform_admin",
        "owner",
        "admin",
        "principal",
        "exam_officer",
        "finance",
        "hod",
        "teacher",
        "parent",
        "student",
        "school_admin",
      ],
      assessment_status: [
        "draft",
        "published",
        "submitted",
        "verified",
        "released",
        "hod_verified",
        "exam_verified",
      ],
      billing_cadence: ["monthly", "annual"],
      billing_cycle: ["weekly", "monthly", "yearly"],
      delegation_permission: [
        "verify_grades",
        "approve_courses",
        "send_communications",
        "view_reports",
        "manage_staff",
      ],
      feature_type: ["capability", "parameter", "addon"],
      institution_level: ["primary", "secondary", "tvet", "university"],
      invoice_status: [
        "draft",
        "pending",
        "paid",
        "overdue",
        "cancelled",
        "partial",
      ],
      org_role: ["org_admin", "org_billing"],
      payment_method: [
        "mpesa",
        "mtn_momo",
        "airtel_money",
        "cash",
        "card",
        "bank_transfer",
      ],
      payment_method_enum: [
        "mpesa",
        "airtel_money",
        "airtel",
        "mtn_momo",
        "mtn",
        "stripe",
        "card",
        "cash",
        "bank_transfer",
      ],
      payment_status: ["pending", "completed", "failed", "refunded"],
      plan_status: ["active", "archived", "draft"],
      plan_tier: [
        "free",
        "basic",
        "standard",
        "advanced",
        "starter",
        "growth",
        "enterprise",
        "custom",
      ],
      pricing_rule_type: [
        "multi_school",
        "annual_prepay",
        "institution_multiplier",
        "custom",
      ],
      request_status: ["pending", "approved", "rejected", "cancelled"],
      student_status: ["active", "suspended", "graduated", "withdrawn"],
      subscription_status: ["active", "cancelled", "suspended", "trial"],
      tenant_tier: ["free", "silver", "gold", "platinum", "diamond", "custom"],
      transfer_status: ["PENDING", "APPROVED", "REJECTED", "CANCELLED"],
    },
  },
} as const
