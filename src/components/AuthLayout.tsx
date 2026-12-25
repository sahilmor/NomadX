import { Link } from "react-router-dom";

const AuthLayout = ({ children }: { children: React.ReactNode }) => (
  <div className="terrain flex min-h-screen flex-col px-4 pb-10 sm:px-8">
    <Link to="/" className="self-start py-5 text-[26px] font-black tracking-[-0.03em]" aria-label="NomadX home">
      nomadx
    </Link>
    <div className="m-auto w-full max-w-md">{children}</div>
  </div>
);

export default AuthLayout;
