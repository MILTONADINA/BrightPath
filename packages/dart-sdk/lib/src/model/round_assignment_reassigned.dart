//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/round_assignment_change.dart';
import 'package:brightpath_api/src/model/round_assignment_issued.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'round_assignment_reassigned.g.dart';

/// RoundAssignmentReassigned
///
/// Properties:
/// * [revocation]
/// * [assignment]
@BuiltValue()
abstract class RoundAssignmentReassigned
    implements
        Built<RoundAssignmentReassigned, RoundAssignmentReassignedBuilder> {
  @BuiltValueField(wireName: r'revocation')
  RoundAssignmentChange get revocation;

  @BuiltValueField(wireName: r'assignment')
  RoundAssignmentIssued get assignment;

  RoundAssignmentReassigned._();

  factory RoundAssignmentReassigned(
          [void updates(RoundAssignmentReassignedBuilder b)]) =
      _$RoundAssignmentReassigned;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoundAssignmentReassignedBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoundAssignmentReassigned> get serializer =>
      _$RoundAssignmentReassignedSerializer();
}

class _$RoundAssignmentReassignedSerializer
    implements PrimitiveSerializer<RoundAssignmentReassigned> {
  @override
  final Iterable<Type> types = const [
    RoundAssignmentReassigned,
    _$RoundAssignmentReassigned
  ];

  @override
  final String wireName = r'RoundAssignmentReassigned';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoundAssignmentReassigned object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'revocation';
    yield serializers.serialize(
      object.revocation,
      specifiedType: const FullType(RoundAssignmentChange),
    );
    yield r'assignment';
    yield serializers.serialize(
      object.assignment,
      specifiedType: const FullType(RoundAssignmentIssued),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoundAssignmentReassigned object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RoundAssignmentReassignedBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'revocation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RoundAssignmentChange),
          ) as RoundAssignmentChange;
          result.revocation.replace(valueDes);
          break;
        case r'assignment':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RoundAssignmentIssued),
          ) as RoundAssignmentIssued;
          result.assignment.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoundAssignmentReassigned deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoundAssignmentReassignedBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
