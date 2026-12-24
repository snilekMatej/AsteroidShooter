// Star catalog indices grouped using D3-Celestial boundaries (license in starCatalog.js).
// https://github.com/ofrohn/d3-celestial/blob/master/data/constellations.bounds.json
import { Config } from "./config.js";

export const landmarks = [
    { name: "Ursa Minor", id: Config.SKY_TARGETS[0], stars: [46, 57, 174, 634, 674, 708, 771] },
    { name: "Orion", id: Config.SKY_TARGETS[1], stars: [6, 9, 26, 29, 31, 56, 73, 122, 208, 245, 252, 317, 348, 361, 390, 551, 572, 590, 595, 626, 764, 799, 800, 824, 856, 867, 875, 909, 944, 990, 1001, 1029, 1054, 1055, 1068] },
    { name: "Cassiopeia", id: Config.SKY_TARGETS[2], stars: [63, 71, 74, 108, 244, 271, 352, 490, 616, 750, 865, 887, 896, 931, 1026] },
    { name: "Hercules", id: Config.SKY_TARGETS[3], stars: [127, 128, 133, 197, 201, 265, 278, 359, 377, 419, 430, 440, 447, 473, 474, 610, 625, 629, 654, 684, 760, 791, 818, 819, 984, 987, 1016, 1060, 1098] },
    { name: "Perseus", id: Config.SKY_TARGETS[4], stars: [34, 60, 140, 156, 159, 177, 236, 387, 388, 403, 424, 479, 492, 509, 519, 543, 575, 589, 637, 668, 670, 731, 778, 974, 1011, 1021, 1092, 1093] },
    { name: "Cygnus", id: Config.SKY_TARGETS[5], stars: [19, 70, 91, 147, 184, 212, 370, 378, 385, 409, 410, 464, 489, 498, 510, 527, 646, 647, 658, 700, 820, 840, 903, 905, 949, 982, 1025] },
    { name: "Virgo", id: Config.SKY_TARGETS[6], stars: [14, 121, 144, 251, 254, 319, 372, 452, 463, 540, 558, 591, 619, 653, 793, 804, 935, 1074, 1084] },
    { name: "Lyra", id: Config.SKY_TARGETS[7], stars: [4, 223, 293, 569, 645, 747, 759, 773, 838, 1008] },
    { name: "Aquila", id: Config.SKY_TARGETS[8], stars: [11, 117, 171, 219, 248, 269, 366, 454, 530, 531, 730, 786, 864, 1062] },
    { name: "Leo", id: Config.SKY_TARGETS[9], stars: [21, 50, 62, 96, 167, 242, 268, 277, 291, 427, 457, 517, 546, 720, 721, 736, 803, 829, 861, 880, 913, 978, 1031] },
    { name: "Scorpius", id: Config.SKY_TARGETS[10], stars: [15, 25, 40, 76, 77, 83, 97, 114, 135, 155, 157, 170, 175, 211, 238, 309, 335, 453, 483, 518, 614, 621, 664, 683, 729, 969, 995, 1007, 1048] },
    { name: "Auriga", id: Config.SKY_TARGETS[11], stars: [5, 41, 106, 111, 181, 206, 354, 369, 501, 718, 734, 923, 951] },
    { name: "Canis Major", id: Config.SKY_TARGETS[12], stars: [0, 22, 37, 47, 88, 178, 179, 280, 285, 461, 491, 522, 566, 580, 752, 783, 789, 825, 827, 876, 952, 1079, 1080] },
    { name: "Taurus", id: Config.SKY_TARGETS[13], stars: [13, 27, 143, 166, 256, 258, 296, 328, 333, 339, 368, 371, 389, 425, 449, 468, 601, 602, 633, 669, 688, 689, 690, 696, 704, 715, 717, 733, 779, 889, 976, 1028, 1067, 1094] },
    { name: "Gemini", id: Config.SKY_TARGETS[14], stars: [16, 23, 43, 148, 186, 233, 246, 286, 310, 314, 322, 398, 521, 552, 596, 612, 613, 650, 816, 898] },
    { name: "Boötes", id: Config.SKY_TARGETS[15], stars: [2, 81, 109, 183, 274, 282, 312, 401, 541, 547, 620, 728, 883, 902, 914, 936, 946, 956, 1014] },
    { name: "Ursa Major", id: Config.SKY_TARGETS[16], stars: [33, 36, 38, 69, 80, 85, 173, 187, 195, 203, 237, 247, 270, 281, 311, 340, 356, 399, 405, 514, 868, 881, 955, 967, 1002, 1046, 1083, 1097] },
];

export const landmarkByStar = new Map(landmarks.flatMap(group =>
    group.stars.map(id => [id, group])));
