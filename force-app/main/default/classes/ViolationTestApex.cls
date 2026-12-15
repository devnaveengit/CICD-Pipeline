public with sharing class ViolationTestApex {
    public ViolationTestApex() {

    }

    public static void updateAccounts(){
        List<Account> accList = [SELECT Id, Name FROM Account LIMIT 10];

        for (Account each : accList) {
            Account acc = each.Id;
                    acc.Name = each.Name;
        update acc;
            system.debug('Account ==> '+ acc);
        }
    }
}