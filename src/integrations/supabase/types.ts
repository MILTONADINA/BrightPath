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
      academic_years: {
        Row: {
          budget: number | null
          configuration: Json | null
          created_at: string | null
          end_date: string
          enrollment_target: number | null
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
          budget?: number | null
          configuration?: Json | null
          created_at?: string | null
          end_date: string
          enrollment_target?: number | null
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
          budget?: number | null
          configuration?: Json | null
          created_at?: string | null
          end_date?: string
          enrollment_target?: number | null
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
          {
            foreignKeyName: "fk_academic_years_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_academic_years_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      accessibility_preferences: {
        Row: {
          created_at: string | null
          dark_mode_style: string | null
          focus_indicators: boolean | null
          high_contrast: boolean | null
          id: string
          keyboard_navigation: boolean | null
          large_text: boolean | null
          reduce_motion: boolean | null
          screen_reader_mode: boolean | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          dark_mode_style?: string | null
          focus_indicators?: boolean | null
          high_contrast?: boolean | null
          id?: string
          keyboard_navigation?: boolean | null
          large_text?: boolean | null
          reduce_motion?: boolean | null
          screen_reader_mode?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          dark_mode_style?: string | null
          focus_indicators?: boolean | null
          high_contrast?: boolean | null
          id?: string
          keyboard_navigation?: boolean | null
          large_text?: boolean | null
          reduce_motion?: boolean | null
          screen_reader_mode?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      activities: {
        Row: {
          action: string
          created_at: string | null
          entity_id: string | null
          entity_type: string
          id: string
          metadata: Json | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: Json | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: Json | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_activities_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      addon_catalog: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          key: string
          name: string
          price: number
          unit: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          key: string
          name: string
          price?: number
          unit?: string | null
        }
        Update: {
          created_at?: string | null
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
        Relationships: []
      }
      admission_number_formats: {
        Row: {
          counter_current: number | null
          counter_start: number | null
          created_at: string | null
          format_pattern: string
          id: string
          level_prefix: Json | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          counter_current?: number | null
          counter_start?: number | null
          created_at?: string | null
          format_pattern: string
          id?: string
          level_prefix?: Json | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          counter_current?: number | null
          counter_start?: number | null
          created_at?: string | null
          format_pattern?: string
          id?: string
          level_prefix?: Json | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_admission_number_formats_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_settings: {
        Row: {
          api_key_encrypted: string | null
          created_at: string | null
          current_usage: number | null
          features_enabled: Json | null
          id: string
          is_active: boolean | null
          max_tokens: number | null
          model: string | null
          monthly_limit: number | null
          provider: string
          temperature: number | null
          tenant_id: string
          updated_at: string | null
          usage_reset_at: string | null
        }
        Insert: {
          api_key_encrypted?: string | null
          created_at?: string | null
          current_usage?: number | null
          features_enabled?: Json | null
          id?: string
          is_active?: boolean | null
          max_tokens?: number | null
          model?: string | null
          monthly_limit?: number | null
          provider?: string
          temperature?: number | null
          tenant_id: string
          updated_at?: string | null
          usage_reset_at?: string | null
        }
        Update: {
          api_key_encrypted?: string | null
          created_at?: string | null
          current_usage?: number | null
          features_enabled?: Json | null
          id?: string
          is_active?: boolean | null
          max_tokens?: number | null
          model?: string | null
          monthly_limit?: number | null
          provider?: string
          temperature?: number | null
          tenant_id?: string
          updated_at?: string | null
          usage_reset_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_events: {
        Row: {
          correlation_id: string | null
          created_at: string | null
          event_name: string
          event_properties: Json | null
          id: string
          session_id: string | null
          tenant_id: string | null
          user_id: string | null
        }
        Insert: {
          correlation_id?: string | null
          created_at?: string | null
          event_name: string
          event_properties?: Json | null
          id?: string
          session_id?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Update: {
          correlation_id?: string | null
          created_at?: string | null
          event_name?: string
          event_properties?: Json | null
          id?: string
          session_id?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_analytics_events_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          author_id: string | null
          content: string | null
          created_at: string | null
          expires_at: string | null
          id: string
          is_pinned: boolean | null
          priority: string | null
          publish_at: string | null
          school_id: string | null
          target_audience: string | null
          tenant_id: string
          title: string
          updated_at: string | null
        }
        Insert: {
          author_id?: string | null
          content?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          is_pinned?: boolean | null
          priority?: string | null
          publish_at?: string | null
          school_id?: string | null
          target_audience?: string | null
          tenant_id: string
          title: string
          updated_at?: string | null
        }
        Update: {
          author_id?: string | null
          content?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          is_pinned?: boolean | null
          priority?: string | null
          publish_at?: string | null
          school_id?: string | null
          target_audience?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_announcements_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_announcements_tenant_id"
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
          permissions: Json | null
          rate_limit: number | null
          tenant_id: string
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
          permissions?: Json | null
          rate_limit?: number | null
          tenant_id: string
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
          permissions?: Json | null
          rate_limit?: number | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_api_keys_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_coverage: {
        Row: {
          completed_assessments: number | null
          coverage_percentage: number | null
          created_at: string | null
          department_id: string
          id: string
          planned_assessments: number | null
          subject_code: string
          tenant_id: string
          term_id: string
          updated_at: string | null
        }
        Insert: {
          completed_assessments?: number | null
          coverage_percentage?: number | null
          created_at?: string | null
          department_id: string
          id?: string
          planned_assessments?: number | null
          subject_code: string
          tenant_id: string
          term_id: string
          updated_at?: string | null
        }
        Update: {
          completed_assessments?: number | null
          coverage_percentage?: number | null
          created_at?: string | null
          department_id?: string
          id?: string
          planned_assessments?: number | null
          subject_code?: string
          tenant_id?: string
          term_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_assessment_coverage_department_id"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_assessment_coverage_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_assessment_coverage_term_id"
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
          created_at: string | null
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
          updated_at: string | null
          weight: number | null
          workflow_status: string | null
        }
        Insert: {
          assessment_type: string
          class_section_id: string
          course_id?: string | null
          created_at?: string | null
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
          updated_at?: string | null
          weight?: number | null
          workflow_status?: string | null
        }
        Update: {
          assessment_type?: string
          class_section_id?: string
          course_id?: string | null
          created_at?: string | null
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
          updated_at?: string | null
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
          {
            foreignKeyName: "fk_assessments_class_section_id"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_assessments_term_id"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_files: {
        Row: {
          assignment_id: string
          created_at: string | null
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string | null
          id: string
          storage_path: string
          tenant_id: string
          uploaded_by: string | null
        }
        Insert: {
          assignment_id: string
          created_at?: string | null
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          storage_path: string
          tenant_id: string
          uploaded_by?: string | null
        }
        Update: {
          assignment_id?: string
          created_at?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          storage_path?: string
          tenant_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "assignment_files_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_files_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_files_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_reminder_rules: {
        Row: {
          assignment_id: string
          created_at: string | null
          days_offset: number
          id: string
          is_enabled: boolean | null
          message_template: string | null
          reminder_type: Database["public"]["Enums"]["assignment_reminder_type"]
          send_to_parents: boolean | null
          send_to_students: boolean | null
          tenant_id: string
        }
        Insert: {
          assignment_id: string
          created_at?: string | null
          days_offset: number
          id?: string
          is_enabled?: boolean | null
          message_template?: string | null
          reminder_type: Database["public"]["Enums"]["assignment_reminder_type"]
          send_to_parents?: boolean | null
          send_to_students?: boolean | null
          tenant_id: string
        }
        Update: {
          assignment_id?: string
          created_at?: string | null
          days_offset?: number
          id?: string
          is_enabled?: boolean | null
          message_template?: string | null
          reminder_type?: Database["public"]["Enums"]["assignment_reminder_type"]
          send_to_parents?: boolean | null
          send_to_students?: boolean | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_reminder_rules_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_reminder_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assignment_reminders_sent: {
        Row: {
          channel: string | null
          id: string
          recipient_id: string
          rule_id: string
          sent_at: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          channel?: string | null
          id?: string
          recipient_id: string
          rule_id: string
          sent_at?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          channel?: string | null
          id?: string
          recipient_id?: string
          rule_id?: string
          sent_at?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignment_reminders_sent_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_reminders_sent_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "assignment_reminder_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_reminders_sent_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignment_reminders_sent_tenant_id_fkey"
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
          attempt_number: number | null
          created_at: string
          feedback: string | null
          grade: string | null
          graded_at: string | null
          graded_by: string | null
          id: string
          is_late: boolean | null
          late_minutes: number | null
          previous_submission_id: string | null
          returned_at: string | null
          score: number | null
          started_at: string | null
          status: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submission_notes: string | null
          submitted_at: string | null
          tenant_id: string
          text_content: string | null
          updated_at: string
        }
        Insert: {
          assignment_id: string
          attempt_number?: number | null
          created_at?: string
          feedback?: string | null
          grade?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          is_late?: boolean | null
          late_minutes?: number | null
          previous_submission_id?: string | null
          returned_at?: string | null
          score?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submission_notes?: string | null
          submitted_at?: string | null
          tenant_id: string
          text_content?: string | null
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          attempt_number?: number | null
          created_at?: string
          feedback?: string | null
          grade?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          is_late?: boolean | null
          late_minutes?: number | null
          previous_submission_id?: string | null
          returned_at?: string | null
          score?: number | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["submission_status"]
          student_id?: string
          submission_notes?: string | null
          submitted_at?: string | null
          tenant_id?: string
          text_content?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_submissions_assignment"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_submissions_graded_by"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_submissions_previous"
            columns: ["previous_submission_id"]
            isOneToOne: false
            referencedRelation: "assignment_submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_submissions_student"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_submissions_tenant"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          allow_late_submission: boolean | null
          allow_resubmission: boolean | null
          allowed_file_types: string[] | null
          assigned_date: string
          assignment_type: Database["public"]["Enums"]["assignment_type"]
          class_section_id: string
          close_date: string | null
          course_id: string
          created_at: string
          created_by: string
          description: string | null
          due_date: string
          id: string
          instructions: string | null
          late_penalty_percent: number | null
          max_file_size_mb: number | null
          max_files: number | null
          max_late_days: number | null
          max_resubmissions: number | null
          passing_points: number | null
          published_at: string | null
          require_file_upload: boolean | null
          require_text_entry: boolean | null
          rubric_id: string | null
          school_id: string
          status: Database["public"]["Enums"]["assignment_status"]
          tenant_id: string
          term_id: string
          title: string
          total_points: number | null
          updated_at: string
          weight: number | null
        }
        Insert: {
          allow_late_submission?: boolean | null
          allow_resubmission?: boolean | null
          allowed_file_types?: string[] | null
          assigned_date?: string
          assignment_type?: Database["public"]["Enums"]["assignment_type"]
          class_section_id: string
          close_date?: string | null
          course_id: string
          created_at?: string
          created_by: string
          description?: string | null
          due_date: string
          id?: string
          instructions?: string | null
          late_penalty_percent?: number | null
          max_file_size_mb?: number | null
          max_files?: number | null
          max_late_days?: number | null
          max_resubmissions?: number | null
          passing_points?: number | null
          published_at?: string | null
          require_file_upload?: boolean | null
          require_text_entry?: boolean | null
          rubric_id?: string | null
          school_id: string
          status?: Database["public"]["Enums"]["assignment_status"]
          tenant_id: string
          term_id: string
          title: string
          total_points?: number | null
          updated_at?: string
          weight?: number | null
        }
        Update: {
          allow_late_submission?: boolean | null
          allow_resubmission?: boolean | null
          allowed_file_types?: string[] | null
          assigned_date?: string
          assignment_type?: Database["public"]["Enums"]["assignment_type"]
          class_section_id?: string
          close_date?: string | null
          course_id?: string
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string
          id?: string
          instructions?: string | null
          late_penalty_percent?: number | null
          max_file_size_mb?: number | null
          max_files?: number | null
          max_late_days?: number | null
          max_resubmissions?: number | null
          passing_points?: number | null
          published_at?: string | null
          require_file_upload?: boolean | null
          require_text_entry?: boolean | null
          rubric_id?: string | null
          school_id?: string
          status?: Database["public"]["Enums"]["assignment_status"]
          tenant_id?: string
          term_id?: string
          title?: string
          total_points?: number | null
          updated_at?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "assignments_rubric_id_fkey"
            columns: ["rubric_id"]
            isOneToOne: false
            referencedRelation: "grading_rubrics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_assignments_class_section"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_assignments_course"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_assignments_created_by"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_assignments_school"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_assignments_tenant"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_assignments_term"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_patterns: {
        Row: {
          created_at: string | null
          description: string | null
          detected_at: string | null
          end_date: string | null
          id: string
          is_active: boolean | null
          metrics: Json | null
          occurrence_count: number | null
          parent_notified: boolean | null
          parent_notified_at: string | null
          pattern_type: string
          start_date: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          detected_at?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean | null
          metrics?: Json | null
          occurrence_count?: number | null
          parent_notified?: boolean | null
          parent_notified_at?: string | null
          pattern_type: string
          start_date?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          detected_at?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean | null
          metrics?: Json | null
          occurrence_count?: number | null
          parent_notified?: boolean | null
          parent_notified_at?: string | null
          pattern_type?: string
          start_date?: string | null
          student_id?: string
          tenant_id?: string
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
          attendance_mode: string | null
          check_in_time: string | null
          check_out_time: string | null
          created_at: string | null
          id: string
          late_minutes: number | null
          marked_by: string | null
          notes: string | null
          session_id: string
          status: string
          student_id: string
          tenant_id: string
          verified: boolean | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          attendance_mode?: string | null
          check_in_time?: string | null
          check_out_time?: string | null
          created_at?: string | null
          id?: string
          late_minutes?: number | null
          marked_by?: string | null
          notes?: string | null
          session_id: string
          status: string
          student_id: string
          tenant_id: string
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          attendance_mode?: string | null
          check_in_time?: string | null
          check_out_time?: string | null
          created_at?: string | null
          id?: string
          late_minutes?: number | null
          marked_by?: string | null
          notes?: string | null
          session_id?: string
          status?: string
          student_id?: string
          tenant_id?: string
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
          {
            foreignKeyName: "fk_attendance_records_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_attendance_records_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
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
          created_at: string | null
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
          updated_at: string | null
        }
        Insert: {
          absent_count?: number | null
          attendance_type?: string | null
          class_section_id: string
          course_id?: string | null
          created_at?: string | null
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
          updated_at?: string | null
        }
        Update: {
          absent_count?: number | null
          attendance_type?: string | null
          class_section_id?: string
          course_id?: string | null
          created_at?: string | null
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
          updated_at?: string | null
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
          {
            foreignKeyName: "fk_attendance_sessions_class_section_id"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_attendance_sessions_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_attendance_sessions_tenant_id"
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
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_audit_logs_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_workflows: {
        Row: {
          actions: Json
          conditions: Json | null
          created_at: string | null
          created_by: string | null
          description: string | null
          execution_count: number | null
          id: string
          is_active: boolean | null
          last_executed_at: string | null
          name: string
          tenant_id: string
          trigger_config: Json
          trigger_type: string
          updated_at: string | null
        }
        Insert: {
          actions?: Json
          conditions?: Json | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          execution_count?: number | null
          id?: string
          is_active?: boolean | null
          last_executed_at?: string | null
          name: string
          tenant_id: string
          trigger_config?: Json
          trigger_type: string
          updated_at?: string | null
        }
        Update: {
          actions?: Json
          conditions?: Json | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          execution_count?: number | null
          id?: string
          is_active?: boolean | null
          last_executed_at?: string | null
          name?: string
          tenant_id?: string
          trigger_config?: Json
          trigger_type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_automation_workflows_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_logs: {
        Row: {
          backup_type: string
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          file_path: string | null
          file_size: number | null
          id: string
          started_at: string | null
          status: string
          tenant_id: string | null
        }
        Insert: {
          backup_type: string
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          started_at?: string | null
          status: string
          tenant_id?: string | null
        }
        Update: {
          backup_type?: string
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          started_at?: string | null
          status?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_backup_logs_tenant_id"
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
        Relationships: [
          {
            foreignKeyName: "fk_bank_accounts_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_transactions: {
        Row: {
          amount: number
          balance_after: number | null
          bank_account_id: string
          created_at: string | null
          description: string | null
          id: string
          reference_number: string | null
          tenant_id: string
          transaction_date: string
          transaction_type: string
          updated_at: string | null
        }
        Insert: {
          amount: number
          balance_after?: number | null
          bank_account_id: string
          created_at?: string | null
          description?: string | null
          id?: string
          reference_number?: string | null
          tenant_id: string
          transaction_date: string
          transaction_type: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          balance_after?: number | null
          bank_account_id?: string
          created_at?: string | null
          description?: string | null
          id?: string
          reference_number?: string | null
          tenant_id?: string
          transaction_date?: string
          transaction_type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_bank_transactions_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_transfers: {
        Row: {
          amount: number
          bank_account_id: string | null
          created_at: string | null
          currency: string | null
          id: string
          notes: string | null
          payment_id: string | null
          reference_number: string
          status: string | null
          tenant_id: string
          updated_at: string | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          amount: number
          bank_account_id?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          notes?: string | null
          payment_id?: string | null
          reference_number: string
          status?: string | null
          tenant_id: string
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          bank_account_id?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          notes?: string | null
          payment_id?: string | null
          reference_number?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_bank_transfers_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      batch_operations: {
        Row: {
          completed_at: string | null
          created_at: string | null
          created_by: string | null
          entity_type: string
          error_log: Json | null
          failed_records: number | null
          id: string
          operation_type: string
          parameters: Json
          processed_records: number | null
          results: Json | null
          started_at: string | null
          status: string
          tenant_id: string
          total_records: number
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          entity_type: string
          error_log?: Json | null
          failed_records?: number | null
          id?: string
          operation_type: string
          parameters?: Json
          processed_records?: number | null
          results?: Json | null
          started_at?: string | null
          status?: string
          tenant_id: string
          total_records?: number
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          entity_type?: string
          error_log?: Json | null
          failed_records?: number | null
          id?: string
          operation_type?: string
          parameters?: Json
          processed_records?: number | null
          results?: Json | null
          started_at?: string | null
          status?: string
          tenant_id?: string
          total_records?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_batch_operations_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_history: {
        Row: {
          created_at: string | null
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
          created_at?: string | null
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
          created_at?: string | null
          description?: string
          entity_id?: string | null
          entity_type?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          organization_id?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_billing_history_organization_id"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_billing_history_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_logs: {
        Row: {
          broadcast_type: string | null
          created_at: string | null
          created_by: string | null
          id: string
          message_id: string
          message_preview: string | null
          organization_id: string | null
          recipient_count: number | null
          rejection_reason: string | null
          sent_at: string | null
          status: string
          template_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          broadcast_type?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          message_id: string
          message_preview?: string | null
          organization_id?: string | null
          recipient_count?: number | null
          rejection_reason?: string | null
          sent_at?: string | null
          status: string
          template_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          broadcast_type?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          message_id?: string
          message_preview?: string | null
          organization_id?: string | null
          recipient_count?: number | null
          rejection_reason?: string | null
          sent_at?: string | null
          status?: string
          template_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_broadcast_logs_organization_id"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_broadcast_logs_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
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
            foreignKeyName: "fk_calendar_event_attendees_class_section_id"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_calendar_event_attendees_department_id"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_calendar_event_attendees_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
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
            foreignKeyName: "fk_calendar_event_reminders_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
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
        Relationships: [
          {
            foreignKeyName: "fk_calendar_events_class_section_id"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_calendar_events_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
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
        Relationships: [
          {
            foreignKeyName: "fk_certificate_templates_tenant_id"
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
          created_at: string | null
          grade_level: string | null
          homeroom_teacher_id: string | null
          id: string
          is_active: boolean | null
          name: string
          school_id: string
          stream: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          academic_year_id?: string | null
          capacity?: number | null
          created_at?: string | null
          grade_level?: string | null
          homeroom_teacher_id?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          school_id: string
          stream?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          academic_year_id?: string | null
          capacity?: number | null
          created_at?: string | null
          grade_level?: string | null
          homeroom_teacher_id?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          school_id?: string
          stream?: string | null
          tenant_id?: string
          updated_at?: string | null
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
            foreignKeyName: "class_sections_homeroom_teacher_id_fkey"
            columns: ["homeroom_teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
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
          {
            foreignKeyName: "fk_class_sections_academic_year_id"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_class_sections_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_class_sections_tenant_id"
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
        Relationships: [
          {
            foreignKeyName: "fk_clubs_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_clubs_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_permissions: {
        Row: {
          can_broadcast: boolean | null
          can_send: boolean | null
          channel: string
          created_at: string | null
          daily_limit: number | null
          id: string
          requires_approval: boolean | null
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          can_broadcast?: boolean | null
          can_send?: boolean | null
          channel: string
          created_at?: string | null
          daily_limit?: number | null
          id?: string
          requires_approval?: boolean | null
          role: Database["public"]["Enums"]["app_role"]
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          can_broadcast?: boolean | null
          can_send?: boolean | null
          channel?: string
          created_at?: string | null
          daily_limit?: number | null
          id?: string
          requires_approval?: boolean | null
          role?: Database["public"]["Enums"]["app_role"]
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_communication_permissions_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_quota_usage: {
        Row: {
          channel: string
          count: number | null
          created_at: string | null
          id: string
          tenant_id: string
          updated_at: string | null
          usage_date: string
          user_id: string
        }
        Insert: {
          channel: string
          count?: number | null
          created_at?: string | null
          id?: string
          tenant_id: string
          updated_at?: string | null
          usage_date: string
          user_id: string
        }
        Update: {
          channel?: string
          count?: number | null
          created_at?: string | null
          id?: string
          tenant_id?: string
          updated_at?: string | null
          usage_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_communication_quota_usage_tenant_id"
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
          error_message: string | null
          id: string
          read_at: string | null
          recipient_address: string | null
          recipient_id: string | null
          recipient_type: string
          status: string | null
        }
        Insert: {
          communication_id: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          read_at?: string | null
          recipient_address?: string | null
          recipient_id?: string | null
          recipient_type: string
          status?: string | null
        }
        Update: {
          communication_id?: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          read_at?: string | null
          recipient_address?: string | null
          recipient_id?: string | null
          recipient_type?: string
          status?: string | null
        }
        Relationships: []
      }
      communication_settings: {
        Row: {
          created_at: string | null
          default_sender_email: string | null
          default_sender_name: string | null
          email_footer: string | null
          id: string
          require_approval: boolean | null
          sms_footer: string | null
          tenant_id: string
          updated_at: string | null
          whatsapp_footer: string | null
        }
        Insert: {
          created_at?: string | null
          default_sender_email?: string | null
          default_sender_name?: string | null
          email_footer?: string | null
          id?: string
          require_approval?: boolean | null
          sms_footer?: string | null
          tenant_id: string
          updated_at?: string | null
          whatsapp_footer?: string | null
        }
        Update: {
          created_at?: string | null
          default_sender_email?: string | null
          default_sender_name?: string | null
          email_footer?: string | null
          id?: string
          require_approval?: boolean | null
          sms_footer?: string | null
          tenant_id?: string
          updated_at?: string | null
          whatsapp_footer?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_communication_settings_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      communication_templates: {
        Row: {
          body: string
          channel: string
          created_at: string | null
          created_by: string | null
          id: string
          is_active: boolean | null
          is_system: boolean | null
          name: string
          subject: string | null
          template_type: string
          tenant_id: string
          updated_at: string | null
          variables: Json | null
        }
        Insert: {
          body: string
          channel: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          is_system?: boolean | null
          name: string
          subject?: string | null
          template_type: string
          tenant_id: string
          updated_at?: string | null
          variables?: Json | null
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          is_system?: boolean | null
          name?: string
          subject?: string | null
          template_type?: string
          tenant_id?: string
          updated_at?: string | null
          variables?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_communication_templates_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      communications: {
        Row: {
          channel: string | null
          content: string | null
          created_at: string | null
          id: string
          recipient_count: number | null
          scheduled_at: string | null
          school_id: string | null
          sender_id: string | null
          sent_at: string | null
          status: string | null
          tenant_id: string
          title: string
          type: string | null
          updated_at: string | null
        }
        Insert: {
          channel?: string | null
          content?: string | null
          created_at?: string | null
          id?: string
          recipient_count?: number | null
          scheduled_at?: string | null
          school_id?: string | null
          sender_id?: string | null
          sent_at?: string | null
          status?: string | null
          tenant_id: string
          title: string
          type?: string | null
          updated_at?: string | null
        }
        Update: {
          channel?: string | null
          content?: string | null
          created_at?: string | null
          id?: string
          recipient_count?: number | null
          scheduled_at?: string | null
          school_id?: string | null
          sender_id?: string | null
          sent_at?: string | null
          status?: string | null
          tenant_id?: string
          title?: string
          type?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "communications_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communications_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "communications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_communications_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_communications_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_audit_log: {
        Row: {
          action: string
          changed_by: string | null
          consent_id: string
          created_at: string | null
          id: string
          ip_address: string | null
          new_value: boolean | null
          previous_value: boolean | null
          tenant_id: string
        }
        Insert: {
          action: string
          changed_by?: string | null
          consent_id: string
          created_at?: string | null
          id?: string
          ip_address?: string | null
          new_value?: boolean | null
          previous_value?: boolean | null
          tenant_id: string
        }
        Update: {
          action?: string
          changed_by?: string | null
          consent_id?: string
          created_at?: string | null
          id?: string
          ip_address?: string | null
          new_value?: boolean | null
          previous_value?: boolean | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "consent_audit_log_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_audit_log_consent_id_fkey"
            columns: ["consent_id"]
            isOneToOne: false
            referencedRelation: "parental_consents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_audit_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      consents: {
        Row: {
          consent_type: string
          created_at: string | null
          granted_at: string | null
          id: string
          ip_address: string | null
          is_granted: boolean | null
          revoked_at: string | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          consent_type: string
          created_at?: string | null
          granted_at?: string | null
          id?: string
          ip_address?: string | null
          is_granted?: boolean | null
          revoked_at?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          consent_type?: string
          created_at?: string | null
          granted_at?: string | null
          id?: string
          ip_address?: string | null
          is_granted?: boolean | null
          revoked_at?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      contract_overrides: {
        Row: {
          approved_by: string | null
          created_at: string | null
          effective_from: string | null
          effective_until: string | null
          feature_key: string
          id: string
          override_value: Json | null
          reason: string | null
          tenant_id: string
        }
        Insert: {
          approved_by?: string | null
          created_at?: string | null
          effective_from?: string | null
          effective_until?: string | null
          feature_key: string
          id?: string
          override_value?: Json | null
          reason?: string | null
          tenant_id: string
        }
        Update: {
          approved_by?: string | null
          created_at?: string | null
          effective_from?: string | null
          effective_until?: string | null
          feature_key?: string
          id?: string
          override_value?: Json | null
          reason?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_contract_overrides_tenant_id"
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
          conversation_id: string
          created_at: string | null
          id: string
          is_read: boolean | null
          message: string
          read_at: string | null
          sender_id: string
          tenant_id: string
        }
        Insert: {
          attachments?: Json | null
          conversation_id: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          read_at?: string | null
          sender_id: string
          tenant_id: string
        }
        Update: {
          attachments?: Json | null
          conversation_id?: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          read_at?: string | null
          sender_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "parent_teacher_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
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
      country_calendar_settings: {
        Row: {
          academic_year_end_month: number | null
          academic_year_start_month: number | null
          country_code: string
          created_at: string | null
          holidays: Json | null
          id: string
          term_count: number | null
        }
        Insert: {
          academic_year_end_month?: number | null
          academic_year_start_month?: number | null
          country_code: string
          created_at?: string | null
          holidays?: Json | null
          id?: string
          term_count?: number | null
        }
        Update: {
          academic_year_end_month?: number | null
          academic_year_start_month?: number | null
          country_code?: string
          created_at?: string | null
          holidays?: Json | null
          id?: string
          term_count?: number | null
        }
        Relationships: []
      }
      country_presets: {
        Row: {
          academic_structure: Json | null
          country_code: string
          country_name: string
          created_at: string | null
          currency: string
          date_format: string | null
          grading_system: Json | null
          id: string
          name: string | null
          phone_prefix: string | null
          timezone: string | null
        }
        Insert: {
          academic_structure?: Json | null
          country_code: string
          country_name: string
          created_at?: string | null
          currency: string
          date_format?: string | null
          grading_system?: Json | null
          id?: string
          name?: string | null
          phone_prefix?: string | null
          timezone?: string | null
        }
        Update: {
          academic_structure?: Json | null
          country_code?: string
          country_name?: string
          created_at?: string | null
          currency?: string
          date_format?: string | null
          grading_system?: Json | null
          id?: string
          name?: string | null
          phone_prefix?: string | null
          timezone?: string | null
        }
        Relationships: []
      }
      course_materials: {
        Row: {
          class_section_id: string | null
          course_id: string
          created_at: string | null
          created_by: string | null
          description: string | null
          download_count: number | null
          file_size: number | null
          file_url: string | null
          id: string
          is_public: boolean | null
          is_published: boolean | null
          material_type: string
          mime_type: string | null
          storage_path: string | null
          subject_id: string | null
          tenant_id: string
          title: string
          updated_at: string | null
        }
        Insert: {
          class_section_id?: string | null
          course_id: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          download_count?: number | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_public?: boolean | null
          is_published?: boolean | null
          material_type: string
          mime_type?: string | null
          storage_path?: string | null
          subject_id?: string | null
          tenant_id: string
          title: string
          updated_at?: string | null
        }
        Update: {
          class_section_id?: string | null
          course_id?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          download_count?: number | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_public?: boolean | null
          is_published?: boolean | null
          material_type?: string
          mime_type?: string | null
          storage_path?: string | null
          subject_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string | null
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
            foreignKeyName: "course_materials_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_course_materials_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      course_units: {
        Row: {
          code: string | null
          course_id: string
          created_at: string | null
          description: string | null
          duration_hours: number | null
          id: string
          learning_outcomes: Json | null
          name: string
          order_index: number | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          code?: string | null
          course_id: string
          created_at?: string | null
          description?: string | null
          duration_hours?: number | null
          id?: string
          learning_outcomes?: Json | null
          name: string
          order_index?: number | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          code?: string | null
          course_id?: string
          created_at?: string | null
          description?: string | null
          duration_hours?: number | null
          id?: string
          learning_outcomes?: Json | null
          name?: string
          order_index?: number | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_course_units_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          code: string | null
          corequisites: string[] | null
          course_level: string | null
          created_at: string | null
          credit_hours: number | null
          credits: number | null
          department_id: string | null
          description: string | null
          id: string
          is_active: boolean | null
          is_core: boolean | null
          is_elective: boolean | null
          name: string
          prerequisites: string[] | null
          school_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          code?: string | null
          corequisites?: string[] | null
          course_level?: string | null
          created_at?: string | null
          credit_hours?: number | null
          credits?: number | null
          department_id?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_core?: boolean | null
          is_elective?: boolean | null
          name: string
          prerequisites?: string[] | null
          school_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          code?: string | null
          corequisites?: string[] | null
          course_level?: string | null
          created_at?: string | null
          credit_hours?: number | null
          credits?: number | null
          department_id?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_core?: boolean | null
          is_elective?: boolean | null
          name?: string
          prerequisites?: string[] | null
          school_id?: string | null
          tenant_id?: string
          updated_at?: string | null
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
            foreignKeyName: "courses_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_courses_department_id"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_courses_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_courses_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      department_delegations: {
        Row: {
          created_at: string | null
          delegate_id: string
          delegator_id: string
          department_id: string
          end_date: string | null
          id: string
          is_active: boolean | null
          notes: string | null
          permissions: Database["public"]["Enums"]["delegation_permission"][]
          reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          start_date: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          delegate_id: string
          delegator_id: string
          department_id: string
          end_date?: string | null
          id?: string
          is_active?: boolean | null
          notes?: string | null
          permissions?: Database["public"]["Enums"]["delegation_permission"][]
          reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          start_date: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          delegate_id?: string
          delegator_id?: string
          department_id?: string
          end_date?: string | null
          id?: string
          is_active?: boolean | null
          notes?: string | null
          permissions?: Database["public"]["Enums"]["delegation_permission"][]
          reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          start_date?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_department_delegations_department_id"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_department_delegations_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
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
          institution_level:
            | Database["public"]["Enums"]["institution_level"]
            | null
          is_active: boolean | null
          name: string
        }
        Insert: {
          code: string
          created_at?: string | null
          description?: string | null
          id?: string
          institution_level?:
            | Database["public"]["Enums"]["institution_level"]
            | null
          is_active?: boolean | null
          name: string
        }
        Update: {
          code?: string
          created_at?: string | null
          description?: string | null
          id?: string
          institution_level?:
            | Database["public"]["Enums"]["institution_level"]
            | null
          is_active?: boolean | null
          name?: string
        }
        Relationships: []
      }
      departments: {
        Row: {
          code: string | null
          created_at: string | null
          description: string | null
          head_id: string | null
          id: string
          is_active: boolean | null
          name: string
          school_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          code?: string | null
          created_at?: string | null
          description?: string | null
          head_id?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          school_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          code?: string | null
          created_at?: string | null
          description?: string | null
          head_id?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          school_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "departments_head_id_fkey"
            columns: ["head_id"]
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
          {
            foreignKeyName: "fk_departments_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_departments_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      deployments: {
        Row: {
          commit_hash: string | null
          created_at: string | null
          deployed_at: string | null
          deployed_by: string | null
          environment: string
          id: string
          release_notes: string | null
          rollback_version: string | null
          status: string
          version: string
        }
        Insert: {
          commit_hash?: string | null
          created_at?: string | null
          deployed_at?: string | null
          deployed_by?: string | null
          environment: string
          id?: string
          release_notes?: string | null
          rollback_version?: string | null
          status: string
          version: string
        }
        Update: {
          commit_hash?: string | null
          created_at?: string | null
          deployed_at?: string | null
          deployed_by?: string | null
          environment?: string
          id?: string
          release_notes?: string | null
          rollback_version?: string | null
          status?: string
          version?: string
        }
        Relationships: []
      }
      early_warning_indicators: {
        Row: {
          details: Json | null
          detected_at: string | null
          id: string
          indicator_type: string
          is_active: boolean | null
          resolution_notes: string | null
          resolved_at: string | null
          severity: string
          student_id: string
          tenant_id: string
        }
        Insert: {
          details?: Json | null
          detected_at?: string | null
          id?: string
          indicator_type: string
          is_active?: boolean | null
          resolution_notes?: string | null
          resolved_at?: string | null
          severity: string
          student_id: string
          tenant_id: string
        }
        Update: {
          details?: Json | null
          detected_at?: string | null
          id?: string
          indicator_type?: string
          is_active?: boolean | null
          resolution_notes?: string | null
          resolved_at?: string | null
          severity?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "early_warning_indicators_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "early_warning_indicators_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      email_otps: {
        Row: {
          attempts: number | null
          created_at: string | null
          email: string
          expires_at: string
          id: string
          max_attempts: number | null
          otp: string
          purpose: string | null
          updated_at: string | null
          verified: boolean | null
          verified_at: string | null
        }
        Insert: {
          attempts?: number | null
          created_at?: string | null
          email: string
          expires_at: string
          id?: string
          max_attempts?: number | null
          otp: string
          purpose?: string | null
          updated_at?: string | null
          verified?: boolean | null
          verified_at?: string | null
        }
        Update: {
          attempts?: number | null
          created_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          max_attempts?: number | null
          otp?: string
          purpose?: string | null
          updated_at?: string | null
          verified?: boolean | null
          verified_at?: string | null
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
          smtp_host: string | null
          smtp_password: string | null
          smtp_port: number | null
          smtp_user: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          is_enabled?: boolean | null
          smtp_host?: string | null
          smtp_password?: string | null
          smtp_port?: number | null
          smtp_user?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          from_email?: string | null
          from_name?: string | null
          id?: string
          is_enabled?: boolean | null
          smtp_host?: string | null
          smtp_password?: string | null
          smtp_port?: number | null
          smtp_user?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_email_settings_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      email_whitelist: {
        Row: {
          created_at: string | null
          description: string | null
          email_pattern: string
          id: string
          is_active: boolean | null
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          email_pattern: string
          id?: string
          is_active?: boolean | null
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          email_pattern?: string
          id?: string
          is_active?: boolean | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_email_whitelist_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_history: {
        Row: {
          academic_year_id: string | null
          action: string
          class_section_id: string | null
          created_at: string | null
          created_by: string | null
          id: string
          metadata: Json | null
          new_class_id: string | null
          previous_class_id: string | null
          reason: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          academic_year_id?: string | null
          action: string
          class_section_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          metadata?: Json | null
          new_class_id?: string | null
          previous_class_id?: string | null
          reason?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          academic_year_id?: string | null
          action?: string
          class_section_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          metadata?: Json | null
          new_class_id?: string | null
          previous_class_id?: string | null
          reason?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_enrollment_history_academic_year_id"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_enrollment_history_class_section_id"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_enrollment_history_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_enrollment_history_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          academic_year_id: string | null
          class_section_id: string
          created_at: string | null
          enrolled_at: string | null
          id: string
          status: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          academic_year_id?: string | null
          class_section_id: string
          created_at?: string | null
          enrolled_at?: string | null
          id?: string
          status?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          academic_year_id?: string | null
          class_section_id?: string
          created_at?: string | null
          enrolled_at?: string | null
          id?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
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
          {
            foreignKeyName: "enrollments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_enrollments_academic_year_id"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_enrollments_class_section_id"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_enrollments_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_enrollments_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      entitlement_denials: {
        Row: {
          created_at: string | null
          current_usage: number | null
          denied_reason: string | null
          feature_key: string
          id: string
          limit_value: number | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          current_usage?: number | null
          denied_reason?: string | null
          feature_key: string
          id?: string
          limit_value?: number | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          current_usage?: number | null
          denied_reason?: string | null
          feature_key?: string
          id?: string
          limit_value?: number | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_entitlement_denials_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      error_logs: {
        Row: {
          created_at: string | null
          error_type: string
          id: string
          message: string | null
          metadata: Json | null
          stack_trace: string | null
          tenant_id: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          error_type: string
          id?: string
          message?: string | null
          metadata?: Json | null
          stack_trace?: string | null
          tenant_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          error_type?: string
          id?: string
          message?: string | null
          metadata?: Json | null
          stack_trace?: string | null
          tenant_id?: string | null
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
          {
            foreignKeyName: "error_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_error_logs_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_papers: {
        Row: {
          assessment_id: string | null
          created_at: string | null
          created_by: string | null
          duration_minutes: number | null
          file_url: string | null
          id: string
          instructions: string | null
          marking_scheme: Json | null
          name: string
          paper_type: string | null
          questions: Json | null
          status: string | null
          tenant_id: string
          total_marks: number | null
          updated_at: string | null
        }
        Insert: {
          assessment_id?: string | null
          created_at?: string | null
          created_by?: string | null
          duration_minutes?: number | null
          file_url?: string | null
          id?: string
          instructions?: string | null
          marking_scheme?: Json | null
          name: string
          paper_type?: string | null
          questions?: Json | null
          status?: string | null
          tenant_id: string
          total_marks?: number | null
          updated_at?: string | null
        }
        Update: {
          assessment_id?: string | null
          created_at?: string | null
          created_by?: string | null
          duration_minutes?: number | null
          file_url?: string | null
          id?: string
          instructions?: string | null
          marking_scheme?: Json | null
          name?: string
          paper_type?: string | null
          questions?: Json | null
          status?: string | null
          tenant_id?: string
          total_marks?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_exam_papers_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      expense_approvals: {
        Row: {
          amount: number
          approved_by: string | null
          category: string | null
          created_at: string | null
          description: string | null
          expense_id: string | null
          id: string
          notes: string | null
          requested_by: string | null
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          amount: number
          approved_by?: string | null
          category?: string | null
          created_at?: string | null
          description?: string | null
          expense_id?: string | null
          id?: string
          notes?: string | null
          requested_by?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          approved_by?: string | null
          category?: string | null
          created_at?: string | null
          description?: string | null
          expense_id?: string | null
          id?: string
          notes?: string | null
          requested_by?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expense_approvals_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expense_approvals_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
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
      expense_categories: {
        Row: {
          code: string | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          parent_id: string | null
          tenant_id: string
        }
        Insert: {
          code?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          parent_id?: string | null
          tenant_id: string
        }
        Update: {
          code?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          parent_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_expense_categories_parent_id"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "parents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_expense_categories_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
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
          currency: string | null
          description: string | null
          expense_date: string
          id: string
          receipt_number: string | null
          receipt_url: string | null
          school_id: string | null
          status: string | null
          tenant_id: string
          updated_at: string | null
          vendor: string | null
        }
        Insert: {
          amount: number
          approved_at?: string | null
          approved_by?: string | null
          category_id?: string | null
          created_at?: string | null
          created_by?: string | null
          currency?: string | null
          description?: string | null
          expense_date: string
          id?: string
          receipt_number?: string | null
          receipt_url?: string | null
          school_id?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
          vendor?: string | null
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          category_id?: string | null
          created_at?: string | null
          created_by?: string | null
          currency?: string | null
          description?: string | null
          expense_date?: string
          id?: string
          receipt_number?: string | null
          receipt_url?: string | null
          school_id?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_expenses_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_expenses_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_catalog: {
        Row: {
          category: string | null
          created_at: string | null
          default_enabled: boolean | null
          default_limit: number | null
          description: string | null
          feature_type: Database["public"]["Enums"]["feature_type"] | null
          id: string
          key: string
          name: string
          unit: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          default_enabled?: boolean | null
          default_limit?: number | null
          description?: string | null
          feature_type?: Database["public"]["Enums"]["feature_type"] | null
          id?: string
          key: string
          name: string
          unit?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          default_enabled?: boolean | null
          default_limit?: number | null
          description?: string | null
          feature_type?: Database["public"]["Enums"]["feature_type"] | null
          id?: string
          key?: string
          name?: string
          unit?: string | null
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          conditions: Json | null
          created_at: string | null
          description: string | null
          id: string
          is_enabled: boolean | null
          key: string
          name: string
          rollout_percentage: number | null
          updated_at: string | null
        }
        Insert: {
          conditions?: Json | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean | null
          key: string
          name: string
          rollout_percentage?: number | null
          updated_at?: string | null
        }
        Update: {
          conditions?: Json | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean | null
          key?: string
          name?: string
          rollout_percentage?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      feature_levels: {
        Row: {
          created_at: string | null
          feature_key: string
          id: string
          is_enabled: boolean | null
          limit_value: number | null
          tier: Database["public"]["Enums"]["plan_tier"]
        }
        Insert: {
          created_at?: string | null
          feature_key: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          tier: Database["public"]["Enums"]["plan_tier"]
        }
        Update: {
          created_at?: string | null
          feature_key?: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          tier?: Database["public"]["Enums"]["plan_tier"]
        }
        Relationships: []
      }
      fee_profiles: {
        Row: {
          applies_to: Json | null
          created_at: string | null
          description: string | null
          fee_items: Json | null
          id: string
          is_active: boolean | null
          name: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          applies_to?: Json | null
          created_at?: string | null
          description?: string | null
          fee_items?: Json | null
          id?: string
          is_active?: boolean | null
          name: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          applies_to?: Json | null
          created_at?: string | null
          description?: string | null
          fee_items?: Json | null
          id?: string
          is_active?: boolean | null
          name?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_fee_profiles_tenant_id"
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
          delivered_at: string | null
          error_message: string | null
          external_message_id: string | null
          id: string
          invoice_id: string | null
          message_content: string | null
          read_at: string | null
          recipient_contact: string | null
          recipient_user_id: string | null
          rule_id: string
          sent_at: string | null
          status: string
          student_id: string | null
          tenant_id: string
        }
        Insert: {
          channel: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          external_message_id?: string | null
          id?: string
          invoice_id?: string | null
          message_content?: string | null
          read_at?: string | null
          recipient_contact?: string | null
          recipient_user_id?: string | null
          rule_id: string
          sent_at?: string | null
          status?: string
          student_id?: string | null
          tenant_id: string
        }
        Update: {
          channel?: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          external_message_id?: string | null
          id?: string
          invoice_id?: string | null
          message_content?: string | null
          read_at?: string | null
          recipient_contact?: string | null
          recipient_user_id?: string | null
          rule_id?: string
          sent_at?: string | null
          status?: string
          student_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fee_reminder_logs_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_reminder_logs_recipient_user_id_fkey"
            columns: ["recipient_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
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
          channel: string[]
          created_at: string | null
          description: string | null
          fee_category_ids: string[] | null
          id: string
          is_active: boolean | null
          last_run_at: string | null
          min_amount_due: number | null
          name: string
          template_id: string | null
          tenant_id: string
          trigger_days: number
          trigger_type: string
          updated_at: string | null
        }
        Insert: {
          channel?: string[]
          created_at?: string | null
          description?: string | null
          fee_category_ids?: string[] | null
          id?: string
          is_active?: boolean | null
          last_run_at?: string | null
          min_amount_due?: number | null
          name: string
          template_id?: string | null
          tenant_id: string
          trigger_days?: number
          trigger_type: string
          updated_at?: string | null
        }
        Update: {
          channel?: string[]
          created_at?: string | null
          description?: string | null
          fee_category_ids?: string[] | null
          id?: string
          is_active?: boolean | null
          last_run_at?: string | null
          min_amount_due?: number | null
          name?: string
          template_id?: string | null
          tenant_id?: string
          trigger_days?: number
          trigger_type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fee_reminder_rules_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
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
          amount: number
          created_at: string | null
          description: string | null
          fee_type: string | null
          id: string
          is_active: boolean | null
          is_recurring: boolean | null
          name: string
          school_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          amount: number
          created_at?: string | null
          description?: string | null
          fee_type?: string | null
          id?: string
          is_active?: boolean | null
          is_recurring?: boolean | null
          name: string
          school_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          amount?: number
          created_at?: string | null
          description?: string | null
          fee_type?: string | null
          id?: string
          is_active?: boolean | null
          is_recurring?: boolean | null
          name?: string
          school_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fee_structures_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fee_structures_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_fee_structures_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_fee_structures_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_types: {
        Row: {
          category: string | null
          code: string | null
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          is_mandatory: boolean | null
          is_recurring: boolean | null
          name: string
          tenant_id: string
        }
        Insert: {
          category?: string | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_mandatory?: boolean | null
          is_recurring?: boolean | null
          name: string
          tenant_id: string
        }
        Update: {
          category?: string | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_mandatory?: boolean | null
          is_recurring?: boolean | null
          name?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_fee_types_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_waivers: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          end_date: string | null
          fee_structure_id: string | null
          id: string
          is_active: boolean | null
          reason: string | null
          start_date: string | null
          student_id: string
          tenant_id: string
          waiver_amount: number | null
          waiver_percentage: number | null
          waiver_type: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          end_date?: string | null
          fee_structure_id?: string | null
          id?: string
          is_active?: boolean | null
          reason?: string | null
          start_date?: string | null
          student_id: string
          tenant_id: string
          waiver_amount?: number | null
          waiver_percentage?: number | null
          waiver_type: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          end_date?: string | null
          fee_structure_id?: string | null
          id?: string
          is_active?: boolean | null
          reason?: string | null
          start_date?: string | null
          student_id?: string
          tenant_id?: string
          waiver_amount?: number | null
          waiver_percentage?: number | null
          waiver_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_fee_waivers_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_fee_waivers_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_audits: {
        Row: {
          action: string
          changed_by: string | null
          created_at: string | null
          grade_id: string | null
          id: string
          new_values: Json | null
          old_values: Json | null
          reason: string | null
          tenant_id: string
        }
        Insert: {
          action: string
          changed_by?: string | null
          created_at?: string | null
          grade_id?: string | null
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          reason?: string | null
          tenant_id: string
        }
        Update: {
          action?: string
          changed_by?: string | null
          created_at?: string | null
          grade_id?: string | null
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          reason?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_grade_audits_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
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
          {
            foreignKeyName: "grade_audits_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_distribution: {
        Row: {
          assessment_id: string | null
          class_section_id: string | null
          created_at: string | null
          distribution: Json
          id: string
          statistics: Json | null
          tenant_id: string
          term_id: string | null
          updated_at: string | null
        }
        Insert: {
          assessment_id?: string | null
          class_section_id?: string | null
          created_at?: string | null
          distribution?: Json
          id?: string
          statistics?: Json | null
          tenant_id: string
          term_id?: string | null
          updated_at?: string | null
        }
        Update: {
          assessment_id?: string | null
          class_section_id?: string | null
          created_at?: string | null
          distribution?: Json
          id?: string
          statistics?: Json | null
          tenant_id?: string
          term_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_grade_distribution_class_section_id"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_grade_distribution_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_grade_distribution_term_id"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_scale_definitions: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_default: boolean | null
          name: string
          scales: Json
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          scales?: Json
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          scales?: Json
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_grade_scale_definitions_tenant_id"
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
          grade_label: string | null
          grade_points: number | null
          grade_scale_id: string | null
          id: string
          max_score: number | null
          min_score: number | null
          remarks: string | null
          school_id: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          grade_label?: string | null
          grade_points?: number | null
          grade_scale_id?: string | null
          id?: string
          max_score?: number | null
          min_score?: number | null
          remarks?: string | null
          school_id?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          grade_label?: string | null
          grade_points?: number | null
          grade_scale_id?: string | null
          id?: string
          max_score?: number | null
          min_score?: number | null
          remarks?: string | null
          school_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_grade_scale_settings_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_grade_scale_settings_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      grade_trends: {
        Row: {
          assessment_date: string
          assessment_type: string | null
          created_at: string | null
          id: string
          max_score: number | null
          percentage: number | null
          running_average: number | null
          score: number
          student_id: string
          subject_id: string | null
          tenant_id: string
          term_id: string | null
          trend_direction: string | null
          trend_percentage: number | null
        }
        Insert: {
          assessment_date: string
          assessment_type?: string | null
          created_at?: string | null
          id?: string
          max_score?: number | null
          percentage?: number | null
          running_average?: number | null
          score: number
          student_id: string
          subject_id?: string | null
          tenant_id: string
          term_id?: string | null
          trend_direction?: string | null
          trend_percentage?: number | null
        }
        Update: {
          assessment_date?: string
          assessment_type?: string | null
          created_at?: string | null
          id?: string
          max_score?: number | null
          percentage?: number | null
          running_average?: number | null
          score?: number
          student_id?: string
          subject_id?: string | null
          tenant_id?: string
          term_id?: string | null
          trend_direction?: string | null
          trend_percentage?: number | null
        }
        Relationships: [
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
            referencedRelation: "courses"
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
          created_at: string | null
          grade: string | null
          id: string
          remarks: string | null
          score: number | null
          student_id: string
          tenant_id: string
          updated_at: string | null
          verified: boolean | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          assessment_id: string
          created_at?: string | null
          grade?: string | null
          id?: string
          remarks?: string | null
          score?: number | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          assessment_id?: string
          created_at?: string | null
          grade?: string | null
          id?: string
          remarks?: string | null
          score?: number | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_grades_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_grades_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "assessments"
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
            foreignKeyName: "grades_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grades_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      grading_rubrics: {
        Row: {
          created_at: string | null
          created_by: string
          description: string | null
          id: string
          is_active: boolean | null
          is_template: boolean | null
          max_points: number
          name: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_template?: boolean | null
          max_points?: number
          name: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          is_template?: boolean | null
          max_points?: number
          name?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grading_rubrics_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grading_rubrics_tenant_id_fkey"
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
          id: string
          is_active: boolean | null
          name: string
          passing_grade: string | null
          scales: Json
          tenant_id: string
          type: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          passing_grade?: string | null
          scales?: Json
          tenant_id: string
          type: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          passing_grade?: string | null
          scales?: Json
          tenant_id?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_grading_systems_tenant_id"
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
          can_pickup: boolean | null
          created_at: string | null
          email: string | null
          employer: string | null
          first_name: string
          id: string
          is_primary: boolean | null
          last_name: string
          occupation: string | null
          phone: string | null
          profile_id: string | null
          relationship: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          address?: string | null
          can_pickup?: boolean | null
          created_at?: string | null
          email?: string | null
          employer?: string | null
          first_name: string
          id?: string
          is_primary?: boolean | null
          last_name: string
          occupation?: string | null
          phone?: string | null
          profile_id?: string | null
          relationship?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          can_pickup?: boolean | null
          created_at?: string | null
          email?: string | null
          employer?: string | null
          first_name?: string
          id?: string
          is_primary?: boolean | null
          last_name?: string
          occupation?: string | null
          phone?: string | null
          profile_id?: string | null
          relationship?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_guardians_profile_id"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_guardians_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      hod_assignments: {
        Row: {
          academic_year_id: string | null
          appointed_by: string | null
          created_at: string | null
          department_id: string
          end_date: string | null
          hod_id: string
          id: string
          is_current: boolean | null
          start_date: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          academic_year_id?: string | null
          appointed_by?: string | null
          created_at?: string | null
          department_id: string
          end_date?: string | null
          hod_id: string
          id?: string
          is_current?: boolean | null
          start_date: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          academic_year_id?: string | null
          appointed_by?: string | null
          created_at?: string | null
          department_id?: string
          end_date?: string | null
          hod_id?: string
          id?: string
          is_current?: boolean | null
          start_date?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_hod_assignments_academic_year_id"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_hod_assignments_department_id"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_hod_assignments_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      hostel_blocks: {
        Row: {
          capacity: number | null
          code: string | null
          created_at: string | null
          gender: string | null
          id: string
          is_active: boolean | null
          name: string
          school_id: string | null
          tenant_id: string
          warden_id: string | null
        }
        Insert: {
          capacity?: number | null
          code?: string | null
          created_at?: string | null
          gender?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          school_id?: string | null
          tenant_id: string
          warden_id?: string | null
        }
        Update: {
          capacity?: number | null
          code?: string | null
          created_at?: string | null
          gender?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          school_id?: string | null
          tenant_id?: string
          warden_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_hostel_blocks_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_hostel_blocks_tenant_id"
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
          block_id: string
          capacity: number | null
          created_at: string | null
          current_occupancy: number | null
          floor: number | null
          id: string
          is_active: boolean | null
          room_number: string
          room_type: string | null
          tenant_id: string
        }
        Insert: {
          amenities?: Json | null
          block_id: string
          capacity?: number | null
          created_at?: string | null
          current_occupancy?: number | null
          floor?: number | null
          id?: string
          is_active?: boolean | null
          room_number: string
          room_type?: string | null
          tenant_id: string
        }
        Update: {
          amenities?: Json | null
          block_id?: string
          capacity?: number | null
          created_at?: string | null
          current_occupancy?: number | null
          floor?: number | null
          id?: string
          is_active?: boolean | null
          room_number?: string
          room_type?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_hostel_rooms_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          address: string | null
          created_at: string | null
          email: string | null
          id: string
          name: string | null
          phone: string | null
          primary_guardian_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          address?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          name?: string | null
          phone?: string | null
          primary_guardian_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          name?: string | null
          phone?: string | null
          primary_guardian_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_households_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      idempotency_keys: {
        Row: {
          created_at: string | null
          expires_at: string | null
          id: string
          key: string
          request_hash: string | null
          request_path: string | null
          response_body: Json | null
          response_status: number | null
        }
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          key: string
          request_hash?: string | null
          request_path?: string | null
          response_body?: Json | null
          response_status?: number | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          key?: string
          request_hash?: string | null
          request_path?: string | null
          response_body?: Json | null
          response_status?: number | null
        }
        Relationships: []
      }
      impersonation_logs: {
        Row: {
          actions_performed: Json | null
          created_at: string | null
          ended_at: string | null
          id: string
          impersonated_id: string
          impersonator_id: string
          ip_address: string | null
          reason: string | null
          started_at: string | null
          tenant_id: string
          user_agent: string | null
        }
        Insert: {
          actions_performed?: Json | null
          created_at?: string | null
          ended_at?: string | null
          id?: string
          impersonated_id: string
          impersonator_id: string
          ip_address?: string | null
          reason?: string | null
          started_at?: string | null
          tenant_id: string
          user_agent?: string | null
        }
        Update: {
          actions_performed?: Json | null
          created_at?: string | null
          ended_at?: string | null
          id?: string
          impersonated_id?: string
          impersonator_id?: string
          ip_address?: string | null
          reason?: string | null
          started_at?: string | null
          tenant_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "impersonation_logs_impersonated_id_fkey"
            columns: ["impersonated_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "impersonation_logs_impersonator_id_fkey"
            columns: ["impersonator_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "impersonation_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      impersonation_sessions: {
        Row: {
          admin_id: string
          ended_at: string | null
          id: string
          ip_address: string | null
          is_active: boolean | null
          reason: string
          started_at: string | null
          target_user_id: string
          tenant_id: string | null
        }
        Insert: {
          admin_id: string
          ended_at?: string | null
          id?: string
          ip_address?: string | null
          is_active?: boolean | null
          reason: string
          started_at?: string | null
          target_user_id: string
          tenant_id?: string | null
        }
        Update: {
          admin_id?: string
          ended_at?: string | null
          id?: string
          ip_address?: string | null
          is_active?: boolean | null
          reason?: string
          started_at?: string | null
          target_user_id?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_impersonation_sessions_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      import_audit_log: {
        Row: {
          completed_at: string | null
          created_at: string | null
          errors: Json | null
          failed_rows: number | null
          file_name: string | null
          id: string
          import_type: string
          imported_by: string | null
          started_at: string | null
          successful_rows: number | null
          tenant_id: string
          total_rows: number | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          errors?: Json | null
          failed_rows?: number | null
          file_name?: string | null
          id?: string
          import_type: string
          imported_by?: string | null
          started_at?: string | null
          successful_rows?: number | null
          tenant_id: string
          total_rows?: number | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          errors?: Json | null
          failed_rows?: number | null
          file_name?: string | null
          id?: string
          import_type?: string
          imported_by?: string | null
          started_at?: string | null
          successful_rows?: number | null
          tenant_id?: string
          total_rows?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_import_audit_log_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      import_history: {
        Row: {
          completed_at: string | null
          created_at: string | null
          entity_type: string
          error_details: Json | null
          failed_records: number | null
          file_name: string | null
          file_size: number | null
          id: string
          imported_by: string | null
          processed_records: number | null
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
          file_name?: string | null
          file_size?: number | null
          id?: string
          imported_by?: string | null
          processed_records?: number | null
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
          file_name?: string | null
          file_size?: number | null
          id?: string
          imported_by?: string | null
          processed_records?: number | null
          status?: string | null
          tenant_id?: string
          total_records?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_import_history_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      import_idempotency_keys: {
        Row: {
          created_at: string | null
          entity_type: string
          expires_at: string | null
          id: string
          key: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          entity_type: string
          expires_at?: string | null
          id?: string
          key: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          entity_type?: string
          expires_at?: string | null
          id?: string
          key?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_import_idempotency_keys_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      import_locks: {
        Row: {
          entity_type: string
          expires_at: string | null
          id: string
          locked_at: string | null
          locked_by: string
          tenant_id: string
        }
        Insert: {
          entity_type: string
          expires_at?: string | null
          id?: string
          locked_at?: string | null
          locked_by: string
          tenant_id: string
        }
        Update: {
          entity_type?: string
          expires_at?: string | null
          id?: string
          locked_at?: string | null
          locked_by?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_locks_locked_by_fkey"
            columns: ["locked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_locks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      import_logs: {
        Row: {
          created: number | null
          created_at: string | null
          errors: Json | null
          failed: number | null
          id: string
          tenant_id: string
          total_rows: number | null
          type: string
          updated: number | null
          user_id: string | null
        }
        Insert: {
          created?: number | null
          created_at?: string | null
          errors?: Json | null
          failed?: number | null
          id?: string
          tenant_id: string
          total_rows?: number | null
          type: string
          updated?: number | null
          user_id?: string | null
        }
        Update: {
          created?: number | null
          created_at?: string | null
          errors?: Json | null
          failed?: number | null
          id?: string
          tenant_id?: string
          total_rows?: number | null
          type?: string
          updated?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      institutional_domains: {
        Row: {
          created_at: string | null
          domain: string
          id: string
          is_verified: boolean | null
          organization_id: string | null
          tenant_id: string | null
          verified_at: string | null
        }
        Insert: {
          created_at?: string | null
          domain: string
          id?: string
          is_verified?: boolean | null
          organization_id?: string | null
          tenant_id?: string | null
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          domain?: string
          id?: string
          is_verified?: boolean | null
          organization_id?: string | null
          tenant_id?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_institutional_domains_organization_id"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_institutional_domains_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_logs: {
        Row: {
          created_at: string | null
          duration_ms: number | null
          error_message: string | null
          id: string
          integration_type: string
          operation: string
          request_data: Json | null
          response_data: Json | null
          status: string
          tenant_id: string | null
        }
        Insert: {
          created_at?: string | null
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          integration_type: string
          operation: string
          request_data?: Json | null
          response_data?: Json | null
          status: string
          tenant_id?: string | null
        }
        Update: {
          created_at?: string | null
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          integration_type?: string
          operation?: string
          request_data?: Json | null
          response_data?: Json | null
          status?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_integration_logs_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_settings: {
        Row: {
          created_at: string | null
          id: string
          integration_type: string
          is_enabled: boolean | null
          last_sync_at: string | null
          settings: Json
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          integration_type: string
          is_enabled?: boolean | null
          last_sync_at?: string | null
          settings?: Json
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          integration_type?: string
          is_enabled?: boolean | null
          last_sync_at?: string | null
          settings?: Json
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_integration_settings_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          category: string | null
          created_at: string | null
          id: string
          item_code: string | null
          item_name: string
          location: string | null
          quantity: number | null
          reorder_level: number | null
          supplier: string | null
          tenant_id: string
          unit: string | null
          unit_price: number | null
          updated_at: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          id?: string
          item_code?: string | null
          item_name: string
          location?: string | null
          quantity?: number | null
          reorder_level?: number | null
          supplier?: string | null
          tenant_id: string
          unit?: string | null
          unit_price?: number | null
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          id?: string
          item_code?: string | null
          item_name?: string
          location?: string | null
          quantity?: number | null
          reorder_level?: number | null
          supplier?: string | null
          tenant_id?: string
          unit?: string | null
          unit_price?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string | null
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          metadata: Json | null
          role: string
          status: string | null
          tenant_id: string
          token: string
          updated_at: string | null
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string | null
          email: string
          expires_at: string
          id?: string
          invited_by?: string | null
          metadata?: Json | null
          role: string
          status?: string | null
          tenant_id: string
          token: string
          updated_at?: string | null
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          metadata?: Json | null
          role?: string
          status?: string | null
          tenant_id?: string
          token?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitations_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          created_at: string | null
          description: string
          fee_structure_id: string | null
          id: string
          invoice_id: string
          quantity: number | null
          total_price: number
          unit_price: number
        }
        Insert: {
          created_at?: string | null
          description: string
          fee_structure_id?: string | null
          id?: string
          invoice_id: string
          quantity?: number | null
          total_price: number
          unit_price: number
        }
        Update: {
          created_at?: string | null
          description?: string
          fee_structure_id?: string | null
          id?: string
          invoice_id?: string
          quantity?: number | null
          total_price?: number
          unit_price?: number
        }
        Relationships: []
      }
      invoice_templates: {
        Row: {
          created_at: string | null
          footer_html: string | null
          header_html: string | null
          id: string
          is_default: boolean | null
          name: string
          styles: string | null
          template_html: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          footer_html?: string | null
          header_html?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          styles?: string | null
          template_html?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          footer_html?: string | null
          header_html?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          styles?: string | null
          template_html?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_invoice_templates_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          balance: number | null
          created_at: string | null
          due_date: string | null
          id: string
          invoice_number: string | null
          items: Json | null
          notes: string | null
          paid_amount: number | null
          status: Database["public"]["Enums"]["invoice_status"] | null
          student_id: string
          tenant_id: string
          term_id: string | null
          total_amount: number
          updated_at: string | null
        }
        Insert: {
          balance?: number | null
          created_at?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          items?: Json | null
          notes?: string | null
          paid_amount?: number | null
          status?: Database["public"]["Enums"]["invoice_status"] | null
          student_id: string
          tenant_id: string
          term_id?: string | null
          total_amount?: number
          updated_at?: string | null
        }
        Update: {
          balance?: number | null
          created_at?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          items?: Json | null
          notes?: string | null
          paid_amount?: number | null
          status?: Database["public"]["Enums"]["invoice_status"] | null
          student_id?: string
          tenant_id?: string
          term_id?: string | null
          total_amount?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_invoices_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_invoices_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_invoices_term_id"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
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
      leave_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          end_date: string
          id: string
          leave_type: string
          notes: string | null
          reason: string | null
          start_date: string
          status: string | null
          tenant_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          end_date: string
          id?: string
          leave_type?: string
          notes?: string | null
          reason?: string | null
          start_date: string
          status?: string | null
          tenant_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          end_date?: string
          id?: string
          leave_type?: string
          notes?: string | null
          reason?: string | null
          start_date?: string
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leave_requests_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leave_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      library_books: {
        Row: {
          authors: string[] | null
          category: string | null
          copies_available: number | null
          copies_total: number | null
          cover_url: string | null
          created_at: string | null
          description: string | null
          dewey_decimal: string | null
          id: string
          isbn: string | null
          location: string | null
          publication_year: number | null
          publisher: string | null
          school_id: string | null
          status: string | null
          subject: string | null
          tenant_id: string
          title: string
          updated_at: string | null
        }
        Insert: {
          authors?: string[] | null
          category?: string | null
          copies_available?: number | null
          copies_total?: number | null
          cover_url?: string | null
          created_at?: string | null
          description?: string | null
          dewey_decimal?: string | null
          id?: string
          isbn?: string | null
          location?: string | null
          publication_year?: number | null
          publisher?: string | null
          school_id?: string | null
          status?: string | null
          subject?: string | null
          tenant_id: string
          title: string
          updated_at?: string | null
        }
        Update: {
          authors?: string[] | null
          category?: string | null
          copies_available?: number | null
          copies_total?: number | null
          cover_url?: string | null
          created_at?: string | null
          description?: string | null
          dewey_decimal?: string | null
          id?: string
          isbn?: string | null
          location?: string | null
          publication_year?: number | null
          publisher?: string | null
          school_id?: string | null
          status?: string | null
          subject?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_library_books_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_library_books_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      library_checkouts: {
        Row: {
          book_id: string
          borrower_id: string
          borrower_type: string
          checkout_date: string
          created_at: string | null
          due_date: string
          fine_amount: number | null
          fine_paid: boolean | null
          id: string
          notes: string | null
          return_date: string | null
          returned_by: string | null
          status: string | null
          tenant_id: string
        }
        Insert: {
          book_id: string
          borrower_id: string
          borrower_type: string
          checkout_date: string
          created_at?: string | null
          due_date: string
          fine_amount?: number | null
          fine_paid?: boolean | null
          id?: string
          notes?: string | null
          return_date?: string | null
          returned_by?: string | null
          status?: string | null
          tenant_id: string
        }
        Update: {
          book_id?: string
          borrower_id?: string
          borrower_type?: string
          checkout_date?: string
          created_at?: string | null
          due_date?: string
          fine_amount?: number | null
          fine_paid?: boolean | null
          id?: string
          notes?: string | null
          return_date?: string | null
          returned_by?: string | null
          status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_library_checkouts_tenant_id"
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
          checkout_id: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          tenant_id: string
          transaction_type: string
        }
        Insert: {
          book_id?: string | null
          checkout_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          tenant_id: string
          transaction_type: string
        }
        Update: {
          book_id?: string | null
          checkout_id?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          tenant_id?: string
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_library_transactions_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      materials: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          file_path: string | null
          file_size: number | null
          file_type: string | null
          id: string
          is_shared: boolean | null
          school_id: string | null
          shared_with: string[] | null
          tenant_id: string
          title: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          file_path?: string | null
          file_size?: number | null
          file_type?: string | null
          id?: string
          is_shared?: boolean | null
          school_id?: string | null
          shared_with?: string[] | null
          tenant_id: string
          title: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          file_path?: string | null
          file_size?: number | null
          file_type?: string | null
          id?: string
          is_shared?: boolean | null
          school_id?: string | null
          shared_with?: string[] | null
          tenant_id?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "materials_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_tenant_id_fkey"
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
          class_section_id: string | null
          computed_at: string | null
          expires_at: string | null
          id: string
          mean_score: number | null
          student_id: string | null
          tenant_id: string
          term_id: string | null
        }
        Insert: {
          academic_year_id?: string | null
          class_section_id?: string | null
          computed_at?: string | null
          expires_at?: string | null
          id?: string
          mean_score?: number | null
          student_id?: string | null
          tenant_id: string
          term_id?: string | null
        }
        Update: {
          academic_year_id?: string | null
          class_section_id?: string | null
          computed_at?: string | null
          expires_at?: string | null
          id?: string
          mean_score?: number | null
          student_id?: string | null
          tenant_id?: string
          term_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_mean_score_cache_academic_year_id"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_mean_score_cache_class_section_id"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_mean_score_cache_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_mean_score_cache_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_mean_score_cache_term_id"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      message_approvals: {
        Row: {
          approved_at: string | null
          approver_id: string | null
          comments: string | null
          created_at: string | null
          id: string
          message_id: string
          rejected_at: string | null
          status: string | null
        }
        Insert: {
          approved_at?: string | null
          approver_id?: string | null
          comments?: string | null
          created_at?: string | null
          id?: string
          message_id: string
          rejected_at?: string | null
          status?: string | null
        }
        Update: {
          approved_at?: string | null
          approver_id?: string | null
          comments?: string | null
          created_at?: string | null
          id?: string
          message_id?: string
          rejected_at?: string | null
          status?: string | null
        }
        Relationships: []
      }
      message_channels: {
        Row: {
          channel_type: string
          created_at: string | null
          created_by: string | null
          id: string
          is_group: boolean | null
          name: string
          participants: Json | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          channel_type: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_group?: boolean | null
          name: string
          participants?: Json | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          channel_type?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_group?: boolean | null
          name?: string
          participants?: Json | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_message_channels_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      message_deliveries: {
        Row: {
          channel: string
          created_at: string | null
          delivered_at: string | null
          error_message: string | null
          id: string
          message_id: string
          read_at: string | null
          recipient_id: string
          retry_count: number | null
          status: string | null
        }
        Insert: {
          channel: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          message_id: string
          read_at?: string | null
          recipient_id: string
          retry_count?: number | null
          status?: string | null
        }
        Update: {
          channel?: string
          created_at?: string | null
          delivered_at?: string | null
          error_message?: string | null
          id?: string
          message_id?: string
          read_at?: string | null
          recipient_id?: string
          retry_count?: number | null
          status?: string | null
        }
        Relationships: []
      }
      message_opt_ins: {
        Row: {
          channel: string
          created_at: string | null
          id: string
          is_opted_in: boolean | null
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
          opted_out_at?: string | null
          tenant_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_message_opt_ins_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          body: string
          body_html: string | null
          category: string
          channel: string[] | null
          created_at: string | null
          id: string
          is_active: boolean | null
          is_default: boolean | null
          language: string | null
          name: string
          subject: string | null
          tenant_id: string
          updated_at: string | null
          variables: string[] | null
        }
        Insert: {
          body: string
          body_html?: string | null
          category: string
          channel?: string[] | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          language?: string | null
          name: string
          subject?: string | null
          tenant_id: string
          updated_at?: string | null
          variables?: string[] | null
        }
        Update: {
          body?: string
          body_html?: string | null
          category?: string
          channel?: string[] | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_default?: boolean | null
          language?: string | null
          name?: string
          subject?: string | null
          tenant_id?: string
          updated_at?: string | null
          variables?: string[] | null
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
          attachments: Json | null
          body: string
          channel_id: string | null
          created_at: string | null
          id: string
          is_broadcast: boolean | null
          message_type: string | null
          parent_message_id: string | null
          sender_id: string | null
          status: string | null
          subject: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          attachments?: Json | null
          body: string
          channel_id?: string | null
          created_at?: string | null
          id?: string
          is_broadcast?: boolean | null
          message_type?: string | null
          parent_message_id?: string | null
          sender_id?: string | null
          status?: string | null
          subject?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          attachments?: Json | null
          body?: string
          channel_id?: string | null
          created_at?: string | null
          id?: string
          is_broadcast?: boolean | null
          message_type?: string | null
          parent_message_id?: string | null
          sender_id?: string | null
          status?: string | null
          subject?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_messages_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mfa_settings: {
        Row: {
          allowed_methods: string[] | null
          created_at: string | null
          grace_period_days: number | null
          id: string
          is_required: boolean | null
          required_for_roles: Database["public"]["Enums"]["app_role"][] | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          allowed_methods?: string[] | null
          created_at?: string | null
          grace_period_days?: number | null
          id?: string
          is_required?: boolean | null
          required_for_roles?: Database["public"]["Enums"]["app_role"][] | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          allowed_methods?: string[] | null
          created_at?: string | null
          grace_period_days?: number | null
          id?: string
          is_required?: boolean | null
          required_for_roles?: Database["public"]["Enums"]["app_role"][] | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_mfa_settings_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      mpesa_settings: {
        Row: {
          callback_url: string | null
          consumer_key: string | null
          consumer_secret: string | null
          created_at: string | null
          id: string
          is_enabled: boolean | null
          is_sandbox: boolean | null
          passkey: string | null
          shortcode: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          callback_url?: string | null
          consumer_key?: string | null
          consumer_secret?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          is_sandbox?: boolean | null
          passkey?: string | null
          shortcode?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          callback_url?: string | null
          consumer_key?: string | null
          consumer_secret?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          is_sandbox?: boolean | null
          passkey?: string | null
          shortcode?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_mpesa_settings_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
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
          api_key: string | null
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
          api_key?: string | null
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
          api_key?: string | null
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
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      network_users: {
        Row: {
          id: string
          is_active: boolean | null
          joined_at: string | null
          network_id: string
          role: string
          user_id: string
        }
        Insert: {
          id?: string
          is_active?: boolean | null
          joined_at?: string | null
          network_id: string
          role?: string
          user_id: string
        }
        Update: {
          id?: string
          is_active?: boolean | null
          joined_at?: string | null
          network_id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      networks: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          logo_url: string | null
          name: string
          settings: Json | null
          slug: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          name: string
          settings?: Json | null
          slug?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          name?: string
          settings?: Json | null
          slug?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          created_at: string | null
          email_notifications: boolean | null
          id: string
          notification_frequency: string | null
          push_notifications: boolean | null
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          sms_notifications: boolean | null
          updated_at: string | null
          user_id: string
          whatsapp_notifications: boolean | null
        }
        Insert: {
          created_at?: string | null
          email_notifications?: boolean | null
          id?: string
          notification_frequency?: string | null
          push_notifications?: boolean | null
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          sms_notifications?: boolean | null
          updated_at?: string | null
          user_id: string
          whatsapp_notifications?: boolean | null
        }
        Update: {
          created_at?: string | null
          email_notifications?: boolean | null
          id?: string
          notification_frequency?: string | null
          push_notifications?: boolean | null
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          sms_notifications?: boolean | null
          updated_at?: string | null
          user_id?: string
          whatsapp_notifications?: boolean | null
        }
        Relationships: []
      }
      notification_templates: {
        Row: {
          body: string
          created_at: string | null
          id: string
          is_active: boolean | null
          is_system: boolean | null
          name: string
          subject: string | null
          template_type: string
          tenant_id: string | null
          updated_at: string | null
          variables: Json | null
        }
        Insert: {
          body: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_system?: boolean | null
          name: string
          subject?: string | null
          template_type: string
          tenant_id?: string | null
          updated_at?: string | null
          variables?: Json | null
        }
        Update: {
          body?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_system?: boolean | null
          name?: string
          subject?: string | null
          template_type?: string
          tenant_id?: string | null
          updated_at?: string | null
          variables?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_notification_templates_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string | null
          data: Json | null
          id: string
          is_read: boolean | null
          message: string | null
          read_at: string | null
          tenant_id: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          data?: Json | null
          id?: string
          is_read?: boolean | null
          message?: string | null
          read_at?: string | null
          tenant_id?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          data?: Json | null
          id?: string
          is_read?: boolean | null
          message?: string | null
          read_at?: string | null
          tenant_id?: string | null
          title?: string
          type?: string
          user_id?: string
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
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      offline_pack_downloads: {
        Row: {
          created_at: string | null
          device_info: Json | null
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
          device_info?: Json | null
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
          device_info?: Json | null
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
          {
            foreignKeyName: "offline_pack_downloads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      offline_packs: {
        Row: {
          created_at: string | null
          data: Json
          entity_ids: string[] | null
          expires_at: string | null
          id: string
          pack_type: string
          tenant_id: string
          updated_at: string | null
          user_id: string
          version: number | null
        }
        Insert: {
          created_at?: string | null
          data?: Json
          entity_ids?: string[] | null
          expires_at?: string | null
          id?: string
          pack_type: string
          tenant_id: string
          updated_at?: string | null
          user_id: string
          version?: number | null
        }
        Update: {
          created_at?: string | null
          data?: Json
          entity_ids?: string[] | null
          expires_at?: string | null
          id?: string
          pack_type?: string
          tenant_id?: string
          updated_at?: string | null
          user_id?: string
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_offline_packs_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      offline_sync_queue: {
        Row: {
          attempts: number | null
          created_at: string | null
          entity_id: string | null
          entity_type: string
          error_message: string | null
          id: string
          last_attempt_at: string | null
          operation: string
          payload: Json
          status: string | null
          synced_at: string | null
          tenant_id: string
          user_id: string
        }
        Insert: {
          attempts?: number | null
          created_at?: string | null
          entity_id?: string | null
          entity_type: string
          error_message?: string | null
          id?: string
          last_attempt_at?: string | null
          operation: string
          payload: Json
          status?: string | null
          synced_at?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          attempts?: number | null
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string
          error_message?: string | null
          id?: string
          last_attempt_at?: string | null
          operation?: string
          payload?: Json
          status?: string | null
          synced_at?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_offline_sync_queue_tenant_id"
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
          completed_steps: Json | null
          correlation_id: string | null
          created_at: string | null
          current_step: number | null
          id: string
          last_updated_at: string | null
          metadata: Json | null
          persona: string | null
          skipped_steps: Json | null
          started_at: string | null
          tenant_id: string | null
          total_steps: number | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          completed_at?: string | null
          completed_steps?: Json | null
          correlation_id?: string | null
          created_at?: string | null
          current_step?: number | null
          id?: string
          last_updated_at?: string | null
          metadata?: Json | null
          persona?: string | null
          skipped_steps?: Json | null
          started_at?: string | null
          tenant_id?: string | null
          total_steps?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          completed_steps?: Json | null
          correlation_id?: string | null
          created_at?: string | null
          current_step?: number | null
          id?: string
          last_updated_at?: string | null
          metadata?: Json | null
          persona?: string | null
          skipped_steps?: Json | null
          started_at?: string | null
          tenant_id?: string | null
          total_steps?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_onboarding_state_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      org_users: {
        Row: {
          id: string
          is_active: boolean | null
          joined_at: string | null
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Insert: {
          id?: string
          is_active?: boolean | null
          joined_at?: string | null
          organization_id: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Update: {
          id?: string
          is_active?: boolean | null
          joined_at?: string | null
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_org_users_organization_id"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_billing_contacts: {
        Row: {
          created_at: string | null
          email: string
          id: string
          is_primary: boolean | null
          name: string
          organization_id: string
          phone: string | null
        }
        Insert: {
          created_at?: string | null
          email: string
          id?: string
          is_primary?: boolean | null
          name: string
          organization_id: string
          phone?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          is_primary?: boolean | null
          name?: string
          organization_id?: string
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_organization_billing_contacts_organization_id"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_institutions: {
        Row: {
          id: string
          is_headquarters: boolean | null
          joined_at: string | null
          organization_id: string
          tenant_id: string
        }
        Insert: {
          id?: string
          is_headquarters?: boolean | null
          joined_at?: string | null
          organization_id: string
          tenant_id: string
        }
        Update: {
          id?: string
          is_headquarters?: boolean | null
          joined_at?: string | null
          organization_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_organization_institutions_organization_id"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_organization_institutions_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          country_code: string | null
          created_at: string | null
          currency: string | null
          id: string
          name: string
          settings: Json | null
          slug: string | null
          updated_at: string | null
        }
        Insert: {
          country_code?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          name: string
          settings?: Json | null
          slug?: string | null
          updated_at?: string | null
        }
        Update: {
          country_code?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          name?: string
          settings?: Json | null
          slug?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      otp_attempts: {
        Row: {
          attempt_type: string
          created_at: string | null
          id: string
          identifier: string
          ip_address: string | null
          success: boolean | null
        }
        Insert: {
          attempt_type: string
          created_at?: string | null
          id?: string
          identifier: string
          ip_address?: string | null
          success?: boolean | null
        }
        Update: {
          attempt_type?: string
          created_at?: string | null
          id?: string
          identifier?: string
          ip_address?: string | null
          success?: boolean | null
        }
        Relationships: []
      }
      otp_codes: {
        Row: {
          attempts: number | null
          code: string
          created_at: string | null
          expires_at: string
          id: string
          identifier: string
          purpose: string
          verified: boolean | null
        }
        Insert: {
          attempts?: number | null
          code: string
          created_at?: string | null
          expires_at: string
          id?: string
          identifier: string
          purpose: string
          verified?: boolean | null
        }
        Update: {
          attempts?: number | null
          code?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          identifier?: string
          purpose?: string
          verified?: boolean | null
        }
        Relationships: []
      }
      otp_verifications: {
        Row: {
          created_at: string | null
          expires_at: string | null
          id: string
          identifier: string
          metadata: Json | null
          verification_type: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          identifier: string
          metadata?: Json | null
          verification_type: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          identifier?: string
          metadata?: Json | null
          verification_type?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      parameter_catalog: {
        Row: {
          created_at: string | null
          data_type: string
          default_value: Json | null
          description: string | null
          id: string
          key: string
          max_value: number | null
          min_value: number | null
          name: string
          unit: string | null
        }
        Insert: {
          created_at?: string | null
          data_type?: string
          default_value?: Json | null
          description?: string | null
          id?: string
          key: string
          max_value?: number | null
          min_value?: number | null
          name: string
          unit?: string | null
        }
        Update: {
          created_at?: string | null
          data_type?: string
          default_value?: Json | null
          description?: string | null
          id?: string
          key?: string
          max_value?: number | null
          min_value?: number | null
          name?: string
          unit?: string | null
        }
        Relationships: []
      }
      parent_student_links: {
        Row: {
          created_at: string | null
          id: string
          is_primary: boolean | null
          parent_id: string
          relationship: string | null
          student_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          parent_id: string
          relationship?: string | null
          student_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          parent_id?: string
          relationship?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_parent_student_links_parent_id"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "parents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_parent_student_links_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_student_links_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "parents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_student_links_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_student_relationships: {
        Row: {
          created_at: string | null
          id: string
          is_primary: boolean | null
          parent_id: string
          relationship_type: string | null
          status: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          parent_id: string
          relationship_type?: string | null
          status?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          parent_id?: string
          relationship_type?: string | null
          status?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parent_student_relationships_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_student_relationships_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_student_relationships_tenant_id_fkey"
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
          status: string
          student_id: string | null
          subject_id: string | null
          subject_line: string | null
          teacher_id: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          last_message_at?: string | null
          parent_id: string
          status?: string
          student_id?: string | null
          subject_id?: string | null
          subject_line?: string | null
          teacher_id: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          last_message_at?: string | null
          parent_id?: string
          status?: string
          student_id?: string | null
          subject_id?: string | null
          subject_line?: string | null
          teacher_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_teacher_conversations_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_teacher_conversations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_teacher_conversations_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_teacher_conversations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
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
          student_id: string
          verification_code: string | null
          verified_at: string | null
        }
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          parent_id: string
          student_id: string
          verification_code?: string | null
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          id?: string
          parent_id?: string
          student_id?: string
          verification_code?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_parent_verifications_parent_id"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "parents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_parent_verifications_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      parental_consents: {
        Row: {
          consent_type: string
          created_at: string | null
          document_version: string
          granted: boolean
          granted_at: string | null
          id: string
          ip_address: string | null
          notes: string | null
          parent_id: string
          revoked_at: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
          user_agent: string | null
        }
        Insert: {
          consent_type: string
          created_at?: string | null
          document_version?: string
          granted?: boolean
          granted_at?: string | null
          id?: string
          ip_address?: string | null
          notes?: string | null
          parent_id: string
          revoked_at?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
          user_agent?: string | null
        }
        Update: {
          consent_type?: string
          created_at?: string | null
          document_version?: string
          granted?: boolean
          granted_at?: string | null
          id?: string
          ip_address?: string | null
          notes?: string | null
          parent_id?: string
          revoked_at?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
          user_agent?: string | null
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
      parents: {
        Row: {
          created_at: string | null
          employer: string | null
          id: string
          occupation: string | null
          profile_id: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          employer?: string | null
          id?: string
          occupation?: string | null
          profile_id?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          employer?: string | null
          id?: string
          occupation?: string | null
          profile_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_parents_profile_id"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_parents_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parents_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_gateway_settings: {
        Row: {
          created_at: string | null
          gateway_type: string
          id: string
          is_active: boolean | null
          is_primary: boolean | null
          settings: Json | null
          tenant_id: string
          test_mode: boolean | null
          updated_at: string | null
          webhook_secret: string | null
          webhook_url: string | null
        }
        Insert: {
          created_at?: string | null
          gateway_type: string
          id?: string
          is_active?: boolean | null
          is_primary?: boolean | null
          settings?: Json | null
          tenant_id: string
          test_mode?: boolean | null
          updated_at?: string | null
          webhook_secret?: string | null
          webhook_url?: string | null
        }
        Update: {
          created_at?: string | null
          gateway_type?: string
          id?: string
          is_active?: boolean | null
          is_primary?: boolean | null
          settings?: Json | null
          tenant_id?: string
          test_mode?: boolean | null
          updated_at?: string | null
          webhook_secret?: string | null
          webhook_url?: string | null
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
          config: Json
          created_at: string | null
          gateway_type: string
          id: string
          is_active: boolean | null
          is_test_mode: boolean | null
          name: string
          tenant_id: string | null
          updated_at: string | null
        }
        Insert: {
          config?: Json
          created_at?: string | null
          gateway_type: string
          id?: string
          is_active?: boolean | null
          is_test_mode?: boolean | null
          name: string
          tenant_id?: string | null
          updated_at?: string | null
        }
        Update: {
          config?: Json
          created_at?: string | null
          gateway_type?: string
          id?: string
          is_active?: boolean | null
          is_test_mode?: boolean | null
          name?: string
          tenant_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_payment_gateways_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_plans: {
        Row: {
          created_at: string | null
          frequency: string | null
          id: string
          installment_amount: number
          installments_paid: number | null
          invoice_id: string | null
          notes: string | null
          num_installments: number
          start_date: string
          status: string | null
          student_id: string
          tenant_id: string
          total_amount: number
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          frequency?: string | null
          id?: string
          installment_amount: number
          installments_paid?: number | null
          invoice_id?: string | null
          notes?: string | null
          num_installments: number
          start_date: string
          status?: string | null
          student_id: string
          tenant_id: string
          total_amount: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          frequency?: string | null
          id?: string
          installment_amount?: number
          installments_paid?: number | null
          invoice_id?: string | null
          notes?: string | null
          num_installments?: number
          start_date?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          total_amount?: number
          updated_at?: string | null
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
      payment_reconciliation: {
        Row: {
          actual_amount: number | null
          created_at: string | null
          discrepancy_notes: string | null
          expected_amount: number | null
          gateway_transaction_id: string | null
          gateway_type: string | null
          id: string
          payment_id: string | null
          reconciled_at: string | null
          status: string | null
          tenant_id: string
        }
        Insert: {
          actual_amount?: number | null
          created_at?: string | null
          discrepancy_notes?: string | null
          expected_amount?: number | null
          gateway_transaction_id?: string | null
          gateway_type?: string | null
          id?: string
          payment_id?: string | null
          reconciled_at?: string | null
          status?: string | null
          tenant_id: string
        }
        Update: {
          actual_amount?: number | null
          created_at?: string | null
          discrepancy_notes?: string | null
          expected_amount?: number | null
          gateway_transaction_id?: string | null
          gateway_type?: string | null
          id?: string
          payment_id?: string | null
          reconciled_at?: string | null
          status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_payment_reconciliation_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_schedules: {
        Row: {
          amount: number
          created_at: string | null
          due_date: string
          id: string
          installment_number: number | null
          invoice_id: string | null
          paid_amount: number | null
          status: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          amount: number
          created_at?: string | null
          due_date: string
          id?: string
          installment_number?: number | null
          invoice_id?: string | null
          paid_amount?: number | null
          status?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          due_date?: string
          id?: string
          installment_number?: number | null
          invoice_id?: string | null
          paid_amount?: number | null
          status?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_payment_schedules_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_payment_schedules_tenant_id"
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
          created_at: string | null
          currency: string | null
          gateway: string | null
          gateway_transaction_id: string | null
          id: string
          metadata: Json | null
          payment_id: string | null
          status: string
          tenant_id: string
          transaction_type: string
        }
        Insert: {
          amount: number
          created_at?: string | null
          currency?: string | null
          gateway?: string | null
          gateway_transaction_id?: string | null
          id?: string
          metadata?: Json | null
          payment_id?: string | null
          status: string
          tenant_id: string
          transaction_type: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          currency?: string | null
          gateway?: string | null
          gateway_transaction_id?: string | null
          id?: string
          metadata?: Json | null
          payment_id?: string | null
          status?: string
          tenant_id?: string
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_payment_transactions_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_webhooks: {
        Row: {
          created_at: string | null
          error_message: string | null
          event_type: string
          gateway: string
          id: string
          payload: Json
          processed: boolean | null
          processed_at: string | null
          tenant_id: string | null
        }
        Insert: {
          created_at?: string | null
          error_message?: string | null
          event_type: string
          gateway: string
          id?: string
          payload: Json
          processed?: boolean | null
          processed_at?: string | null
          tenant_id?: string | null
        }
        Update: {
          created_at?: string | null
          error_message?: string | null
          event_type?: string
          gateway?: string
          id?: string
          payload?: Json
          processed?: boolean | null
          processed_at?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_payment_webhooks_tenant_id"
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
          created_at: string | null
          id: string
          idempotency_key: string | null
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method_enum"] | null
          paid_at: string | null
          payment_reference: string | null
          phone_number: string | null
          receipt_number: string | null
          status: Database["public"]["Enums"]["payment_status"] | null
          tenant_id: string
          transaction_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string | null
          id?: string
          idempotency_key?: string | null
          invoice_id: string
          method?: Database["public"]["Enums"]["payment_method_enum"] | null
          paid_at?: string | null
          payment_reference?: string | null
          phone_number?: string | null
          receipt_number?: string | null
          status?: Database["public"]["Enums"]["payment_status"] | null
          tenant_id: string
          transaction_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string | null
          id?: string
          idempotency_key?: string | null
          invoice_id?: string
          method?: Database["public"]["Enums"]["payment_method_enum"] | null
          paid_at?: string | null
          payment_reference?: string | null
          phone_number?: string | null
          receipt_number?: string | null
          status?: Database["public"]["Enums"]["payment_status"] | null
          tenant_id?: string
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_payments_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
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
          created_at: string | null
          id: string
          metadata: Json | null
          metric_name: string
          metric_value: number | null
          tenant_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          metric_name: string
          metric_value?: number | null
          tenant_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          metric_name?: string
          metric_value?: number | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_performance_metrics_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "performance_metrics_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_builder_catalog: {
        Row: {
          base_price: number | null
          category: string
          created_at: string | null
          description: string | null
          feature_key: string
          feature_name: string
          id: string
          is_addon: boolean | null
        }
        Insert: {
          base_price?: number | null
          category: string
          created_at?: string | null
          description?: string | null
          feature_key: string
          feature_name: string
          id?: string
          is_addon?: boolean | null
        }
        Update: {
          base_price?: number | null
          category?: string
          created_at?: string | null
          description?: string | null
          feature_key?: string
          feature_name?: string
          id?: string
          is_addon?: boolean | null
        }
        Relationships: []
      }
      plan_catalog: {
        Row: {
          base_price: number | null
          code: string | null
          created_at: string | null
          description: string | null
          features: Json | null
          id: string
          is_active: boolean | null
          limits: Json | null
          name: string
          tier: Database["public"]["Enums"]["plan_tier"]
        }
        Insert: {
          base_price?: number | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          limits?: Json | null
          name: string
          tier: Database["public"]["Enums"]["plan_tier"]
        }
        Update: {
          base_price?: number | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          limits?: Json | null
          name?: string
          tier?: Database["public"]["Enums"]["plan_tier"]
        }
        Relationships: []
      }
      plan_definitions: {
        Row: {
          base_price: number | null
          billing_cycle: Database["public"]["Enums"]["billing_cycle"] | null
          code: string | null
          created_at: string | null
          description: string | null
          features: Json | null
          id: string
          is_active: boolean | null
          name: string
          tier: Database["public"]["Enums"]["plan_tier"]
          updated_at: string | null
        }
        Insert: {
          base_price?: number | null
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          name: string
          tier: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string | null
        }
        Update: {
          base_price?: number | null
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          name?: string
          tier?: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string | null
        }
        Relationships: []
      }
      plan_entitlements: {
        Row: {
          created_at: string | null
          feature_key: string
          id: string
          is_enabled: boolean | null
          limit_value: number | null
          plan_id: string
        }
        Insert: {
          created_at?: string | null
          feature_key: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          plan_id: string
        }
        Update: {
          created_at?: string | null
          feature_key?: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          plan_id?: string
        }
        Relationships: []
      }
      plan_features: {
        Row: {
          created_at: string | null
          feature_key: string
          feature_name: string | null
          id: string
          is_enabled: boolean | null
          limit_value: number | null
          plan_id: string
        }
        Insert: {
          created_at?: string | null
          feature_key: string
          feature_name?: string | null
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          plan_id: string
        }
        Update: {
          created_at?: string | null
          feature_key?: string
          feature_name?: string | null
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          plan_id?: string
        }
        Relationships: []
      }
      plan_instances: {
        Row: {
          cancelled_at: string | null
          created_at: string | null
          ends_at: string | null
          id: string
          plan_id: string
          started_at: string | null
          status: Database["public"]["Enums"]["subscription_status"] | null
          tenant_id: string
        }
        Insert: {
          cancelled_at?: string | null
          created_at?: string | null
          ends_at?: string | null
          id?: string
          plan_id: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"] | null
          tenant_id: string
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string | null
          ends_at?: string | null
          id?: string
          plan_id?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"] | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_plan_instances_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_templates: {
        Row: {
          base_plan_id: string | null
          created_at: string | null
          customizations: Json | null
          description: string | null
          features: Json
          id: string
          is_group_plan: boolean | null
          is_template: boolean | null
          name: string
          parameters: Json
          pricing: Json
          status: string
          tier: string | null
          updated_at: string | null
          version: number | null
        }
        Insert: {
          base_plan_id?: string | null
          created_at?: string | null
          customizations?: Json | null
          description?: string | null
          features?: Json
          id?: string
          is_group_plan?: boolean | null
          is_template?: boolean | null
          name: string
          parameters?: Json
          pricing?: Json
          status?: string
          tier?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Update: {
          base_plan_id?: string | null
          created_at?: string | null
          customizations?: Json | null
          description?: string | null
          features?: Json
          id?: string
          is_group_plan?: boolean | null
          is_template?: boolean | null
          name?: string
          parameters?: Json
          pricing?: Json
          status?: string
          tier?: string | null
          updated_at?: string | null
          version?: number | null
        }
        Relationships: []
      }
      platform_admins: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          user_id?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_public: boolean | null
          setting_key: string
          setting_value: Json | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          setting_key: string
          setting_value?: Json | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          setting_key?: string
          setting_value?: Json | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_template_distributions: {
        Row: {
          applied: boolean | null
          applied_at: string | null
          created_at: string | null
          distributed_by: string | null
          id: string
          template_id: string
          tenant_id: string
        }
        Insert: {
          applied?: boolean | null
          applied_at?: string | null
          created_at?: string | null
          distributed_by?: string | null
          id?: string
          template_id: string
          tenant_id: string
        }
        Update: {
          applied?: boolean | null
          applied_at?: string | null
          created_at?: string | null
          distributed_by?: string | null
          id?: string
          template_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "policy_template_distributions_distributed_by_fkey"
            columns: ["distributed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_template_distributions_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "policy_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_template_distributions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      policy_templates: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string | null
          organization_id: string | null
          policy_key: string | null
          policy_type: string | null
          policy_value: Json | null
          template_data: Json | null
          template_type: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string | null
          organization_id?: string | null
          policy_key?: string | null
          policy_type?: string | null
          policy_value?: Json | null
          template_data?: Json | null
          template_type?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string | null
          organization_id?: string | null
          policy_key?: string | null
          policy_type?: string | null
          policy_value?: Json | null
          template_data?: Json | null
          template_type?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "policy_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "policy_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      pricing_rules: {
        Row: {
          conditions: Json | null
          created_at: string | null
          discount_amount: number | null
          discount_percentage: number | null
          id: string
          is_active: boolean | null
          name: string
          priority: number | null
          rule_type: Database["public"]["Enums"]["pricing_rule_type"]
        }
        Insert: {
          conditions?: Json | null
          created_at?: string | null
          discount_amount?: number | null
          discount_percentage?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          priority?: number | null
          rule_type: Database["public"]["Enums"]["pricing_rule_type"]
        }
        Update: {
          conditions?: Json | null
          created_at?: string | null
          discount_amount?: number | null
          discount_percentage?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          priority?: number | null
          rule_type?: Database["public"]["Enums"]["pricing_rule_type"]
        }
        Relationships: []
      }
      pricing_tiers: {
        Row: {
          created_at: string | null
          id: string
          max_quantity: number | null
          min_quantity: number | null
          name: string
          price_per_unit: number
        }
        Insert: {
          created_at?: string | null
          id?: string
          max_quantity?: number | null
          min_quantity?: number | null
          name: string
          price_per_unit: number
        }
        Update: {
          created_at?: string | null
          id?: string
          max_quantity?: number | null
          min_quantity?: number | null
          name?: string
          price_per_unit?: number
        }
        Relationships: []
      }
      principal_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string | null
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          school_id: string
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
          school_id: string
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
          school_id?: string
          tenant_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_principal_invitations_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_principal_invitations_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      principal_transfer_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          current_principal_id: string
          id: string
          new_principal_email: string | null
          new_principal_id: string | null
          reason: string | null
          school_id: string
          status: Database["public"]["Enums"]["transfer_status"] | null
          tenant_id: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          current_principal_id: string
          id?: string
          new_principal_email?: string | null
          new_principal_id?: string | null
          reason?: string | null
          school_id: string
          status?: Database["public"]["Enums"]["transfer_status"] | null
          tenant_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          current_principal_id?: string
          id?: string
          new_principal_email?: string | null
          new_principal_id?: string | null
          reason?: string | null
          school_id?: string
          status?: Database["public"]["Enums"]["transfer_status"] | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_principal_transfer_requests_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_principal_transfer_requests_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          address: string | null
          archived_at: string | null
          avatar_url: string | null
          created_at: string | null
          date_of_birth: string | null
          email: string | null
          full_name: string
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
          address?: string | null
          archived_at?: string | null
          avatar_url?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          email?: string | null
          full_name: string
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
          address?: string | null
          archived_at?: string | null
          avatar_url?: string | null
          created_at?: string | null
          date_of_birth?: string | null
          email?: string | null
          full_name?: string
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
            foreignKeyName: "fk_profiles_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_profiles_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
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
      program_credit_requirements: {
        Row: {
          core_credits_required: number
          created_at: string | null
          elective_credits_required: number
          id: string
          max_duration_years: number | null
          min_gpa_required: number | null
          program_name: string
          school_type: string
          tenant_id: string
          total_credits_required: number
          updated_at: string | null
        }
        Insert: {
          core_credits_required: number
          created_at?: string | null
          elective_credits_required: number
          id?: string
          max_duration_years?: number | null
          min_gpa_required?: number | null
          program_name: string
          school_type: string
          tenant_id: string
          total_credits_required: number
          updated_at?: string | null
        }
        Update: {
          core_credits_required?: number
          created_at?: string | null
          elective_credits_required?: number
          id?: string
          max_duration_years?: number | null
          min_gpa_required?: number | null
          program_name?: string
          school_type?: string
          tenant_id?: string
          total_credits_required?: number
          updated_at?: string | null
        }
        Relationships: [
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
          code: string | null
          created_at: string | null
          description: string | null
          duration_years: number | null
          id: string
          is_active: boolean | null
          name: string
          program_type: string | null
          school_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          code?: string | null
          created_at?: string | null
          description?: string | null
          duration_years?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          program_type?: string | null
          school_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          code?: string | null
          created_at?: string | null
          description?: string | null
          duration_years?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          program_type?: string | null
          school_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_programs_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_programs_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pwa_installations: {
        Row: {
          created_at: string | null
          device_info: Json | null
          id: string
          install_source: string | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          device_info?: Json | null
          id?: string
          install_source?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          device_info?: Json | null
          id?: string
          install_source?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pwa_installations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pwa_installations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_configs: {
        Row: {
          created_at: string | null
          endpoint: string
          id: string
          is_active: boolean | null
          max_requests: number
          method: string | null
          window_seconds: number
        }
        Insert: {
          created_at?: string | null
          endpoint: string
          id?: string
          is_active?: boolean | null
          max_requests: number
          method?: string | null
          window_seconds: number
        }
        Update: {
          created_at?: string | null
          endpoint?: string
          id?: string
          is_active?: boolean | null
          max_requests?: number
          method?: string | null
          window_seconds?: number
        }
        Relationships: []
      }
      rate_limit_log: {
        Row: {
          blocked: boolean | null
          created_at: string | null
          endpoint: string
          id: string
          identifier: string
          request_count: number | null
          window_start: string
        }
        Insert: {
          blocked?: boolean | null
          created_at?: string | null
          endpoint: string
          id?: string
          identifier: string
          request_count?: number | null
          window_start: string
        }
        Update: {
          blocked?: boolean | null
          created_at?: string | null
          endpoint?: string
          id?: string
          identifier?: string
          request_count?: number | null
          window_start?: string
        }
        Relationships: []
      }
      rate_limit_usage: {
        Row: {
          count: number | null
          created_at: string | null
          endpoint: string
          id: string
          identifier: string
          window_end: string
          window_start: string
        }
        Insert: {
          count?: number | null
          created_at?: string | null
          endpoint: string
          id?: string
          identifier: string
          window_end: string
          window_start: string
        }
        Update: {
          count?: number | null
          created_at?: string | null
          endpoint?: string
          id?: string
          identifier?: string
          window_end?: string
          window_start?: string
        }
        Relationships: []
      }
      reauth_sessions: {
        Row: {
          created_at: string | null
          expires_at: string
          id: string
          purpose: string
          session_token: string
          user_id: string
          verified: boolean | null
          verified_at: string | null
        }
        Insert: {
          created_at?: string | null
          expires_at: string
          id?: string
          purpose: string
          session_token: string
          user_id: string
          verified?: boolean | null
          verified_at?: string | null
        }
        Update: {
          created_at?: string | null
          expires_at?: string
          id?: string
          purpose?: string
          session_token?: string
          user_id?: string
          verified?: boolean | null
          verified_at?: string | null
        }
        Relationships: []
      }
      receipt_templates: {
        Row: {
          created_at: string | null
          id: string
          is_default: boolean | null
          name: string
          template_html: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          template_html?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          template_html?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_receipt_templates_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      receipts: {
        Row: {
          amount: number
          created_at: string | null
          description: string | null
          id: string
          issued_at: string | null
          issued_by: string | null
          notes: string | null
          payer_name: string | null
          payer_phone: string | null
          payment_id: string
          payment_method: string | null
          receipt_number: string
          tenant_id: string
          void_reason: string | null
          voided: boolean | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          amount: number
          created_at?: string | null
          description?: string | null
          id?: string
          issued_at?: string | null
          issued_by?: string | null
          notes?: string | null
          payer_name?: string | null
          payer_phone?: string | null
          payment_id: string
          payment_method?: string | null
          receipt_number: string
          tenant_id: string
          void_reason?: string | null
          voided?: boolean | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string | null
          description?: string | null
          id?: string
          issued_at?: string | null
          issued_by?: string | null
          notes?: string | null
          payer_name?: string | null
          payer_phone?: string | null
          payment_id?: string
          payment_method?: string | null
          receipt_number?: string
          tenant_id?: string
          void_reason?: string | null
          voided?: boolean | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_receipts_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      reminder_schedule: {
        Row: {
          created_at: string | null
          entity_id: string
          entity_type: string
          id: string
          metadata: Json | null
          reminder_type: string
          scheduled_at: string
          sent_at: string | null
          status: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          entity_id: string
          entity_type: string
          id?: string
          metadata?: Json | null
          reminder_type: string
          scheduled_at: string
          sent_at?: string | null
          status?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          metadata?: Json | null
          reminder_type?: string
          scheduled_at?: string
          sent_at?: string | null
          status?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_reminder_schedule_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      report_templates: {
        Row: {
          columns: Json
          created_at: string | null
          created_by: string | null
          data_sources: string[]
          description: string | null
          export_formats: string[] | null
          filters: Json | null
          grouping: Json | null
          id: string
          is_public: boolean | null
          name: string
          report_type: string
          sorting: Json | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          columns?: Json
          created_at?: string | null
          created_by?: string | null
          data_sources?: string[]
          description?: string | null
          export_formats?: string[] | null
          filters?: Json | null
          grouping?: Json | null
          id?: string
          is_public?: boolean | null
          name: string
          report_type: string
          sorting?: Json | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          columns?: Json
          created_at?: string | null
          created_by?: string | null
          data_sources?: string[]
          description?: string | null
          export_formats?: string[] | null
          filters?: Json | null
          grouping?: Json | null
          id?: string
          is_public?: boolean | null
          name?: string
          report_type?: string
          sorting?: Json | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_templates_tenant_id_fkey"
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
          permission_type: string
          resource_id: string
          target_id: string | null
          target_type: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          permission_type: string
          resource_id: string
          target_id?: string | null
          target_type: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          permission_type?: string
          resource_id?: string
          target_id?: string | null
          target_type?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_permissions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_permissions_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "library_books"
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
          device_info: Json | null
          id: string
          ip_address: string | null
          resource_id: string
          tenant_id: string
          user_id: string
        }
        Insert: {
          action: string
          created_at?: string | null
          device_info?: Json | null
          id?: string
          ip_address?: string | null
          resource_id: string
          tenant_id: string
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string | null
          device_info?: Json | null
          id?: string
          ip_address?: string | null
          resource_id?: string
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_usage_log_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "library_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_usage_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_usage_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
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
          metrics: Json | null
          resolution_notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          risk_score_id: string | null
          severity: string
          status: string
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
          metrics?: Json | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          risk_score_id?: string | null
          severity: string
          status?: string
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
          metrics?: Json | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          risk_score_id?: string | null
          severity?: string
          status?: string
          student_id?: string
          tenant_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_alerts_acknowledged_by_fkey"
            columns: ["acknowledged_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_alerts_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_alerts_risk_score_id_fkey"
            columns: ["risk_score_id"]
            isOneToOne: false
            referencedRelation: "student_risk_scores"
            referencedColumns: ["id"]
          },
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
      risk_prediction_history: {
        Row: {
          actual_outcome: string | null
          confidence_score: number | null
          created_at: string | null
          features_used: Json
          id: string
          model_version: string | null
          predicted_risk_score: number
          prediction_date: string
          student_id: string
          tenant_id: string
        }
        Insert: {
          actual_outcome?: string | null
          confidence_score?: number | null
          created_at?: string | null
          features_used?: Json
          id?: string
          model_version?: string | null
          predicted_risk_score: number
          prediction_date: string
          student_id: string
          tenant_id: string
        }
        Update: {
          actual_outcome?: string | null
          confidence_score?: number | null
          created_at?: string | null
          features_used?: Json
          id?: string
          model_version?: string | null
          predicted_risk_score?: number
          prediction_date?: string
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "risk_prediction_history_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "risk_prediction_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      role_assignment_audit: {
        Row: {
          action: string
          created_at: string | null
          id: string
          metadata: Json | null
          new_role: string | null
          old_role: string | null
          performed_by: string | null
          reason: string | null
          tenant_id: string
          user_id: string
        }
        Insert: {
          action: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          new_role?: string | null
          old_role?: string | null
          performed_by?: string | null
          reason?: string | null
          tenant_id: string
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          new_role?: string | null
          old_role?: string | null
          performed_by?: string | null
          reason?: string | null
          tenant_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_assignment_audit_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_assignment_audit_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_assignment_audit_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      role_context: {
        Row: {
          created_at: string
          department_id: string | null
          effective_from: string
          effective_to: string | null
          id: string
          is_acting: boolean
          reports_to: string | null
          role: string
          tenant_id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          department_id?: string | null
          effective_from?: string
          effective_to?: string | null
          id?: string
          is_acting?: boolean
          reports_to?: string | null
          role: string
          tenant_id: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          department_id?: string | null
          effective_from?: string
          effective_to?: string | null
          id?: string
          is_acting?: boolean
          reports_to?: string | null
          role?: string
          tenant_id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_context_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_context_reports_to_fkey"
            columns: ["reports_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_context_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_context_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      role_descriptions: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          responsibilities: Json | null
          role: Database["public"]["Enums"]["app_role"]
          title: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          responsibilities?: Json | null
          role: Database["public"]["Enums"]["app_role"]
          title: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          responsibilities?: Json | null
          role?: Database["public"]["Enums"]["app_role"]
          title?: string
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          action: string
          conditions: Json | null
          created_at: string | null
          id: string
          resource: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Insert: {
          action: string
          conditions?: Json | null
          created_at?: string | null
          id?: string
          resource: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          action?: string
          conditions?: Json | null
          created_at?: string | null
          id?: string
          resource?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      route_stops: {
        Row: {
          address: string | null
          created_at: string | null
          dropoff_time: string | null
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          pickup_time: string | null
          route_id: string
          stop_order: number | null
          tenant_id: string
        }
        Insert: {
          address?: string | null
          created_at?: string | null
          dropoff_time?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          pickup_time?: string | null
          route_id: string
          stop_order?: number | null
          tenant_id: string
        }
        Update: {
          address?: string | null
          created_at?: string | null
          dropoff_time?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          pickup_time?: string | null
          route_id?: string
          stop_order?: number | null
          tenant_id?: string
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
          name: string
          points: number
          rubric_id: string
          sort_order: number | null
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
          points: number
          rubric_id: string
          sort_order?: number | null
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
          points?: number
          rubric_id?: string
          sort_order?: number | null
          tenant_id?: string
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
          points: number
          sort_order: number | null
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          criteria_id: string
          description?: string | null
          id?: string
          name: string
          points: number
          sort_order?: number | null
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          criteria_id?: string
          description?: string | null
          id?: string
          name?: string
          points?: number
          sort_order?: number | null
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
      schedule_slots: {
        Row: {
          class_section_id: string | null
          course_id: string | null
          created_at: string | null
          day_of_week: number
          effective_from: string | null
          effective_until: string | null
          end_time: string
          id: string
          is_recurring: boolean | null
          room: string | null
          start_time: string
          teacher_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          class_section_id?: string | null
          course_id?: string | null
          created_at?: string | null
          day_of_week: number
          effective_from?: string | null
          effective_until?: string | null
          end_time: string
          id?: string
          is_recurring?: boolean | null
          room?: string | null
          start_time: string
          teacher_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          class_section_id?: string | null
          course_id?: string | null
          created_at?: string | null
          day_of_week?: number
          effective_from?: string | null
          effective_until?: string | null
          end_time?: string
          id?: string
          is_recurring?: boolean | null
          room?: string | null
          start_time?: string
          teacher_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schedule_slots_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_slots_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_slots_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_slots_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      scholarships: {
        Row: {
          amount: number | null
          created_at: string | null
          description: string | null
          eligibility_criteria: Json | null
          id: string
          is_active: boolean | null
          max_recipients: number | null
          name: string
          percentage: number | null
          scholarship_type: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          amount?: number | null
          created_at?: string | null
          description?: string | null
          eligibility_criteria?: Json | null
          id?: string
          is_active?: boolean | null
          max_recipients?: number | null
          name: string
          percentage?: number | null
          scholarship_type?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string | null
          description?: string | null
          eligibility_criteria?: Json | null
          id?: string
          is_active?: boolean | null
          max_recipients?: number | null
          name?: string
          percentage?: number | null
          scholarship_type?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_scholarships_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          address: string | null
          code: string | null
          created_at: string | null
          email: string | null
          id: string
          is_active: boolean | null
          logo_url: string | null
          name: string
          phone: string | null
          settings: Json | null
          tenant_id: string
          type: string | null
          updated_at: string | null
        }
        Insert: {
          address?: string | null
          code?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          name: string
          phone?: string | null
          settings?: Json | null
          tenant_id: string
          type?: string | null
          updated_at?: string | null
        }
        Update: {
          address?: string | null
          code?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          name?: string
          phone?: string | null
          settings?: Json | null
          tenant_id?: string
          type?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_schools_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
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
      seasonal_risk_factors: {
        Row: {
          affected_indicators: string[] | null
          description: string | null
          factor_name: string
          id: string
          is_active: boolean | null
          month_end: number
          month_start: number
          risk_multiplier: number | null
          tenant_id: string
        }
        Insert: {
          affected_indicators?: string[] | null
          description?: string | null
          factor_name: string
          id?: string
          is_active?: boolean | null
          month_end: number
          month_start: number
          risk_multiplier?: number | null
          tenant_id: string
        }
        Update: {
          affected_indicators?: string[] | null
          description?: string | null
          factor_name?: string
          id?: string
          is_active?: boolean | null
          month_end?: number
          month_start?: number
          risk_multiplier?: number | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seasonal_risk_factors_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      security_audit_log: {
        Row: {
          action: string
          created_at: string | null
          id: string
          ip_address: string | null
          location: Json | null
          metadata: Json | null
          resource_id: string | null
          resource_type: string | null
          risk_level: string | null
          tenant_id: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string | null
          id?: string
          ip_address?: string | null
          location?: Json | null
          metadata?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          risk_level?: string | null
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          id?: string
          ip_address?: string | null
          location?: Json | null
          metadata?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          risk_level?: string | null
          tenant_id?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_security_audit_log_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      security_settings: {
        Row: {
          created_at: string | null
          id: string
          lockout_duration_minutes: number | null
          max_login_attempts: number | null
          mfa_required: boolean | null
          password_min_length: number | null
          password_require_lowercase: boolean | null
          password_require_numbers: boolean | null
          password_require_symbols: boolean | null
          password_require_uppercase: boolean | null
          session_timeout_minutes: number | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          lockout_duration_minutes?: number | null
          max_login_attempts?: number | null
          mfa_required?: boolean | null
          password_min_length?: number | null
          password_require_lowercase?: boolean | null
          password_require_numbers?: boolean | null
          password_require_symbols?: boolean | null
          password_require_uppercase?: boolean | null
          session_timeout_minutes?: number | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          lockout_duration_minutes?: number | null
          max_login_attempts?: number | null
          mfa_required?: boolean | null
          password_min_length?: number | null
          password_require_lowercase?: boolean | null
          password_require_numbers?: boolean | null
          password_require_symbols?: boolean | null
          password_require_uppercase?: boolean | null
          session_timeout_minutes?: number | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_security_settings_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sensitive_action_log: {
        Row: {
          action_type: string
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: unknown
          last_reauth_at: string
          metadata: Json | null
          reauth_method: string
          tenant_id: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          action_type: string
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: unknown
          last_reauth_at?: string
          metadata?: Json | null
          reauth_method?: string
          tenant_id: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: unknown
          last_reauth_at?: string
          metadata?: Json | null
          reauth_method?: string
          tenant_id?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sensitive_action_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensitive_action_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_intents: {
        Row: {
          completed_at: string | null
          country_code: string | null
          created_at: string | null
          email: string
          expires_at: string | null
          id: string
          intent_type: string | null
          metadata: Json | null
          phone: string | null
          school_name: string | null
          school_type: string | null
        }
        Insert: {
          completed_at?: string | null
          country_code?: string | null
          created_at?: string | null
          email: string
          expires_at?: string | null
          id?: string
          intent_type?: string | null
          metadata?: Json | null
          phone?: string | null
          school_name?: string | null
          school_type?: string | null
        }
        Update: {
          completed_at?: string | null
          country_code?: string | null
          created_at?: string | null
          email?: string
          expires_at?: string | null
          id?: string
          intent_type?: string | null
          metadata?: Json | null
          phone?: string | null
          school_name?: string | null
          school_type?: string | null
        }
        Relationships: []
      }
      sms_logs: {
        Row: {
          created_at: string | null
          error: string | null
          external_id: string | null
          id: string
          message: string | null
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
          message?: string | null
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
          message?: string | null
          phone_number?: string
          provider?: string | null
          status?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_logs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_settings: {
        Row: {
          api_key: string | null
          api_secret: string | null
          created_at: string | null
          id: string
          is_enabled: boolean | null
          provider: string | null
          sender_id: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          api_key?: string | null
          api_secret?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          provider?: string | null
          sender_id?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          api_key?: string | null
          api_secret?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          provider?: string | null
          sender_id?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_sms_settings_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sso_settings: {
        Row: {
          attribute_mapping: Json | null
          client_id: string | null
          client_secret: string | null
          created_at: string | null
          id: string
          is_enabled: boolean | null
          metadata_url: string | null
          provider: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          attribute_mapping?: Json | null
          client_id?: string | null
          client_secret?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          metadata_url?: string | null
          provider: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          attribute_mapping?: Json | null
          client_id?: string | null
          client_secret?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          metadata_url?: string | null
          provider?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_sso_settings_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff: {
        Row: {
          created_at: string | null
          department_id: string | null
          employee_number: string | null
          employment_type: string | null
          hire_date: string | null
          id: string
          job_title: string | null
          profile_id: string
          qualifications: Json | null
          school_id: string | null
          status: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          department_id?: string | null
          employee_number?: string | null
          employment_type?: string | null
          hire_date?: string | null
          id?: string
          job_title?: string | null
          profile_id: string
          qualifications?: Json | null
          school_id?: string | null
          status?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          department_id?: string | null
          employee_number?: string | null
          employment_type?: string | null
          hire_date?: string | null
          id?: string
          job_title?: string | null
          profile_id?: string
          qualifications?: Json | null
          school_id?: string | null
          status?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_staff_department_id"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_staff_profile_id"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_staff_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_staff_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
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
          {
            foreignKeyName: "staff_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_assignments: {
        Row: {
          class_section_id: string | null
          created_at: string
          effective_from: string
          effective_to: string | null
          id: string
          is_homeroom_teacher: boolean
          subject_code: string | null
          tenant_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          class_section_id?: string | null
          created_at?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          is_homeroom_teacher?: boolean
          subject_code?: string | null
          tenant_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          class_section_id?: string | null
          created_at?: string
          effective_from?: string
          effective_to?: string | null
          id?: string
          is_homeroom_teacher?: boolean
          subject_code?: string | null
          tenant_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_assignments_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_departments: {
        Row: {
          created_at: string | null
          department_id: string
          end_date: string | null
          id: string
          is_primary: boolean | null
          role_in_department: string | null
          staff_id: string
          start_date: string | null
        }
        Insert: {
          created_at?: string | null
          department_id: string
          end_date?: string | null
          id?: string
          is_primary?: boolean | null
          role_in_department?: string | null
          staff_id: string
          start_date?: string | null
        }
        Update: {
          created_at?: string | null
          department_id?: string
          end_date?: string | null
          id?: string
          is_primary?: boolean | null
          role_in_department?: string | null
          staff_id?: string
          start_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_staff_departments_department_id"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_documents: {
        Row: {
          created_at: string | null
          document_name: string
          document_type: string
          expiry_date: string | null
          file_size: number | null
          file_url: string
          id: string
          staff_id: string
          tenant_id: string
          verified: boolean | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          created_at?: string | null
          document_name: string
          document_type: string
          expiry_date?: string | null
          file_size?: number | null
          file_url: string
          id?: string
          staff_id: string
          tenant_id: string
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string | null
          document_name?: string
          document_type?: string
          expiry_date?: string | null
          file_size?: number | null
          file_url?: string
          id?: string
          staff_id?: string
          tenant_id?: string
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_staff_documents_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_qualifications: {
        Row: {
          certificate_url: string | null
          created_at: string | null
          end_date: string | null
          field_of_study: string | null
          grade: string | null
          id: string
          institution: string | null
          qualification_name: string
          qualification_type: string
          staff_id: string
          start_date: string | null
        }
        Insert: {
          certificate_url?: string | null
          created_at?: string | null
          end_date?: string | null
          field_of_study?: string | null
          grade?: string | null
          id?: string
          institution?: string | null
          qualification_name: string
          qualification_type: string
          staff_id: string
          start_date?: string | null
        }
        Update: {
          certificate_url?: string | null
          created_at?: string | null
          end_date?: string | null
          field_of_study?: string | null
          grade?: string | null
          id?: string
          institution?: string | null
          qualification_name?: string
          qualification_type?: string
          staff_id?: string
          start_date?: string | null
        }
        Relationships: []
      }
      stripe_settings: {
        Row: {
          created_at: string | null
          id: string
          is_enabled: boolean | null
          is_test_mode: boolean | null
          publishable_key: string | null
          secret_key: string | null
          tenant_id: string
          updated_at: string | null
          webhook_secret: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          is_test_mode?: boolean | null
          publishable_key?: string | null
          secret_key?: string | null
          tenant_id: string
          updated_at?: string | null
          webhook_secret?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          is_test_mode?: boolean | null
          publishable_key?: string | null
          secret_key?: string | null
          tenant_id?: string
          updated_at?: string | null
          webhook_secret?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_stripe_settings_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      stripe_webhook_events: {
        Row: {
          created_at: string | null
          error_message: string | null
          event_type: string
          id: string
          payload: Json
          processed: boolean | null
          processed_at: string | null
          stripe_event_id: string
          tenant_id: string | null
        }
        Insert: {
          created_at?: string | null
          error_message?: string | null
          event_type: string
          id?: string
          payload: Json
          processed?: boolean | null
          processed_at?: string | null
          stripe_event_id: string
          tenant_id?: string | null
        }
        Update: {
          created_at?: string | null
          error_message?: string | null
          event_type?: string
          id?: string
          payload?: Json
          processed?: boolean | null
          processed_at?: string | null
          stripe_event_id?: string
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_stripe_webhook_events_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_attendance_summary: {
        Row: {
          absent_days: number | null
          academic_year_id: string | null
          attendance_percentage: number | null
          created_at: string | null
          excused_days: number | null
          id: string
          late_days: number | null
          present_days: number | null
          student_id: string
          tenant_id: string
          term_id: string | null
          total_days: number | null
          updated_at: string | null
        }
        Insert: {
          absent_days?: number | null
          academic_year_id?: string | null
          attendance_percentage?: number | null
          created_at?: string | null
          excused_days?: number | null
          id?: string
          late_days?: number | null
          present_days?: number | null
          student_id: string
          tenant_id: string
          term_id?: string | null
          total_days?: number | null
          updated_at?: string | null
        }
        Update: {
          absent_days?: number | null
          academic_year_id?: string | null
          attendance_percentage?: number | null
          created_at?: string | null
          excused_days?: number | null
          id?: string
          late_days?: number | null
          present_days?: number | null
          student_id?: string
          tenant_id?: string
          term_id?: string | null
          total_days?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_student_attendance_summary_academic_year_id"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_student_attendance_summary_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_student_attendance_summary_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_student_attendance_summary_term_id"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_clubs: {
        Row: {
          club_id: string
          created_at: string | null
          id: string
          joined_at: string | null
          left_at: string | null
          role: string | null
          student_id: string
        }
        Insert: {
          club_id: string
          created_at?: string | null
          id?: string
          joined_at?: string | null
          left_at?: string | null
          role?: string | null
          student_id: string
        }
        Update: {
          club_id?: string
          created_at?: string | null
          id?: string
          joined_at?: string | null
          left_at?: string | null
          role?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_student_clubs_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_course_enrollments: {
        Row: {
          academic_year_id: string
          completed_at: string | null
          course_id: string
          created_at: string | null
          credits_attempted: number | null
          credits_earned: number | null
          enrolled_at: string | null
          enrollment_status: string
          grade_points: number | null
          id: string
          is_repeated: boolean | null
          letter_grade: string | null
          student_id: string
          tenant_id: string
          term_id: string
          updated_at: string | null
        }
        Insert: {
          academic_year_id: string
          completed_at?: string | null
          course_id: string
          created_at?: string | null
          credits_attempted?: number | null
          credits_earned?: number | null
          enrolled_at?: string | null
          enrollment_status?: string
          grade_points?: number | null
          id?: string
          is_repeated?: boolean | null
          letter_grade?: string | null
          student_id: string
          tenant_id: string
          term_id: string
          updated_at?: string | null
        }
        Update: {
          academic_year_id?: string
          completed_at?: string | null
          course_id?: string
          created_at?: string | null
          credits_attempted?: number | null
          credits_earned?: number | null
          enrolled_at?: string | null
          enrollment_status?: string
          grade_points?: number | null
          id?: string
          is_repeated?: boolean | null
          letter_grade?: string | null
          student_id?: string
          tenant_id?: string
          term_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_course_enrollments_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_course_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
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
          {
            foreignKeyName: "student_course_enrollments_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_documents: {
        Row: {
          created_at: string | null
          document_name: string
          document_type: string
          file_size: number | null
          file_url: string
          id: string
          student_id: string
          tenant_id: string
          verified: boolean | null
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          created_at?: string | null
          document_name: string
          document_type: string
          file_size?: number | null
          file_url: string
          id?: string
          student_id: string
          tenant_id: string
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string | null
          document_name?: string
          document_type?: string
          file_size?: number | null
          file_url?: string
          id?: string
          student_id?: string
          tenant_id?: string
          verified?: boolean | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_student_documents_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_student_documents_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_fees: {
        Row: {
          amount: number
          created_at: string | null
          discount_amount: number | null
          due_date: string | null
          fee_structure_id: string
          final_amount: number
          id: string
          status: string | null
          student_id: string
          tenant_id: string
          term_id: string | null
          updated_at: string | null
        }
        Insert: {
          amount: number
          created_at?: string | null
          discount_amount?: number | null
          due_date?: string | null
          fee_structure_id: string
          final_amount: number
          id?: string
          status?: string | null
          student_id: string
          tenant_id: string
          term_id?: string | null
          updated_at?: string | null
        }
        Update: {
          amount?: number
          created_at?: string | null
          discount_amount?: number | null
          due_date?: string | null
          fee_structure_id?: string
          final_amount?: number
          id?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          term_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_student_fees_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_student_fees_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_student_fees_term_id"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_gpa_records: {
        Row: {
          academic_standing: string | null
          academic_year_id: string | null
          calculated_at: string | null
          created_at: string | null
          credits_attempted: number
          credits_earned: number
          gpa: number
          gpa_type: string
          id: string
          quality_points: number
          student_id: string
          tenant_id: string
          term_id: string | null
        }
        Insert: {
          academic_standing?: string | null
          academic_year_id?: string | null
          calculated_at?: string | null
          created_at?: string | null
          credits_attempted: number
          credits_earned: number
          gpa: number
          gpa_type: string
          id?: string
          quality_points: number
          student_id: string
          tenant_id: string
          term_id?: string | null
        }
        Update: {
          academic_standing?: string | null
          academic_year_id?: string | null
          calculated_at?: string | null
          created_at?: string | null
          credits_attempted?: number
          credits_earned?: number
          gpa?: number
          gpa_type?: string
          id?: string
          quality_points?: number
          student_id?: string
          tenant_id?: string
          term_id?: string | null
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
          {
            foreignKeyName: "student_gpa_records_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_guardians: {
        Row: {
          can_pickup: boolean | null
          created_at: string | null
          guardian_id: string
          id: string
          is_emergency_contact: boolean | null
          is_primary: boolean | null
          relationship: string | null
          student_id: string
        }
        Insert: {
          can_pickup?: boolean | null
          created_at?: string | null
          guardian_id: string
          id?: string
          is_emergency_contact?: boolean | null
          is_primary?: boolean | null
          relationship?: string | null
          student_id: string
        }
        Update: {
          can_pickup?: boolean | null
          created_at?: string | null
          guardian_id?: string
          id?: string
          is_emergency_contact?: boolean | null
          is_primary?: boolean | null
          relationship?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_student_guardians_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_hostel: {
        Row: {
          academic_year_id: string | null
          check_in_date: string | null
          check_out_date: string | null
          created_at: string | null
          id: string
          room_id: string
          status: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          academic_year_id?: string | null
          check_in_date?: string | null
          check_out_date?: string | null
          created_at?: string | null
          id?: string
          room_id: string
          status?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          academic_year_id?: string | null
          check_in_date?: string | null
          check_out_date?: string | null
          created_at?: string | null
          id?: string
          room_id?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_student_hostel_academic_year_id"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_student_hostel_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_student_hostel_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_interventions: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string | null
          description: string | null
          follow_up_date: string | null
          id: string
          intervention_type: string
          outcome: string | null
          outcome_notes: string | null
          risk_alert_id: string | null
          started_at: string | null
          student_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          follow_up_date?: string | null
          id?: string
          intervention_type: string
          outcome?: string | null
          outcome_notes?: string | null
          risk_alert_id?: string | null
          started_at?: string | null
          student_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          follow_up_date?: string | null
          id?: string
          intervention_type?: string
          outcome?: string | null
          outcome_notes?: string | null
          risk_alert_id?: string | null
          started_at?: string | null
          student_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_interventions_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_interventions_risk_alert_id_fkey"
            columns: ["risk_alert_id"]
            isOneToOne: false
            referencedRelation: "risk_alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_interventions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_interventions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_pin_verification: {
        Row: {
          attempts: number | null
          created_at: string | null
          id: string
          last_verified_at: string | null
          locked_until: string | null
          pin_hash: string
          student_id: string
          updated_at: string | null
        }
        Insert: {
          attempts?: number | null
          created_at?: string | null
          id?: string
          last_verified_at?: string | null
          locked_until?: string | null
          pin_hash: string
          student_id: string
          updated_at?: string | null
        }
        Update: {
          attempts?: number | null
          created_at?: string | null
          id?: string
          last_verified_at?: string | null
          locked_until?: string | null
          pin_hash?: string
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_student_pin_verification_student_id"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_risk_scores: {
        Row: {
          academic_year_id: string | null
          assignment_risk: number | null
          attendance_risk: number | null
          behavior_risk: number | null
          calculated_at: string | null
          created_at: string | null
          grade_risk: number | null
          id: string
          metrics: Json | null
          overall_risk_score: number | null
          risk_level: string | null
          student_id: string
          tenant_id: string
          term_id: string | null
          updated_at: string | null
        }
        Insert: {
          academic_year_id?: string | null
          assignment_risk?: number | null
          attendance_risk?: number | null
          behavior_risk?: number | null
          calculated_at?: string | null
          created_at?: string | null
          grade_risk?: number | null
          id?: string
          metrics?: Json | null
          overall_risk_score?: number | null
          risk_level?: string | null
          student_id: string
          tenant_id: string
          term_id?: string | null
          updated_at?: string | null
        }
        Update: {
          academic_year_id?: string | null
          assignment_risk?: number | null
          attendance_risk?: number | null
          behavior_risk?: number | null
          calculated_at?: string | null
          created_at?: string | null
          grade_risk?: number | null
          id?: string
          metrics?: Json | null
          overall_risk_score?: number | null
          risk_level?: string | null
          student_id?: string
          tenant_id?: string
          term_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_risk_scores_academic_year_id_fkey"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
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
          {
            foreignKeyName: "student_risk_scores_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_scholarships: {
        Row: {
          academic_year_id: string | null
          amount: number | null
          awarded_at: string | null
          created_at: string | null
          id: string
          percentage: number | null
          revoked_at: string | null
          scholarship_id: string
          status: string | null
          student_id: string
          tenant_id: string
        }
        Insert: {
          academic_year_id?: string | null
          amount?: number | null
          awarded_at?: string | null
          created_at?: string | null
          id?: string
          percentage?: number | null
          revoked_at?: string | null
          scholarship_id: string
          status?: string | null
          student_id: string
          tenant_id: string
        }
        Update: {
          academic_year_id?: string | null
          amount?: number | null
          awarded_at?: string | null
          created_at?: string | null
          id?: string
          percentage?: number | null
          revoked_at?: string | null
          scholarship_id?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_student_scholarships_academic_year_id"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_student_scholarships_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_student_scholarships_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      student_subject_enrollment: {
        Row: {
          change_reason: string | null
          changed_by: string | null
          created_at: string
          enrolled_at: string
          id: string
          locked: boolean
          optional_group_id: string | null
          student_id: string
          subject_catalog_id: string | null
          subject_code: string | null
          tenant_id: string
          updated_at: string
          withdrawn_at: string | null
        }
        Insert: {
          change_reason?: string | null
          changed_by?: string | null
          created_at?: string
          enrolled_at?: string
          id?: string
          locked?: boolean
          optional_group_id?: string | null
          student_id: string
          subject_catalog_id?: string | null
          subject_code?: string | null
          tenant_id: string
          updated_at?: string
          withdrawn_at?: string | null
        }
        Update: {
          change_reason?: string | null
          changed_by?: string | null
          created_at?: string
          enrolled_at?: string
          id?: string
          locked?: boolean
          optional_group_id?: string | null
          student_id?: string
          subject_catalog_id?: string | null
          subject_code?: string | null
          tenant_id?: string
          updated_at?: string
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_subject_enrollment_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_enrollment_optional_group_id_fkey"
            columns: ["optional_group_id"]
            isOneToOne: false
            referencedRelation: "subject_option_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_enrollment_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_enrollment_subject_catalog_id_fkey"
            columns: ["subject_catalog_id"]
            isOneToOne: false
            referencedRelation: "subject_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_subject_enrollment_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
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
          status: Database["public"]["Enums"]["transfer_status"] | null
          student_id: string
          tenant_id: string
          to_school_id: string | null
          transfer_date: string | null
          transfer_type: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          from_school_id?: string | null
          id?: string
          reason?: string | null
          status?: Database["public"]["Enums"]["transfer_status"] | null
          student_id: string
          tenant_id: string
          to_school_id?: string | null
          transfer_date?: string | null
          transfer_type: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          from_school_id?: string | null
          id?: string
          reason?: string | null
          status?: Database["public"]["Enums"]["transfer_status"] | null
          student_id?: string
          tenant_id?: string
          to_school_id?: string | null
          transfer_date?: string | null
          transfer_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_student_transfers_student_id"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_student_transfers_tenant_id"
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
          start_date: string | null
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
          start_date?: string | null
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
          start_date?: string | null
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
      students: {
        Row: {
          admission_date: string | null
          admission_number: string
          class_section_id: string | null
          created_at: string | null
          emergency_contact: string | null
          guardian_email: string | null
          guardian_name: string | null
          guardian_phone: string | null
          guardian_relationship: string | null
          id: string
          medical_info: string | null
          profile_id: string | null
          school_id: string | null
          status: Database["public"]["Enums"]["student_status"] | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          admission_date?: string | null
          admission_number: string
          class_section_id?: string | null
          created_at?: string | null
          emergency_contact?: string | null
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          guardian_relationship?: string | null
          id?: string
          medical_info?: string | null
          profile_id?: string | null
          school_id?: string | null
          status?: Database["public"]["Enums"]["student_status"] | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          admission_date?: string | null
          admission_number?: string
          class_section_id?: string | null
          created_at?: string | null
          emergency_contact?: string | null
          guardian_email?: string | null
          guardian_name?: string | null
          guardian_phone?: string | null
          guardian_relationship?: string | null
          id?: string
          medical_info?: string | null
          profile_id?: string | null
          school_id?: string | null
          status?: Database["public"]["Enums"]["student_status"] | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_students_class_section_id"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_students_profile_id"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_students_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_students_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "students_class_section_id_fkey"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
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
          {
            foreignKeyName: "students_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subject_catalog: {
        Row: {
          applicable_levels: string[] | null
          created_at: string | null
          credits: number | null
          department_id: string | null
          description: string | null
          id: string
          is_core: boolean | null
          name: string
          optional_group_id: string | null
          subject_code: string
          tenant_id: string
          updated_at: string | null
          weighting: number | null
        }
        Insert: {
          applicable_levels?: string[] | null
          created_at?: string | null
          credits?: number | null
          department_id?: string | null
          description?: string | null
          id?: string
          is_core?: boolean | null
          name: string
          optional_group_id?: string | null
          subject_code: string
          tenant_id: string
          updated_at?: string | null
          weighting?: number | null
        }
        Update: {
          applicable_levels?: string[] | null
          created_at?: string | null
          credits?: number | null
          department_id?: string | null
          description?: string | null
          id?: string
          is_core?: boolean | null
          name?: string
          optional_group_id?: string | null
          subject_code?: string
          tenant_id?: string
          updated_at?: string | null
          weighting?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_subject_catalog_option_group"
            columns: ["optional_group_id"]
            isOneToOne: false
            referencedRelation: "subject_option_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_catalog_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subject_catalog_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subject_option_groups: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          max_selections: number | null
          min_selections: number | null
          name: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          max_selections?: number | null
          min_selections?: number | null
          name: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          max_selections?: number | null
          min_selections?: number | null
          name?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subject_option_groups_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_files: {
        Row: {
          created_at: string | null
          file_name: string
          file_size: number | null
          file_type: string | null
          file_url: string | null
          id: string
          storage_path: string
          submission_id: string
          tenant_id: string
          uploaded_by: string | null
        }
        Insert: {
          created_at?: string | null
          file_name: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          storage_path: string
          submission_id: string
          tenant_id: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string | null
          file_url?: string | null
          id?: string
          storage_path?: string
          submission_id?: string
          tenant_id?: string
          uploaded_by?: string | null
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
          {
            foreignKeyName: "submission_files_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_rubric_scores: {
        Row: {
          created_at: string | null
          criteria_id: string
          feedback: string | null
          id: string
          level_id: string | null
          points_awarded: number
          submission_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          criteria_id: string
          feedback?: string | null
          id?: string
          level_id?: string | null
          points_awarded: number
          submission_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          criteria_id?: string
          feedback?: string | null
          id?: string
          level_id?: string | null
          points_awarded?: number
          submission_id?: string
          tenant_id?: string
          updated_at?: string | null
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
          addon_key: string
          created_at: string | null
          id: string
          is_active: boolean | null
          quantity: number | null
          subscription_id: string
          total_price: number | null
          unit_price: number | null
          updated_at: string | null
        }
        Insert: {
          addon_key: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          quantity?: number | null
          subscription_id: string
          total_price?: number | null
          unit_price?: number | null
          updated_at?: string | null
        }
        Update: {
          addon_key?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          quantity?: number | null
          subscription_id?: string
          total_price?: number | null
          unit_price?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      subscription_assignments: {
        Row: {
          assigned_at: string | null
          created_at: string | null
          id: string
          school_id: string | null
          subscription_id: string
          tenant_id: string
          unassigned_at: string | null
        }
        Insert: {
          assigned_at?: string | null
          created_at?: string | null
          id?: string
          school_id?: string | null
          subscription_id: string
          tenant_id: string
          unassigned_at?: string | null
        }
        Update: {
          assigned_at?: string | null
          created_at?: string | null
          id?: string
          school_id?: string | null
          subscription_id?: string
          tenant_id?: string
          unassigned_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_subscription_assignments_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_subscription_assignments_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_invoices: {
        Row: {
          amount: number
          created_at: string | null
          currency: string | null
          due_date: string | null
          id: string
          invoice_number: string | null
          organization_id: string | null
          paid_at: string | null
          period_end: string | null
          period_start: string | null
          status: string | null
          subscription_id: string
        }
        Insert: {
          amount: number
          created_at?: string | null
          currency?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          organization_id?: string | null
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          status?: string | null
          subscription_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          currency?: string | null
          due_date?: string | null
          id?: string
          invoice_number?: string | null
          organization_id?: string | null
          paid_at?: string | null
          period_end?: string | null
          period_start?: string | null
          status?: string | null
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_subscription_invoices_organization_id"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_line_items: {
        Row: {
          created_at: string | null
          description: string
          id: string
          quantity: number | null
          subscription_invoice_id: string
          total_price: number
          unit_price: number
        }
        Insert: {
          created_at?: string | null
          description: string
          id?: string
          quantity?: number | null
          subscription_invoice_id: string
          total_price: number
          unit_price: number
        }
        Update: {
          created_at?: string | null
          description?: string
          id?: string
          quantity?: number | null
          subscription_invoice_id?: string
          total_price?: number
          unit_price?: number
        }
        Relationships: []
      }
      subscription_payments: {
        Row: {
          amount: number
          created_at: string | null
          currency: string | null
          id: string
          paid_at: string | null
          payment_method: string | null
          status: string | null
          subscription_invoice_id: string
          transaction_id: string | null
        }
        Insert: {
          amount: number
          created_at?: string | null
          currency?: string | null
          id?: string
          paid_at?: string | null
          payment_method?: string | null
          status?: string | null
          subscription_invoice_id: string
          transaction_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string | null
          currency?: string | null
          id?: string
          paid_at?: string | null
          payment_method?: string | null
          status?: string | null
          subscription_invoice_id?: string
          transaction_id?: string | null
        }
        Relationships: []
      }
      subscription_plans: {
        Row: {
          base_price: number
          billing_cycle: Database["public"]["Enums"]["billing_cycle"] | null
          code: string | null
          created_at: string | null
          description: string | null
          features: Json | null
          id: string
          is_active: boolean | null
          limits: Json | null
          name: string
          tier: Database["public"]["Enums"]["plan_tier"]
          updated_at: string | null
        }
        Insert: {
          base_price?: number
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          limits?: Json | null
          name: string
          tier?: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string | null
        }
        Update: {
          base_price?: number
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          code?: string | null
          created_at?: string | null
          description?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          limits?: Json | null
          name?: string
          tier?: Database["public"]["Enums"]["plan_tier"]
          updated_at?: string | null
        }
        Relationships: []
      }
      substitute_assignments: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          class_id: string | null
          created_at: string | null
          end_date: string
          id: string
          notify_parents: boolean | null
          notify_students: boolean | null
          original_teacher_id: string
          reason: string | null
          start_date: string
          status: string
          subject_id: string | null
          substitute_teacher_id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          class_id?: string | null
          created_at?: string | null
          end_date: string
          id?: string
          notify_parents?: boolean | null
          notify_students?: boolean | null
          original_teacher_id: string
          reason?: string | null
          start_date: string
          status?: string
          subject_id?: string | null
          substitute_teacher_id: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          class_id?: string | null
          created_at?: string | null
          end_date?: string
          id?: string
          notify_parents?: boolean | null
          notify_students?: boolean | null
          original_teacher_id?: string
          reason?: string | null
          start_date?: string
          status?: string
          subject_id?: string | null
          substitute_teacher_id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "substitute_assignments_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "substitute_assignments_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "substitute_assignments_original_teacher_id_fkey"
            columns: ["original_teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "substitute_assignments_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "substitute_assignments_substitute_teacher_id_fkey"
            columns: ["substitute_teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "substitute_assignments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      supported_locales: {
        Row: {
          code: string
          created_at: string | null
          direction: string | null
          id: string
          is_active: boolean | null
          name: string
          native_name: string | null
        }
        Insert: {
          code: string
          created_at?: string | null
          direction?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          native_name?: string | null
        }
        Update: {
          code?: string
          created_at?: string | null
          direction?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          native_name?: string | null
        }
        Relationships: []
      }
      system_health_metrics: {
        Row: {
          created_at: string | null
          id: string
          metadata: Json | null
          metric_name: string
          metric_value: number | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          metric_name: string
          metric_value?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          metadata?: Json | null
          metric_name?: string
          metric_value?: number | null
        }
        Relationships: []
      }
      system_metrics: {
        Row: {
          created_at: string | null
          id: string
          metric_name: string
          metric_unit: string | null
          metric_value: number | null
          tags: Json | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          metric_name: string
          metric_unit?: string | null
          metric_value?: number | null
          tags?: Json | null
        }
        Update: {
          created_at?: string | null
          id?: string
          metric_name?: string
          metric_unit?: string | null
          metric_value?: number | null
          tags?: Json | null
        }
        Relationships: []
      }
      system_notifications: {
        Row: {
          created_at: string | null
          ends_at: string | null
          id: string
          is_active: boolean | null
          message: string | null
          starts_at: string | null
          target_audience: string | null
          title: string
          type: string | null
        }
        Insert: {
          created_at?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean | null
          message?: string | null
          starts_at?: string | null
          target_audience?: string | null
          title: string
          type?: string | null
        }
        Update: {
          created_at?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean | null
          message?: string | null
          starts_at?: string | null
          target_audience?: string | null
          title?: string
          type?: string | null
        }
        Relationships: []
      }
      system_settings: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_public: boolean | null
          key: string
          updated_at: string | null
          value: Json | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          key: string
          updated_at?: string | null
          value?: Json | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          key?: string
          updated_at?: string | null
          value?: Json | null
        }
        Relationships: []
      }
      tenant_addons: {
        Row: {
          activated_at: string | null
          addon_key: string
          deactivated_at: string | null
          id: string
          is_active: boolean | null
          monthly_price: number | null
          quantity: number | null
          tenant_id: string
        }
        Insert: {
          activated_at?: string | null
          addon_key: string
          deactivated_at?: string | null
          id?: string
          is_active?: boolean | null
          monthly_price?: number | null
          quantity?: number | null
          tenant_id: string
        }
        Update: {
          activated_at?: string | null
          addon_key?: string
          deactivated_at?: string | null
          id?: string
          is_active?: boolean | null
          monthly_price?: number | null
          quantity?: number | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_tenant_addons_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_config: {
        Row: {
          config_key: string
          config_value: Json | null
          created_at: string | null
          id: string
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          config_key: string
          config_value?: Json | null
          created_at?: string | null
          id?: string
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          config_key?: string
          config_value?: Json | null
          created_at?: string | null
          id?: string
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_tenant_config_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_feature_flags: {
        Row: {
          created_at: string | null
          feature_key: string
          id: string
          is_enabled: boolean | null
          limit_value: number | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          feature_key: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          feature_key?: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_tenant_feature_flags_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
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
          created_by: string | null
          expires_at: string | null
          feature_key: string
          id: string
          is_enabled: boolean | null
          limit_value: number | null
          override_reason: string | null
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          feature_key: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          override_reason?: string | null
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          feature_key?: string
          id?: string
          is_enabled?: boolean | null
          limit_value?: number | null
          override_reason?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_tenant_feature_overrides_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_plans: {
        Row: {
          created_at: string | null
          custom_features: Json | null
          ends_at: string | null
          id: string
          plan_id: string
          started_at: string | null
          status: Database["public"]["Enums"]["subscription_status"] | null
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          custom_features?: Json | null
          ends_at?: string | null
          id?: string
          plan_id: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"] | null
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          custom_features?: Json | null
          ends_at?: string | null
          id?: string
          plan_id?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"] | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_tenant_plans_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_settings: {
        Row: {
          branding_settings: Json | null
          created_at: string | null
          id: string
          notification_settings: Json | null
          security_settings: Json | null
          session_settings: Json | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          branding_settings?: Json | null
          created_at?: string | null
          id?: string
          notification_settings?: Json | null
          security_settings?: Json | null
          session_settings?: Json | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          branding_settings?: Json | null
          created_at?: string | null
          id?: string
          notification_settings?: Json | null
          security_settings?: Json | null
          session_settings?: Json | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_subscription: {
        Row: {
          billing_cycle: Database["public"]["Enums"]["billing_cycle"] | null
          cancelled_at: string | null
          created_at: string | null
          current_period_end: string | null
          current_period_start: string | null
          id: string
          plan_id: string
          status: Database["public"]["Enums"]["subscription_status"] | null
          tenant_id: string
          trial_ends_at: string | null
          updated_at: string | null
        }
        Insert: {
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          cancelled_at?: string | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_id: string
          status?: Database["public"]["Enums"]["subscription_status"] | null
          tenant_id: string
          trial_ends_at?: string | null
          updated_at?: string | null
        }
        Update: {
          billing_cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          cancelled_at?: string | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          plan_id?: string
          status?: Database["public"]["Enums"]["subscription_status"] | null
          tenant_id?: string
          trial_ends_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_tenant_subscription_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_usage: {
        Row: {
          current_usage: number | null
          feature_key: string
          id: string
          period_start: string | null
          tenant_id: string
          updated_at: string | null
          usage_limit: number | null
        }
        Insert: {
          current_usage?: number | null
          feature_key: string
          id?: string
          period_start?: string | null
          tenant_id: string
          updated_at?: string | null
          usage_limit?: number | null
        }
        Update: {
          current_usage?: number | null
          feature_key?: string
          id?: string
          period_start?: string | null
          tenant_id?: string
          updated_at?: string | null
          usage_limit?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tenant_usage_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          communication_sandbox_mode: boolean | null
          country_code: string | null
          country_preset_id: string | null
          created_at: string | null
          currency: string | null
          id: string
          institution_level:
            | Database["public"]["Enums"]["institution_level"]
            | null
          is_active: boolean | null
          name: string
          organization_id: string | null
          sandbox_approved_at: string | null
          sandbox_approved_by: string | null
          settings: Json | null
          slug: string | null
          tier: Database["public"]["Enums"]["tenant_tier"] | null
          updated_at: string | null
        }
        Insert: {
          communication_sandbox_mode?: boolean | null
          country_code?: string | null
          country_preset_id?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          institution_level?:
            | Database["public"]["Enums"]["institution_level"]
            | null
          is_active?: boolean | null
          name: string
          organization_id?: string | null
          sandbox_approved_at?: string | null
          sandbox_approved_by?: string | null
          settings?: Json | null
          slug?: string | null
          tier?: Database["public"]["Enums"]["tenant_tier"] | null
          updated_at?: string | null
        }
        Update: {
          communication_sandbox_mode?: boolean | null
          country_code?: string | null
          country_preset_id?: string | null
          created_at?: string | null
          currency?: string | null
          id?: string
          institution_level?:
            | Database["public"]["Enums"]["institution_level"]
            | null
          is_active?: boolean | null
          name?: string
          organization_id?: string | null
          sandbox_approved_at?: string | null
          sandbox_approved_by?: string | null
          settings?: Json | null
          slug?: string | null
          tier?: Database["public"]["Enums"]["tenant_tier"] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_tenants_organization_id"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenants_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants_registry: {
        Row: {
          created_at: string | null
          custom_domain: string | null
          dns_verified: boolean | null
          id: string
          is_active: boolean | null
          ssl_provisioned: boolean | null
          subdomain: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          custom_domain?: string | null
          dns_verified?: boolean | null
          id?: string
          is_active?: boolean | null
          ssl_provisioned?: boolean | null
          subdomain?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          custom_domain?: string | null
          dns_verified?: boolean | null
          id?: string
          is_active?: boolean | null
          ssl_provisioned?: boolean | null
          subdomain?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tenants_registry_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      terms: {
        Row: {
          academic_year_id: string
          created_at: string | null
          end_date: string
          id: string
          is_current: boolean | null
          name: string
          start_date: string
          tenant_id: string
          term_number: number | null
        }
        Insert: {
          academic_year_id: string
          created_at?: string | null
          end_date: string
          id?: string
          is_current?: boolean | null
          name: string
          start_date: string
          tenant_id: string
          term_number?: number | null
        }
        Update: {
          academic_year_id?: string
          created_at?: string | null
          end_date?: string
          id?: string
          is_current?: boolean | null
          name?: string
          start_date?: string
          tenant_id?: string
          term_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_terms_academic_year_id"
            columns: ["academic_year_id"]
            isOneToOne: false
            referencedRelation: "academic_years"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_terms_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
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
      timetable_conflicts: {
        Row: {
          conflict_type: string
          created_at: string | null
          day_of_week: number | null
          description: string
          detected_at: string | null
          end_time: string | null
          id: string
          resolution_notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          room_id: string | null
          severity: string
          start_time: string | null
          status: string
          teacher_id: string | null
          tenant_id: string
          timetable_entry_1_id: string | null
          timetable_entry_2_id: string | null
        }
        Insert: {
          conflict_type: string
          created_at?: string | null
          day_of_week?: number | null
          description: string
          detected_at?: string | null
          end_time?: string | null
          id?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          room_id?: string | null
          severity?: string
          start_time?: string | null
          status?: string
          teacher_id?: string | null
          tenant_id: string
          timetable_entry_1_id?: string | null
          timetable_entry_2_id?: string | null
        }
        Update: {
          conflict_type?: string
          created_at?: string | null
          day_of_week?: number | null
          description?: string
          detected_at?: string | null
          end_time?: string | null
          id?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          room_id?: string | null
          severity?: string
          start_time?: string | null
          status?: string
          teacher_id?: string | null
          tenant_id?: string
          timetable_entry_1_id?: string | null
          timetable_entry_2_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "timetable_conflicts_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_conflicts_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timetable_conflicts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_slots: {
        Row: {
          class_section_id: string | null
          course_id: string | null
          created_at: string | null
          day_of_week: number
          end_time: string
          id: string
          period_number: number
          room: string | null
          start_time: string
          teacher_id: string | null
          template_id: string | null
          tenant_id: string
        }
        Insert: {
          class_section_id?: string | null
          course_id?: string | null
          created_at?: string | null
          day_of_week: number
          end_time: string
          id?: string
          period_number: number
          room?: string | null
          start_time: string
          teacher_id?: string | null
          template_id?: string | null
          tenant_id: string
        }
        Update: {
          class_section_id?: string | null
          course_id?: string | null
          created_at?: string | null
          day_of_week?: number
          end_time?: string
          id?: string
          period_number?: number
          room?: string | null
          start_time?: string
          teacher_id?: string | null
          template_id?: string | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_timetable_slots_class_section_id"
            columns: ["class_section_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_timetable_slots_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      timetable_templates: {
        Row: {
          created_at: string | null
          days_per_week: number | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          periods_per_day: number | null
          school_id: string | null
          template_data: Json
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          days_per_week?: number | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          periods_per_day?: number | null
          school_id?: string | null
          template_data?: Json
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          days_per_week?: number | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          periods_per_day?: number | null
          school_id?: string | null
          template_data?: Json
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_timetable_templates_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_timetable_templates_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      transcript_requests: {
        Row: {
          copies_requested: number | null
          created_at: string | null
          delivered_at: string | null
          delivery_method: string | null
          fee_amount: number | null
          fee_paid: boolean | null
          id: string
          processed_at: string | null
          purpose: string | null
          recipient_address: string | null
          recipient_name: string | null
          requested_by: string
          status: string | null
          student_id: string
          tenant_id: string
          transcript_type: string
          updated_at: string | null
        }
        Insert: {
          copies_requested?: number | null
          created_at?: string | null
          delivered_at?: string | null
          delivery_method?: string | null
          fee_amount?: number | null
          fee_paid?: boolean | null
          id?: string
          processed_at?: string | null
          purpose?: string | null
          recipient_address?: string | null
          recipient_name?: string | null
          requested_by: string
          status?: string | null
          student_id: string
          tenant_id: string
          transcript_type: string
          updated_at?: string | null
        }
        Update: {
          copies_requested?: number | null
          created_at?: string | null
          delivered_at?: string | null
          delivery_method?: string | null
          fee_amount?: number | null
          fee_paid?: boolean | null
          id?: string
          processed_at?: string | null
          purpose?: string | null
          recipient_address?: string | null
          recipient_name?: string | null
          requested_by?: string
          status?: string | null
          student_id?: string
          tenant_id?: string
          transcript_type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transcript_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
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
      translations: {
        Row: {
          created_at: string | null
          id: string
          is_custom: boolean | null
          key: string
          locale: string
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
          locale: string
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
          locale?: string
          namespace?: string
          tenant_id?: string | null
          updated_at?: string | null
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_translations_tenant_id"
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
          conductor_name: string | null
          conductor_phone: string | null
          created_at: string | null
          current_passengers: number | null
          description: string | null
          driver_name: string | null
          driver_phone: string | null
          id: string
          is_active: boolean | null
          monthly_fee: number | null
          name: string
          tenant_id: string
          updated_at: string | null
          vehicle_number: string | null
        }
        Insert: {
          capacity?: number | null
          conductor_name?: string | null
          conductor_phone?: string | null
          created_at?: string | null
          current_passengers?: number | null
          description?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          id?: string
          is_active?: boolean | null
          monthly_fee?: number | null
          name: string
          tenant_id: string
          updated_at?: string | null
          vehicle_number?: string | null
        }
        Update: {
          capacity?: number | null
          conductor_name?: string | null
          conductor_phone?: string | null
          created_at?: string | null
          current_passengers?: number | null
          description?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          id?: string
          is_active?: boolean | null
          monthly_fee?: number | null
          name?: string
          tenant_id?: string
          updated_at?: string | null
          vehicle_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_routes_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      upgrade_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          current_plan_id: string | null
          id: string
          notes: string | null
          requested_by: string | null
          requested_plan_id: string
          status: Database["public"]["Enums"]["request_status"] | null
          tenant_id: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          current_plan_id?: string | null
          id?: string
          notes?: string | null
          requested_by?: string | null
          requested_plan_id: string
          status?: Database["public"]["Enums"]["request_status"] | null
          tenant_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          current_plan_id?: string | null
          id?: string
          notes?: string | null
          requested_by?: string | null
          requested_plan_id?: string
          status?: Database["public"]["Enums"]["request_status"] | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_upgrade_requests_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_counters: {
        Row: {
          counter_key: string
          counter_value: number | null
          created_at: string | null
          id: string
          period_end: string | null
          period_start: string | null
          tenant_id: string
          updated_at: string | null
        }
        Insert: {
          counter_key: string
          counter_value?: number | null
          created_at?: string | null
          id?: string
          period_end?: string | null
          period_start?: string | null
          tenant_id: string
          updated_at?: string | null
        }
        Update: {
          counter_key?: string
          counter_value?: number | null
          created_at?: string | null
          id?: string
          period_end?: string | null
          period_start?: string | null
          tenant_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_usage_counters_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_events: {
        Row: {
          created_at: string | null
          event_type: string
          id: string
          metadata: Json | null
          quantity: number | null
          resource_id: string | null
          resource_type: string | null
          tenant_id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          event_type: string
          id?: string
          metadata?: Json | null
          quantity?: number | null
          resource_id?: string | null
          resource_type?: string | null
          tenant_id: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          event_type?: string
          id?: string
          metadata?: Json | null
          quantity?: number | null
          resource_id?: string | null
          resource_type?: string | null
          tenant_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_usage_events_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_snapshots_daily: {
        Row: {
          created_at: string | null
          id: string
          metrics: Json
          snapshot_date: string
          tenant_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          metrics?: Json
          snapshot_date: string
          tenant_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          metrics?: Json
          snapshot_date?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_usage_snapshots_daily_tenant_id"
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
          enabled: boolean | null
          id: string
          secret: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          backup_codes?: string[] | null
          created_at?: string | null
          enabled?: boolean | null
          id?: string
          secret?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          backup_codes?: string[] | null
          created_at?: string | null
          enabled?: boolean | null
          id?: string
          secret?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_accessibility_preferences: {
        Row: {
          created_at: string | null
          dark_mode_style: string | null
          focus_indicators: boolean | null
          high_contrast: boolean | null
          id: string
          keyboard_navigation: boolean | null
          large_text: boolean | null
          reduce_motion: boolean | null
          screen_reader_mode: boolean | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          dark_mode_style?: string | null
          focus_indicators?: boolean | null
          high_contrast?: boolean | null
          id?: string
          keyboard_navigation?: boolean | null
          large_text?: boolean | null
          reduce_motion?: boolean | null
          screen_reader_mode?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          dark_mode_style?: string | null
          focus_indicators?: boolean | null
          high_contrast?: boolean | null
          id?: string
          keyboard_navigation?: boolean | null
          large_text?: boolean | null
          reduce_motion?: boolean | null
          screen_reader_mode?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_identity: {
        Row: {
          canonical_username: string | null
          created_at: string | null
          id: string
          last_reauth_at: string | null
          user_id: string
          username: string | null
        }
        Insert: {
          canonical_username?: string | null
          created_at?: string | null
          id?: string
          last_reauth_at?: string | null
          user_id: string
          username?: string | null
        }
        Update: {
          canonical_username?: string | null
          created_at?: string | null
          id?: string
          last_reauth_at?: string | null
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      user_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string | null
          email: string
          expires_at: string | null
          full_name: string | null
          id: string
          invited_by: string | null
          metadata: Json | null
          role: string
          school_id: string | null
          status: string | null
          tenant_id: string
          token: string | null
          updated_at: string | null
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string | null
          email: string
          expires_at?: string | null
          full_name?: string | null
          id?: string
          invited_by?: string | null
          metadata?: Json | null
          role: string
          school_id?: string | null
          status?: string | null
          tenant_id: string
          token?: string | null
          updated_at?: string | null
        }
        Update: {
          accepted_at?: string | null
          created_at?: string | null
          email?: string
          expires_at?: string | null
          full_name?: string | null
          id?: string
          invited_by?: string | null
          metadata?: Json | null
          role?: string
          school_id?: string | null
          status?: string | null
          tenant_id?: string
          token?: string | null
          updated_at?: string | null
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
            foreignKeyName: "user_invitations_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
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
          email: string | null
          expires_at: string
          id: string
          invitation_token: string
          invited_by: string | null
          metadata: Json | null
          phone: string | null
          role: string
          status: string
          temp_password_hash: string | null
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
          email?: string | null
          expires_at: string
          id?: string
          invitation_token: string
          invited_by?: string | null
          metadata?: Json | null
          phone?: string | null
          role: string
          status?: string
          temp_password_hash?: string | null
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
          email?: string | null
          expires_at?: string
          id?: string
          invitation_token?: string
          invited_by?: string | null
          metadata?: Json | null
          phone?: string | null
          role?: string
          status?: string
          temp_password_hash?: string | null
          tenant_id?: string
          tenant_note?: string | null
          updated_at?: string
          username?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_invitations_v2_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "class_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_invitations_v2_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "departments"
            referencedColumns: ["id"]
          },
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
          created_at: string | null
          date_format: string | null
          id: string
          locale: string | null
          number_format: string | null
          time_format: string | null
          timezone: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          date_format?: string | null
          id?: string
          locale?: string | null
          number_format?: string | null
          time_format?: string | null
          timezone?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          date_format?: string | null
          id?: string
          locale?: string | null
          number_format?: string | null
          time_format?: string | null
          timezone?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_mfa: {
        Row: {
          backup_codes: string[] | null
          created_at: string | null
          id: string
          is_enabled: boolean | null
          last_used_at: string | null
          method: string
          secret: string | null
          user_id: string
          verified_at: string | null
        }
        Insert: {
          backup_codes?: string[] | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          last_used_at?: string | null
          method: string
          secret?: string | null
          user_id: string
          verified_at?: string | null
        }
        Update: {
          backup_codes?: string[] | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          last_used_at?: string | null
          method?: string
          secret?: string | null
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          school_id: string | null
          tenant_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          school_id?: string | null
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          school_id?: string | null
          tenant_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_user_roles_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_user_roles_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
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
        ]
      }
      user_schools: {
        Row: {
          created_at: string | null
          id: string
          is_primary: boolean | null
          school_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_user_schools_school_id"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      user_security_settings: {
        Row: {
          backup_codes: string[] | null
          created_at: string | null
          id: string
          login_notifications: boolean | null
          password_last_changed: string | null
          recovery_email: string | null
          recovery_phone: string | null
          session_timeout_minutes: number | null
          tenant_id: string
          two_factor_enabled: boolean | null
          two_factor_method: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          backup_codes?: string[] | null
          created_at?: string | null
          id?: string
          login_notifications?: boolean | null
          password_last_changed?: string | null
          recovery_email?: string | null
          recovery_phone?: string | null
          session_timeout_minutes?: number | null
          tenant_id: string
          two_factor_enabled?: boolean | null
          two_factor_method?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          backup_codes?: string[] | null
          created_at?: string | null
          id?: string
          login_notifications?: boolean | null
          password_last_changed?: string | null
          recovery_email?: string | null
          recovery_phone?: string | null
          session_timeout_minutes?: number | null
          tenant_id?: string
          two_factor_enabled?: boolean | null
          two_factor_method?: string | null
          updated_at?: string | null
          user_id?: string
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
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_sessions: {
        Row: {
          created_at: string | null
          device_info: Json | null
          expires_at: string
          id: string
          last_activity_at: string | null
          revoked_at: string | null
          started_at: string | null
          tenant_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_info?: Json | null
          expires_at: string
          id?: string
          last_activity_at?: string | null
          revoked_at?: string | null
          started_at?: string | null
          tenant_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_info?: Json | null
          expires_at?: string
          id?: string
          last_activity_at?: string | null
          revoked_at?: string | null
          started_at?: string | null
          tenant_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_user_sessions_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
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
          canonical_username: string
          created_at: string | null
          id: string
          user_id: string
          username: string
        }
        Insert: {
          canonical_username: string
          created_at?: string | null
          id?: string
          user_id: string
          username: string
        }
        Update: {
          canonical_username?: string
          created_at?: string | null
          id?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
      webauthn_challenges: {
        Row: {
          challenge: string
          created_at: string | null
          expires_at: string
          id: string
          temp_challenge: boolean | null
          type: string
          user_id: string | null
        }
        Insert: {
          challenge: string
          created_at?: string | null
          expires_at: string
          id?: string
          temp_challenge?: boolean | null
          type: string
          user_id?: string | null
        }
        Update: {
          challenge?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          temp_challenge?: boolean | null
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "webauthn_challenges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      webauthn_credentials: {
        Row: {
          counter: number | null
          created_at: string | null
          credential_id: string
          id: string
          last_used_at: string | null
          name: string | null
          public_key: string
          user_id: string
        }
        Insert: {
          counter?: number | null
          created_at?: string | null
          credential_id: string
          id?: string
          last_used_at?: string | null
          name?: string | null
          public_key: string
          user_id: string
        }
        Update: {
          counter?: number | null
          created_at?: string | null
          credential_id?: string
          id?: string
          last_used_at?: string | null
          name?: string | null
          public_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webauthn_credentials_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_deliveries: {
        Row: {
          attempts: number | null
          created_at: string | null
          delivered_at: string | null
          event_type: string
          id: string
          next_retry_at: string | null
          payload: Json
          response_body: string | null
          response_status: number | null
          status: string
          webhook_endpoint_id: string
        }
        Insert: {
          attempts?: number | null
          created_at?: string | null
          delivered_at?: string | null
          event_type: string
          id?: string
          next_retry_at?: string | null
          payload: Json
          response_body?: string | null
          response_status?: number | null
          status?: string
          webhook_endpoint_id: string
        }
        Update: {
          attempts?: number | null
          created_at?: string | null
          delivered_at?: string | null
          event_type?: string
          id?: string
          next_retry_at?: string | null
          payload?: Json
          response_body?: string | null
          response_status?: number | null
          status?: string
          webhook_endpoint_id?: string
        }
        Relationships: []
      }
      webhook_endpoints: {
        Row: {
          created_at: string | null
          description: string | null
          events: string[]
          id: string
          is_active: boolean | null
          secret: string | null
          tenant_id: string
          updated_at: string | null
          url: string
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          events?: string[]
          id?: string
          is_active?: boolean | null
          secret?: string | null
          tenant_id: string
          updated_at?: string | null
          url: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          events?: string[]
          id?: string
          is_active?: boolean | null
          secret?: string | null
          tenant_id?: string
          updated_at?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_webhook_endpoints_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_logs: {
        Row: {
          event_id: string | null
          event_type: string
          id: string
          payload: Json | null
          processed_at: string | null
          provider: string
          status: string | null
        }
        Insert: {
          event_id?: string | null
          event_type: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          provider: string
          status?: string | null
        }
        Update: {
          event_id?: string | null
          event_type?: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          provider?: string
          status?: string | null
        }
        Relationships: []
      }
      whatsapp_settings: {
        Row: {
          access_token: string | null
          business_account_id: string | null
          created_at: string | null
          id: string
          is_enabled: boolean | null
          phone_number_id: string | null
          tenant_id: string
          updated_at: string | null
          webhook_verify_token: string | null
        }
        Insert: {
          access_token?: string | null
          business_account_id?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          phone_number_id?: string | null
          tenant_id: string
          updated_at?: string | null
          webhook_verify_token?: string | null
        }
        Update: {
          access_token?: string | null
          business_account_id?: string | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          phone_number_id?: string | null
          tenant_id?: string
          updated_at?: string | null
          webhook_verify_token?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_whatsapp_settings_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: true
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
          status: string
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
          status?: string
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
          status?: string
          tenant_id?: string
          trigger_data?: Json | null
          workflow_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_workflow_executions_tenant_id"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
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
      assign_hod: {
        Args: {
          p_department_id: string
          p_new_hod_id: string
          p_reason?: string
        }
        Returns: Json
      }
      auto_enroll_core_subjects: {
        Args: { p_class_section_id: string; p_student_id: string }
        Returns: Json
      }
      calculate_ml_risk_features: {
        Args: { p_student_id: string }
        Returns: Json
      }
      calculate_rubric_score: {
        Args: { p_submission_id: string }
        Returns: number
      }
      calculate_student_gpa: {
        Args: { p_gpa_type?: string; p_student_id: string; p_term_id?: string }
        Returns: {
          academic_standing: string
          credits_attempted: number
          credits_earned: number
          gpa: number
          quality_points: number
        }[]
      }
      calculate_student_risk_score: {
        Args: { p_student_id: string; p_term_id?: string }
        Returns: string
      }
      check_and_increment_quota_atomic: {
        Args: {
          p_counter_key: string
          p_increment?: number
          p_tenant_id: string
        }
        Returns: Json
      }
      check_function_exists: {
        Args: { p_function_name: string }
        Returns: boolean
      }
      check_quota_available: {
        Args: {
          p_counter_key: string
          p_increment?: number
          p_tenant_id: string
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
      compute_mean_scores:
        | {
            Args: { p_class_section_id?: string; p_exam_id: string }
            Returns: Json
          }
        | { Args: { p_term_id: string }; Returns: undefined }
      create_api_key: {
        Args: { p_name: string; p_scopes?: string[] }
        Returns: Json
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
      create_staff_member_atomic: {
        Args: {
          p_department_id?: string
          p_email: string
          p_full_name: string
          p_hire_date?: string
          p_phone?: string
          p_role?: string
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
      create_student_with_profile:
        | {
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
              p_medical_info?: string
              p_phone: string
            }
            Returns: {
              profile_id: string
              student_id: string
            }[]
          }
        | {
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
              p_medical_info?: string
              p_phone: string
            }
            Returns: {
              profile_id: string
              student_id: string
            }[]
          }
      current_tenant_id: { Args: never; Returns: string }
      decrement_route_passengers: {
        Args: { p_route_id: string }
        Returns: undefined
      }
      detect_attendance_patterns: {
        Args: { p_student_id: string }
        Returns: number
      }
      detect_timetable_conflicts: {
        Args: { p_tenant_id: string }
        Returns: number
      }
      generate_receipt_number: {
        Args: { p_tenant_id: string }
        Returns: string
      }
      get_class_subjects: {
        Args: { p_class_section_id: string }
        Returns: {
          is_core: boolean
          subject_code: string
          subject_id: string
          subject_name: string
        }[]
      }
      get_current_class: {
        Args: { p_student_id: string }
        Returns: {
          academic_year_id: string
          class_name: string
          class_section_id: string
          enrolled_at: string
          grade_level: string
        }[]
      }
      get_effective_roles: {
        Args: { p_user_id: string }
        Returns: {
          department_id: string
          role: string
          school_id: string
          tenant_id: string
        }[]
      }
      get_event_attendees: {
        Args: { p_event_id: string }
        Returns: {
          email: string
          full_name: string
          phone: string
          user_id: string
        }[]
      }
      get_network_analytics: {
        Args: { p_organization_id: string }
        Returns: Json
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
      get_pending_assignment_reminders: {
        Args: never
        Returns: {
          assignment_id: string
          assignment_title: string
          message_template: string
          parent_profile_id: string
          reminder_type: Database["public"]["Enums"]["assignment_reminder_type"]
          rule_id: string
          send_to_parents: boolean
          send_to_students: boolean
          student_id: string
          student_name: string
          student_profile_id: string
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
      get_student_assignment_status: {
        Args: { p_assignment_id: string; p_student_id: string }
        Returns: Json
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
      grade_submission: {
        Args: {
          p_feedback?: string
          p_grade?: string
          p_return_to_student?: boolean
          p_score: number
          p_submission_id: string
        }
        Returns: Json
      }
      grade_to_points: { Args: { letter_grade: string }; Returns: number }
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
      increment_pack_downloads: {
        Args: { pack_id: string }
        Returns: undefined
      }
      increment_resource_download: {
        Args: { p_resource_id: string }
        Returns: undefined
      }
      increment_route_passengers: {
        Args: { p_route_id: string }
        Returns: undefined
      }
      increment_usage_counter: {
        Args: {
          p_counter_key: string
          p_increment?: number
          p_tenant_id: string
        }
        Returns: Json
      }
      initialize_communication_permissions: {
        Args: { p_tenant_id: string }
        Returns: undefined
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
      is_email_whitelisted: {
        Args: { p_email: string; p_user_type: string }
        Returns: Json
      }
      is_homeroom_teacher: {
        Args: { p_class_section_id: string; p_user_id: string }
        Returns: boolean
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
      is_platform_admin: { Args: never; Returns: boolean }
      lookup_user_by_username: {
        Args: { p_username: string }
        Returns: {
          email: string
          tenant_id: string
          user_id: string
        }[]
      }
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
      predict_student_risk_ml: {
        Args: { p_student_id: string }
        Returns: {
          confidence: number
          recommended_interventions: string[]
          risk_factors: string[]
          risk_score: number
        }[]
      }
      process_fee_reminders: { Args: never; Returns: Json }
      record_payment_atomic: {
        Args: {
          p_amount: number
          p_idempotency_key?: string
          p_invoice_id: string
          p_payment_method: string
          p_payment_reference: string
          p_phone_number?: string
          p_tenant_id?: string
          p_transaction_id?: string
        }
        Returns: Json
      }
      release_import_lock: {
        Args: { p_entity_type: string; p_tenant_id: string; p_user_id: string }
        Returns: boolean
      }
      revoke_all_other_sessions: {
        Args: { p_current_session_id: string; p_user_id: string }
        Returns: number
      }
      revoke_user_session: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: boolean
      }
      setup_school_admin: {
        Args: {
          p_country?: string
          p_curriculum?: string
          p_school_name: string
          p_school_type?: string
          p_user_id: string
        }
        Returns: Json
      }
      submit_assignment: {
        Args: {
          p_assignment_id: string
          p_notes?: string
          p_student_id: string
          p_text_content?: string
        }
        Returns: Json
      }
      track_usage: {
        Args: {
          p_feature_key: string
          p_increment?: number
          p_tenant_id: string
        }
        Returns: Json
      }
      update_whatsapp_delivery_status: {
        Args: {
          p_error_message?: string
          p_external_message_id: string
          p_status: string
        }
        Returns: boolean
      }
      username_exists: { Args: { p_username: string }; Returns: boolean }
      validate_option_group_selections: {
        Args: { p_selections: Json; p_student_id: string }
        Returns: Json
      }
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
        Args: { p_receipt_number: string; p_tenant_id?: string }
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
      verify_username_password: {
        Args: { p_password_hash: string; p_username: string }
        Returns: {
          email: string
          user_id: string
          verified: boolean
        }[]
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
      assignment_reminder_type:
        | "before_due"
        | "after_due"
        | "not_started"
        | "in_progress"
      assignment_status: "draft" | "published" | "closed" | "archived"
      assignment_type:
        | "homework"
        | "classwork"
        | "project"
        | "essay"
        | "presentation"
        | "lab_report"
        | "other"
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
      submission_status:
        | "not_started"
        | "in_progress"
        | "submitted"
        | "late"
        | "graded"
        | "returned"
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
  graphql_public: {
    Enums: {},
  },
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
      assignment_reminder_type: [
        "before_due",
        "after_due",
        "not_started",
        "in_progress",
      ],
      assignment_status: ["draft", "published", "closed", "archived"],
      assignment_type: [
        "homework",
        "classwork",
        "project",
        "essay",
        "presentation",
        "lab_report",
        "other",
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
      submission_status: [
        "not_started",
        "in_progress",
        "submitted",
        "late",
        "graded",
        "returned",
      ],
      subscription_status: ["active", "cancelled", "suspended", "trial"],
      tenant_tier: ["free", "silver", "gold", "platinum", "diamond", "custom"],
      transfer_status: ["PENDING", "APPROVED", "REJECTED", "CANCELLED"],
    },
  },
} as const
