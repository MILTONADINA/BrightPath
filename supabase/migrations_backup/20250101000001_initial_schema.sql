-- =====================================================
-- BrightPath/SchoolHub Africa - Initial Schema Migration
-- =====================================================
-- Description: Core identity, multi-tenancy, and RBAC tables
-- Version: 1.0
-- Date: 2025-01-01
-- =====================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =====================================================
-- CORE IDENTITY & MULTI-TENANCY TABLES
-- =====================================================

-- Tenants table: Represents each school or school network
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('standalone', 'network')),
    slug VARCHAR(255) UNIQUE NOT NULL,
    domain VARCHAR(255),
    status VARCHAR(50) NOT NULL DEFAULT 'trial' CHECK (status IN ('trial', 'active', 'suspended', 'canceled')),
    settings JSONB DEFAULT '{}'::jsonb,
    timezone VARCHAR(100) NOT NULL DEFAULT 'Africa/Nairobi',
    currency VARCHAR(3) NOT NULL DEFAULT 'KES' CHECK (currency ~ '^[A-Z]{3}$'),
    country_code VARCHAR(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
    subscription_id UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- Organizations table: Individual schools within a tenant
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('kindergarten', 'primary', 'secondary', 'blended', 'university', 'college', 'tvet', 'polytechnic')),
    code VARCHAR(100),
    address TEXT,
    city VARCHAR(100),
    postal_code VARCHAR(20),
    phone VARCHAR(20),
    email VARCHAR(255),
    website VARCHAR(255),
    principal_name VARCHAR(255),
    established_year INTEGER CHECK (established_year >= 1800 AND established_year <= EXTRACT(YEAR FROM NOW())),
    settings JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_organizations_tenant ON organizations(tenant_id);

-- =====================================================
-- USER MANAGEMENT & AUTHENTICATION
-- =====================================================

-- Users table: All system users (admins, teachers, parents, students)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20),
    password_hash VARCHAR(255),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    preferred_name VARCHAR(100),
    avatar_url TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
    email_verified_at TIMESTAMP WITH TIME ZONE,
    phone_verified_at TIMESTAMP WITH TIME ZONE,
    last_login_at TIMESTAMP WITH TIME ZONE,
    two_factor_enabled BOOLEAN DEFAULT FALSE NOT NULL,
    two_factor_secret VARCHAR(255),
    preferred_language VARCHAR(10) DEFAULT 'en' NOT NULL,
    timezone VARCHAR(100),
    settings JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    deleted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_tenant_status ON users(tenant_id, status);
CREATE INDEX idx_users_tenant ON users(tenant_id) WHERE deleted_at IS NULL;

-- =====================================================
-- RBAC (Role-Based Access Control)
-- =====================================================

-- roles table: User roles in the system
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    type VARCHAR(50) NOT NULL CHECK (type IN ('system', 'school', 'guardian', 'learner')),
    level INTEGER NOT NULL DEFAULT 100,
    is_default BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(tenant_id, name)
);

CREATE INDEX idx_roles_tenant ON roles(tenant_id);
CREATE INDEX idx_roles_type ON roles(type);

-- permissions table: Granular permissions
CREATE TABLE permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    display_name VARCHAR(100) NOT NULL,
    description TEXT,
    resource VARCHAR(100) NOT NULL,
    action VARCHAR(50) NOT NULL CHECK (action IN ('view', 'create', 'update', 'delete', 'manage')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_permissions_resource ON permissions(resource);

-- User-Role junction table
CREATE TABLE user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    assigned_by UUID REFERENCES users(id),
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE,
    UNIQUE(user_id, role_id, organization_id)
);

CREATE INDEX idx_user_roles_user ON user_roles(user_id);
CREATE INDEX idx_user_roles_role ON user_roles(role_id);

-- Role-Permission junction table
CREATE TABLE role_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    UNIQUE(role_id, permission_id)
);

CREATE INDEX idx_role_permissions_role ON role_permissions(role_id);

-- =====================================================
-- AUTO-UPDATE TRIGGERS FOR updated_at
-- =====================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers
CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON tenants
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON organizations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_roles_updated_at BEFORE UPDATE ON roles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- SEED DATA: System Roles & Permissions
-- =====================================================

-- Insert core permissions
INSERT INTO permissions (name, display_name, resource, action, description) VALUES
-- Student permissions
('students.view', 'View Students', 'students', 'view', 'View student information'),
('students.create', 'Create Students', 'students', 'create', 'Add new students'),
('students.update', 'Update Students', 'students', 'update', 'Edit student information'),
('students.delete', 'Delete Students', 'students', 'delete', 'Remove students'),
('students.manage', 'Manage Students', 'students', 'manage', 'Full student management'),

-- Grades permissions
('grades.view', 'View Grades', 'grades', 'view', 'View student grades'),
('grades.create', 'Create Grades', 'grades', 'create', 'Enter grades'),
('grades.update', 'Update Grades', 'grades', 'update', 'Edit grades'),
('grades.delete', 'Delete Grades', 'grades', 'delete', 'Remove grades'),

-- Attendance permissions
('attendance.view', 'View Attendance', 'attendance', 'view', 'View attendance records'),
('attendance.create', 'Mark Attendance', 'attendance', 'create', 'Mark student attendance'),
('attendance.update', 'Update Attendance', 'attendance', 'update', 'Edit attendance records'),

-- Fee permissions
('fees.view', 'View Fees', 'fees', 'view', 'View fee information'),
('fees.create', 'Create Fees', 'fees', 'create', 'Create fee structures and invoices'),
('fees.update', 'Update Fees', 'fees', 'update', 'Edit fee information'),
('fees.delete', 'Delete Fees', 'fees', 'delete', 'Remove fee records'),

-- Payment permissions
('payments.view', 'View Payments', 'payments', 'view', 'View payment records'),
('payments.create', 'Record Payments', 'payments', 'create', 'Record new payments'),
('payments.update', 'Update Payments', 'payments', 'update', 'Edit payment records'),

-- Staff permissions
('staff.view', 'View Staff', 'staff', 'view', 'View staff information'),
('staff.create', 'Create Staff', 'staff', 'create', 'Add new staff members'),
('staff.update', 'Update Staff', 'staff', 'update', 'Edit staff information'),
('staff.delete', 'Delete Staff', 'staff', 'delete', 'Remove staff members'),

-- User management permissions
('users.view', 'View Users', 'users', 'view', 'View user accounts'),
('users.create', 'Create Users', 'users', 'create', 'Create new user accounts'),
('users.update', 'Update Users', 'users', 'update', 'Edit user accounts'),
('users.delete', 'Delete Users', 'users', 'delete', 'Delete user accounts'),
('users.manage', 'Manage Users', 'users', 'manage', 'Full user management'),

-- Communication permissions
('messages.view', 'View Messages', 'messages', 'view', 'View messages'),
('messages.create', 'Send Messages', 'messages', 'create', 'Send messages'),
('announcements.view', 'View Announcements', 'announcements', 'view', 'View announcements'),
('announcements.create', 'Create Announcements', 'announcements', 'create', 'Create announcements'),

-- Report permissions
('reports.view', 'View Reports', 'reports', 'view', 'View reports'),
('reports.create', 'Generate Reports', 'reports', 'create', 'Generate reports'),

-- Settings permissions
('settings.view', 'View Settings', 'settings', 'view', 'View system settings'),
('settings.update', 'Update Settings', 'settings', 'update', 'Modify system settings');

-- Insert system-wide roles (tenant_id is NULL for system roles)
INSERT INTO roles (tenant_id, name, display_name, type, level, description) VALUES
(NULL, 'platform_admin', 'Platform Administrator', 'system', 0, 'Full platform access'),
(NULL, 'school_owner', 'School Owner', 'school', 10, 'School owner with full access'),
(NULL, 'principal', 'Principal/Head Teacher', 'school', 20, 'School principal'),
(NULL, 'admin', 'Administrator', 'school', 30, 'School administrator'),
(NULL, 'teacher', 'Teacher', 'school', 40, 'Teaching staff'),
(NULL, 'class_teacher', 'Class Teacher', 'school', 40, 'Class teacher with additional responsibilities'),
(NULL, 'bursar', 'Bursar/Finance Officer', 'school', 30, 'Financial management'),
(NULL, 'librarian', 'Librarian', 'school', 50, 'Library management'),
(NULL, 'parent', 'Parent/Guardian', 'guardian', 80, 'Parent or guardian'),
(NULL, 'student', 'Student', 'learner', 100, 'Student account');

COMMENT ON TABLE tenants IS 'Multi-tenant isolation: Each school or school network';
COMMENT ON TABLE organizations IS 'Individual schools within a tenant (network)';
COMMENT ON TABLE users IS 'All system users with authentication';
COMMENT ON TABLE roles IS 'RBAC roles with hierarchical levels';
COMMENT ON TABLE permissions IS 'Granular permissions for resource actions';
COMMENT ON TABLE user_roles IS 'User-to-role assignments with optional scope';
COMMENT ON TABLE role_permissions IS 'Role-to-permission mappings';

