//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_evidence_hold_dto.g.dart';

/// DraftEvidenceHoldDto
///
/// Properties:
/// * [intentId]
/// * [targetId]
/// * [expiresAt]
/// * [purpose]
@BuiltValue()
abstract class DraftEvidenceHoldDto
    implements Built<DraftEvidenceHoldDto, DraftEvidenceHoldDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'targetId')
  String get targetId;

  @BuiltValueField(wireName: r'expiresAt')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  DraftEvidenceHoldDto._();

  factory DraftEvidenceHoldDto([void updates(DraftEvidenceHoldDtoBuilder b)]) =
      _$DraftEvidenceHoldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftEvidenceHoldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftEvidenceHoldDto> get serializer =>
      _$DraftEvidenceHoldDtoSerializer();
}

class _$DraftEvidenceHoldDtoSerializer
    implements PrimitiveSerializer<DraftEvidenceHoldDto> {
  @override
  final Iterable<Type> types = const [
    DraftEvidenceHoldDto,
    _$DraftEvidenceHoldDto
  ];

  @override
  final String wireName = r'DraftEvidenceHoldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftEvidenceHoldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'targetId';
    yield serializers.serialize(
      object.targetId,
      specifiedType: const FullType(String),
    );
    yield r'expiresAt';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftEvidenceHoldDto object, {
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
    required DraftEvidenceHoldDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'targetId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.targetId = valueDes;
          break;
        case r'expiresAt':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'purpose':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.purpose = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DraftEvidenceHoldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftEvidenceHoldDtoBuilder();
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
