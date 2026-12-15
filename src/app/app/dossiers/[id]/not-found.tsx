import Link from 'next/link';
import { FileText, ArrowLeft } from 'lucide-react';

export default function DossierNotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-ink-600 bg-ink-900">
        <FileText className="h-6 w-6 text-mist-400" />
      </div>
      <h1 className="text-xl font-semibold text-mist-100">Dossier not found</h1>
      <p className="max-w-sm text-sm text-mist-400">
        It may have been deleted, or the storage backend was reset. Run the simulator to generate a fresh one.
      </p>
      <Link href="/app/dossiers" className="btn btn-ghost btn-sm">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to dossiers
      </Link>
    </div>
  );
}
