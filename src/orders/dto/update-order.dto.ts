import { PartialType } from '@nestjs/mapped-types';
import { IsEnum, IsNotEmpty } from 'class-validator';

import { CreateOrderDto } from './create-order.dto';
import { OrderStatus } from '@prisma/client';

export class UpdateOrderDto extends PartialType(CreateOrderDto) {
    @IsEnum(OrderStatus, { message: `El estado debe ser uno de los siguientes valores: ${Object.values(OrderStatus).join(', ')}` })
    @IsNotEmpty({ message: 'El estado es obligatorio' })
    status: OrderStatus;
}
