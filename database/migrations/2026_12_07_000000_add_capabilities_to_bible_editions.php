<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bible_editions', function (Blueprint $table) {
            $table->json('capabilities')->nullable()->after('variant_profile');
        });

        DB::table('bible_editions')->where('slug', 'oeb')->update([
            'capabilities' => json_encode([
                'original_language_tools' => false,
                'red_letter_words' => true,
            ], JSON_THROW_ON_ERROR),
        ]);
        DB::table('bible_editions')->where('slug', 'webp')->update([
            'capabilities' => json_encode([
                'original_language_tools' => true,
                'red_letter_words' => true,
            ], JSON_THROW_ON_ERROR),
        ]);
    }

    public function down(): void
    {
        Schema::table('bible_editions', function (Blueprint $table) {
            $table->dropColumn('capabilities');
        });
    }
};
