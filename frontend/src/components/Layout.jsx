import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

const Layout = ({ children, showSidebar = true }) => {
  return (
    <div className="flex h-screen overflow-hidden" style={{ background: "#0b0d17" }}>
      {showSidebar && <Sidebar />}
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        <Navbar />
        <main
          className="flex-1 overflow-y-auto scrollbar-thin pb-16 lg:pb-0"
          style={{ background: "#0b0d17" }}
        >
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
