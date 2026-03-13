import { NextRequest, NextResponse } from 'next/server';
import { categorizeWithLLM } from '@/lib/categorize-llm';

export async function POST(request: NextRequest) {
  try {
    const { description, amount } = await request.json();
    
    if (!description) {
      return NextResponse.json(
        { error: 'Description is required' },
        { status: 400 }
      );
    }
    
    try {
      const result = await categorizeWithLLM(description, amount);
      
      return NextResponse.json({
        ...result,
        source: 'llm',
        ai_model: process.env.OPENAI_MODEL || 'gpt-4o-mini'
      });
    } catch (error: any) {
      if (error.message === 'OpenAI API not configured') {
        return NextResponse.json(
          { 
            error: 'OpenAI API not configured',
            fallback: true
          },
          { status: 503 }
        );
      }
      throw error;
    }
    
  } catch (error: any) {
    console.error('Categorization error:', error);
    return NextResponse.json(
      { error: 'Failed to categorize transaction', details: error.message },
      { status: 500 }
    );
  }
}

