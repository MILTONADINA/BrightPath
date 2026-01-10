import { Module } from '@nestjs/common';
import { GraphQLModule as NestGraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { GraphQLFormattedError, GraphQLError } from 'graphql';
import { join } from 'path';
import { StudentResolver } from './resolvers/student.resolver';
import { ClassResolver } from './resolvers/class.resolver';
import { GradeResolver } from './resolvers/grade.resolver';
import { AttendanceResolver } from './resolvers/attendance.resolver';
import { StudentsModule } from '../students/students.module';
import { ClassesModule } from '../classes/classes.module';
import { GradesModule } from '../grades/grades.module';
import { AttendanceModule } from '../attendance/attendance.module';

/** Request context for GraphQL */
interface GqlContextRequest {
  req: unknown;
}

/**
 * GraphQL Module - Configures Apollo Server and GraphQL schema
 */
@Module({
  imports: [
    NestGraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), 'src/graphql/schema.gql'),
      sortSchema: true,
      playground: process.env.NODE_ENV !== 'production',
      introspection: true,
      context: ({ req }: GqlContextRequest) => ({ req }),
      formatError: (error: GraphQLError): GraphQLFormattedError => {
        // Custom error formatting
        const message = error.message;
        const extensions = error.extensions as
          | Record<string, unknown>
          | undefined;
        const path = error.path;
        return {
          message,
          extensions: extensions?.code ? { code: extensions.code } : undefined,
          path,
        };
      },
    }),
    StudentsModule,
    ClassesModule,
    GradesModule,
    AttendanceModule,
  ],
  providers: [
    StudentResolver,
    ClassResolver,
    GradeResolver,
    AttendanceResolver,
  ],
})
export class GraphQLModule {}
