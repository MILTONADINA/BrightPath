//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'support_plan_under_grant_response_dto.g.dart';

/// SupportPlanUnderGrantResponseDto
///
/// Properties:
/// * [grantId]
/// * [planBody]
/// * [recordedAt]
@BuiltValue()
abstract class SupportPlanUnderGrantResponseDto
    implements
        Built<
          SupportPlanUnderGrantResponseDto,
          SupportPlanUnderGrantResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'grant_id')
  String get grantId;

  @BuiltValueField(wireName: r'plan_body')
  String? get planBody;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime? get recordedAt;

  SupportPlanUnderGrantResponseDto._();

  factory SupportPlanUnderGrantResponseDto([
    void updates(SupportPlanUnderGrantResponseDtoBuilder b),
  ]) = _$SupportPlanUnderGrantResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SupportPlanUnderGrantResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SupportPlanUnderGrantResponseDto> get serializer =>
      _$SupportPlanUnderGrantResponseDtoSerializer();
}

class _$SupportPlanUnderGrantResponseDtoSerializer
    implements PrimitiveSerializer<SupportPlanUnderGrantResponseDto> {
  @override
  final Iterable<Type> types = const [
    SupportPlanUnderGrantResponseDto,
    _$SupportPlanUnderGrantResponseDto,
  ];

  @override
  final String wireName = r'SupportPlanUnderGrantResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SupportPlanUnderGrantResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'grant_id';
    yield serializers.serialize(
      object.grantId,
      specifiedType: const FullType(String),
    );
    yield r'plan_body';
    yield object.planBody == null
        ? null
        : serializers.serialize(
            object.planBody,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recorded_at';
    yield object.recordedAt == null
        ? null
        : serializers.serialize(
            object.recordedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    SupportPlanUnderGrantResponseDto object, {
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
    required SupportPlanUnderGrantResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'grant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantId = valueDes;
          break;
        case r'plan_body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.planBody = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SupportPlanUnderGrantResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SupportPlanUnderGrantResponseDtoBuilder();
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
