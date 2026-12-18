import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import type { StudentStatus } from '../generated/prisma/client';

class LessonDto {
  @IsInt() @Min(0) @Max(6) weekday!: number;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) startsAt!: string;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/) endsAt!: string;
}

export class GroupDto {
  @IsString() @Length(2, 80) @Matches(/\S/) name!: string;
  @IsString() @Length(1, 80) @Matches(/\S/) room!: string;
  @IsString() @Length(0, 1000) description!: string;
  @IsInt() @Min(0) @Max(120) minAge!: number;
  @IsInt() @Min(0) @Max(120) maxAge!: number;
  @IsInt() @Min(1) @Max(200) capacity!: number;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(28)
  @ValidateNested({ each: true })
  @Type(() => LessonDto)
  lessons!: LessonDto[];
}

class MarkDto {
  @IsString() @Length(1, 100) studentId!: string;
  @IsBoolean() present!: boolean;
}

export class AttendanceDto {
  @IsString() @Length(1, 100) groupId!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date!: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique((mark: MarkDto) => mark?.studentId)
  @ValidateNested({ each: true })
  @Type(() => MarkDto)
  marks!: MarkDto[];
}

export class EvaluationDto {
  @IsString() @Length(1, 100) studentId!: string;
  @IsInt() @Min(2020) @Max(2100) year!: number;
  @IsInt() @Min(1) @Max(4) term!: number;
  @IsInt() @Min(1) @Max(5) technique!: number;
  @IsInt() @Min(1) @Max(5) posture!: number;
  @IsInt() @Min(1) @Max(5) musicality!: number;
  @IsInt() @Min(1) @Max(5) expression!: number;
  @IsInt() @Min(1) @Max(5) discipline!: number;
  @IsString() @Length(0, 3000) comment!: string;
}

export class NoticeDto {
  @IsString() @Length(2, 160) @Matches(/\S/) title!: string;
  @IsString() @Length(2, 5000) @Matches(/\S/) body!: string;
}

export class StudentDto {
  @IsString() @Length(2, 120) @Matches(/\S/) name!: string;
  @IsString() @Length(1, 100) groupId!: string;
  @IsString() @Length(0, 1000) healthNotes!: string;
  @IsOptional() @IsIn(['ACTIVE', 'INACTIVE']) status?: StudentStatus;
}

export class PhotoDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date!: string;
  @IsString() @Length(0, 500) caption!: string;
  @Matches(/^[a-z\d]+(,[a-z\d]+)*$/) @Length(1, 6000) studentIds!: string;
}
