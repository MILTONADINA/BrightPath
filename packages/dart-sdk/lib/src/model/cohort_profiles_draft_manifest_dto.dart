//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_draft_manifest_dto.g.dart';

/// CohortProfilesDraftManifestDto
///
/// Properties:
/// * [intentId] - Stable intent id; a replay with a different body is refused
/// * [manifest] - Exact manifest bytes (UTF-8 JSON text) as they will be signed
@BuiltValue()
abstract class CohortProfilesDraftManifestDto
    implements
        Built<CohortProfilesDraftManifestDto,
            CohortProfilesDraftManifestDtoBuilder> {
  /// Stable intent id; a replay with a different body is refused
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Exact manifest bytes (UTF-8 JSON text) as they will be signed
  @BuiltValueField(wireName: r'manifest')
  String get manifest;

  CohortProfilesDraftManifestDto._();

  factory CohortProfilesDraftManifestDto(
          [void updates(CohortProfilesDraftManifestDtoBuilder b)]) =
      _$CohortProfilesDraftManifestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesDraftManifestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesDraftManifestDto> get serializer =>
      _$CohortProfilesDraftManifestDtoSerializer();
}

class _$CohortProfilesDraftManifestDtoSerializer
    implements PrimitiveSerializer<CohortProfilesDraftManifestDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesDraftManifestDto,
    _$CohortProfilesDraftManifestDto
  ];

  @override
  final String wireName = r'CohortProfilesDraftManifestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesDraftManifestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'manifest';
    yield serializers.serialize(
      object.manifest,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesDraftManifestDto object, {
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
    required CohortProfilesDraftManifestDtoBuilder result,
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
        case r'manifest':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.manifest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesDraftManifestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesDraftManifestDtoBuilder();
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
