//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/round_assignment_create_dto.dart';
import 'package:brightpath_api/src/model/round_assignment_revoke_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'round_assignment_reassign_dto.g.dart';

/// RoundAssignmentReassignDto
///
/// Properties:
/// * [revocation]
/// * [replacement]
@BuiltValue()
abstract class RoundAssignmentReassignDto
    implements
        Built<RoundAssignmentReassignDto, RoundAssignmentReassignDtoBuilder> {
  @BuiltValueField(wireName: r'revocation')
  RoundAssignmentRevokeDto get revocation;

  @BuiltValueField(wireName: r'replacement')
  RoundAssignmentCreateDto get replacement;

  RoundAssignmentReassignDto._();

  factory RoundAssignmentReassignDto(
          [void updates(RoundAssignmentReassignDtoBuilder b)]) =
      _$RoundAssignmentReassignDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoundAssignmentReassignDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoundAssignmentReassignDto> get serializer =>
      _$RoundAssignmentReassignDtoSerializer();
}

class _$RoundAssignmentReassignDtoSerializer
    implements PrimitiveSerializer<RoundAssignmentReassignDto> {
  @override
  final Iterable<Type> types = const [
    RoundAssignmentReassignDto,
    _$RoundAssignmentReassignDto
  ];

  @override
  final String wireName = r'RoundAssignmentReassignDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoundAssignmentReassignDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'revocation';
    yield serializers.serialize(
      object.revocation,
      specifiedType: const FullType(RoundAssignmentRevokeDto),
    );
    yield r'replacement';
    yield serializers.serialize(
      object.replacement,
      specifiedType: const FullType(RoundAssignmentCreateDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoundAssignmentReassignDto object, {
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
    required RoundAssignmentReassignDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'revocation':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RoundAssignmentRevokeDto),
          ) as RoundAssignmentRevokeDto;
          result.revocation.replace(valueDes);
          break;
        case r'replacement':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(RoundAssignmentCreateDto),
          ) as RoundAssignmentCreateDto;
          result.replacement.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoundAssignmentReassignDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoundAssignmentReassignDtoBuilder();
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
