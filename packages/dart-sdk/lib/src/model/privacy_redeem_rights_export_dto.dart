//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_redeem_rights_export_dto.g.dart';

/// PrivacyRedeemRightsExportDto
///
/// Properties:
/// * [caseId]
/// * [token] - Single-use capability token (sent in the body, never a URL)
@BuiltValue()
abstract class PrivacyRedeemRightsExportDto
    implements
        Built<
          PrivacyRedeemRightsExportDto,
          PrivacyRedeemRightsExportDtoBuilder
        > {
  @BuiltValueField(wireName: r'case_id')
  String get caseId;

  /// Single-use capability token (sent in the body, never a URL)
  @BuiltValueField(wireName: r'token')
  String get token;

  PrivacyRedeemRightsExportDto._();

  factory PrivacyRedeemRightsExportDto([
    void updates(PrivacyRedeemRightsExportDtoBuilder b),
  ]) = _$PrivacyRedeemRightsExportDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRedeemRightsExportDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRedeemRightsExportDto> get serializer =>
      _$PrivacyRedeemRightsExportDtoSerializer();
}

class _$PrivacyRedeemRightsExportDtoSerializer
    implements PrimitiveSerializer<PrivacyRedeemRightsExportDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyRedeemRightsExportDto,
    _$PrivacyRedeemRightsExportDto,
  ];

  @override
  final String wireName = r'PrivacyRedeemRightsExportDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRedeemRightsExportDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'case_id';
    yield serializers.serialize(
      object.caseId,
      specifiedType: const FullType(String),
    );
    yield r'token';
    yield serializers.serialize(
      object.token,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyRedeemRightsExportDto object, {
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
    required PrivacyRedeemRightsExportDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.caseId = valueDes;
          break;
        case r'token':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.token = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyRedeemRightsExportDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRedeemRightsExportDtoBuilder();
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
