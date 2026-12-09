//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_export_intent_dto.g.dart';

/// CohortExportIntentDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class CohortExportIntentDto
    implements Built<CohortExportIntentDto, CohortExportIntentDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  CohortExportIntentDto._();

  factory CohortExportIntentDto([
    void updates(CohortExportIntentDtoBuilder b),
  ]) = _$CohortExportIntentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortExportIntentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortExportIntentDto> get serializer =>
      _$CohortExportIntentDtoSerializer();
}

class _$CohortExportIntentDtoSerializer
    implements PrimitiveSerializer<CohortExportIntentDto> {
  @override
  final Iterable<Type> types = const [
    CohortExportIntentDto,
    _$CohortExportIntentDto,
  ];

  @override
  final String wireName = r'CohortExportIntentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortExportIntentDto object, {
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
    CohortExportIntentDto object, {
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
    required CohortExportIntentDtoBuilder result,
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
  CohortExportIntentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortExportIntentDtoBuilder();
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
