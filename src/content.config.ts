import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const projects = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/projects" }),
  schema: z.object({
    sheet: z.string(),
    title: z.string(),
    drawing: z.string(),
    label: z.string(),
    intro: z.string(),
    numbers: z
      .array(z.object({ value: z.string(), text: z.string(), note: z.string().optional() }))
      .max(3),
    links: z
      .object({ code: z.url().optional(), video: z.url().optional(), docs: z.url().optional() })
      .optional(),
  }),
});

export const collections = { projects };
