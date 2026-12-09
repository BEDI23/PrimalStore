// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import ShareButton from "./ShareButton";
import { facebookShareUrl, whatsappShareUrl } from "@/lib/share";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const URL_PRODUIT = "https://plamastore.net/produits/7";
const props = {
  url: URL_PRODUIT,
  title: "Huile essentielle",
  text: "Huile essentielle — 12 500 FCFA",
};

// jsdom n'implémente pas ResizeObserver, requis par le positionnement Radix.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

function definirNavigator(nom: "share" | "clipboard", valeur: unknown) {
  Object.defineProperty(navigator, nom, { value: valeur, configurable: true });
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "clipboard");
});

describe("ShareButton avec navigator.share", () => {
  it("un clic appelle navigator.share avec { title, text, url }", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    definirNavigator("share", share);
    const user = userEvent.setup();

    render(<ShareButton {...props} />);
    await user.click(screen.getByRole("button", { name: /partager/i }));

    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({
      title: props.title,
      text: props.text,
      url: props.url,
    });
    expect(screen.queryByRole("menuitem")).toBeNull();
  });

  it("ignore silencieusement l'annulation par l'utilisateur (AbortError)", async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException("annulé", "AbortError"));
    definirNavigator("share", share);
    const user = userEvent.setup();

    render(<ShareButton {...props} />);
    await user.click(screen.getByRole("button", { name: /partager/i }));

    await waitFor(() => expect(share).toHaveBeenCalled());
    expect(screen.queryByRole("menuitem")).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("ouvre le menu de secours si le partage natif échoue autrement", async () => {
    const share = vi
      .fn()
      .mockRejectedValue(new DOMException("refusé", "NotAllowedError"));
    definirNavigator("share", share);
    const user = userEvent.setup();

    render(<ShareButton {...props} />);
    await user.click(screen.getByRole("button", { name: /partager/i }));

    expect(
      await screen.findByRole("menuitem", { name: /whatsapp/i }),
    ).toBeInTheDocument();
    expect(toast.error).not.toHaveBeenCalled();
  });
});

describe("ShareButton sans navigator.share", () => {
  it("le clic ouvre un menu avec les liens WhatsApp et Facebook", async () => {
    const user = userEvent.setup();

    render(<ShareButton {...props} />);
    await user.click(screen.getByRole("button", { name: /partager/i }));

    const whatsapp = await screen.findByRole("menuitem", { name: /whatsapp/i });
    expect(whatsapp).toHaveAttribute(
      "href",
      whatsappShareUrl(props.text, props.url),
    );
    expect(whatsapp).toHaveAttribute("target", "_blank");
    expect(whatsapp).toHaveAttribute("rel", "noopener noreferrer");

    const facebook = screen.getByRole("menuitem", { name: /facebook/i });
    expect(facebook).toHaveAttribute("href", facebookShareUrl(props.url));
    expect(facebook).toHaveAttribute("target", "_blank");
    expect(facebook).toHaveAttribute("rel", "noopener noreferrer");

    expect(
      screen.getByRole("menuitem", { name: /copier le lien/i }),
    ).toBeInTheDocument();
  });

  it("« Copier le lien » écrit l'URL dans le presse-papiers et confirme par un toast", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    definirNavigator("clipboard", { writeText });

    render(<ShareButton {...props} />);
    await user.click(screen.getByRole("button", { name: /partager/i }));
    await user.click(
      await screen.findByRole("menuitem", { name: /copier le lien/i }),
    );

    expect(writeText).toHaveBeenCalledWith(props.url);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Lien copié"));
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("affiche un toast d'erreur, sans lever, si le presse-papiers refuse", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error("refusé"));
    definirNavigator("clipboard", { writeText });

    render(<ShareButton {...props} />);
    await user.click(screen.getByRole("button", { name: /partager/i }));
    await user.click(
      await screen.findByRole("menuitem", { name: /copier le lien/i }),
    );

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(toast.success).not.toHaveBeenCalled();
  });
});
