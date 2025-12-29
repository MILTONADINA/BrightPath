/**
 * Swagger/OpenAPI Documentation
 * 
 * Auto-generated API documentation
 */

import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

const options: swaggerJsdoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'BrightPath API',
            version: '2.0.0',
            description: 'School Management System API for African Educational Institutions',
            contact: {
                name: 'BrightPath Support',
                email: 'support@brightpath.education',
                url: 'https://brightpath.education',
            },
            license: {
                name: 'MIT',
                url: 'https://opensource.org/licenses/MIT',
            },
        },
        servers: [
            {
                url: 'https://api.brightpath.education',
                description: 'Production server',
            },
            {
                url: 'https://staging-api.brightpath.education',
                description: 'Staging server',
            },
            {
                url: 'http://localhost:3000',
                description: 'Development server',
            },
        ],
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
            schemas: {
                Student: {
                    type: 'object',
                    required: ['admissionNumber', 'fullName', 'organizationId'],
                    properties: {
                        id: {
                            type: 'string',
                            format: 'uuid',
                            description: 'Unique student identifier',
                        },
                        admissionNumber: {
                            type: 'string',
                            description: 'Student admission number',
                            example: 'STD2024001',
                        },
                        fullName: {
                            type: 'string',
                            description: 'Student full name',
                            example: 'John Kamau Mwangi',
                        },
                        dateOfBirth: {
                            type: 'string',
                            format: 'date',
                            description: 'Date of birth',
                            example: '2010-05-15',
                        },
                        gender: {
                            type: 'string',
                            enum: ['male', 'female', 'other'],
                            description: 'Student gender',
                        },
                        currentClass: {
                            type: 'string',
                            description: 'Current class/grade',
                            example: 'Form 3A',
                        },
                        organizationId: {
                            type: 'string',
                            format: 'uuid',
                            description: 'School organization ID',
                        },
                    },
                },
                Grade: {
                    type: 'object',
                    properties: {
                        id: {
                            type: 'string',
                            format: 'uuid',
                        },
                        studentId: {
                            type: 'string',
                            format: 'uuid',
                        },
                        subjectId: {
                            type: 'string',
                            format: 'uuid',
                        },
                        score: {
                            type: 'number',
                            format: 'float',
                            minimum: 0,
                            maximum: 100,
                            example: 85.5,
                        },
                        letterGrade: {
                            type: 'string',
                            example: 'A',
                        },
                        points: {
                            type: 'number',
                            format: 'float',
                            example: 12,
                        },
                    },
                },
                Invoice: {
                    type: 'object',
                    properties: {
                        id: {
                            type: 'string',
                            format: 'uuid',
                        },
                        invoiceNumber: {
                            type: 'string',
                            example: 'INV-2024-001',
                        },
                        studentId: {
                            type: 'string',
                            format: 'uuid',
                        },
                        totalAmount: {
                            type: 'number',
                            format: 'float',
                            example: 50000,
                        },
                        paidAmount: {
                            type: 'number',
                            format: 'float',
                            example: 25000,
                        },
                        status: {
                            type: 'string',
                            enum: ['draft', 'issued', 'partially_paid', 'paid', 'overdue', 'cancelled'],
                        },
                        dueDate: {
                            type: 'string',
                            format: 'date',
                        },
                    },
                },
                Error: {
                    type: 'object',
                    properties: {
                        error: {
                            type: 'string',
                            description: 'Error message',
                        },
                        code: {
                            type: 'string',
                            description: 'Error code',
                        },
                    },
                },
            },
        },
        security: [
            {
                bearerAuth: [],
            },
        ],
    },
    apis: ['./src/api/**/*.ts', './src/lib/**/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);

// Add example endpoints documentation
swaggerSpec.paths = {
    '/api/students': {
        get: {
            tags: ['Students'],
            summary: 'Get all students',
            description: 'Retrieve all students for the authenticated user\'s organization',
            parameters: [
                {
                    in: 'query',
                    name: 'page',
                    schema: {
                        type: 'integer',
                        default: 1,
                    },
                    description: 'Page number',
                },
                {
                    in: 'query',
                    name: 'limit',
                    schema: {
                        type: 'integer',
                        default: 50,
                    },
                    description: 'Items per page',
                },
            ],
            responses: {
                200: {
                    description: 'Successful response',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    data: {
                                        type: 'array',
                                        items: {
                                            $ref: '#/components/schemas/Student',
                                        },
                                    },
                                    total: {
                                        type: 'integer',
                                    },
                                    page: {
                                        type: 'integer',
                                    },
                                },
                            },
                        },
                    },
                },
                401: {
                    description: 'Unauthorized',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error',
                            },
                        },
                    },
                },
            },
        },
        post: {
            tags: ['Students'],
            summary: 'Create a new student',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            $ref: '#/components/schemas/Student',
                        },
                    },
                },
            },
            responses: {
                201: {
                    description: 'Student created',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Student',
                            },
                        },
                    },
                },
                400: {
                    description: 'Invalid input',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Error',
                            },
                        },
                    },
                },
            },
        },
    },
    '/api/students/{id}': {
        get: {
            tags: ['Students'],
            summary: 'Get student by ID',
            parameters: [
                {
                    in: 'path',
                    name: 'id',
                    required: true,
                    schema: {
                        type: 'string',
                        format: 'uuid',
                    },
                },
            ],
            responses: {
                200: {
                    description: 'Student found',
                    content: {
                        'application/json': {
                            schema: {
                                $ref: '#/components/schemas/Student',
                            },
                        },
                    },
                },
                404: {
                    description: 'Student not found',
                },
            },
        },
    },
    '/api/grades': {
        get: {
            tags: ['Grades'],
            summary: 'Get grades',
            parameters: [
                {
                    in: 'query',
                    name: 'studentId',
                    schema: {
                        type: 'string',
                    },
                },
                {
                    in: 'query',
                    name: 'termId',
                    schema: {
                        type: 'string',
                    },
                },
            ],
            responses: {
                200: {
                    description: 'Grades retrieved',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'array',
                                items: {
                                    $ref: '#/components/schemas/Grade',
                                },
                            },
                        },
                    },
                },
            },
        },
    },
    '/api/invoices': {
        get: {
            tags: ['Finance'],
            summary: 'Get invoices',
            parameters: [
                {
                    in: 'query',
                    name: 'studentId',
                    schema: {
                        type: 'string',
                    },
                },
                {
                    in: 'query',
                    name: 'status',
                    schema: {
                        type: 'string',
                        enum: ['draft', 'issued', 'paid', 'overdue'],
                    },
                },
            ],
            responses: {
                200: {
                    description: 'Invoices retrieved',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'array',
                                items: {
                                    $ref: '#/components/schemas/Invoice',
                                },
                            },
                        },
                    },
                },
            },
        },
    },
    '/api/payments/mpesa': {
        post: {
            tags: ['Payments'],
            summary: 'Initiate M-Pesa payment',
            requestBody: {
                required: true,
                content: {
                    'application/json': {
                        schema: {
                            type: 'object',
                            properties: {
                                phoneNumber: {
                                    type: 'string',
                                    example: '+254712345678',
                                },
                                amount: {
                                    type: 'number',
                                    example: 5000,
                                },
                                invoiceId: {
                                    type: 'string',
                                    format: 'uuid',
                                },
                            },
                        },
                    },
                },
            },
            responses: {
                200: {
                    description: 'Payment initiated',
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    checkoutRequestId: {
                                        type: 'string',
                                    },
                                    responseDescription: {
                                        type: 'string',
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
    },
};

// Setup middleware
export { swaggerUi };
export default swaggerSpec;
