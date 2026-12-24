import { Outlet } from "react-router-dom";
import Navbar from "./Navbar.jsx";

const Layout = () => (
  <div className="min-h-screen bg-[#111114] text-[#F5F5F7]">
    <Navbar />
    <main className="mx-auto max-w-[1380px] px-4 pt-5 pb-10 sm:px-6 lg:px-8">
      <Outlet />
    </main>
  </div>
);

export default Layout;
