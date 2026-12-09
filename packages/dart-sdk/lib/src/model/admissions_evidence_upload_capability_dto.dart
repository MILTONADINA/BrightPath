//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_evidence_upload_capability_dto.g.dart';

/// AdmissionsEvidenceUploadCapabilityDto
///
/// Properties:
/// * [uploadUrl] - Signed upload URL for exactly this item
/// * [expiresIn] - Seconds until the capability expires
@BuiltValue()
abstract class AdmissionsEvidenceUploadCapabilityDto
    implements
        Built<
          AdmissionsEvidenceUploadCapabilityDto,
          AdmissionsEvidenceUploadCapabilityDtoBuilder
        > {
  /// Signed upload URL for exactly this item
  @BuiltValueField(wireName: r'upload_url')
  String get uploadUrl;

  /// Seconds until the capability expires
  @BuiltValueField(wireName: r'expires_in')
  num get expiresIn;

  AdmissionsEvidenceUploadCapabilityDto._();

  factory AdmissionsEvidenceUploadCapabilityDto([
    void updates(AdmissionsEvidenceUploadCapabilityDtoBuilder b),
  ]) = _$AdmissionsEvidenceUploadCapabilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsEvidenceUploadCapabilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsEvidenceUploadCapabilityDto> get serializer =>
      _$AdmissionsEvidenceUploadCapabilityDtoSerializer();
}

class _$AdmissionsEvidenceUploadCapabilityDtoSerializer
    implements PrimitiveSerializer<AdmissionsEvidenceUploadCapabilityDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsEvidenceUploadCapabilityDto,
    _$AdmissionsEvidenceUploadCapabilityDto,
  ];

  @override
  final String wireName = r'AdmissionsEvidenceUploadCapabilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsEvidenceUploadCapabilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'upload_url';
    yield serializers.serialize(
      object.uploadUrl,
      specifiedType: const FullType(String),
    );
    yield r'expires_in';
    yield serializers.serialize(
      object.expiresIn,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsEvidenceUploadCapabilityDto object, {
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
    required AdmissionsEvidenceUploadCapabilityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'upload_url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.uploadUrl = valueDes;
          break;
        case r'expires_in':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expiresIn = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsEvidenceUploadCapabilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsEvidenceUploadCapabilityDtoBuilder();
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
