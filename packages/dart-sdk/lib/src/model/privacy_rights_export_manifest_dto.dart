//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/privacy_rights_export_copy_dto.dart';
import 'package:brightpath_api/src/model/privacy_rights_export_withheld_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_rights_export_manifest_dto.g.dart';

/// PrivacyRightsExportManifestDto
///
/// Properties:
/// * [exportId]
/// * [caseId]
/// * [digest] - Stable SHA-256 digest of the export
/// * [recordCount]
/// * [redactedThirdPartyFields]
/// * [withheld]
/// * [copies]
/// * [appealPath]
/// * [delivery]
/// * [artifactAvailable]
/// * [createdAt]
@BuiltValue()
abstract class PrivacyRightsExportManifestDto
    implements
        Built<
          PrivacyRightsExportManifestDto,
          PrivacyRightsExportManifestDtoBuilder
        > {
  @BuiltValueField(wireName: r'export_id')
  String get exportId;

  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  /// Stable SHA-256 digest of the export
  @BuiltValueField(wireName: r'digest')
  String get digest;

  @BuiltValueField(wireName: r'record_count')
  num get recordCount;

  @BuiltValueField(wireName: r'redacted_third_party_fields')
  num get redactedThirdPartyFields;

  @BuiltValueField(wireName: r'withheld')
  BuiltList<PrivacyRightsExportWithheldDto> get withheld;

  @BuiltValueField(wireName: r'copies')
  BuiltList<PrivacyRightsExportCopyDto> get copies;

  @BuiltValueField(wireName: r'appeal_path')
  String get appealPath;

  @BuiltValueField(wireName: r'delivery')
  PrivacyRightsExportManifestDtoDeliveryEnum get delivery;
  // enum deliveryEnum {  MANUAL_THROUGH_SCHOOL,  };

  @BuiltValueField(wireName: r'artifact_available')
  bool get artifactAvailable;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  PrivacyRightsExportManifestDto._();

  factory PrivacyRightsExportManifestDto([
    void updates(PrivacyRightsExportManifestDtoBuilder b),
  ]) = _$PrivacyRightsExportManifestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRightsExportManifestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRightsExportManifestDto> get serializer =>
      _$PrivacyRightsExportManifestDtoSerializer();
}

class _$PrivacyRightsExportManifestDtoSerializer
    implements PrimitiveSerializer<PrivacyRightsExportManifestDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyRightsExportManifestDto,
    _$PrivacyRightsExportManifestDto,
  ];

  @override
  final String wireName = r'PrivacyRightsExportManifestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRightsExportManifestDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'export_id';
    yield serializers.serialize(
      object.exportId,
      specifiedType: const FullType(String),
    );
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'digest';
    yield serializers.serialize(
      object.digest,
      specifiedType: const FullType(String),
    );
    yield r'record_count';
    yield serializers.serialize(
      object.recordCount,
      specifiedType: const FullType(num),
    );
    yield r'redacted_third_party_fields';
    yield serializers.serialize(
      object.redactedThirdPartyFields,
      specifiedType: const FullType(num),
    );
    yield r'withheld';
    yield serializers.serialize(
      object.withheld,
      specifiedType: const FullType(BuiltList, [
        FullType(PrivacyRightsExportWithheldDto),
      ]),
    );
    yield r'copies';
    yield serializers.serialize(
      object.copies,
      specifiedType: const FullType(BuiltList, [
        FullType(PrivacyRightsExportCopyDto),
      ]),
    );
    yield r'appeal_path';
    yield serializers.serialize(
      object.appealPath,
      specifiedType: const FullType(String),
    );
    yield r'delivery';
    yield serializers.serialize(
      object.delivery,
      specifiedType: const FullType(PrivacyRightsExportManifestDtoDeliveryEnum),
    );
    yield r'artifact_available';
    yield serializers.serialize(
      object.artifactAvailable,
      specifiedType: const FullType(bool),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRightsExportManifestDto object, {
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
    required PrivacyRightsExportManifestDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'export_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.exportId = valueDes;
          break;
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.digest = valueDes;
          break;
        case r'record_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.recordCount = valueDes;
          break;
        case r'redacted_third_party_fields':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.redactedThirdPartyFields = valueDes;
          break;
        case r'withheld':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyRightsExportWithheldDto),
                    ]),
                  )
                  as BuiltList<PrivacyRightsExportWithheldDto>;
          result.withheld.replace(valueDes);
          break;
        case r'copies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyRightsExportCopyDto),
                    ]),
                  )
                  as BuiltList<PrivacyRightsExportCopyDto>;
          result.copies.replace(valueDes);
          break;
        case r'appeal_path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealPath = valueDes;
          break;
        case r'delivery':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyRightsExportManifestDtoDeliveryEnum,
                    ),
                  )
                  as PrivacyRightsExportManifestDtoDeliveryEnum;
          result.delivery = valueDes;
          break;
        case r'artifact_available':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.artifactAvailable = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRightsExportManifestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRightsExportManifestDtoBuilder();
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

class PrivacyRightsExportManifestDtoDeliveryEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MANUAL_THROUGH_SCHOOL')
  static const PrivacyRightsExportManifestDtoDeliveryEnum
  MANUAL_THROUGH_SCHOOL =
      _$privacyRightsExportManifestDtoDeliveryEnum_MANUAL_THROUGH_SCHOOL;

  static Serializer<PrivacyRightsExportManifestDtoDeliveryEnum>
  get serializer => _$privacyRightsExportManifestDtoDeliveryEnumSerializer;

  const PrivacyRightsExportManifestDtoDeliveryEnum._(String name) : super(name);

  static BuiltSet<PrivacyRightsExportManifestDtoDeliveryEnum> get values =>
      _$privacyRightsExportManifestDtoDeliveryEnumValues;
  static PrivacyRightsExportManifestDtoDeliveryEnum valueOf(String name) =>
      _$privacyRightsExportManifestDtoDeliveryEnumValueOf(name);
}
