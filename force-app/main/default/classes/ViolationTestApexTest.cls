
@isTest
private class ViolationTestApexTest {

    @isTest
    static void myUnitTest() {
        // TO DO: implement unit test

        Account acc = new Account();
        acc.Name = 'Test Name';
        insert acc;

        ViolationTestApex.updateAccounts();
    }
}