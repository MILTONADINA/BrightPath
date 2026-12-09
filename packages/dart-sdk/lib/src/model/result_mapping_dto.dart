//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'result_mapping_dto.g.dart';

/// ResultMappingDto
///
/// Properties:
/// * [intentId] - Client idempotency key. A retry returns the same mapping version.
/// * [expectedScaleVersionId] - Scale version the client expects to map under. A different scale in force is refused (409 GRADING.SCALE.STALE).
@BuiltValue()
abstract class ResultMappingDto
    implements Built<ResultMappingDto, ResultMappingDtoBuilder> {
  /// Client idempotency key. A retry returns the same mapping version.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Scale version the client expects to map under. A different scale in force is refused (409 GRADING.SCALE.STALE).
  @BuiltValueField(wireName: r'expected_scale_version_id')
  String? get expectedScaleVersionId;

  ResultMappingDto._();

  factory ResultMappingDto([void updates(ResultMappingDtoBuilder b)]) =
      _$ResultMappingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResultMappingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResultMappingDto> get serializer =>
      _$ResultMappingDtoSerializer();
}

class _$ResultMappingDtoSerializer
    implements PrimitiveSerializer<ResultMappingDto> {
  @override
  final Iterable<Type> types = const [ResultMappingDto, _$ResultMappingDto];

  @override
  final String wireName = r'ResultMappingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResultMappingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.expectedScaleVersionId != null) {
      yield r'expected_scale_version_id';
      yield serializers.serialize(
        object.expectedScaleVersionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    ResultMappingDto object, {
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
    required ResultMappingDtoBuilder result,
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
        case r'expected_scale_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.expectedScaleVersionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResultMappingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResultMappingDtoBuilder();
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
