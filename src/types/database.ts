export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      app_settings: {
        Row: {
          id: number;
          active_season: string | null;
          updated_at: string;
        };
        Insert: {
          id?: number;
          active_season?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: number;
          active_season?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_visits: {
        Row: {
          day: string;
          visitor_hash: string;
          created_at: string;
        };
        Insert: {
          day: string;
          visitor_hash: string;
          created_at?: string;
        };
        Update: {
          day?: string;
          visitor_hash?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: string;
          user_id: string | null;
          user_email: string;
          action: "create" | "update" | "delete" | "restore" | "reset_password";
          entity_type: "article" | "match" | "calendar_event" | "player" | "user";
          entity_id: string;
          entity_title: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          user_email: string;
          action: "create" | "update" | "delete" | "restore" | "reset_password";
          entity_type: "article" | "match" | "calendar_event" | "player" | "user";
          entity_id: string;
          entity_title?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          user_email?: string;
          action?: "create" | "update" | "delete" | "restore" | "reset_password";
          entity_type?: "article" | "match" | "calendar_event" | "player" | "user";
          entity_id?: string;
          entity_title?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          email: string;
          name: string;
          role: "admin" | "editor";
          created_at: string;
        };
        Insert: {
          id: string;
          email: string;
          name: string;
          role?: "admin" | "editor";
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          name?: string;
          role?: "admin" | "editor";
          created_at?: string;
        };
        Relationships: [];
      };
      articles: {
        Row: {
          id: string;
          title: string;
          slug: string;
          content: string;
          summary: string | null;
          category: "aktuality" | "fotbal";
          published: boolean;
          author_id: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          title: string;
          slug: string;
          content?: string;
          summary?: string | null;
          category?: "aktuality" | "fotbal";
          published?: boolean;
          author_id?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          title?: string;
          slug?: string;
          content?: string;
          summary?: string | null;
          category?: "aktuality" | "fotbal";
          published?: boolean;
          author_id?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "articles_author_id_fkey";
            columns: ["author_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
      };
      article_images: {
        Row: {
          id: string;
          article_id: string;
          url: string;
          alt: string | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          article_id: string;
          url: string;
          alt?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          article_id?: string;
          url?: string;
          alt?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "article_images_article_id_fkey";
            columns: ["article_id"];
            isOneToOne: false;
            referencedRelation: "articles";
            referencedColumns: ["id"];
          }
        ];
      };
      players: {
        Row: {
          id: string;
          name: string;
          first_name: string | null;
          last_name: string | null;
          nickname: string | null;
          preferred_foot: string | null;
          position: "brankar" | "obrance" | "zaloznik" | "utocnik";
          number: number | null;
          birth_date: string | null;
          photo: string | null;
          description: string | null;
          sort_order: number;
          active: boolean;
          aliases: string[] | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          first_name?: string | null;
          last_name?: string | null;
          nickname?: string | null;
          preferred_foot?: string | null;
          position: "brankar" | "obrance" | "zaloznik" | "utocnik";
          number?: number | null;
          birth_date?: string | null;
          photo?: string | null;
          description?: string | null;
          sort_order?: number;
          active?: boolean;
          aliases?: string[] | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          first_name?: string | null;
          last_name?: string | null;
          nickname?: string | null;
          preferred_foot?: string | null;
          position?: "brankar" | "obrance" | "zaloznik" | "utocnik";
          number?: number | null;
          birth_date?: string | null;
          photo?: string | null;
          description?: string | null;
          sort_order?: number;
          active?: boolean;
          aliases?: string[] | null;
          created_at?: string;
        };
        Relationships: [];
      };
      calendar_events: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          date: string;
          end_date: string | null;
          event_type: "zapas" | "trenink" | "akce" | "pronajem" | "volne";
          location: string | null;
          organizer: string | null;
          is_public: boolean;
          all_day: boolean;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          date: string;
          end_date?: string | null;
          event_type?: "zapas" | "trenink" | "akce" | "pronajem" | "volne";
          location?: string | null;
          organizer?: string | null;
          is_public?: boolean;
          all_day?: boolean;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string | null;
          date?: string;
          end_date?: string | null;
          event_type?: "zapas" | "trenink" | "akce" | "pronajem" | "volne";
          location?: string | null;
          organizer?: string | null;
          is_public?: boolean;
          all_day?: boolean;
          created_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      match_results: {
        Row: {
          id: string;
          date: string;
          opponent: string;
          score_home: number;
          score_away: number;
          is_home: boolean;
          competition: string | null;
          season: string | null;
          summary: string | null;
          summary_title: string | null;
          article_id: string | null;
          halftime_home: number | null;
          halftime_away: number | null;
          venue: string | null;
          video_url: string | null;
          opponent_scorers: string | null;
          opponent_cards: string | null;
          round: string | null;
          referee: string | null;
          delegate: string | null;
          spectators: number | null;
          match_number: string | null;
          match_type: "mistrovsky" | "pratelsky";
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          date: string;
          opponent: string;
          score_home?: number;
          score_away?: number;
          is_home?: boolean;
          competition?: string | null;
          season?: string | null;
          summary?: string | null;
          summary_title?: string | null;
          article_id?: string | null;
          halftime_home?: number | null;
          halftime_away?: number | null;
          venue?: string | null;
          video_url?: string | null;
          opponent_scorers?: string | null;
          opponent_cards?: string | null;
          round?: string | null;
          referee?: string | null;
          delegate?: string | null;
          spectators?: number | null;
          match_number?: string | null;
          match_type?: "mistrovsky" | "pratelsky";
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          date?: string;
          opponent?: string;
          score_home?: number;
          score_away?: number;
          is_home?: boolean;
          competition?: string | null;
          season?: string | null;
          summary?: string | null;
          summary_title?: string | null;
          article_id?: string | null;
          halftime_home?: number | null;
          halftime_away?: number | null;
          venue?: string | null;
          video_url?: string | null;
          opponent_scorers?: string | null;
          opponent_cards?: string | null;
          round?: string | null;
          referee?: string | null;
          delegate?: string | null;
          spectators?: number | null;
          match_number?: string | null;
          match_type?: "mistrovsky" | "pratelsky";
          created_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "match_results_article_id_fkey";
            columns: ["article_id"];
            isOneToOne: false;
            referencedRelation: "articles";
            referencedColumns: ["id"];
          }
        ];
      };
      match_lineups: {
        Row: {
          id: string;
          match_id: string;
          player_id: string;
          is_starter: boolean;
          is_captain: boolean;
          number: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          match_id: string;
          player_id: string;
          is_starter?: boolean;
          is_captain?: boolean;
          number?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          match_id?: string;
          player_id?: string;
          is_starter?: boolean;
          is_captain?: boolean;
          number?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_lineups_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "match_results";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_lineups_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          }
        ];
      };
      match_scorers: {
        Row: {
          id: string;
          match_id: string;
          player_id: string;
          goals: number;
          minute: number | null;
          is_penalty: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          match_id: string;
          player_id: string;
          goals?: number;
          minute?: number | null;
          is_penalty?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          match_id?: string;
          player_id?: string;
          goals?: number;
          minute?: number | null;
          is_penalty?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_scorers_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "match_results";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_scorers_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          }
        ];
      };
      season_draws: {
        Row: {
          id: string;
          season: string;
          title: string;
          image: string;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          season: string;
          title: string;
          image: string;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          season?: string;
          title?: string;
          image?: string;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      future_events: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          date: string;
          poster: string | null;
          published: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          date: string;
          poster?: string | null;
          published?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string | null;
          date?: string;
          poster?: string | null;
          published?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      photo_albums: {
        Row: {
          id: string;
          title: string;
          slug: string;
          description: string | null;
          cover_url: string | null;
          event_date: string | null;
          published: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          slug: string;
          description?: string | null;
          cover_url?: string | null;
          event_date?: string | null;
          published?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          slug?: string;
          description?: string | null;
          cover_url?: string | null;
          event_date?: string | null;
          published?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      photos: {
        Row: {
          id: string;
          album_id: string;
          url: string;
          alt: string | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          album_id: string;
          url: string;
          alt?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          album_id?: string;
          url?: string;
          alt?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "photos_album_id_fkey";
            columns: ["album_id"];
            isOneToOne: false;
            referencedRelation: "photo_albums";
            referencedColumns: ["id"];
          }
        ];
      };
      match_cards: {
        Row: {
          id: string;
          match_id: string;
          player_id: string;
          card_type: "yellow" | "red";
          minute: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          match_id: string;
          player_id: string;
          card_type: "yellow" | "red";
          minute?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          match_id?: string;
          player_id?: string;
          card_type?: "yellow" | "red";
          minute?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_cards_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "match_results";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_cards_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          }
        ];
      };
      league_standings: {
        Row: {
          id: string;
          season: string;
          variant: "celkem" | "doma" | "venku";
          position: number;
          team_name: string;
          matches_played: number;
          wins: number;
          draws: number;
          losses: number;
          goals_for: number;
          goals_against: number;
          points: number;
          is_our_team: boolean;
          updated_at: string;
        };
        Insert: {
          id?: string;
          season: string;
          variant?: "celkem" | "doma" | "venku";
          position: number;
          team_name: string;
          matches_played?: number;
          wins?: number;
          draws?: number;
          losses?: number;
          goals_for?: number;
          goals_against?: number;
          points?: number;
          is_our_team?: boolean;
        };
        Update: {
          id?: string;
          season?: string;
          variant?: "celkem" | "doma" | "venku";
          position?: number;
          team_name?: string;
          matches_played?: number;
          wins?: number;
          draws?: number;
          losses?: number;
          goals_for?: number;
          goals_against?: number;
          points?: number;
          is_our_team?: boolean;
        };
        Relationships: [];
      };
      match_images: {
        Row: {
          id: string;
          match_id: string;
          url: string;
          alt: string | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          match_id: string;
          url: string;
          alt?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          match_id?: string;
          url?: string;
          alt?: string | null;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "match_images_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "match_results";
            referencedColumns: ["id"];
          }
        ];
      };
      match_opponent_scorers: {
        Row: {
          id: string;
          match_id: string;
          name: string;
          minute: number | null;
          is_penalty: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          match_id: string;
          name: string;
          minute?: number | null;
          is_penalty?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          match_id?: string;
          name?: string;
          minute?: number | null;
          is_penalty?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_opponent_scorers_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "match_results";
            referencedColumns: ["id"];
          }
        ];
      };
      match_opponent_cards: {
        Row: {
          id: string;
          match_id: string;
          name: string;
          card_type: "yellow" | "red";
          minute: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          match_id: string;
          name: string;
          card_type: "yellow" | "red";
          minute?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          match_id?: string;
          name?: string;
          card_type?: "yellow" | "red";
          minute?: number | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_opponent_cards_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "match_results";
            referencedColumns: ["id"];
          }
        ];
      };
      match_opponent_lineup: {
        Row: {
          id: string;
          match_id: string;
          name: string;
          number: number | null;
          position: string | null;
          is_starter: boolean;
          is_captain: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          match_id: string;
          name: string;
          number?: number | null;
          position?: string | null;
          is_starter?: boolean;
          is_captain?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          match_id?: string;
          name?: string;
          number?: number | null;
          position?: string | null;
          is_starter?: boolean;
          is_captain?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_opponent_lineup_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "match_results";
            referencedColumns: ["id"];
          }
        ];
      };
      weekly_schedule: {
        Row: {
          id: string;
          day_of_week: number;
          title: string;
          time_from: string;
          time_to: string | null;
          location: string | null;
          organizer: string | null;
          valid_from: string | null;
          valid_to: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          day_of_week: number;
          title: string;
          time_from: string;
          time_to?: string | null;
          location?: string | null;
          organizer?: string | null;
          valid_from?: string | null;
          valid_to?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          day_of_week?: number;
          title?: string;
          time_from?: string;
          time_to?: string | null;
          location?: string | null;
          organizer?: string | null;
          valid_from?: string | null;
          valid_to?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      rental_requests: {
        Row: {
          id: string;
          event_name: string | null;
          event_type: "pronajem" | "volne";
          organizer: string | null;
          is_public: boolean;
          location: string;
          date: string;
          time: string | null;
          time_to: string | null;
          all_day: boolean;
          end_date: string | null;
          contact_name: string | null;
          contact_phone: string | null;
          contact_email: string | null;
          note: string | null;
          description: string | null;
          status: "pending" | "approved" | "rejected";
          admin_note: string | null;
          calendar_event_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_name?: string | null;
          event_type?: "pronajem" | "volne";
          organizer?: string | null;
          is_public?: boolean;
          location: string;
          date: string;
          time?: string | null;
          time_to?: string | null;
          all_day?: boolean;
          end_date?: string | null;
          contact_name?: string | null;
          contact_phone?: string | null;
          contact_email?: string | null;
          note?: string | null;
          description?: string | null;
          status?: "pending" | "approved" | "rejected";
          admin_note?: string | null;
          calendar_event_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_name?: string | null;
          event_type?: "pronajem" | "volne";
          organizer?: string | null;
          is_public?: boolean;
          location?: string;
          date?: string;
          time?: string | null;
          time_to?: string | null;
          all_day?: boolean;
          end_date?: string | null;
          contact_name?: string | null;
          contact_phone?: string | null;
          contact_email?: string | null;
          note?: string | null;
          description?: string | null;
          status?: "pending" | "approved" | "rejected";
          admin_note?: string | null;
          calendar_event_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rental_requests_calendar_event_id_fkey";
            columns: ["calendar_event_id"];
            isOneToOne: false;
            referencedRelation: "calendar_events";
            referencedColumns: ["id"];
          }
        ];
      };
      trainings: {
        Row: {
          id: string;
          date: string;
          title: string;
          type: "trenink" | "zapas";
          season: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          date: string;
          title: string;
          type?: "trenink" | "zapas";
          season?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          date?: string;
          title?: string;
          type?: "trenink" | "zapas";
          season?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      training_attendance: {
        Row: {
          id: string;
          training_id: string;
          player_id: string;
          response: "jde" | "nejde" | "neodpovedel";
          created_at: string;
        };
        Insert: {
          id?: string;
          training_id: string;
          player_id: string;
          response?: "jde" | "nejde" | "neodpovedel";
          created_at?: string;
        };
        Update: {
          id?: string;
          training_id?: string;
          player_id?: string;
          response?: "jde" | "nejde" | "neodpovedel";
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "training_attendance_training_id_fkey";
            columns: ["training_id"];
            isOneToOne: false;
            referencedRelation: "trainings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "training_attendance_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          }
        ];
      };
      teams: {
        Row: {
          id: string;
          name: string;
          keywords: string[];
          logo_url: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          keywords?: string[];
          logo_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          keywords?: string[];
          logo_url?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      player_season_stats: {
        Row: {
          id: string;
          player_id: string;
          season: string;
          half: "podzim" | "jaro";
          matches: number;
          goals: number;
          yellows: number;
          reds: number;
        };
        Insert: {
          id?: string;
          player_id: string;
          season: string;
          half: "podzim" | "jaro";
          matches?: number;
          goals?: number;
          yellows?: number;
          reds?: number;
        };
        Update: {
          id?: string;
          player_id?: string;
          season?: string;
          half?: "podzim" | "jaro";
          matches?: number;
          goals?: number;
          yellows?: number;
          reds?: number;
        };
        Relationships: [
          {
            foreignKeyName: "player_season_stats_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          }
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      hit_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
