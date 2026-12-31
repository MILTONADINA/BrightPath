//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'round_assignment_revoke_dto.g.dart';

/// RoundAssignmentRevokeDto
///
/// Properties:
/// * [id] - Client id; the intent_id
/// * [reasonReference]
/// * [evidenceReference]
@BuiltValue()
abstract class RoundAssignmentRevokeDto
    implements
        Built<RoundAssignmentRevokeDto, RoundAssignmentRevokeDtoBuilder> {
  /// Client id; the intent_id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'reason_reference')
  String get reasonReference;

  @BuiltValueField(wireName: r'evidence_reference')
  String get evidenceReference;

  RoundAssignmentRevokeDto._();

  factory RoundAssignmentRevokeDto(
          [void updates(RoundAssignmentRevokeDtoBuilder b)]) =
      _$RoundAssignmentRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoundAssignmentRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoundAssignmentRevokeDto> get serializer =>
      _$RoundAssignmentRevokeDtoSerializer();
}

class _$RoundAssignmentRevokeDtoSerializer
    implements PrimitiveSerializer<RoundAssignmentRevokeDto> {
  @override
  final Iterable<Type> types = const [
    RoundAssignmentRevokeDto,
    _$RoundAssignmentRevokeDto
  ];

  @override
  final String wireName = r'RoundAssignmentRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoundAssignmentRevokeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'reason_reference';
    yield serializers.serialize(
      object.reasonReference,
      specifiedType: const FullType(String),
    );
    yield r'evidence_reference';
    yield serializers.serialize(
      object.evidenceReference,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoundAssignmentRevokeDto object, {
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
    required RoundAssignmentRevokeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'reason_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reasonReference = valueDes;
          break;
        case r'evidence_reference':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidenceReference = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RoundAssignmentRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoundAssignmentRevokeDtoBuilder();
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
