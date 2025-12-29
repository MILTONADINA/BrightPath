import { gql } from '@apollo/client';
import { STUDENT_FIELDS } from './students';

/**
 * GraphQL Mutation Definitions for Students
 */

// Mutation: Create student
export const CREATE_STUDENT = gql`
  ${STUDENT_FIELDS}
  mutation CreateStudent($input: CreateStudentInput!) {
    createStudent(input: $input) {
      ...StudentFields
    }
  }
`;

// Mutation: Update student
export const UPDATE_STUDENT = gql`
  ${STUDENT_FIELDS}
  mutation UpdateStudent($id: ID!, $input: UpdateStudentInput!) {
    updateStudent(id: $id, input: $input) {
      ...StudentFields
    }
  }
`;

// Mutation: Delete student
export const DELETE_STUDENT = gql`
  mutation DeleteStudent($id: ID!) {
    deleteStudent(id: $id)
  }
`;
