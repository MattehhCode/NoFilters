import Link from "next/link";

export default function NotFound() {
  return (
    <section className="card text-center">
      <h1 className="text-2xl font-bold">Pagina non trovata</h1>
      <Link className="btn mt-4 inline-block" href="/">Torna alla home</Link>
    </section>
  );
}
