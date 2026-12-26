# UCI SMS Spam Collection Dataset

- **Source**: [UCI Machine Learning Repository — SMS Spam Collection](https://archive.ics.uci.edu/ml/machine-learning-databases/00228/smsspamcollection.zip)
- **Citation**: Almeida, T.A., Gómez Hidalgo, J.M., Yamakami, A. (2011). *Contributions to the Study of SMS Spam Filtering: New Collection and Results*. DocEng '11.
- **File**: `dataset/SMSSpamCollection` (tab-separated `label\tmessage`)
- **Total records**: 5,574 messages
- **Class distribution**: 4,827 legitimate (`ham`, 86.60%) and 747 spam (`spam`, 13.40%)
- **Train / Test split**: Stratified 80% / 20% (`random_state=42`): 4,460 train / 1,114 test.
