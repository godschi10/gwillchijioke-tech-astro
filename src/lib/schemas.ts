import { z } from 'zod';

const fragments = z.record(z.string(), z.unknown());
const loose = <T extends z.ZodRawShape>(shape: T) => z.looseObject(shape);

export const PostSchema = loose({
  slug: z.string().min(1),
  url: z.string().optional(),
  canonical: z.string().optional(),
  title: z.string().min(1),
  seoTitle: z.string().optional(),
  description: z.string().optional(),
  ogImage: z.string().optional(),
  articleClass: z.string().optional(),
  wpPostId: z.union([z.string(), z.number()]).optional(),
  status: z.enum(['published', 'draft']).default('published'),
  noindex: z.boolean().optional().default(false),
  fragments: fragments.default({}),
});

export const PageSchema = loose({
  name: z.string().optional(),
  route: z.string().optional(),
  canonical: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  body: z.string().optional(),
  bodyClass: z.string().optional(),
  status: z.enum(['published', 'draft']).default('published'),
  noindex: z.boolean().optional().default(false),
});

export const TaxonomySchema = PageSchema;
export const PaginationSchema = PageSchema;

export const ToolSchema = loose({
  slug: z.string().min(1),
  canonical: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  body: z.string().optional(),
  status: z.enum(['published', 'draft']).default('published'),
});

export function validate<T>(schema: z.ZodType<T>, value: unknown, label: string): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid ${label}: ${details}`);
  }
  return parsed.data;
}
