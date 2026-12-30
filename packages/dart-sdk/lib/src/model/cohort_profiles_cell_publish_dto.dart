//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_cell_publish_dto.g.dart';

/// CohortProfilesCellPublishDto
///
/// Properties:
/// * [intentId] - Stable intent id; a replay with a different body is refused
/// * [effectiveFrom] - ISO 8601 time, now or later; default: publication time
@BuiltValue()
abstract class CohortProfilesCellPublishDto
    implements
        Built<CohortProfilesCellPublishDto,
            CohortProfilesCellPublishDtoBuilder> {
  /// Stable intent id; a replay with a different body is refused
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ISO 8601 time, now or later; default: publication time
  @BuiltValueField(wireName: r'effective_from')
  String? get effectiveFrom;

  CohortProfilesCellPublishDto._();

  factory CohortProfilesCellPublishDto(
          [void updates(CohortProfilesCellPublishDtoBuilder b)]) =
      _$CohortProfilesCellPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesCellPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesCellPublishDto> get serializer =>
      _$CohortProfilesCellPublishDtoSerializer();
}

class _$CohortProfilesCellPublishDtoSerializer
    implements PrimitiveSerializer<CohortProfilesCellPublishDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesCellPublishDto,
    _$CohortProfilesCellPublishDto
  ];

  @override
  final String wireName = r'CohortProfilesCellPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesCellPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesCellPublishDto object, {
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
    required CohortProfilesCellPublishDtoBuilder result,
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
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesCellPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesCellPublishDtoBuilder();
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
