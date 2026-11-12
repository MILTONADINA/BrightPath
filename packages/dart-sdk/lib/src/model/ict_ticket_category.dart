//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_ticket_category.g.dart';

class IctTicketCategory extends EnumClass {
  @BuiltValueEnumConst(wireName: r'hardware')
  static const IctTicketCategory hardware = _$hardware;
  @BuiltValueEnumConst(wireName: r'software')
  static const IctTicketCategory software = _$software;
  @BuiltValueEnumConst(wireName: r'network')
  static const IctTicketCategory network = _$network;
  @BuiltValueEnumConst(wireName: r'email')
  static const IctTicketCategory email = _$email;
  @BuiltValueEnumConst(wireName: r'security')
  static const IctTicketCategory security = _$security;
  @BuiltValueEnumConst(wireName: r'account')
  static const IctTicketCategory account = _$account;
  @BuiltValueEnumConst(wireName: r'other')
  static const IctTicketCategory other = _$other;

  static Serializer<IctTicketCategory> get serializer =>
      _$ictTicketCategorySerializer;

  const IctTicketCategory._(String name) : super(name);

  static BuiltSet<IctTicketCategory> get values => _$values;
  static IctTicketCategory valueOf(String name) => _$valueOf(name);
}

/// Optionally, enum_class can generate a mixin to go with your enum for use
/// with Angular. It exposes your enum constants as getters. So, if you mix it
/// in to your Dart component class, the values become available to the
/// corresponding Angular template.
///
/// Trigger mixin generation by writing a line like this one next to your enum.
abstract class IctTicketCategoryMixin = Object with _$IctTicketCategoryMixin;
