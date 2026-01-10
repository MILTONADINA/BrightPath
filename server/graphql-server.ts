import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { createClient } from '@supabase/supabase-js';
import { gql } from 'graphql-tag';
import type {
  StudentRow,
  ProfileRow,
  StudentsQueryArgs,
  SearchStudentsQueryArgs,
  StaffQueryArgs,
  CreateStudentMutationArgs,
} from './types.js';

// Initialize Supabase client
const supabaseUrl = process.env.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseServiceKey);

// GraphQL Schema
const typeDefs = gql`
  type Student {
    id: ID!
    firstName: String!
    lastName: String!
    admissionNumber: String!
    currentStatus: String
    dateOfBirth: String
    gender: String
  }

  type Staff {
    id: ID!
    fullName: String!
    email: String!
    role: String!
  }

  input CreateStudentInput {
    tenantId: ID!
    firstName: String!
    lastName: String!
    admissionNumber: String!
    dateOfBirth: String!
    gender: String!
  }

  type Query {
    students(tenantId: ID!, limit: Int): [Student!]!
    searchStudents(tenantId: ID!, query: String!, limit: Int): [Student!]!
    staff(tenantId: ID!, limit: Int): [Staff!]!
  }

  type Mutation {
    createStudent(input: CreateStudentInput!): Student!
  }
`;

// Resolvers
const resolvers = {
  Query: {
    students: async (_: unknown, { tenantId, limit = 10 }: StudentsQueryArgs) => {
      const { data, error } = await supabase
        .from('students')
        .select('id, profile_id, admission_number, profiles(full_name)')
        .eq('tenant_id', tenantId)
        .limit(limit);

      if (error) throw new Error(error.message);

      return (data || []).map((student: StudentRow) => ({
        id: student.id,
        firstName: student.profiles?.full_name?.split(' ')[0] || '',
        lastName: student.profiles?.full_name?.split(' ').slice(1).join(' ') || '',
        admissionNumber: student.admission_number,
        currentStatus: 'active',
      }));
    },

    searchStudents: async (_: unknown, { tenantId, query, limit = 5 }: SearchStudentsQueryArgs) => {
      const { data, error } = await supabase
        .from('students')
        .select('id, profile_id, admission_number, profiles(full_name)')
        .eq('tenant_id', tenantId)
        .ilike('profiles.full_name', `%${query}%`)
        .limit(limit);

      if (error) throw new Error(error.message);

      return (data || []).map((student: StudentRow) => ({
        id: student.id,
        firstName: student.profiles?.full_name?.split(' ')[0] || '',
        lastName: student.profiles?.full_name?.split(' ').slice(1).join(' ') || '',
        admissionNumber: student.admission_number,
        currentStatus: 'active',
      }));
    },

    staff: async (_: unknown, { tenantId, limit = 10 }: StaffQueryArgs) => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, user_roles(role)')
        .eq('tenant_id', tenantId)
        .limit(limit);

      if (error) throw new Error(error.message);

      return (data || []).map((profile: ProfileRow) => ({
        id: profile.id,
        fullName: profile.full_name,
        email: profile.email,
        role: profile.user_roles?.[0]?.role || 'staff',
      }));
    },
  },

  Mutation: {
    createStudent: async (_: unknown, { input }: CreateStudentMutationArgs) => {
      // Create profile first
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .insert({
          tenant_id: input.tenantId,
          full_name: `${input.firstName} ${input.lastName}`,
          email: `${input.admissionNumber}@student.local`,
          profile_type: 'student',
        })
        .select()
        .single();

      if (profileError) throw new Error(profileError.message);

      // Create student record
      const { data: student, error: studentError } = await supabase
        .from('students')
        .insert({
          tenant_id: input.tenantId,
          profile_id: profile.id,
          admission_number: input.admissionNumber,
          date_of_birth: input.dateOfBirth,
          gender: input.gender,
        })
        .select()
        .single();

      if (studentError) throw new Error(studentError.message);

      return {
        id: student.id,
        firstName: input.firstName,
        lastName: input.lastName,
        admissionNumber: student.admission_number,
        currentStatus: 'active',
      };
    },
  },
};

// Create Apollo Server
const server = new ApolloServer({
  typeDefs,
  resolvers,
  introspection: true, // Enable GraphQL Playground
});

// Start server
const startServer = async () => {
  const { url } = await startStandaloneServer(server, {
    listen: { port: 3000 },
  });
  console.warn(`🚀 GraphQL Server ready at: ${url}`);
  console.warn(`📊 GraphQL Playground: ${url}`);
};

startServer().catch(console.error);

export { server };
