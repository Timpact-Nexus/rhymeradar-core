import { supabase } from '@/lib/supabase'

export default async function TestPage() {
  const { data, error } = await supabase
    .from('suffix_groups')
    .select('suffix_name, description')
  
  if (error) {
    return <div className="p-8">Error: {error.message}</div>
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Supabase Connection Test</h1>
      <ul className="space-y-2">
        {data?.map((group) => (
          <li key={group.suffix_name} className="border p-2">
            <strong>{group.suffix_name}</strong>: {group.description}
          </li>
        ))}
      </ul>
    </div>
  )
}