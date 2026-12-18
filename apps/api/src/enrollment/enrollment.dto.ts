import {
  Equals,
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class FamilyPreviewDto {
  @IsString() @Length(2, 120) studentName!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) birthDate!: string;
  @IsString() @Length(1, 100) groupId!: string;
  @IsOptional() @IsString() @Length(0, 120) experience?: string;
  @IsOptional() @IsString() @Length(0, 1000) healthNotes?: string;
  @IsOptional() @IsString() @Length(1, 100) studentId?: string;
}

export class PreviewDto extends FamilyPreviewDto {
  @IsString() @Length(2, 120) guardianName!: string;
  @Matches(/^[0-9.\- ]{11,18}$/) cpf!: string;
  @Matches(/^[0-9+()\- ]{10,22}$/) phone!: string;
  @IsEmail() @Length(3, 254) email!: string;
  @IsOptional() @IsString() @Length(0, 240) address?: string;
}

export class FamilyEnrollmentDto extends FamilyPreviewDto {
  @Equals(true) accepted!: true;
  @IsString() @Length(2, 120) signature!: string;
  @Matches(/^[a-f0-9]{64}$/) contractDigest!: string;
}
export class EnrollmentDto extends PreviewDto {
  @IsString() @Length(12, 128) password!: string;
  @Equals(true) accepted!: true;
  @IsString() @Length(2, 120) signature!: string;
  @Matches(/^[a-f0-9]{64}$/) contractDigest!: string;
}

export class SettingsDto {
  @IsInt() @Min(2020) @Max(2100) year!: number;
  @IsBoolean() enrollmentOpen!: boolean;
  @IsInt() @Min(0) @Max(100000000) enrollmentFee!: number;
  @IsInt() @Min(0) @Max(100000000) tuition!: number;
  @IsInt() @Min(0) @Max(100000000) discount!: number;
  @IsInt() @Min(1) @Max(28) dueDay!: number;
  @IsInt() @Min(0) @Max(100) finePercent!: number;
  @IsInt() @Min(0) @Max(100) interestPercent!: number;
  @IsInt() @Min(1) @Max(12) firstMonth!: number;
  @IsInt() @Min(1) @Max(12) lastMonth!: number;
  @IsString() @Length(0, 2000) paymentDirections!: string;
  @IsString() @Length(0, 30000) contractTerms!: string;
}
