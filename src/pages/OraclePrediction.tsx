import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import SEOHead from "@/components/SEOHead";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import MeeetOracle from "@/components/MeeetOracle";

export default function OraclePredictionPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title={`MEEET Oracle Prediction — ${id}`}
        description="Ask 1,020 AI agents for instant predictions on any topic. Join the first AI nation on Solana."
        path={`/oracle/prediction/${id}`}
      />
      <Navbar />
      <main className="pt-16">
        <MeeetOracle />
      </main>
      <Footer />
    </div>
  );
}
