import React from 'react';
import { redirect } from 'next/navigation';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import SupportForm from '@/components/support/SupportForm';
import { MessageCircle, Clock, CheckCircle, AlertTriangle } from 'lucide-react';

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Help & Support",
};

interface SupportCategory {
  id: string;
  name: string;
  description?: string;
  color: string;
  sort_order: number;
  is_active: boolean;
}

// Helper to create Supabase server client
async function createServerSupabaseClient() {
  const cookieStore = await cookies();
  
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Ignore - Server Component limitation
          }
        },
      },
    }
  );
}

export default async function SupportPage({ searchParams }: { searchParams?: Promise<{ topic?: string | string[] }> }) {
  // /support?topic=product (homepage "Didn't find what you were looking for?") pre-fills a product request.
  const topic = (await searchParams)?.topic;
  const isProductRequest = topic === 'product';
  const initialSubject = isProductRequest ? 'Product request' : '';
  const initialMessage = isProductRequest ? 'I could not find this product on your website:\n\nProduct / brand / shade: ' : '';

  // Get user (may be null for public access)
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  // Fetch support categories from database directly (public access via RLS)
  const { data: categories, error: categoriesError } = await supabase
    .from('support_categories')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  
  const supportCategories: SupportCategory[] = categories || [];
  
  return (
    <main className="mx-auto max-w-7xl px-3 py-5 md:px-4 md:py-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <MessageCircle className="h-8 w-8 text-gold-dark" />
            <h1 className="text-2xl font-bold text-foreground md:text-3xl">
              Help & Support
            </h1>
          </div>
          <p className="text-base text-muted-foreground max-w-2xl mx-auto md:text-lg">
            Need help with an order, have a question, or want to suggest a product? We're here for you! Submit your request and our team will respond within 24 hours.
          </p>
        </div>

        <div className="grid gap-5 md:gap-8 lg:grid-cols-3">
          {/* Support Form */}
          <div className="lg:col-span-2">
            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm md:p-6">
              <h2 className="text-xl font-semibold text-foreground mb-2">
                How Can We Help You?
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                Whether it's a support issue, general inquiry, or product suggestion - we're all ears!
              </p>
              <SupportForm
                key={isProductRequest ? 'product' : 'general'}
                categories={supportCategories}
                user={user}
                initialSubject={initialSubject}
                initialMessage={initialMessage}
              />
            </div>
          </div>

          {/* Support Information */}
          <div className="space-y-6">
            {/* Response Time */}
            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm md:p-6">
              <div className="flex items-center gap-3 mb-4">
                <Clock className="h-5 w-5 text-gold-dark" />
                <h3 className="text-lg font-semibold text-foreground">Response Time</h3>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-500"></div>
                  <span className="text-foreground/80">General Inquiries: 24 hours</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-yellow-500"></div>
                  <span className="text-foreground/80">Order Issues: 12 hours</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-red-500"></div>
                  <span className="text-foreground/80">Urgent Issues: 4 hours</span>
                </div>
              </div>
            </div>

            {/* Support Categories */}
            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm md:p-6">
              <div className="flex items-center gap-3 mb-4">
                <AlertTriangle className="h-5 w-5 text-gold-dark" />
                <h3 className="text-lg font-semibold text-foreground">Common Issues</h3>
              </div>
              <div className="space-y-2 text-sm">
                {supportCategories.slice(0, 4).map((category: SupportCategory) => (
                  <div key={category.id} className="flex items-center gap-2">
                    <div 
                      className="w-2 h-2 rounded-full" 
                      style={{ backgroundColor: category.color }}
                    ></div>
                    <span className="text-foreground/80">{category.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Contact Alternatives */}
            <div className="rounded-2xl border border-border bg-white p-4 shadow-sm md:p-6">
              <div className="flex items-center gap-3 mb-4">
                <CheckCircle className="h-5 w-5 text-gold-dark" />
                <h3 className="text-lg font-semibold text-foreground">Other Ways to Reach Us</h3>
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <div className="text-muted-foreground">Email</div>
                  <a 
                    href="mailto:kbstylish2019@gmail.com" 
                    className="font-medium text-brand-blue hover:underline"
                  >
                    kbstylish2019@gmail.com
                  </a>
                </div>
                <div>
                  <div className="text-muted-foreground">Phone</div>
                  <a 
                    href="tel:+9779801227448" 
                    className="font-medium text-brand-blue hover:underline"
                  >
                    +977 9801227448
                  </a>
                </div>
                <div>
                  <div className="text-muted-foreground">Hours</div>
                  <div className="text-foreground/80">Mon-Fri: 9 AM - 6 PM NPT</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
