//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/privacy_rights_export_withholding_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_prepare_rights_export_dto.g.dart';

/// PrivacyPrepareRightsExportDto
///
/// Properties:
/// * [intentId]
/// * [appealPath] - How the requester appeals a lawful denial or redaction
/// * [withholdings]
@BuiltValue()
abstract class PrivacyPrepareRightsExportDto
    implements
        Built<
          PrivacyPrepareRightsExportDto,
          PrivacyPrepareRightsExportDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// How the requester appeals a lawful denial or redaction
  @BuiltValueField(wireName: r'appeal_path')
  String get appealPath;

  @BuiltValueField(wireName: r'withholdings')
  BuiltList<PrivacyRightsExportWithholdingDto>? get withholdings;

  PrivacyPrepareRightsExportDto._();

  factory PrivacyPrepareRightsExportDto([
    void updates(PrivacyPrepareRightsExportDtoBuilder b),
  ]) = _$PrivacyPrepareRightsExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyPrepareRightsExportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyPrepareRightsExportDto> get serializer =>
      _$PrivacyPrepareRightsExportDtoSerializer();
}

class _$PrivacyPrepareRightsExportDtoSerializer
    implements PrimitiveSerializer<PrivacyPrepareRightsExportDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyPrepareRightsExportDto,
    _$PrivacyPrepareRightsExportDto,
  ];

  @override
  final String wireName = r'PrivacyPrepareRightsExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyPrepareRightsExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'appeal_path';
    yield serializers.serialize(
      object.appealPath,
      specifiedType: const FullType(String),
    );
    if (object.withholdings != null) {
      yield r'withholdings';
      yield serializers.serialize(
        object.withholdings,
        specifiedType: const FullType(BuiltList, [
          FullType(PrivacyRightsExportWithholdingDto),
        ]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyPrepareRightsExportDto object, {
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
    required PrivacyPrepareRightsExportDtoBuilder result,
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
        case r'appeal_path':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.appealPath = valueDes;
          break;
        case r'withholdings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyRightsExportWithholdingDto),
                    ]),
                  )
                  as BuiltList<PrivacyRightsExportWithholdingDto>;
          result.withholdings.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyPrepareRightsExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyPrepareRightsExportDtoBuilder();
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
