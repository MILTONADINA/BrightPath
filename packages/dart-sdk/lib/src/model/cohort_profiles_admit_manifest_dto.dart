//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/cohort_profiles_signature_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_admit_manifest_dto.g.dart';

/// CohortProfilesAdmitManifestDto
///
/// Properties:
/// * [intentId] - Stable intent id; a replay with a different body is refused
/// * [manifest] - Exact signed manifest bytes (UTF-8 JSON text)
/// * [signatures]
@BuiltValue()
abstract class CohortProfilesAdmitManifestDto
    implements
        Built<
          CohortProfilesAdmitManifestDto,
          CohortProfilesAdmitManifestDtoBuilder
        > {
  /// Stable intent id; a replay with a different body is refused
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Exact signed manifest bytes (UTF-8 JSON text)
  @BuiltValueField(wireName: r'manifest')
  String get manifest;

  @BuiltValueField(wireName: r'signatures')
  BuiltList<CohortProfilesSignatureDto> get signatures;

  CohortProfilesAdmitManifestDto._();

  factory CohortProfilesAdmitManifestDto([
    void updates(CohortProfilesAdmitManifestDtoBuilder b),
  ]) = _$CohortProfilesAdmitManifestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesAdmitManifestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesAdmitManifestDto> get serializer =>
      _$CohortProfilesAdmitManifestDtoSerializer();
}

class _$CohortProfilesAdmitManifestDtoSerializer
    implements PrimitiveSerializer<CohortProfilesAdmitManifestDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesAdmitManifestDto,
    _$CohortProfilesAdmitManifestDto,
  ];

  @override
  final String wireName = r'CohortProfilesAdmitManifestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesAdmitManifestDto object, {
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
    yield r'signatures';
    yield serializers.serialize(
      object.signatures,
      specifiedType: const FullType(BuiltList, [
        FullType(CohortProfilesSignatureDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesAdmitManifestDto object, {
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
    required CohortProfilesAdmitManifestDtoBuilder result,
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
        case r'manifest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.manifest = valueDes;
          break;
        case r'signatures':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(CohortProfilesSignatureDto),
                    ]),
                  )
                  as BuiltList<CohortProfilesSignatureDto>;
          result.signatures.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesAdmitManifestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesAdmitManifestDtoBuilder();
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
