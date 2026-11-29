import { IsInt, IsUUID, Max, Min } from "class-validator";
export class CreateDonationDto {
  @IsUUID("4")
  productId!: string;
  @IsUUID("4")
  foundationId!: string;
  @IsInt() @Min(1) @Max(100000)
  quantity!: number;
}
