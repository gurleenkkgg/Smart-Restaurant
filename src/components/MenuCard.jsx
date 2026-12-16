import { useContext, useState } from "react";
import { RestaurantContext } from "../context/RestaurantContext";

export default function MenuCard({ item, onAdd }) {
  const { t } = useContext(RestaurantContext);
  const [justAdded, setJustAdded] = useState(false);

  const handleAdd = () => {
    onAdd(item);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 900);
  };

  return (
    <div className="menu-card">
      <div className="card-header">
        <h3>{item.name}</h3>
        <span className="price">${Number(item.price).toFixed(2)}</span>
      </div>
      <p className="category-tag">{item.category}</p>
      <p className="description">{item.description}</p>
      <p className="ingredients">
        <strong>Ingredients:</strong> {item.ingredients}
      </p>

      {Array.isArray(item.dietary) && item.dietary.length > 0 && (
        <div className="badges">
          {item.dietary.map((tag) => (
            <span key={tag} className="badge">
              {tag}
            </span>
          ))}
        </div>
      )}

      <button
        disabled={!item.available}
        onClick={handleAdd}
        className="btn-primary"
      >
        {!item.available
          ? t("outOfStock")
          : justAdded
            ? t("added")
            : t("addToCart")}
      </button>
    </div>
  );
}
