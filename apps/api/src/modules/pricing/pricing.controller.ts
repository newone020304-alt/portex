import { Controller, Post, Get, Body, Param } from '@nestjs/common';
import { PricingService, FareQuoteRequest } from './pricing.service';

@Controller('quotes')
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  @Post()
  generateQuotes(@Body() body: FareQuoteRequest) {
    return this.pricingService.generateQuotes(body);
  }

  @Get(':id')
  getQuoteById(@Param('id') id: string) {
    return this.pricingService.getQuoteById(id);
  }
}

