class CreateSnippets < ActiveRecord::Migration[8.1]
  def change
    create_table :snippets do |t|
      t.string :uuid, null: false
      t.string :title, null: false
      t.string :slug, null: false
      t.text :html_content, null: false
      t.text :css_content, null: false, default: ""

      t.timestamps
    end

    add_index :snippets, :uuid, unique: true
    add_index :snippets, :slug, unique: true
  end
end
