import Link from "next/link";
export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-3xl font-bold">Página no encontrada</h1>
      <Link href="/" className="mt-5 inline-block text-blue-400">
        Volver al dashboard
      </Link>
    </div>
  );
}
