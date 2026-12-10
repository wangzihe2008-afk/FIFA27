import java.awt.*;
import java.util.Random;
import java.util.Scanner;
import javax.swing.*;

public class FIFA27 {
    enum Tactic { Balanced, Press, Counter }

    static class Team {
        final String name;
        final int attack, defense;

        Team(String name, int attack, int defense) {
            this.name = name;
            this.attack = attack;
            this.defense = defense;
        }

        public String toString() { return name; }
    }

    static class PresetTeam {
        static Team[] createTeams() {
            return new Team[] {
                new Team("Capital City", 83, 76), new Team("North End", 77, 84),
                new Team("Union Athletic", 80, 80), new Team("Harbour Rovers", 85, 74)
            };
        }
    }

    static class Match {
        final Team home, away;
        final Random random;
        int minute, homeGoals, awayGoals, homeShots, awayShots;

        Match(Team home, Team away, Random random) {
            this.home = home;
            this.away = away;
            this.random = random;
        }

        String advance(Tactic tactic) {
            if (minute >= 90) return "Full time.";
            minute += 5;
            double possession = tactic == Tactic.Press ? .64 : tactic == Tactic.Counter ? .40 : .52;
            boolean homeChance = random.nextDouble() < possession;
            Team attacker = homeChance ? home : away;
            Team defender = homeChance ? away : home;
            double chance = .48 + (attacker.attack - defender.defense) / 100.0;
            if (random.nextDouble() >= chance)
                return minute + "'  " + defender.name + " close the passing lane.";
            if (homeChance) homeShots++; else awayShots++;
            double finish = .28;
            if (homeChance && tactic == Tactic.Counter) finish += .15;
            if (!homeChance && tactic == Tactic.Press) finish += .13;
            if (random.nextDouble() >= finish)
                return minute + "'  " + attacker.name + " shoot. The keeper saves!";
            if (homeChance) homeGoals++; else awayGoals++;
            return minute + "'  GOAL! " + attacker.name + " find the net.";
        }

        String score() { return home.name + "   " + homeGoals + " : " + awayGoals + "   " + away.name; }
    }

    final Team[] teams = PresetTeam.createTeams();
    final JComboBox<Team> home = new JComboBox<>(teams), away = new JComboBox<>(teams);
    final JComboBox<Tactic> tactics = new JComboBox<>(Tactic.values());
    final JLabel score = new JLabel("Choose two clubs", SwingConstants.CENTER);
    final JLabel stats = new JLabel("Manage the home side for 90 minutes.", SwingConstants.CENTER);
    final JTextArea feed = new JTextArea(12, 48);
    final JButton next = new JButton("Kick off");
    Match match;

    void show() {
        JFrame frame = new JFrame("FIFA27 | Matchday");
        frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        JPanel main = new JPanel(new BorderLayout(12, 12));
        main.setBorder(BorderFactory.createEmptyBorder(20, 20, 20, 20));
        Color ink = new Color(17, 19, 16);
        main.setBackground(ink);
        JPanel top = new JPanel(new GridLayout(0, 1, 0, 6));
        top.setOpaque(false);
        JLabel title = new JLabel("FIFA27   /   MATCHDAY", SwingConstants.CENTER);
        title.setForeground(new Color(117, 255, 66));
        title.setFont(title.getFont().deriveFont(Font.BOLD | Font.ITALIC, 30f));
        top.add(title);
        JPanel clubs = new JPanel();
        away.setSelectedIndex(1);
        clubs.add(new JLabel("Home")); clubs.add(home);
        clubs.add(new JLabel("Away")); clubs.add(away);
        top.add(clubs);
        score.setFont(score.getFont().deriveFont(Font.BOLD, 23f));
        score.setForeground(Color.WHITE);
        stats.setForeground(Color.WHITE);
        top.add(score); top.add(stats);
        main.add(top, BorderLayout.NORTH);
        feed.setEditable(false);
        feed.setLineWrap(true);
        feed.setWrapStyleWord(true);
        feed.setMargin(new Insets(12, 12, 12, 12));
        feed.setText("Choose your clubs and kick off. Adjust your tactic before each five-minute passage.\nPress wins more possession but leaves space behind. Counter creates fewer, better chances.\n");
        main.add(new JScrollPane(feed), BorderLayout.CENTER);
        JPanel controls = new JPanel();
        controls.add(new JLabel("Home tactic")); controls.add(tactics); controls.add(next);
        main.add(controls, BorderLayout.SOUTH);
        next.addActionListener(event -> step());
        frame.setContentPane(main);
        frame.pack();
        frame.setLocationRelativeTo(null);
        frame.setVisible(true);
    }

    void step() {
        if (match == null) {
            if (home.getSelectedItem() == away.getSelectedItem()) {
                stats.setText("Choose two different clubs.");
                return;
            }
            match = new Match((Team) home.getSelectedItem(), (Team) away.getSelectedItem(), new Random());
            home.setEnabled(false); away.setEnabled(false);
            feed.setText("Kick-off. " + match.home + " get us underway.\n");
            next.setText("Next 5 minutes");
        } else {
            feed.append(match.advance((Tactic) tactics.getSelectedItem()) + "\n");
        }
        score.setText(match.score());
        stats.setText(match.minute + "'     |     Shots: " + match.homeShots + " – " + match.awayShots);
        if (match.minute == 90) {
            feed.append("Full time. " + match.score() + "\n");
            next.setText("Kick off again");
            home.setEnabled(true); away.setEnabled(true);
            match = null;
        }
        feed.setCaretPosition(feed.getDocument().getLength());
    }

    public static void main(String[] args) {
        if (GraphicsEnvironment.isHeadless() || (args.length > 0 && args[0].equals("--console"))) {
            Team[] teams = PresetTeam.createTeams();
            Match match = new Match(teams[0], teams[1], new Random());
            Scanner input = new Scanner(System.in);
            System.out.println("FIFA27 | " + match.score());
            while (match.minute < 90) {
                System.out.println("Tactic: Enter = balanced, p = press, c = counter");
                if (!input.hasNextLine()) return;
                String choice = input.nextLine().trim();
                Tactic tactic = choice.equalsIgnoreCase("p") ? Tactic.Press :
                    choice.equalsIgnoreCase("c") ? Tactic.Counter : Tactic.Balanced;
                System.out.println(match.advance(tactic));
                System.out.println(match.score());
            }
            System.out.println("Full time.");
        } else {
            SwingUtilities.invokeLater(() -> new FIFA27().show());
        }
    }
}
