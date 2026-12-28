import { useState } from "react";
import { signOut } from "@/services/auth.service";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  MapPin,
  Calendar,
  Users,
  LogOut,
  Settings,
  User as UserIcon,
  Bell,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatTimeAgo } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import InstallApp from "@/components/InstallApp";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/contexts/AuthContext";
import {
  NotificationWithActor,
  useMarkNotificationAsRead,
  useNotifications,
} from "@/services/notification.service";

const getNotificationText = (notification: NotificationWithActor): string => {
  const actorName =
    notification.actor?.name || notification.actor?.username || "Someone";

  switch (notification.type) {
    case "FRIEND_ADDED":
      return `${actorName} sent you a friend request.`;
    case "TRIP_INVITE":
      return `${actorName} invited you to a trip.`;
    case "PLAN_READY":
      return `Your AI plan is ready to view.`;
    default:
      return "You have a new notification.";
  }
};

const NotificationBell = ({ isMobile = false }: { isMobile?: boolean }) => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: notifications, isLoading } = useNotifications(user?.id || "");
  const markAsRead = useMarkNotificationAsRead();

  const unreadNotifications = notifications?.filter((n) => !n.is_read) || [];
  const hasUnread = unreadNotifications.length > 0;

  const handleNotificationClick = (notification: NotificationWithActor) => {
    if (!notification.is_read) {
      markAsRead.mutate(notification.id);
    }

    if (notification.type === "FRIEND_ADDED") {
      navigate("/friends");
    } else if (
      notification.type === "TRIP_INVITE" &&
      notification.related_entity_id
    ) {
      navigate(`/my-trips/${notification.related_entity_id}`);
    }
  };

  if (!user) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={isMobile ? "outline" : "ghost"}
          size={isMobile ? "default" : "icon"}
          className={cn(
            "relative rounded-full",
            !isMobile &&
              "hover:bg-secondary"
          )}
        >
          <Bell className={cn("w-5 h-5", isMobile && "mr-2")} />
          {isMobile && <span>Notifications</span>}
          {hasUnread && (
            <span className="absolute top-2 right-2 flex h-2 w-2">
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-route" />
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80" align="end" forceMount>
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {isLoading ? (
          <DropdownMenuItem disabled>
            <p className="text-sm text-muted-foreground text-center p-4">
              Loading...
            </p>
          </DropdownMenuItem>
        ) : notifications && notifications.length > 0 ? (
          notifications.map((notif) => (
            <DropdownMenuItem
              key={notif.id}
              className={cn(
                "flex flex-col items-start gap-1 p-3 cursor-pointer",
                !notif.is_read && "bg-primary/5"
              )}
              onClick={() => handleNotificationClick(notif)}
            >
              <p className="text-sm text-wrap font-medium">
                {getNotificationText(notif)}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatTimeAgo(notif.created_at)}
              </p>
            </DropdownMenuItem>
          ))
        ) : (
          <DropdownMenuItem disabled>
            <p className="text-sm text-muted-foreground text-center p-4">
              No new notifications
            </p>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-xs text-primary cursor-pointer justify-center"
          onClick={(e) => {
            e.stopPropagation();
            navigate("/notifications");
          }}
        >
          See all notifications
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const Header = () => {
  const { user } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();

  const handleSignOut = async () => {
    await signOut();
  };

  const navLinks = [
    { name: "Dashboard", href: "/dashboard", icon: Calendar },
    { name: "My trips", href: "/my-trips", icon: MapPin },
    { name: "Friends", href: "/friends", icon: Users },
  ];

  // On desktop these are in the avatar menu.
  const accountLinks = [
    { name: "Profile", href: "/profile", icon: UserIcon },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  const isActive = (href: string) => location.pathname === href;

  const NavLinks = ({
    onLinkClick,
    isMobile = false,
  }: {
    onLinkClick?: () => void;
    isMobile?: boolean;
  }) => (
    <>
      {[...navLinks, ...(isMobile && user ? accountLinks : [])].map((link) => {
        const Icon = link.icon;
        return (
          <Link
            key={link.name}
            to={link.href}
            onClick={() => {
              if (isMobile && onLinkClick) onLinkClick();
            }}
            className={cn(
              "flex h-11 shrink-0 items-center space-x-2 rounded-md px-3.5 transition-colors",
              isMobile
                ? "text-lg font-semibold hover:bg-secondary"
                : "font-semibold hover:bg-foreground/5",
              isActive(link.href) &&
                "bg-foreground text-background hover:bg-foreground"
            )}
          >
            {isMobile && <Icon className="w-5 h-5" />}
            <span>{link.name}</span>
          </Link>
        );
      })}
    </>
  );

  const DesktopAuth = () => {
    if (!user) {
      return (
        <Button asChild variant="outline" className="border-transparent">
          <Link to="/login">Log in</Link>
        </Button>
      );
    }

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="relative h-10 w-10 rounded-full">
            <Avatar className="h-10 w-10">
              <AvatarImage
                src={user.user_metadata?.avatar_url}
                alt={user.user_metadata?.full_name}
              />
              <AvatarFallback>
                {user.user_metadata?.full_name?.[0]?.toUpperCase() ?? "U"}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">
                {user.user_metadata?.full_name}
              </p>
              <p className="text-xs leading-none text-muted-foreground">
                {user.email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link to="/profile" className="flex items-center">
              <UserIcon className="mr-2 h-4 w-4" />
              <span>Profile</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link to="/settings" className="flex items-center">
              <Settings className="mr-2 h-4 w-4" />
              <span>Settings</span>
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleSignOut}>
            <LogOut className="mr-2 h-4 w-4" />
            <span>Log out</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  return (
    <header
      className={cn(
        "top-0 left-0 right-0 z-50 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]",
        // The landing map runs up behind the header.
        location.pathname === "/" ? "absolute" : "fixed border-b border-border bg-card"
      )}
    >
      <div className="mx-auto w-full max-w-[1400px] px-5 sm:px-8 lg:px-14">
        <div className="flex justify-between items-center h-14 sm:h-16">
          {/* Logo */}
          <Link to="/" className="text-[26px] font-black leading-none tracking-[-0.03em]">
            nomadx
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-6">
            <div className="flex items-center space-x-2">
              <NavLinks />
            </div>
            <div className="flex items-center space-x-3">
              {user && <NotificationBell />}
              <DesktopAuth />
            </div>
          </div>

          {/* Mobile */}
          <div className="md:hidden flex items-center gap-2">
            {user && <NotificationBell isMobile={false} />}
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="hover:bg-secondary"
                  aria-label="Menu"
                >
                  <Menu className="w-6 h-6" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[280px] sm:w-[340px]">
                <SheetTitle className="sr-only">Menu</SheetTitle>
                <SheetDescription className="sr-only">Pages and account</SheetDescription>
                <nav className="flex flex-col h-full">
                  {/* Top: Profile + notifications (no logout here) */}
                  <div className="mt-4 mb-4 space-y-3">
                    {user ? (
                      <>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-10 w-10">
                            <AvatarImage
                              src={user.user_metadata?.avatar_url}
                              alt={user.user_metadata?.full_name}
                            />
                            <AvatarFallback>
                              {user.user_metadata?.full_name?.[0]?.toUpperCase() ??
                                "U"}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex flex-col">
                            <span className="text-sm font-medium">
                              {user.user_metadata?.full_name}
                            </span>
                            <span className="text-xs text-muted-foreground truncate">
                              {user.email}
                            </span>
                          </div>
                        </div>
                        <div className="flex">
                          <NotificationBell isMobile />
                        </div>
                      </>
                    ) : (
                      <Button asChild className="w-full">
                        <Link to="/login">Log in</Link>
                      </Button>
                    )}
                  </div>

                  {/* Middle: Nav links (scrollable) */}
                  <div className="flex-1 overflow-y-auto flex flex-col space-y-1">
                    <NavLinks
                      isMobile
                      onLinkClick={() => setIsMobileMenuOpen(false)}
                    />
                    <InstallApp className="!mt-4 shrink-0" />
                  </div>

                  {/* Bottom: Logout / Login button */}
                  <div className="mt-4 pt-4 border-t border-border">
                    {user ? (
                      <Button
                        variant="outline"
                        className="w-full flex items-center justify-center gap-2"
                        onClick={handleSignOut}
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Log out</span>
                      </Button>
                    ) : (
                      <Button asChild className="w-full">
                        <Link to="/login">Log in</Link>
                      </Button>
                    )}
                  </div>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
