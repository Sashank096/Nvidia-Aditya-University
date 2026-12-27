import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { submitApplicationFn } from '../functions/submit-application/resource';
import { reviewApplicationFn } from '../functions/review-application/resource';
import { trackApplicationFn } from '../functions/track-application/resource';

const schema = a
  .schema({
    ProgrammeApplication: a
      .model({
        applicationId: a.string().required(),
        applicantSub: a.string().required(),
        fullName: a.string().required(),
        institutionalId: a.string().required(),
        email: a.string().required(),
        phone: a.string().required(),
        department: a.string().required(),
        role: a.string().required(),
        academicYear: a.string(),
        designation: a.string(),
        programmeTrack: a.string(),
        areaOfInterest: a.string(),
        technicalSkills: a.string(),
        emailVerified: a.boolean().default(true),
        status: a.string().required(),
        adminRemarks: a.string(),
        confirmationEmailSent: a.boolean().default(false),
        approvalEmailSent: a.boolean().default(false),
        reviewedBy: a.string(),
        reviewedAt: a.datetime(),
      })
      .secondaryIndexes((index) => [
        index('applicationId').queryField('listApplicationByApplicationId'),
        index('email').queryField('listApplicationsByEmail'),
        index('applicantSub').queryField('listApplicationsBySub'),
      ])
      .authorization((allow) => [
        allow.ownerDefinedIn('applicantSub').to(['read']),
        allow.groups(['Admin']).to(['read', 'update', 'delete']),
      ]),

    ApplicationTimelineEvent: a
      .model({
        applicationId: a.string().required(),
        applicantSub: a.string(),
        stageKey: a.string().required(),
        stageTitle: a.string().required(),
        description: a.string().required(),
        actorEmail: a.string(),
      })
      .secondaryIndexes((index) => [
        index('applicationId').queryField('listTimelineByApplicationId'),
      ])
      .authorization((allow) => [
        allow.ownerDefinedIn('applicantSub').to(['read']),
        allow.groups(['Admin']).to(['create', 'read']),
      ]),

    Project: a
      .model({
        title: a.string().required(),
        problemStatement: a.string().required(),
        description: a.string().required(),
        domain: a.string().required(),
        technologies: a.string(),
        teamMembers: a.string(),
        facultyGuide: a.string(),
        githubUrl: a.string(),
        expectedCompletion: a.string(),
        status: a.string().default('Submitted'),
        reviewRemarks: a.string(),
        ownerSub: a.string().required(),
        ownerName: a.string(),
      })
      .authorization((allow) => [
        allow.publicApiKey().to(['read']),
        allow.ownerDefinedIn('ownerSub').to(['create', 'read', 'update']),
        allow.groups(['Admin', 'Faculty']).to(['read', 'update']),
      ]),

    Activity: a
      .model({
        title: a.string().required(),
        description: a.string(),
        category: a.string(),
        activityDate: a.string(),
        activityTime: a.string(),
        venue: a.string(),
        organizer: a.string(),
        eligibility: a.string(),
        deadline: a.string(),
        maxParticipants: a.integer(),
        status: a.string().default('Published'),
      })
      .authorization((allow) => [
        allow.publicApiKey().to(['read']),
        allow.authenticated().to(['read']),
        allow.groups(['Admin']).to(['create', 'read', 'update', 'delete']),
      ]),

    ActivityRegistration: a
      .model({
        activityId: a.string().required(),
        userSub: a.string().required(),
        userEmail: a.string(),
        fullName: a.string(),
        department: a.string(),
      })
      .authorization((allow) => [
        allow.ownerDefinedIn('userSub').to(['create', 'read', 'delete']),
        allow.groups(['Admin', 'Faculty']).to(['read']),
      ]),

    GPURequest: a
      .model({
        projectName: a.string().required(),
        purpose: a.string().required(),
        gpuRequirement: a.string().required(),
        workload: a.string().required(),
        duration: a.string(),
        facultyGuide: a.string(),
        remarks: a.string(),
        status: a.string().default('Pending'),
        adminRemarks: a.string(),
        userSub: a.string().required(),
      })
      .authorization((allow) => [
        allow.ownerDefinedIn('userSub').to(['create', 'read']),
        allow.groups(['Admin']).to(['read', 'update', 'delete']),
      ]),

    Announcement: a
      .model({
        title: a.string().required(),
        body: a.string().required(),
        targetRole: a.string().default('All'),
        isPublished: a.boolean().default(true),
      })
      .authorization((allow) => [
        allow.publicApiKey().to(['read']),
        allow.authenticated().to(['read']),
        allow.groups(['Admin']).to(['create', 'read', 'update', 'delete']),
      ]),

    Notification: a
      .model({
        userSub: a.string().required(),
        title: a.string().required(),
        message: a.string().required(),
        isRead: a.boolean().default(false),
      })
      .authorization((allow) => [
        allow.ownerDefinedIn('userSub').to(['read', 'update']),
        allow.groups(['Admin']).to(['create', 'read']),
      ]),

    MediaItem: a
      .model({
        title: a.string().required(),
        description: a.string(),
        mediaType: a.string().required(),
        sourceKind: a.string().required(),
        category: a.string().default('Centre Showcase'),
        storageKey: a.string(),
        externalUrl: a.string(),
        isPublished: a.boolean().default(true),
      })
      .authorization((allow) => [
        allow.publicApiKey().to(['read']),
        allow.authenticated().to(['read']),
        allow.groups(['Admin']).to(['create', 'read', 'update', 'delete']),
      ]),

    ApplicationPayload: a.customType({
      applicationId: a.string(),
      reference: a.string(),
      kind: a.string(),
      title: a.string(),
      fullName: a.string(),
      institutionalId: a.string(),
      email: a.string(),
      department: a.string(),
      role: a.string(),
      academicYear: a.string(),
      designation: a.string(),
      programmeTrack: a.string(),
      emailVerified: a.boolean(),
      status: a.string(),
      statusLabel: a.string(),
      statusSummary: a.string(),
      adminRemarks: a.string(),
      confirmationEmailSent: a.boolean(),
      approvalEmailSent: a.boolean(),
      reviewedAt: a.string(),
      createdAt: a.string(),
      stepsJson: a.string(),
      timelineJson: a.string(),
      emailSent: a.boolean(),
      emailProvider: a.string(),
    }),

    submitProgrammeApplication: a
      .mutation()
      .arguments({
        fullName: a.string().required(),
        institutionalId: a.string().required(),
        phone: a.string().required(),
        department: a.string().required(),
        role: a.string().required(),
        academicYear: a.string(),
        designation: a.string(),
        programmeTrack: a.string(),
        areaOfInterest: a.string(),
        technicalSkills: a.string(),
      })
      .returns(a.ref('ApplicationPayload'))
      .authorization((allow) => [allow.authenticated()])
      .handler(a.handler.function(submitApplicationFn)),

    reviewProgrammeApplication: a
      .mutation()
      .arguments({
        applicationId: a.string().required(),
        status: a.string().required(),
        remarks: a.string(),
      })
      .returns(a.ref('ApplicationPayload'))
      .authorization((allow) => [allow.groups(['Admin'])])
      .handler(a.handler.function(reviewApplicationFn)),

    trackProgrammeApplication: a
      .query()
      .arguments({
        ref: a.string().required(),
      })
      .returns(a.ref('ApplicationPayload'))
      .authorization((allow) => [allow.publicApiKey(), allow.authenticated()])
      .handler(a.handler.function(trackApplicationFn)),
  })
  .authorization((allow) => [
    allow.resource(submitApplicationFn),
    allow.resource(reviewApplicationFn),
    allow.resource(trackApplicationFn),
  ]);

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
    apiKeyAuthorizationMode: {
      expiresInDays: 365,
    },
  },
});
