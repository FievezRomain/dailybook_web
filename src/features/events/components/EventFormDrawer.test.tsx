import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { EventFormDrawer } from "./EventFormDrawer";

describe("EventFormDrawer", () => {
  it("affiche le délai du rappel enregistré sur un rendez-vous", () => {
    render(
      <EventFormDrawer
        open
        animals={[]}
        groups={[]}
        isPremium
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        onUpdateAnimalImage={vi.fn()}
        initialEvent={{ id: 42, eventtype: "rdv", dateevent: "2099-12-19", optionnotification: "1h" }}
      />,
    );

    expect(screen.getByRole("combobox", { name: "Rappel" })).toHaveTextContent("1 heure avant");
  });

  it("permet de choisir le type lorsqu’une création démarre depuis une date seule", () => {
    render(
      <EventFormDrawer
        open
        animals={[]}
        groups={[]}
        isPremium
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        onUpdateAnimalImage={vi.fn()}
        initialEvent={{ dateevent: "2026-09-05" }}
      />,
    );

    expect(screen.getByRole("button", { name: /Soins/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /Rendez-vous médical/ })).toBeVisible();
    const eventTypeButtons = screen
      .getAllByRole("button")
      .filter((button) => button.hasAttribute("aria-pressed"));
    expect(eventTypeButtons.map((button) => button.textContent)).toEqual([
      "SoinsSélectionner et continuer",
      "Rendez-vous médicalSélectionner et continuer",
      "BaladeSélectionner et continuer",
      "EntraînementSélectionner et continuer",
      "ConcoursSélectionner et continuer",
      "DépenseSélectionner et continuer",
      "AutreSélectionner et continuer",
    ]);
    expect(eventTypeButtons.map((button) => button.querySelector("svg")?.getAttribute("data-icon-name"))).toEqual([
      "medical",
      "stethoscope",
      "compass",
      "tracking",
      "trophy",
      "expense",
      "circleCheck",
    ]);
    expect(eventTypeButtons.every((button) => button.querySelector("svg")?.getAttribute("data-icon-provider") === "material-community")).toBe(true);
    const stepNavigation = screen.getByRole("navigation", {
      name: "Étapes du formulaire",
    });
    expect(stepNavigation).toBeVisible();
    expect(
      stepNavigation.querySelectorAll('[data-slot="form-step-connector"]'),
    ).toHaveLength(3);
    expect(screen.queryByText("Finaliser")).not.toBeInTheDocument();
    expect(
      stepNavigation.querySelector('[data-slot="form-step-connector"]'),
    ).toHaveClass("left-[calc(-50%+8px)]", "right-[calc(50%+16px)]", "z-0");

    fireEvent.click(screen.getByRole("button", { name: /Soins/ }));

    expect(screen.getByRole("heading", { name: "Essentiel" })).toBeVisible();
    expect(screen.getByText("Soins")).toBeVisible();
    expect(screen.getByText("Type d’événement *")).toBeVisible();
    expect(
      document.querySelector('[data-slot="event-type-summary"]'),
    ).toHaveClass("h-10", "rounded-surface");
    expect(
      screen.getByRole("button", { name: /À faire|Terminé/, pressed: true }),
    ).toHaveClass("bg-primary", "text-primary-foreground");
    expect(
      stepNavigation.querySelector('[data-complete="true"]'),
    ).toBeInTheDocument();

  });
  it("bloque la soumission et annonce la création en cours", () => {
    render(
      <EventFormDrawer
        open
        animals={[]}
        groups={[]}
        isPremium
        isSubmitting
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        onUpdateAnimalImage={vi.fn()}
        initialEvent={{ dateevent: "2026-09-05" }}
      />,
    );

    expect(screen.getByRole("form")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Continuer" })).toBeDisabled();
  });

  it("présélectionne Tous les jours pour un nouveau soin", () => {
    render(
      <EventFormDrawer
        open
        animals={[]}
        groups={[]}
        isPremium
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        onUpdateAnimalImage={vi.fn()}
        initialEvent={{
          eventtype: "soins",
          nom: "Traitement",
          dateevent: "2026-09-05",
          datefinsoins: "2026-09-12",
          animaux: [1],
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));

    expect(screen.getByRole("combobox", { name: "Répétition" })).toHaveTextContent(
      "Tous les jours",
    );
  });

  it("modifie directement un événement simple sans demander d'occurrence", () => {
    render(
      <EventFormDrawer
        open
        animals={[]}
        groups={[]}
        isPremium
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        onUpdateAnimalImage={vi.fn()}
        initialEvent={{
          id: 42,
          eventtype: "depense",
          nom: "Croquettes",
          dateevent: "2026-09-05",
          animaux: [1],
          categoriedepense: "alimentation",
          frequencevalue: "none",
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));

    expect(
      screen.queryByText("Modifier une série récurrente"),
    ).not.toBeInTheDocument();
  });

  it("propose un seul rappel annuel à partir de la première occurrence pour toute la série", () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <EventFormDrawer
        open
        animals={[]}
        groups={[]}
        isPremium
        onClose={vi.fn()}
        onSubmit={onSubmit}
        onUpdateAnimalImage={vi.fn()}
        initialEvent={{
          id: 42, eventtype: "soins", nom: "Vaccin", dateevent: "2099-12-19",
          datefinsoins: "2099-12-23", animaux: [1], frequencevalue: "daily",
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    fireEvent.click(screen.getByRole("radio", { name: /Toute la série/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));

    expect(screen.getByText("Un seul rappel, un an après la première occurrence.")).toBeVisible();
    fireEvent.click(screen.getByRole("checkbox", { name: "Me rappeler dans un an" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Commentaire" }), { target: { value: "é".repeat(5000) } });
    expect(screen.getByText("5000/5000")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer les modifications" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ rappelnotification: "Annee", commentaire: "é".repeat(5000) }), [], "series",
    );
  });
});
