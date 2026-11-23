import type { CreateStudentDto } from './dto/create-student.dto';

/**
 * The fields the policy gate reads. Every learner-creating path supplies them
 * (a path that collects no guardian simply omits the guardian fields, which a
 * consent-enabled tenant then refuses for a minor).
 */
export type ChildConsentSubject = Pick<
  CreateStudentDto,
  | 'date_of_birth'
  | 'guardian_first_name'
  | 'guardian_last_name'
  | 'guardian_email'
  | 'guardian_phone'
>;
