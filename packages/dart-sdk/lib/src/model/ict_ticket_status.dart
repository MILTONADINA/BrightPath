//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_ticket_status.g.dart';

class IctTicketStatus extends EnumClass {
  @BuiltValueEnumConst(wireName: r'open')
  static const IctTicketStatus open = _$open;
  @BuiltValueEnumConst(wireName: r'in_progress')
  static const IctTicketStatus inProgress = _$inProgress;
  @BuiltValueEnumConst(wireName: r'resolved')
  static const IctTicketStatus resolved = _$resolved;
  @BuiltValueEnumConst(wireName: r'closed')
  static const IctTicketStatus closed = _$closed;

  static Serializer<IctTicketStatus> get serializer =>
      _$ictTicketStatusSerializer;

  const IctTicketStatus._(String name) : super(name);

  static BuiltSet<IctTicketStatus> get values => _$values;
  static IctTicketStatus valueOf(String name) => _$valueOf(name);
}

/// Optionally, enum_class can generate a mixin to go with your enum for use
/// with Angular. It exposes your enum constants as getters. So, if you mix it
/// in to your Dart component class, the values become available to the
/// corresponding Angular template.
///
/// Trigger mixin generation by writing a line like this one next to your enum.
abstract class IctTicketStatusMixin = Object with _$IctTicketStatusMixin;
