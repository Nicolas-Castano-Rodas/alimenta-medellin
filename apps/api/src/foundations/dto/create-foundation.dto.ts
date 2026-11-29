import { IsEmail, IsString, MaxLength, MinLength } from "class-validator";
export class CreateFoundationDto {
  @IsString() @MinLength(3) @MaxLength(150)
  name!: string;
  @IsString() @MinLength(2) @MaxLength(100)
  city!: string;
  @IsEmail() @MaxLength(250)
  contactEmail!: string;
}
