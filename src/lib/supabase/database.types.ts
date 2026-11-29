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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      access_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          email: string
          full_name: string
          requested_role: Database["public"]["Enums"]["staff_role"] | null
          status: string
          user_id: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email: string
          full_name: string
          requested_role?: Database["public"]["Enums"]["staff_role"] | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          email?: string
          full_name?: string
          requested_role?: Database["public"]["Enums"]["staff_role"] | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "access_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      account_transfers: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          from_account: number
          id: string
          note: string | null
          to_account: number
          transferred_on: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          from_account: number
          id?: string
          note?: string | null
          to_account: number
          transferred_on?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          from_account?: number
          id?: string
          note?: string | null
          to_account?: number
          transferred_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_transfers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_transfers_from_account_fkey"
            columns: ["from_account"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_transfers_from_account_fkey"
            columns: ["from_account"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_transfers_to_account_fkey"
            columns: ["to_account"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_transfers_to_account_fkey"
            columns: ["to_account"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      admissions: {
        Row: {
          admitted_at: string
          admitted_by: string | null
          attending_doctor: string | null
          bed_id: number
          discharge_outcome: string | null
          discharge_summary: string | null
          discharged_at: string | null
          discharged_by: string | null
          id: string
          invoice_id: string | null
          number: string
          patient_id: string
          reason: string
          status: string
        }
        Insert: {
          admitted_at?: string
          admitted_by?: string | null
          attending_doctor?: string | null
          bed_id: number
          discharge_outcome?: string | null
          discharge_summary?: string | null
          discharged_at?: string | null
          discharged_by?: string | null
          id?: string
          invoice_id?: string | null
          number?: string
          patient_id: string
          reason: string
          status?: string
        }
        Update: {
          admitted_at?: string
          admitted_by?: string | null
          attending_doctor?: string | null
          bed_id?: number
          discharge_outcome?: string | null
          discharge_summary?: string | null
          discharged_at?: string | null
          discharged_by?: string | null
          id?: string
          invoice_id?: string | null
          number?: string
          patient_id?: string
          reason?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "admissions_admitted_by_fkey"
            columns: ["admitted_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_bed_id_fkey"
            columns: ["bed_id"]
            isOneToOne: false
            referencedRelation: "beds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_discharged_by_fkey"
            columns: ["discharged_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoice_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admissions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor: string | null
          at: string
          changes: Json | null
          id: number
          record_id: string
          table_name: string
        }
        Insert: {
          action: string
          actor?: string | null
          at?: string
          changes?: Json | null
          id?: never
          record_id: string
          table_name: string
        }
        Update: {
          action?: string
          actor?: string | null
          at?: string
          changes?: Json | null
          id?: never
          record_id?: string
          table_name?: string
        }
        Relationships: []
      }
      bed_stays: {
        Row: {
          admission_id: string
          bed_id: number
          ended_at: string | null
          id: string
          started_at: string
        }
        Insert: {
          admission_id: string
          bed_id: number
          ended_at?: string | null
          id?: string
          started_at?: string
        }
        Update: {
          admission_id?: string
          bed_id?: number
          ended_at?: string | null
          id?: string
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bed_stays_admission_id_fkey"
            columns: ["admission_id"]
            isOneToOne: false
            referencedRelation: "admissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bed_stays_bed_id_fkey"
            columns: ["bed_id"]
            isOneToOne: false
            referencedRelation: "beds"
            referencedColumns: ["id"]
          },
        ]
      }
      beds: {
        Row: {
          active: boolean
          id: number
          label: string
          ward_id: number
        }
        Insert: {
          active?: boolean
          id?: never
          label: string
          ward_id: number
        }
        Update: {
          active?: boolean
          id?: never
          label?: string
          ward_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "beds_ward_id_fkey"
            columns: ["ward_id"]
            isOneToOne: false
            referencedRelation: "wards"
            referencedColumns: ["id"]
          },
        ]
      }
      consultations: {
        Row: {
          bp_diastolic: number | null
          bp_systolic: number | null
          closed_at: string | null
          complaint: string
          created_at: string
          diagnosis: string | null
          diagnosis_code: string | null
          doctor_id: string | null
          examination: string | null
          follow_up_date: string | null
          height_cm: number | null
          history: string | null
          id: string
          invoice_id: string | null
          number: string
          patient_id: string
          plan: string | null
          pulse: number | null
          resp_rate: number | null
          spo2: number | null
          status: string
          temperature: number | null
          updated_at: string
          weight_kg: number | null
        }
        Insert: {
          bp_diastolic?: number | null
          bp_systolic?: number | null
          closed_at?: string | null
          complaint: string
          created_at?: string
          diagnosis?: string | null
          diagnosis_code?: string | null
          doctor_id?: string | null
          examination?: string | null
          follow_up_date?: string | null
          height_cm?: number | null
          history?: string | null
          id?: string
          invoice_id?: string | null
          number?: string
          patient_id: string
          plan?: string | null
          pulse?: number | null
          resp_rate?: number | null
          spo2?: number | null
          status?: string
          temperature?: number | null
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          bp_diastolic?: number | null
          bp_systolic?: number | null
          closed_at?: string | null
          complaint?: string
          created_at?: string
          diagnosis?: string | null
          diagnosis_code?: string | null
          doctor_id?: string | null
          examination?: string | null
          follow_up_date?: string | null
          height_cm?: number | null
          history?: string | null
          id?: string
          invoice_id?: string | null
          number?: string
          patient_id?: string
          plan?: string | null
          pulse?: number | null
          resp_rate?: number | null
          spo2?: number | null
          status?: string
          temperature?: number | null
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "consultations_doctor_id_fkey"
            columns: ["doctor_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoice_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultations_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      dispensation_items: {
        Row: {
          batch_id: string
          dispensation_id: string
          drug_id: number
          id: string
          instructions: string | null
          quantity: number
          unit_price: number
        }
        Insert: {
          batch_id: string
          dispensation_id: string
          drug_id: number
          id?: string
          instructions?: string | null
          quantity: number
          unit_price: number
        }
        Update: {
          batch_id?: string
          dispensation_id?: string
          drug_id?: number
          id?: string
          instructions?: string | null
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "dispensation_items_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "drug_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispensation_items_dispensation_id_fkey"
            columns: ["dispensation_id"]
            isOneToOne: false
            referencedRelation: "dispensations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispensation_items_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drug_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispensation_items_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drugs"
            referencedColumns: ["id"]
          },
        ]
      }
      dispensations: {
        Row: {
          customer_name: string | null
          dispensed_at: string
          dispensed_by: string | null
          id: string
          invoice_id: string
          number: string
          patient_id: string | null
          prescriber: string | null
        }
        Insert: {
          customer_name?: string | null
          dispensed_at?: string
          dispensed_by?: string | null
          id?: string
          invoice_id: string
          number?: string
          patient_id?: string | null
          prescriber?: string | null
        }
        Update: {
          customer_name?: string | null
          dispensed_at?: string
          dispensed_by?: string | null
          id?: string
          invoice_id?: string
          number?: string
          patient_id?: string | null
          prescriber?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dispensations_dispensed_by_fkey"
            columns: ["dispensed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispensations_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoice_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispensations_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispensations_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      drug_batches: {
        Row: {
          batch_no: string
          cost_price: number | null
          drug_id: number
          expiry_date: string
          id: string
          quantity_on_hand: number
          quantity_received: number
          received_at: string
          received_by: string | null
          supplier: string | null
        }
        Insert: {
          batch_no: string
          cost_price?: number | null
          drug_id: number
          expiry_date: string
          id?: string
          quantity_on_hand: number
          quantity_received: number
          received_at?: string
          received_by?: string | null
          supplier?: string | null
        }
        Update: {
          batch_no?: string
          cost_price?: number | null
          drug_id?: number
          expiry_date?: string
          id?: string
          quantity_on_hand?: number
          quantity_received?: number
          received_at?: string
          received_by?: string | null
          supplier?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "drug_batches_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drug_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drug_batches_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drugs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drug_batches_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      drugs: {
        Row: {
          active: boolean
          created_at: string
          form: string
          id: number
          name: string
          reorder_level: number
          selling_price: number
          strength: string | null
          unit: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          form?: string
          id?: never
          name: string
          reorder_level?: number
          selling_price: number
          strength?: string | null
          unit?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          form?: string
          id?: never
          name?: string
          reorder_level?: number
          selling_price?: number
          strength?: string | null
          unit?: string
        }
        Relationships: []
      }
      expense_categories: {
        Row: {
          active: boolean
          id: number
          name: string
        }
        Insert: {
          active?: boolean
          id?: never
          name: string
        }
        Update: {
          active?: boolean
          id?: never
          name?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          account_id: number
          amount: number
          category_id: number
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          description: string
          id: string
          number: string
          payee: string | null
          receipt_path: string | null
          reference: string | null
          reject_reason: string | null
          spent_on: string
          status: string
        }
        Insert: {
          account_id: number
          amount: number
          category_id: number
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          description: string
          id?: string
          number?: string
          payee?: string | null
          receipt_path?: string | null
          reference?: string | null
          reject_reason?: string | null
          spent_on?: string
          status?: string
        }
        Update: {
          account_id?: number
          amount?: number
          category_id?: number
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          description?: string
          id?: string
          number?: string
          payee?: string | null
          receipt_path?: string | null
          reference?: string | null
          reject_reason?: string | null
          spent_on?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_accounts: {
        Row: {
          active: boolean
          id: number
          kind: string
          name: string
          opened_on: string
          opening_balance: number
          receives_method: Database["public"]["Enums"]["payment_method"] | null
          sort: number
        }
        Insert: {
          active?: boolean
          id?: never
          kind: string
          name: string
          opened_on?: string
          opening_balance?: number
          receives_method?: Database["public"]["Enums"]["payment_method"] | null
          sort?: number
        }
        Update: {
          active?: boolean
          id?: never
          kind?: string
          name?: string
          opened_on?: string
          opening_balance?: number
          receives_method?: Database["public"]["Enums"]["payment_method"] | null
          sort?: number
        }
        Relationships: []
      }
      finance_settings: {
        Row: {
          hmo_account_id: number | null
          id: boolean
        }
        Insert: {
          hmo_account_id?: number | null
          id?: boolean
        }
        Update: {
          hmo_account_id?: number | null
          id?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "finance_settings_hmo_account_id_fkey"
            columns: ["hmo_account_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_settings_hmo_account_id_fkey"
            columns: ["hmo_account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      hmo_tariffs: {
        Row: {
          hmo_id: number
          price: number
          service_id: number
        }
        Insert: {
          hmo_id: number
          price: number
          service_id: number
        }
        Update: {
          hmo_id?: number
          price?: number
          service_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "hmo_tariffs_hmo_id_fkey"
            columns: ["hmo_id"]
            isOneToOne: false
            referencedRelation: "hmos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hmo_tariffs_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      hmos: {
        Row: {
          active: boolean
          created_at: string
          id: number
          name: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: never
          name: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: never
          name?: string
        }
        Relationships: []
      }
      hospital_settings: {
        Row: {
          address: string | null
          email: string | null
          id: boolean
          name: string
          phone: string | null
          receipt_footer: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          email?: string | null
          id?: boolean
          name?: string
          phone?: string | null
          receipt_footer?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          email?: string | null
          id?: boolean
          name?: string
          phone?: string | null
          receipt_footer?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      invoice_items: {
        Row: {
          amount: number | null
          created_at: string
          created_by: string | null
          description: string
          id: string
          invoice_id: string
          quantity: number
          service_id: number | null
          unit_price: number
        }
        Insert: {
          amount?: number | null
          created_at?: string
          created_by?: string | null
          description: string
          id?: string
          invoice_id: string
          quantity: number
          service_id?: number | null
          unit_price: number
        }
        Update: {
          amount?: number | null
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          invoice_id?: string
          quantity?: number
          service_id?: number | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoice_overview"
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
            foreignKeyName: "invoice_items_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          claim_status: Database["public"]["Enums"]["claim_status"] | null
          created_at: string
          created_by: string | null
          customer_name: string | null
          hmo_auth_code: string | null
          hmo_id: number | null
          id: string
          number: string
          patient_id: string | null
          payer: Database["public"]["Enums"]["payer_kind"]
          source: string
          void_reason: string | null
          voided_at: string | null
        }
        Insert: {
          claim_status?: Database["public"]["Enums"]["claim_status"] | null
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          hmo_auth_code?: string | null
          hmo_id?: number | null
          id?: string
          number?: string
          patient_id?: string | null
          payer?: Database["public"]["Enums"]["payer_kind"]
          source?: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          claim_status?: Database["public"]["Enums"]["claim_status"] | null
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          hmo_auth_code?: string | null
          hmo_id?: number | null
          id?: string
          number?: string
          patient_id?: string | null
          payer?: Database["public"]["Enums"]["payer_kind"]
          source?: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_hmo_id_fkey"
            columns: ["hmo_id"]
            isOneToOne: false
            referencedRelation: "hmos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_orders: {
        Row: {
          cancel_reason: string | null
          clinical_notes: string | null
          collected_at: string | null
          collected_by: string | null
          consultation_id: string | null
          created_at: string
          created_by: string | null
          id: string
          invoice_id: string | null
          number: string
          patient_id: string
          released_at: string | null
          released_by: string | null
          requested_by: string | null
          resulted_at: string | null
          status: string
        }
        Insert: {
          cancel_reason?: string | null
          clinical_notes?: string | null
          collected_at?: string | null
          collected_by?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string | null
          number?: string
          patient_id: string
          released_at?: string | null
          released_by?: string | null
          requested_by?: string | null
          resulted_at?: string | null
          status?: string
        }
        Update: {
          cancel_reason?: string | null
          clinical_notes?: string | null
          collected_at?: string | null
          collected_by?: string | null
          consultation_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string | null
          number?: string
          patient_id?: string
          released_at?: string | null
          released_by?: string | null
          requested_by?: string | null
          resulted_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_orders_collected_by_fkey"
            columns: ["collected_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_orders_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_orders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoice_overview"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_orders_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_orders_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_orders_released_by_fkey"
            columns: ["released_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_results: {
        Row: {
          entered_at: string | null
          entered_by: string | null
          flag: string | null
          id: string
          order_id: string
          test_id: number
          value_numeric: number | null
          value_text: string | null
        }
        Insert: {
          entered_at?: string | null
          entered_by?: string | null
          flag?: string | null
          id?: string
          order_id: string
          test_id: number
          value_numeric?: number | null
          value_text?: string | null
        }
        Update: {
          entered_at?: string | null
          entered_by?: string | null
          flag?: string | null
          id?: string
          order_id?: string
          test_id?: number
          value_numeric?: number | null
          value_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lab_results_entered_by_fkey"
            columns: ["entered_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_results_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "lab_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lab_results_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "lab_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_tests: {
        Row: {
          abnormal_choices: string[] | null
          active: boolean
          choices: string[] | null
          code: string
          created_at: string
          critical_high: number | null
          critical_low: number | null
          id: number
          name: string
          price: number
          ref_high: number | null
          ref_low: number | null
          ref_text: string | null
          result_type: string
          sample_type: string
          unit: string | null
        }
        Insert: {
          abnormal_choices?: string[] | null
          active?: boolean
          choices?: string[] | null
          code: string
          created_at?: string
          critical_high?: number | null
          critical_low?: number | null
          id?: never
          name: string
          price: number
          ref_high?: number | null
          ref_low?: number | null
          ref_text?: string | null
          result_type?: string
          sample_type?: string
          unit?: string | null
        }
        Update: {
          abnormal_choices?: string[] | null
          active?: boolean
          choices?: string[] | null
          code?: string
          created_at?: string
          critical_high?: number | null
          critical_low?: number | null
          id?: never
          name?: string
          price?: number
          ref_high?: number | null
          ref_low?: number | null
          ref_text?: string | null
          result_type?: string
          sample_type?: string
          unit?: string | null
        }
        Relationships: []
      }
      other_income: {
        Row: {
          account_id: number
          amount: number
          created_at: string
          created_by: string | null
          description: string
          id: string
          received_on: string
        }
        Insert: {
          account_id: number
          amount: number
          created_at?: string
          created_by?: string | null
          description: string
          id?: string
          received_on?: string
        }
        Update: {
          account_id?: number
          amount?: number
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          received_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "other_income_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "other_income_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "other_income_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          address: string | null
          allergies: string[]
          blood_group: string | null
          consent_given_at: string | null
          created_at: string
          created_by: string | null
          date_of_birth: string | null
          email: string | null
          first_name: string
          full_name: string | null
          genotype: string | null
          hmo_enrollee_id: string | null
          hmo_id: number | null
          id: string
          last_name: string
          mrn: string
          next_of_kin_name: string | null
          next_of_kin_phone: string | null
          phone: string | null
          sex: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          allergies?: string[]
          blood_group?: string | null
          consent_given_at?: string | null
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          email?: string | null
          first_name: string
          full_name?: string | null
          genotype?: string | null
          hmo_enrollee_id?: string | null
          hmo_id?: number | null
          id?: string
          last_name: string
          mrn?: string
          next_of_kin_name?: string | null
          next_of_kin_phone?: string | null
          phone?: string | null
          sex: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          allergies?: string[]
          blood_group?: string | null
          consent_given_at?: string | null
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          email?: string | null
          first_name?: string
          full_name?: string | null
          genotype?: string | null
          hmo_enrollee_id?: string | null
          hmo_id?: number | null
          id?: string
          last_name?: string
          mrn?: string
          next_of_kin_name?: string | null
          next_of_kin_phone?: string | null
          phone?: string | null
          sex?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_hmo_id_fkey"
            columns: ["hmo_id"]
            isOneToOne: false
            referencedRelation: "hmos"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          id: string
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method"]
          receipt_no: string
          received_at: string
          received_by: string | null
          reference: string | null
          refund_reason: string | null
          refunded_at: string | null
          refunded_by: string | null
        }
        Insert: {
          amount: number
          id?: string
          invoice_id: string
          method: Database["public"]["Enums"]["payment_method"]
          receipt_no?: string
          received_at?: string
          received_by?: string | null
          reference?: string | null
          refund_reason?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
        }
        Update: {
          amount?: number
          id?: string
          invoice_id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          receipt_no?: string
          received_at?: string
          received_by?: string | null
          reference?: string | null
          refund_reason?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoice_overview"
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
            foreignKeyName: "payments_received_by_fkey"
            columns: ["received_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_refunded_by_fkey"
            columns: ["refunded_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      prescription_items: {
        Row: {
          drug_id: number
          id: string
          instructions: string | null
          prescription_id: string
          quantity: number
        }
        Insert: {
          drug_id: number
          id?: string
          instructions?: string | null
          prescription_id: string
          quantity: number
        }
        Update: {
          drug_id?: number
          id?: string
          instructions?: string | null
          prescription_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "prescription_items_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drug_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescription_items_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drugs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescription_items_prescription_id_fkey"
            columns: ["prescription_id"]
            isOneToOne: false
            referencedRelation: "prescriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      prescriptions: {
        Row: {
          cancel_reason: string | null
          consultation_id: string | null
          created_at: string
          dispensation_id: string | null
          id: string
          notes: string | null
          patient_id: string
          prescribed_by: string | null
          status: string
        }
        Insert: {
          cancel_reason?: string | null
          consultation_id?: string | null
          created_at?: string
          dispensation_id?: string | null
          id?: string
          notes?: string | null
          patient_id: string
          prescribed_by?: string | null
          status?: string
        }
        Update: {
          cancel_reason?: string | null
          consultation_id?: string | null
          created_at?: string
          dispensation_id?: string | null
          id?: string
          notes?: string | null
          patient_id?: string
          prescribed_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "prescriptions_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_dispensation_id_fkey"
            columns: ["dispensation_id"]
            isOneToOne: false
            referencedRelation: "dispensations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_prescribed_by_fkey"
            columns: ["prescribed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_order_items: {
        Row: {
          drug_id: number
          id: string
          po_id: string
          quantity_ordered: number
          quantity_received: number
          unit_cost: number | null
        }
        Insert: {
          drug_id: number
          id?: string
          po_id: string
          quantity_ordered: number
          quantity_received?: number
          unit_cost?: number | null
        }
        Update: {
          drug_id?: number
          id?: string
          po_id?: string
          quantity_ordered?: number
          quantity_received?: number
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drug_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drugs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_order_items_po_id_fkey"
            columns: ["po_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          created_at: string
          created_by: string | null
          expected_on: string | null
          id: string
          notes: string | null
          number: string
          ordered_at: string | null
          received_at: string | null
          status: string
          supplier_id: number
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expected_on?: string | null
          id?: string
          notes?: string | null
          number?: string
          ordered_at?: string | null
          received_at?: string | null
          status?: string
          supplier_id: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expected_on?: string | null
          id?: string
          notes?: string | null
          number?: string
          ordered_at?: string | null
          received_at?: string | null
          status?: string
          supplier_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          active: boolean
          category: Database["public"]["Enums"]["service_category"]
          created_at: string
          id: number
          name: string
          price: number
        }
        Insert: {
          active?: boolean
          category: Database["public"]["Enums"]["service_category"]
          created_at?: string
          id?: never
          name: string
          price: number
        }
        Update: {
          active?: boolean
          category?: Database["public"]["Enums"]["service_category"]
          created_at?: string
          id?: never
          name?: string
          price?: number
        }
        Relationships: []
      }
      staff: {
        Row: {
          active: boolean
          created_at: string
          email: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["staff_role"]
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          role?: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          batch_id: string | null
          change: number
          drug_id: number
          id: number
          moved_at: string
          moved_by: string | null
          note: string | null
          reason: string
          ref_id: string | null
        }
        Insert: {
          batch_id?: string | null
          change: number
          drug_id: number
          id?: never
          moved_at?: string
          moved_by?: string | null
          note?: string | null
          reason: string
          ref_id?: string | null
        }
        Update: {
          batch_id?: string | null
          change?: number
          drug_id?: number
          id?: never
          moved_at?: string
          moved_by?: string | null
          note?: string | null
          reason?: string
          ref_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "drug_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drug_stock"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_drug_id_fkey"
            columns: ["drug_id"]
            isOneToOne: false
            referencedRelation: "drugs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_moved_by_fkey"
            columns: ["moved_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          active: boolean
          address: string | null
          created_at: string
          email: string | null
          id: number
          name: string
          phone: string | null
        }
        Insert: {
          active?: boolean
          address?: string | null
          created_at?: string
          email?: string | null
          id?: never
          name: string
          phone?: string | null
        }
        Update: {
          active?: boolean
          address?: string | null
          created_at?: string
          email?: string | null
          id?: never
          name?: string
          phone?: string | null
        }
        Relationships: []
      }
      ward_notes: {
        Row: {
          admission_id: string
          bp_diastolic: number | null
          bp_systolic: number | null
          dose: string | null
          id: string
          kind: string
          medication: string | null
          note: string | null
          pulse: number | null
          recorded_at: string
          recorded_by: string | null
          resp_rate: number | null
          spo2: number | null
          temperature: number | null
        }
        Insert: {
          admission_id: string
          bp_diastolic?: number | null
          bp_systolic?: number | null
          dose?: string | null
          id?: string
          kind: string
          medication?: string | null
          note?: string | null
          pulse?: number | null
          recorded_at?: string
          recorded_by?: string | null
          resp_rate?: number | null
          spo2?: number | null
          temperature?: number | null
        }
        Update: {
          admission_id?: string
          bp_diastolic?: number | null
          bp_systolic?: number | null
          dose?: string | null
          id?: string
          kind?: string
          medication?: string | null
          note?: string | null
          pulse?: number | null
          recorded_at?: string
          recorded_by?: string | null
          resp_rate?: number | null
          spo2?: number | null
          temperature?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ward_notes_admission_id_fkey"
            columns: ["admission_id"]
            isOneToOne: false
            referencedRelation: "admissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ward_notes_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      wards: {
        Row: {
          active: boolean
          daily_rate: number
          id: number
          name: string
          sort: number
        }
        Insert: {
          active?: boolean
          daily_rate: number
          id?: never
          name: string
          sort?: number
        }
        Update: {
          active?: boolean
          daily_rate?: number
          id?: never
          name?: string
          sort?: number
        }
        Relationships: []
      }
    }
    Views: {
      account_balances: {
        Row: {
          active: boolean | null
          balance: number | null
          id: number | null
          kind: string | null
          name: string | null
          opened_on: string | null
          opening_balance: number | null
          receives_method: Database["public"]["Enums"]["payment_method"] | null
          sort: number | null
        }
        Insert: {
          active?: boolean | null
          balance?: never
          id?: number | null
          kind?: string | null
          name?: string | null
          opened_on?: string | null
          opening_balance?: number | null
          receives_method?: Database["public"]["Enums"]["payment_method"] | null
          sort?: number | null
        }
        Update: {
          active?: boolean | null
          balance?: never
          id?: number | null
          kind?: string | null
          name?: string | null
          opened_on?: string | null
          opening_balance?: number | null
          receives_method?: Database["public"]["Enums"]["payment_method"] | null
          sort?: number | null
        }
        Relationships: []
      }
      account_movements: {
        Row: {
          account_id: number | null
          amount: number | null
          at: string | null
          description: string | null
          kind: string | null
          on_date: string | null
          ref: string | null
        }
        Relationships: []
      }
      drug_stock: {
        Row: {
          active: boolean | null
          expired_on_hand: number | null
          form: string | null
          id: number | null
          name: string | null
          next_expiry: string | null
          on_hand: number | null
          reorder_level: number | null
          selling_price: number | null
          strength: string | null
          unit: string | null
        }
        Relationships: []
      }
      invoice_overview: {
        Row: {
          balance: number | null
          claim_status: Database["public"]["Enums"]["claim_status"] | null
          created_at: string | null
          created_by: string | null
          customer: string | null
          customer_name: string | null
          hmo_auth_code: string | null
          hmo_id: number | null
          hmo_name: string | null
          id: string | null
          number: string | null
          paid: number | null
          patient_id: string | null
          patient_mrn: string | null
          payer: Database["public"]["Enums"]["payer_kind"] | null
          source: string | null
          status: string | null
          total: number | null
          void_reason: string | null
          voided_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_hmo_id_fkey"
            columns: ["hmo_id"]
            isOneToOne: false
            referencedRelation: "hmos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      add_invoice_items: {
        Args: { p_invoice_id: string; p_items: Json }
        Returns: undefined
      }
      adjust_stock: {
        Args: {
          p_batch_id: string
          p_change: number
          p_note: string
          p_reason: string
        }
        Returns: undefined
      }
      admit_patient: {
        Args: {
          p_attending_doctor: string
          p_bed_id: number
          p_hmo_auth_code?: string
          p_patient_id: string
          p_payer?: Database["public"]["Enums"]["payer_kind"]
          p_reason: string
        }
        Returns: {
          admission_id: string
          number: string
        }[]
      }
      approve_access_request: {
        Args: {
          p_role: Database["public"]["Enums"]["staff_role"]
          p_user_id: string
        }
        Returns: undefined
      }
      attach_expense_receipt: {
        Args: { p_expense_id: string; p_path: string }
        Returns: undefined
      }
      cancel_lab_order: {
        Args: { p_order_id: string; p_reason: string }
        Returns: undefined
      }
      cancel_prescription: {
        Args: { p_prescription_id: string; p_reason: string }
        Returns: undefined
      }
      close_consultation: {
        Args: { p_consultation_id: string }
        Returns: undefined
      }
      collect_lab_sample: { Args: { p_order_id: string }; Returns: undefined }
      create_invoice: {
        Args: {
          p_hmo_auth_code?: string
          p_items: Json
          p_patient_id: string
          p_payer?: Database["public"]["Enums"]["payer_kind"]
        }
        Returns: string
      }
      create_lab_order: {
        Args: {
          p_clinical_notes?: string
          p_hmo_auth_code?: string
          p_patient_id: string
          p_payer?: Database["public"]["Enums"]["payer_kind"]
          p_requested_by: string
          p_test_ids: number[]
        }
        Returns: {
          number: string
          order_id: string
        }[]
      }
      create_prescription: {
        Args: { p_consultation_id: string; p_items: Json; p_notes?: string }
        Returns: string
      }
      create_purchase_order: {
        Args: {
          p_expected_on?: string
          p_items: Json
          p_notes?: string
          p_supplier_id: number
        }
        Returns: {
          number: string
          po_id: string
        }[]
      }
      decide_expense: {
        Args: { p_approve: boolean; p_expense_id: string; p_reason?: string }
        Returns: undefined
      }
      decline_access_request: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      discharge_patient: {
        Args: { p_admission_id: string; p_outcome: string; p_summary: string }
        Returns: undefined
      }
      dispense: {
        Args: {
          p_customer_name: string
          p_hmo_auth_code?: string
          p_items: Json
          p_patient_id: string
          p_payer?: Database["public"]["Enums"]["payer_kind"]
          p_prescriber: string
        }
        Returns: {
          dispensation_id: string
          invoice_id: string
          number: string
        }[]
      }
      dispense_prescription: {
        Args: {
          p_hmo_auth_code?: string
          p_items: Json
          p_payer?: Database["public"]["Enums"]["payer_kind"]
          p_prescription_id: string
        }
        Returns: {
          dispensation_id: string
          invoice_id: string
          number: string
        }[]
      }
      enter_lab_results: {
        Args: { p_order_id: string; p_results: Json }
        Returns: undefined
      }
      finance_summary: { Args: { p_from: string; p_to: string }; Returns: Json }
      log_patient_view: { Args: { patient_id: string }; Returns: undefined }
      order_labs_for_consultation: {
        Args: {
          p_consultation_id: string
          p_hmo_auth_code?: string
          p_notes?: string
          p_payer?: Database["public"]["Enums"]["payer_kind"]
          p_test_ids: number[]
        }
        Returns: {
          number: string
          order_id: string
        }[]
      }
      receive_purchase_order_line: {
        Args: {
          p_batch_no: string
          p_expiry: string
          p_item_id: string
          p_quantity: number
          p_unit_cost?: number
        }
        Returns: undefined
      }
      receive_stock: {
        Args: {
          p_batch_no: string
          p_cost_price?: number
          p_drug_id: number
          p_expiry: string
          p_quantity: number
          p_supplier?: string
        }
        Returns: string
      }
      record_expense: {
        Args: {
          p_account_id: number
          p_amount: number
          p_category_id: number
          p_description: string
          p_payee?: string
          p_reference?: string
          p_spent_on: string
        }
        Returns: {
          expense_id: string
          number: string
        }[]
      }
      record_other_income: {
        Args: {
          p_account_id: number
          p_amount: number
          p_description: string
          p_on: string
        }
        Returns: string
      }
      record_payment: {
        Args: {
          p_amount: number
          p_invoice_id: string
          p_method: Database["public"]["Enums"]["payment_method"]
          p_reference?: string
        }
        Returns: {
          payment_id: string
          receipt_no: string
        }[]
      }
      record_transfer: {
        Args: {
          p_amount: number
          p_from: number
          p_note?: string
          p_on: string
          p_to: number
        }
        Returns: string
      }
      refund_payment: {
        Args: { p_payment_id: string; p_reason: string }
        Returns: undefined
      }
      release_lab_order: { Args: { p_order_id: string }; Returns: undefined }
      reopen_consultation: {
        Args: { p_consultation_id: string }
        Returns: undefined
      }
      report_summary: { Args: { p_from: string; p_to: string }; Returns: Json }
      set_claim_status: {
        Args: {
          p_invoice_ids: string[]
          p_status: Database["public"]["Enums"]["claim_status"]
        }
        Returns: number
      }
      set_purchase_order_status: {
        Args: { p_po_id: string; p_status: string }
        Returns: undefined
      }
      staff_directory: {
        Args: never
        Returns: {
          active: boolean
          created_at: string
          email: string
          full_name: string
          id: string
          last_sign_in_at: string
          must_change_password: boolean
          role: Database["public"]["Enums"]["staff_role"]
        }[]
      }
      start_consultation: {
        Args: {
          p_complaint: string
          p_hmo_auth_code?: string
          p_patient_id: string
          p_payer?: Database["public"]["Enums"]["payer_kind"]
          p_service_id?: number
        }
        Returns: {
          consultation_id: string
          number: string
        }[]
      }
      transfer_bed: {
        Args: { p_admission_id: string; p_bed_id: number }
        Returns: undefined
      }
      void_invoice: {
        Args: { p_invoice_id: string; p_reason: string }
        Returns: undefined
      }
    }
    Enums: {
      claim_status: "unclaimed" | "claimed" | "paid"
      payer_kind: "patient" | "hmo"
      payment_method: "cash" | "transfer" | "pos" | "paystack" | "hmo"
      service_category:
        | "registration"
        | "consultation"
        | "procedure"
        | "imaging"
        | "nursing"
        | "laboratory"
        | "pharmacy"
        | "ward"
        | "other"
      staff_role:
        | "admin"
        | "doctor"
        | "nurse"
        | "front_desk"
        | "cashier"
        | "pharmacist"
        | "lab_scientist"
        | "accountant"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      claim_status: ["unclaimed", "claimed", "paid"],
      payer_kind: ["patient", "hmo"],
      payment_method: ["cash", "transfer", "pos", "paystack", "hmo"],
      service_category: [
        "registration",
        "consultation",
        "procedure",
        "imaging",
        "nursing",
        "laboratory",
        "pharmacy",
        "ward",
        "other",
      ],
      staff_role: [
        "admin",
        "doctor",
        "nurse",
        "front_desk",
        "cashier",
        "pharmacist",
        "lab_scientist",
        "accountant",
      ],
    },
  },
} as const
