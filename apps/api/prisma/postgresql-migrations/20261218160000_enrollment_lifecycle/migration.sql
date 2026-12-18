ALTER TYPE "EnrollmentStatus" ADD VALUE 'CANCELLED';

ALTER TABLE "Enrollment"
  ADD COLUMN "groupId" TEXT,
  ADD COLUMN "schoolYear" INTEGER,
  ADD COLUMN "endedOn" DATE,
  ADD COLUMN "endReason" TEXT;

UPDATE "Enrollment" AS e SET
  "groupId" = s."groupId",
  "schoolYear" = COALESCE(
    (SELECT (substring(c."body" FROM '^CONTRATO DE AULAS DE BALLET · ([0-9]{4})'))::integer
       FROM "Contract" AS c WHERE c."enrollmentId" = e.id),
    (SELECT EXTRACT(YEAR FROM MIN(ch."dueDate"))::integer FROM "Charge" AS ch
       WHERE ch."enrollmentId" = e.id AND ch.kind = 'TUITION'),
    EXTRACT(YEAR FROM e."createdAt")::integer
  )
FROM "Student" AS s WHERE s.id = e."studentId";

DROP INDEX "Enrollment_studentId_key";
ALTER TABLE "Enrollment" ALTER COLUMN "groupId" SET NOT NULL, ALTER COLUMN "schoolYear" SET NOT NULL;
ALTER TABLE "Enrollment" ADD CONSTRAINT "Enrollment_groupId_fkey"
  FOREIGN KEY ("groupId") REFERENCES "ClassGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Enrollment_studentId_schoolYear_idx" ON "Enrollment"("studentId", "schoolYear");
CREATE INDEX "Enrollment_groupId_status_idx" ON "Enrollment"("groupId", "status");

CREATE TABLE "RecoveryCode" (
  "tokenHash" TEXT NOT NULL,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RecoveryCode_pkey" PRIMARY KEY ("tokenHash")
);
CREATE INDEX "RecoveryCode_userId_idx" ON "RecoveryCode"("userId");

CREATE TABLE "AuditEvent" (
  "id" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "subjectId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "details" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AuditEvent_subjectId_createdAt_idx" ON "AuditEvent"("subjectId", "createdAt");
CREATE INDEX "AuditEvent_createdAt_idx" ON "AuditEvent"("createdAt");
