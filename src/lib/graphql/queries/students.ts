import { gql } from '@apollo/client';

/**
 * GraphQL Query Definitions for Students
 */

// Fragment for student fields
export const STUDENT_FIELDS = gql`
  fragment StudentFields on Student {
    id
    tenantId
    firstName
    lastName
    admissionNumber
    email
    currentStatus
    enrollmentDate
  }
`;

// Query: Get all students
export const GET_STUDENTS = gql`
  ${STUDENT_FIELDS}
  query GetStudents($tenantId: ID!, $limit: Int, $offset: Int) {
    students(tenantId: $tenantId, limit: $limit, offset: $offset) {
      ...StudentFields
    }
  }
`;

// Query: Get single student
export const GET_STUDENT = gql`
  ${STUDENT_FIELDS}
  query GetStudent($id: ID!) {
    student(id: $id) {
      ...StudentFields
    }
  }
`;

// Query: Search students
export const SEARCH_STUDENTS = gql`
  ${STUDENT_FIELDS}
  query SearchStudents($tenantId: ID!, $query: String!, $limit: Int) {
    searchStudents(tenantId: $tenantId, query: $query, limit: $limit) {
      ...StudentFields
    }
  }
`;
