import { Switch, Route } from "wouter";
import { Layout } from "./components/Layout";
import DashboardPage from "./pages/dashboard";
import ProductsPage from "./pages/products";
import PostsPage from "./pages/posts";
import SettingsPage from "./pages/settings";

export default function App() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={DashboardPage} />
        <Route path="/products" component={ProductsPage} />
        <Route path="/posts" component={PostsPage} />
        <Route path="/settings" component={SettingsPage} />
      </Switch>
    </Layout>
  );
}
