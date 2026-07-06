import { motion } from "motion/react";
import { TrendingUp, TrendingDown, Users, Image, Clock, CheckCircle2, Upload, FileCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useApi } from "../lib/useApi";

export function Dashboard() {
  const api = useApi();
  const [data, setData] = useState<{
    totalModels: number;
    totalMedia: number;
    pendingReview: number;
    approvedMedia: number;
    recent: Array<{ id: string; type: "upload" | "approval"; title: string; time: string }>;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    (async () => {
      try {
        const d = await api.getDashboard();
        if (!cancelled) setData(d);
      } catch (e) {
        if (!cancelled) toast.error(e instanceof Error ? e.message : "Failed to load dashboard");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api]);

  const stats = useMemo(() => {
    return [
      { title: "Total Models", value: data?.totalModels ?? 0, trend: "up" as const, icon: Users },
      { title: "Total Media", value: data?.totalMedia ?? 0, trend: "up" as const, icon: Image },
      { title: "Pending Review", value: data?.pendingReview ?? 0, trend: "down" as const, icon: Clock },
      { title: "Approved Content", value: data?.approvedMedia ?? 0, trend: "up" as const, icon: CheckCircle2 },
    ];
  }, [data]);

  return (
    <div className="p-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mb-8"
      >
        <h1 className="mb-2">Dashboard</h1>
        <p className="text-muted-foreground" style={{ fontSize: '0.875rem', fontWeight: 400 }}>
          Overview of your content management platform
        </p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: index * 0.1 }}
            className="bg-card border border-border rounded-2xl p-6 hover:border-border/50 transition-all duration-200"
          >
            <div className="flex items-start justify-between mb-4">
              <div className="p-3 bg-primary/10 rounded-xl">
                <stat.icon className="w-6 h-6 text-primary" />
              </div>
              <div
                className={`flex items-center gap-1 px-2 py-1 rounded-lg ${
                  stat.trend === "up" ? "bg-success/10 text-success" : "bg-warning/10 text-warning"
                }`}
              >
                {stat.trend === "up" ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                <span style={{ fontSize: "0.75rem", fontWeight: 500 }}>Live</span>
              </div>
            </div>
            <h2 className="mb-1">{isLoading ? "—" : stat.value.toLocaleString()}</h2>
            <p className="text-muted-foreground" style={{ fontSize: '0.875rem' }}>
              {stat.title}
            </p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
          className="bg-card border border-border rounded-2xl p-6"
        >
          <h3 className="mb-6">Recent Activity</h3>
          <div className="space-y-4">
            {isLoading ? (
              <div className="text-sm text-muted-foreground">Loading…</div>
            ) : (data?.recent ?? []).length === 0 ? (
              <div className="text-sm text-muted-foreground">No recent activity.</div>
            ) : (data?.recent ?? []).map((activity, index) => (
              <motion.div
                key={activity.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: 0.5 + index * 0.05 }}
                className="flex items-start gap-4 p-3 rounded-xl hover:bg-accent/50 transition-all duration-200"
              >
                <div
                  className={`p-2 rounded-lg flex-shrink-0 ${
                    activity.type === "upload"
                      ? "bg-primary/10"
                      : "bg-success/10"
                  }`}
                >
                  {activity.type === "upload" ? (
                    <Upload className="w-5 h-5 text-primary" />
                  ) : (
                    <CheckCircle2 className="w-5 h-5 text-success" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-foreground" style={{ fontSize: '0.875rem' }}>
                    {activity.title}
                  </p>
                  <p className="text-muted-foreground mt-1" style={{ fontSize: '0.75rem' }}>
                    {new Date(activity.time).toLocaleString()}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.5 }}
          className="bg-card border border-border rounded-2xl p-6"
        >
          <h3 className="mb-6">Quick Stats</h3>
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-muted-foreground" style={{ fontSize: '0.875rem' }}>
                  Approval Rate
                </span>
                <span className="text-foreground" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  —
                </span>
              </div>
              <div className="bg-muted rounded-full h-2 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: "0%" }}
                  transition={{ duration: 1, delay: 0.6 }}
                  className="bg-success h-full rounded-full"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-muted-foreground" style={{ fontSize: '0.875rem' }}>
                  Storage Usage
                </span>
                <span className="text-foreground" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  —
                </span>
              </div>
              <div className="bg-muted rounded-full h-2 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: "0%" }}
                  transition={{ duration: 1, delay: 0.7 }}
                  className="bg-primary h-full rounded-full"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-muted-foreground" style={{ fontSize: '0.875rem' }}>
                  Review Progress
                </span>
                <span className="text-foreground" style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  —
                </span>
              </div>
              <div className="bg-muted rounded-full h-2 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: "0%" }}
                  transition={{ duration: 1, delay: 0.8 }}
                  className="bg-warning h-full rounded-full"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-border">
              <div className="flex items-center justify-between mb-3">
                <span className="text-muted-foreground" style={{ fontSize: '0.875rem' }}>
                  Top Performers
                </span>
              </div>
              <div className="text-sm text-muted-foreground">Connect analytics to populate this section.</div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
