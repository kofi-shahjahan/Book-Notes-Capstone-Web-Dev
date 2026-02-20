import express from "express";
import bodyParser from "body-parser";
import axios from "axios";
import pg from "pg";
import dotenv from "dotenv";
dotenv.config()

const app = express();
const port = 3000;

/* ---------- MIDDLEWARE ---------- */
app.set("view engine", "ejs");
app.use(express.static("public"));
app.use(bodyParser.urlencoded({ extended: true }));

/* ---------- DATABASE ---------- */
const db = new pg.Client({
  user: "postgres",
  host: "localhost",
  database: "world",
  password: process.env.DB_PASSWORD,
  port: 5432,
});

db.connect();

/* ---------- OPEN LIBRARY COVERS API ---------- */
async function getCoverUrl(isbn) {
  if (!isbn) return null;

  const url = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;

  try {
    await axios.get(url, { responseType: "arraybuffer" });
    return url;
  } catch {
    return null;
  }
}

/* ---------- ROUTES ---------- */

/* ADD BOOK PAGE */
app.get("/", (req, res) => {
  res.render("add.ejs");
});

app.post("/add", async (req, res) => {
  const { title, author, rating, notes, date_read, isbn } = req.body;

  try {
    await db.query(
      `INSERT INTO books (title, author, rating, notes, date_read, isbn)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [title, author, rating, notes, date_read, isbn]
    );
    res.redirect("/books"); // redirect to all books page after add
  } catch (err) {
    console.error(err);
    res.status(500).send("Error adding book");
  }
});

/* ALL BOOKS PAGE */
app.get("/books", async (req, res) => {
  const sort = req.query.sort || "recent";

  const sortMap = {
    recent: "date_read DESC NULLS LAST",
    rating: "rating DESC",
    title: "title ASC",
  };

  try {
    const result = await db.query(
      `SELECT * FROM books ORDER BY ${sortMap[sort]}`
    );

    const books = await Promise.all(
      result.rows.map(async (book) => ({
        ...book,
        coverUrl: await getCoverUrl(book.isbn),
      }))
    );

    res.render("books.ejs", { books, sort });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error loading books");
  }
});

/* EDIT PAGE */
app.get("/edit/:id", async (req, res) => {
  try {
    const result = await db.query(
      "SELECT * FROM books WHERE id=$1",
      [req.params.id]
    );
    res.render("edit.ejs", { book: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).send("Error loading edit page");
  }
});

app.post("/edit/:id", async (req, res) => {
  const { title, author, rating, notes, date_read, isbn } = req.body;

  try {
    await db.query(
      `UPDATE books
       SET title=$1, author=$2, rating=$3, notes=$4, date_read=$5, isbn=$6
       WHERE id=$7`,
      [title, author, rating, notes, date_read, isbn, req.params.id]
    );
    res.redirect("/books");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error updating book");
  }
});

/* DELETE */
app.post("/delete/:id", async (req, res) => {
  try {
    await db.query("DELETE FROM books WHERE id=$1", [req.params.id]);
    res.redirect("/books");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error deleting book");
  }
});

/* ---------- SERVER ---------- */
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
