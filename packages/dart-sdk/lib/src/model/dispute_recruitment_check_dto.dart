//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'dispute_recruitment_check_dto.g.dart';

/// DisputeRecruitmentCheckDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same dispute.
@BuiltValue()
abstract class DisputeRecruitmentCheckDto
    implements
        Built<DisputeRecruitmentCheckDto, DisputeRecruitmentCheckDtoBuilder> {
  /// Client intent id; a replay returns the same dispute.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  DisputeRecruitmentCheckDto._();

  factory DisputeRecruitmentCheckDto([
    void updates(DisputeRecruitmentCheckDtoBuilder b),
  ]) = _$DisputeRecruitmentCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DisputeRecruitmentCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DisputeRecruitmentCheckDto> get serializer =>
      _$DisputeRecruitmentCheckDtoSerializer();
}

class _$DisputeRecruitmentCheckDtoSerializer
    implements PrimitiveSerializer<DisputeRecruitmentCheckDto> {
  @override
  final Iterable<Type> types = const [
    DisputeRecruitmentCheckDto,
    _$DisputeRecruitmentCheckDto,
  ];

  @override
  final String wireName = r'DisputeRecruitmentCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DisputeRecruitmentCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DisputeRecruitmentCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required DisputeRecruitmentCheckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DisputeRecruitmentCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DisputeRecruitmentCheckDtoBuilder();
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
