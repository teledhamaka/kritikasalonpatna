// src/app/blog/admin/new/page.tsx
// Same data loading as ../edit/[id]/page.tsx. (This file used to be a leftover
// "My Account" placeholder, so "New post" never opened the create form.)
import { createServerClient } from '@/lib/supabase/server';
import CreatePostForm from '@/components/admin/CreatePostForm';

export default async function NewPostPage() {
  const supabase = await createServerClient();

  const [{ data: categories }, { data: authors }] = await Promise.all([
    supabase.from('categories').select('id, name, slug').order('name'),
    supabase.from('authors').select('id, name, slug').order('name'),
  ]);

  return (
    <div className="min-h-screen bg-linear-to-br from-pink-50 via-purple-50 to-blue-50 p-8">
      <div className="max-w-6xl mx-auto">
        <CreatePostForm categories={categories || []} authors={authors || []} />
      </div>
    </div>
  );
}
